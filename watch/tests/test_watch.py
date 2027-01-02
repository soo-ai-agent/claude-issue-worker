import contextlib
import importlib.machinery
import importlib.util
import io
import json
import os
import sys
import unittest
import urllib.error
from datetime import datetime, timezone
from pathlib import Path
from unittest import mock
from zoneinfo import ZoneInfo

os.environ.setdefault("GITHUB_REPOSITORY", "owner/repo")
os.environ.setdefault("GITHUB_TOKEN", "test-token")
WATCH = Path(__file__).resolve().parent.parent / "watch"
sys.path.insert(0, str(WATCH.parent))
loader = importlib.machinery.SourceFileLoader("watch", str(WATCH))
watch = importlib.util.module_from_spec(importlib.util.spec_from_loader("watch", loader))
loader.exec_module(watch)

import ci  # noqa: E402
import gate  # noqa: E402
import github  # noqa: E402
import merge  # noqa: E402
import notes  # noqa: E402
import resume  # noqa: E402
import settings  # noqa: E402

BOT = {"login": "github-actions[bot]"}
PERSON = {"login": "someone"}
SHA = "a" * 40


def pr(**changes):
    base = {"number": 17, "base": {"ref": "develop"}, "head": {"sha": SHA, "ref": "claude/issue-5"},
            "additions": 10, "deletions": 5, "changed_files": 2, "mergeable_state": "clean"}
    return {**base, **changes}


def failed_items(**changes):
    checks = gate.make_gate_checks(pr(**changes), ["src/a.ts"], SHA, 0, "main", {})
    return [check.text for check in checks if not check.is_passed]


class IssueOfBranchTest(unittest.TestCase):
    def test_일꾼_브랜치에서_이슈_번호를_읽는다(self):
        self.assertEqual(merge.read_issue_number(pr()), 5)

    def test_일꾼_브랜치가_아니면_이슈가_없다(self):
        self.assertIsNone(merge.read_issue_number(pr(head={"sha": SHA, "ref": "feature/x"})))

    def test_개발_브랜치로_병합하면_이슈에_알리고_닫는다(self):
        calls = []
        original = (merge.write_comment, merge.change)
        merge.write_comment = lambda number, body: calls.append(("comment", number, body))
        merge.change = lambda method, path, data=None: calls.append((method, path, data))
        try:
            merge.close_issue_merged_to(pr(), "develop", "main")
        finally:
            merge.write_comment, merge.change = original
        self.assertEqual(calls[0][:2], ("comment", 5))
        self.assertIn("develop", calls[0][2])
        self.assertEqual(calls[1], ("PATCH", "issues/5", {"state": "closed", "state_reason": "completed"}))


class ResumeMarkTest(unittest.TestCase):
    def test_엔진이_남긴_마지막_표시를_쓴다(self):
        comments = [{"user": BOT, "body": "<!-- claude-resume at=1 run=2 -->"},
                    {"user": BOT, "body": "<!-- claude-resume at=3 run=4 -->"}]
        self.assertEqual(resume.find_resume_mark(comments), (3, 4))

    def test_diff_줄_안의_표시는_읽지_않는다(self):
        comments = [{"user": BOT, "body": "멈췄어요\n<!-- claude-resume at=1 run=2 -->\n"},
                    {"user": BOT, "body": "## 바뀐 코드\n+<!-- claude-resume at=3 run=4 -->\n <!-- claude-review sha=" + "a" * 40 + " -->"}]
        self.assertEqual(resume.find_resume_mark(comments), (1, 2))
        self.assertEqual(gate.find_reviewed_sha(comments), "")

    def test_사람이_쓴_표시는_믿지_않는다(self):
        comments = [{"user": PERSON, "body": "<!-- claude-resume at=1 run=999 -->"}]
        self.assertIsNone(resume.find_resume_mark(comments))


class CiResultTest(unittest.TestCase):
    def test_실패가_하나라도_있으면_실패(self):
        checks = [{"name": "a", "status": "completed", "conclusion": "success"},
                  {"name": "b", "status": "in_progress", "conclusion": None},
                  {"name": "c", "status": "completed", "conclusion": "failure"}]
        result, failed = ci.get_ci_result(checks, [])
        self.assertEqual((result, [check["name"] for check in failed]), ("failure", ["c"]))

    def test_도는_검사가_있으면_기다린다(self):
        checks = [{"name": "a", "status": "queued", "conclusion": None}]
        self.assertEqual(ci.get_ci_result(checks, [])[0], "pending")
        self.assertEqual(ci.get_ci_result([], [{"context": "x", "state": "pending"}])[0], "pending")

    def test_검사가_없으면_통과(self):
        self.assertEqual(ci.get_ci_result([], []), ("success", []))

    def test_커밋_상태의_실패도_실패(self):
        self.assertEqual(ci.get_ci_result([], [{"context": "ci/x", "state": "error", "target_url": None}])[0], "failure")


class GateTest(unittest.TestCase):
    def test_모드(self):
        self.assertEqual(gate.read_merge_mode("true"), gate.Mode.ON)
        self.assertEqual(gate.read_merge_mode("ON"), gate.Mode.ON)
        self.assertEqual(gate.read_merge_mode("false"), gate.Mode.OFF)
        self.assertEqual(gate.read_merge_mode(""), gate.Mode.OBSERVE)

    def test_시간대_이름이_틀리면_기본_시간대로_돈다(self):
        self.assertEqual(str(settings.read_time_zone_setting({"CLAUDE_TIME_ZONE": "Seoul"})), "Asia/Seoul")

    def test_조건을_모두_지나면_걸린_항목이_없다(self):
        self.assertEqual(failed_items(), [])

    def test_기본_브랜치로_가는_PR_은_걸린다(self):
        self.assertEqual(len(failed_items(base={"ref": "main"})), 1)

    def test_배포_브랜치로도_병합하겠다고_적으면_기본_브랜치도_지난다(self):
        checks = gate.make_gate_checks(pr(base={"ref": "main"}), [], SHA, 0, "main", {"CLAUDE_MERGE_TO_DEFAULT": "true"})
        self.assertTrue(all(ok for _, ok in checks))

    def test_리뷰_뒤에_커밋이_들어오면_걸린다(self):
        self.assertEqual(len(failed_items(head={"sha": "b" * 40, "ref": "x"})), 1)

    def test_크기와_충돌로_걸린다(self):
        self.assertEqual(len(failed_items(additions=600)), 1)
        self.assertEqual(len(failed_items(changed_files=31)), 1)
        self.assertEqual(len(failed_items(mergeable_state="dirty")), 1)

    def test_위험_경로(self):
        names = ["src/a.ts", ".github/workflows/ci.yml", "db/migrations/1.sql", "web/package-lock.json", "app/.env.local"]
        self.assertEqual(gate.find_risky_files(names, ""), names[1:])
        self.assertEqual(gate.find_risky_files(["scripts/deploy.sh"], "scripts/*"), ["scripts/deploy.sh"])

    def test_하루_상한(self):
        checks = gate.make_gate_checks(pr(), [], SHA, 10, "main", {"CLAUDE_MERGE_DAILY_CAP": "10"})
        self.assertEqual(len([check.text for check in checks if not check.is_passed]), 1)

    def test_오늘_엔진이_병합한_PR_만_센다(self):
        # GitHub 의 PR 목록에는 merged_by 가 없다. PR 하나를 읽을 때만 온다
        closed = [{"number": 1, "merged_at": "2026-12-27T03:00:00Z"}, {"number": 2, "merged_at": "2026-12-27T02:00:00Z"},
                  {"number": 3, "merged_at": "2026-12-26T14:59:59Z"}, {"number": 4, "merged_at": None}]
        merged_by = {"pulls/1": BOT, "pulls/2": PERSON}
        with mock.patch.object(gate, "read_list", return_value=closed), \
                mock.patch.object(gate, "read_one", side_effect=lambda path: {"merged_by": merged_by[path]}):
            count = gate.count_merged_today(datetime(2026, 12, 27, 4, tzinfo=timezone.utc), ZoneInfo("Asia/Seoul"))
        self.assertEqual(count, 1)


class GithubApiUrlTest(unittest.TestCase):
    def test_빈_경로는_끝에_빗금_없이_저장소_주소를_부른다(self):
        seen = []

        class Opener:
            def open(self, request):
                seen.append(request.full_url)
                return type("R", (), {"read": lambda self: b'{"default_branch": "main"}'})()

        original, github.OPENER = github.OPENER, Opener()
        try:
            self.assertEqual(github.read_one("")["default_branch"], "main")
        finally:
            github.OPENER = original
        self.assertFalse(seen[0].endswith("/"), seen[0])


class TokenTest(unittest.TestCase):
    def test_다른_주소로_넘겨지면_토큰을_떼는_연결을_쓴다(self):
        self.assertTrue(any(isinstance(handler, github.AuthDroppingRedirectHandler) for handler in github.OPENER.handlers))


class DecisionLogTest(unittest.TestCase):
    def test_관문_항목마다_통과_여부와_이유를_남긴다(self):
        err = io.StringIO()
        with mock.patch.object(gate, "get_all_pages", return_value=[]), \
                mock.patch.object(gate, "read_one", return_value={"default_branch": "main"}), \
                mock.patch.object(gate, "count_merged_today", return_value=0), \
                mock.patch.object(gate, "write_comment"), mock.patch.object(gate, "set_step_label"), \
                contextlib.redirect_stderr(err):
            gate.run_gate(pr(mergeable=True), {}, datetime.now(timezone.utc))
        self.assertIn("PR #17: 관문 ✗ 리뷰한 커밋이 지금 커밋과 같음", err.getvalue())
        self.assertIn("PR #17: 관문 ✓ 바뀐 줄 15 ≤ 500", err.getvalue())
        self.assertIn("PR #17: claude-passed 를 붙여요 — 걸린 항목이 있어", err.getvalue())


class SettingsTest(unittest.TestCase):
    def read(self, answer):
        with mock.patch.object(settings, "send_request", side_effect=[answer]), \
                contextlib.redirect_stderr(io.StringIO()):
            return settings.read_settings_file(".github/claude.yml")

    def test_설정_파일이_없을_때만_기본값으로_돈다(self):
        self.assertEqual(self.read(urllib.error.HTTPError("url", 404, "Not Found", {}, io.BytesIO())), {})
        with self.assertRaises(urllib.error.HTTPError):
            self.read(urllib.error.HTTPError("url", 502, "Bad Gateway", {}, io.BytesIO()))

    def test_variables_아래의_값을_읽는다(self):
        self.assertEqual(self.read(b"variables:\n  CLAUDE_AFTER_PR: off\n"), {"CLAUDE_AFTER_PR": "off"})

    def test_빈_값으로_적은_설정은_없는_설정으로_본다(self):
        with mock.patch.dict(os.environ, {"CLAUDE_MERGE_METHOD": ""}), \
                mock.patch.object(settings, "send_request", return_value=b'CLAUDE_EVAL_WORKFLOW: ""\n'), \
                contextlib.redirect_stderr(io.StringIO()):
            read = settings.read_settings()

        self.assertNotIn("CLAUDE_MERGE_METHOD", read)
        self.assertNotIn("CLAUDE_EVAL_WORKFLOW", read)


class WatchTest(unittest.TestCase):
    def run_watch(self, answers, remaining_work=""):
        posted = []

        def answer(url, data=None, method="GET", accept=""):
            path = url.removeprefix(f"{github.REPOSITORY_URL}/")
            if method != "GET":
                posted.append((method, path, data))
            for start, value in answers.items():
                if path.startswith(start):
                    if isinstance(value, Exception):
                        raise value
                    return json.dumps(value).encode()
            return b""

        err = io.StringIO()
        with mock.patch.object(github, "send_request", side_effect=answer), \
                mock.patch.object(watch, "read_settings", return_value={}), \
                mock.patch.object(ci, "find_remaining_work", return_value=remaining_work), \
                mock.patch.object(watch, "DONE_SENTENCES", []) as did, mock.patch.object(gate, "DONE_SENTENCES", did), \
                mock.patch.object(ci, "DONE_SENTENCES", did), \
                mock.patch.object(resume, "DONE_SENTENCES", did), contextlib.redirect_stderr(err):
            watch.main()
        return posted, err.getvalue().splitlines()[-1]

    CI_PR = {"issues?labels=claude-ci": [{"number": 17, "pull_request": {}}], "pulls/17": pr(mergeable=None),
             "actions/runs?": {"workflow_runs": []}, f"commits/{SHA}/check-runs": {"check_runs": []},
             f"commits/{SHA}/status": {"statuses": []}}

    def test_다시_돌리지_못한_것은_사람에게_넘기고_나머지를_이어서_본다(self):
        refused = urllib.error.HTTPError("", 403, "", {}, None)
        mark = {"user": BOT, "body": "<!-- claude-resume at=1 run=2 -->"}
        posted, did = self.run_watch({
            **self.CI_PR, "issues?labels=claude-limit": [{"number": 5}, {"number": 6}],
            "pulls?head=": [], "issues/5/comments?": [mark], "issues/6/comments?": refused, "actions/runs/2/rerun": refused})

        self.assertIn("⚠️", next(data["body"] for _, path, data in posted if path == "issues/5/comments"))
        self.assertIn(("DELETE", "issues/5/labels/claude-limit", None), posted)
        self.assertIn("#6 ", did)
        self.assertIn("PR #17 ", did)

    def test_단계를_바꾸다_끊겨도_다시_찾게_claude_ci_를_맨_나중에_뗀다(self):
        posted = []
        with mock.patch.object(notes, "add_labels", side_effect=lambda number, labels: posted.extend(labels)), \
                mock.patch.object(notes, "remove_label", side_effect=lambda number, label: posted.append(label)):
            notes.set_step_label(17, "claude-fixing")

        self.assertEqual((posted[0], posted[-1]), ("claude-fixing", "claude-ci"))

    def test_서버_오류로_다시_돌리지_못하면_한도_라벨을_남겨_다음에_다시_한다(self):
        mark = {"user": BOT, "body": "<!-- claude-resume at=1 run=2 -->"}
        posted, _ = self.run_watch({
            **self.CI_PR, "issues?labels=claude-limit": [{"number": 5}], "issues/5/comments?": [mark],
            "actions/runs/2/rerun": urllib.error.HTTPError("", 502, "", {}, None)})

        self.assertNotIn(("DELETE", "issues/5/labels/claude-limit", None), posted)

    def test_병합할_수_있는지_아직_모르는_PR_도_한_일에_적는다(self):
        _, did = self.run_watch({**self.CI_PR, "issues?labels=claude-limit": []})

        self.assertIn("PR #17 ", did)

    def test_이슈에_남은_일이_있으면_병합하지도_고치지도_않고_기다린다(self):
        failed = {"id": 1, "name": "build", "status": "completed", "conclusion": "failure", "html_url": None,
                  "details_url": None}
        posted, did = self.run_watch({**self.CI_PR, f"commits/{SHA}/check-runs": {"check_runs": [failed]},
                                      "issues?labels=claude-limit": []}, remaining_work="작업 중이에요")

        self.assertEqual(posted, [])
        self.assertIn("PR #17 ", did)

    def test_한도가_풀린_이슈는_한도_라벨을_떼기_전에_작업_중으로_표시한다(self):
        mark = {"user": BOT, "body": "<!-- claude-resume at=1 run=2 -->"}
        posted, _ = self.run_watch({"issues?labels=claude-limit": [{"number": 5}], "issues?labels=claude-ci": [],
                                    "issues/5/comments?": [mark]})

        working = ("POST", "issues/5/labels", {"labels": ["claude-working"]})
        self.assertLess(posted.index(working), posted.index(("DELETE", "issues/5/labels/claude-limit", None)))

    def test_한도로_멈춘_이슈를_다시_돌리지_못하면_열린_PR_도_멈춘다(self):
        mark = {"user": BOT, "body": "<!-- claude-resume at=1 run=2 -->"}
        posted, _ = self.run_watch({"issues?labels=claude-limit": [{"number": 5}], "issues?labels=claude-ci": [],
                                    "issues/5/comments?": [mark], "pulls?head=": [{"number": 17}],
                                    "actions/runs/2/rerun": urllib.error.HTTPError("", 403, "", {}, None)})

        self.assertIn(("POST", "issues/17/labels", {"labels": ["claude-halted"]}), posted)

    def test_한도로_멈춘_PR_을_다시_돌리지_못하면_이슈에_코멘트를_달라고_한다(self):
        mark = {"user": BOT, "body": "<!-- claude-resume at=1 run=2 -->"}
        posted, _ = self.run_watch({"issues?labels=claude-limit": [{"number": 17, "pull_request": {}}],
                                    "issues?labels=claude-ci": [], "issues/17/comments?": [mark],
                                    "actions/runs/2/rerun": urllib.error.HTTPError("", 403, "", {}, None)})

        body = next(data["body"] for _, path, data in posted if path == "issues/17/comments")
        self.assertIn("이 PR 의 이슈에(PR 말고) 「다시 해 주세요」라고 코멘트를", body)
        self.assertNotIn("대시보드", body)

    def test_로그는_실패한_줄까지만_싣는다(self):
        lines = ["점수가 떨어졌어요", "##[error]Process completed with exit code 1.", "보관", "정리"]
        self.assertEqual(ci.drop_lines_after_error(lines), lines[:2])
        self.assertEqual(ci.drop_lines_after_error(["오류 없음"]), ["오류 없음"])

    FAILED_PR = {**CI_PR, "issues?labels=claude-limit": [], "issues/17/comments?": [],
                 "https://": {"default_branch": "main"},
                 f"commits/{SHA}/check-runs": {"check_runs": [
                     {"id": 1, "name": "build", "status": "completed", "conclusion": "failure", "html_url": None,
                      "details_url": None}]}}

    def test_CI_가_실패하면_일꾼을_띄운_뒤에_횟수로_셀_코멘트를_쓴다(self):
        posted, _ = self.run_watch({**self.FAILED_PR, "actions/workflows/": {}})
        paths = [path for _, path, _ in posted]

        self.assertLess(paths.index("actions/workflows/claude-work.yml/dispatches"), paths.index("issues/17/comments"))
        self.assertIn(("POST", "issues/17/labels", {"labels": ["claude-fixing"]}), posted)

    def test_일꾼을_띄우지_못하면_고친_횟수로_세지_않고_사람에게_넘긴다(self):
        refused = urllib.error.HTTPError("", 503, "", {}, None)
        posted, _ = self.run_watch({**self.FAILED_PR, "actions/workflows/": refused})
        comments = [data["body"] for _, path, data in posted if path == "issues/17/comments"]

        self.assertEqual(len(comments), 1)
        self.assertTrue(comments[0].startswith("⚠️ CI"))
        self.assertIn(("POST", "issues/17/labels", {"labels": ["claude-halted"]}), posted)

    def test_엔진_실행의_검사는_빼고_Eval_은_CI_로_본다(self):
        # 3 은 2 가 뜨면서 취소된 앞선 Eval 이다
        runs = {"workflow_runs": [{"id": 1, "name": "claude-test"}, {"id": 2, "name": "claude-eval"},
                                  {"id": 3, "name": "claude-eval"}]}
        checks = {"check_runs": [{"name": name, "details_url": f"https://x/actions/runs/{run_id}/job/9"}
                                 for run_id, name in ((1, "test"), (2, "eval"), (3, "old-eval"))]}
        with mock.patch.object(ci, "read_one", side_effect=[runs, checks]):
            self.assertEqual([check["name"] for check in ci.read_ci_checks(SHA)], ["eval"])


if __name__ == "__main__":
    unittest.main()
