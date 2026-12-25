"""지켜보기의 판정 검사. 네트워크 없이 돕니다: python3 -m unittest discover -s watch/tests"""
import importlib.machinery
import importlib.util
import unittest
from pathlib import Path

WATCH = Path(__file__).resolve().parent.parent / "watch"
loader = importlib.machinery.SourceFileLoader("watch", str(WATCH))
watch = importlib.util.module_from_spec(importlib.util.spec_from_loader("watch", loader))
loader.exec_module(watch)

BOT = {"login": "github-actions[bot]"}
PERSON = {"login": "someone"}
SHA = "a" * 40


def pr(**changes):
    base = {"number": 17, "base": {"ref": "develop"}, "head": {"sha": SHA, "ref": "claude/issue-5"},
            "additions": 10, "deletions": 5, "changed_files": 2, "mergeable_state": "clean"}
    return {**base, **changes}


def failed_items(**changes):
    checks = watch.gate_checks(pr(**changes), ["src/a.ts"], SHA, 0, "main", {})
    return [text for text, ok in checks if not ok]


class IssueOfBranchTest(unittest.TestCase):
    def test_일꾼_브랜치에서_이슈_번호를_읽는다(self):
        self.assertEqual(watch.issue_number_of(pr()), 5)

    def test_일꾼_브랜치가_아니면_이슈가_없다(self):
        self.assertIsNone(watch.issue_number_of(pr(head={"sha": SHA, "ref": "feature/x"})))

    def test_개발_브랜치로_병합하면_이슈에_알리고_닫는다(self):
        calls = []
        original = (watch.write_comment, watch.github_api)
        watch.write_comment = lambda number, body: calls.append(("comment", number, body))
        watch.github_api = lambda path, method="GET", data=None: calls.append((method, path, data))
        try:
            watch.close_issue_merged_to(pr(), "develop", "main")
        finally:
            watch.write_comment, watch.github_api = original
        self.assertEqual(calls[0][:2], ("comment", 5))
        self.assertIn("develop", calls[0][2])
        self.assertEqual(calls[1], ("PATCH", "issues/5", {"state": "closed", "state_reason": "completed"}))


class ResumeMarkTest(unittest.TestCase):
    def test_엔진이_남긴_마지막_표시를_쓴다(self):
        comments = [{"user": BOT, "body": "<!-- claude-resume at=1 run=2 -->"},
                    {"user": BOT, "body": "<!-- claude-resume at=3 run=4 -->"}]
        self.assertEqual(watch.resume_mark(comments), (3, 4))

    def test_diff_줄_안의_표시는_읽지_않는다(self):
        comments = [{"user": BOT, "body": "멈췄어요\n<!-- claude-resume at=1 run=2 -->\n"},
                    {"user": BOT, "body": "## 바뀐 코드\n+<!-- claude-resume at=3 run=4 -->\n <!-- claude-review sha=" + "a" * 40 + " -->"}]
        self.assertEqual(watch.resume_mark(comments), (1, 2))
        self.assertEqual(watch.reviewed_sha(comments), "")

    def test_사람이_쓴_표시는_믿지_않는다(self):
        comments = [{"user": PERSON, "body": "<!-- claude-resume at=1 run=999 -->"}]
        self.assertIsNone(watch.resume_mark(comments))


class CiResultTest(unittest.TestCase):
    def test_실패가_하나라도_있으면_실패(self):
        checks = [{"name": "a", "status": "completed", "conclusion": "success"},
                  {"name": "b", "status": "in_progress", "conclusion": None},
                  {"name": "c", "status": "completed", "conclusion": "failure"}]
        result, failed = watch.ci_result(checks, [])
        self.assertEqual((result, [check["name"] for check in failed]), ("failure", ["c"]))

    def test_도는_검사가_있으면_기다린다(self):
        checks = [{"name": "a", "status": "queued", "conclusion": None}]
        self.assertEqual(watch.ci_result(checks, [])[0], "pending")
        self.assertEqual(watch.ci_result([], [{"context": "x", "state": "pending"}])[0], "pending")

    def test_검사가_없으면_통과(self):
        self.assertEqual(watch.ci_result([], []), ("success", []))

    def test_커밋_상태의_실패도_실패(self):
        self.assertEqual(watch.ci_result([], [{"context": "ci/x", "state": "error"}])[0], "failure")


class GateTest(unittest.TestCase):
    def test_모드(self):
        self.assertEqual(watch.merge_mode("true"), watch.Mode.ON)
        self.assertEqual(watch.merge_mode("ON"), watch.Mode.ON)
        self.assertEqual(watch.merge_mode("false"), watch.Mode.OFF)
        self.assertEqual(watch.merge_mode(""), watch.Mode.OBSERVE)

    def test_시간대_이름이_틀리면_기본_시간대로_돈다(self):
        self.assertEqual(str(watch.setting_time_zone({"CLAUDE_TIME_ZONE": "Seoul"})), "Asia/Seoul")

    def test_조건을_모두_지나면_걸린_항목이_없다(self):
        self.assertEqual(failed_items(), [])

    def test_기본_브랜치로_가는_PR_은_걸린다(self):
        self.assertEqual(len(failed_items(base={"ref": "main"})), 1)

    def test_배포_브랜치로도_병합하겠다고_적으면_기본_브랜치도_지난다(self):
        checks = watch.gate_checks(pr(base={"ref": "main"}), [], SHA, 0, "main", {"CLAUDE_MERGE_TO_DEFAULT": "true"})
        self.assertTrue(all(ok for _, ok in checks))

    def test_리뷰_뒤에_커밋이_들어오면_걸린다(self):
        self.assertEqual(len(failed_items(head={"sha": "b" * 40, "ref": "x"})), 1)

    def test_크기와_충돌로_걸린다(self):
        self.assertEqual(len(failed_items(additions=600)), 1)
        self.assertEqual(len(failed_items(changed_files=31)), 1)
        self.assertEqual(len(failed_items(mergeable_state="dirty")), 1)

    def test_위험_경로(self):
        names = ["src/a.ts", ".github/workflows/ci.yml", "db/migrations/1.sql", "web/package-lock.json", "app/.env.local"]
        self.assertEqual(watch.risky_files(names, ""), names[1:])
        self.assertEqual(watch.risky_files(["scripts/deploy.sh"], "scripts/*"), ["scripts/deploy.sh"])

    def test_하루_상한(self):
        checks = watch.gate_checks(pr(), [], SHA, 10, "main", {"CLAUDE_MERGE_DAILY_CAP": "10"})
        self.assertEqual(len([text for text, ok in checks if not ok]), 1)


if __name__ == "__main__":
    unittest.main()


class GithubApiUrlTest(unittest.TestCase):
    def test_빈_경로는_끝에_빗금_없이_저장소_주소를_부른다(self):
        seen = []

        class Opener:
            def open(self, request):
                seen.append(request.full_url)
                return type("R", (), {"read": lambda self: b'{"default_branch": "main"}'})()

        original, watch.OPENER = watch.OPENER, Opener()
        try:
            self.assertEqual(watch.github_api("")["default_branch"], "main")
        finally:
            watch.OPENER = original
        self.assertFalse(seen[0].endswith("/"), seen[0])


class DecisionLogTest(unittest.TestCase):
    def test_관문_항목마다_통과_여부와_이유를_남긴다(self):
        import contextlib
        import io
        from datetime import datetime, timezone
        from unittest import mock
        err = io.StringIO()
        with mock.patch.object(watch, "all_pages", return_value=[]), \
                mock.patch.object(watch, "github_api", return_value={"default_branch": "main"}), \
                mock.patch.object(watch, "merged_today", return_value=0), \
                mock.patch.object(watch, "write_comment"), mock.patch.object(watch, "set_step_label"), \
                contextlib.redirect_stderr(err):
            watch.run_gate(pr(mergeable=True), {}, datetime.now(timezone.utc))
        self.assertIn("PR #17: 관문 ✗ 리뷰한 커밋이 지금 커밋과 같음", err.getvalue())
        self.assertIn("PR #17: 관문 ✓ 바뀐 줄 15 ≤ 500", err.getvalue())
        self.assertIn("PR #17: claude-passed 를 붙여요 — 걸린 항목이 있어", err.getvalue())
