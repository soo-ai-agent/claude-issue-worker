"""일꾼, 테스터, 리뷰어를 가짜 GitHub API 와 가짜 Claude 로 끝까지 돌려 보는 검사.

네트워크 없이 돕니다: python3 -m unittest discover -s tests
역할 프로그램이 /tmp 의 고정 경로를 쓰므로 한 번에 하나씩만 돌립니다.
"""
import base64
import json
import os
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path

import yaml

ENGINE = Path(__file__).resolve().parent.parent
FAKES = Path(__file__).resolve().parent / "bin"
TESTER_SETTINGS = 'CLAUDE_TEST_COMMAND: "true"\nCLAUDE_TEST_PATHS: "tests/*"\n'
TS_FILES = {"src/a.ts": "export const a = 1\n", "src/b.ts": 'import { a } from "./a"\n'}
TS_CHANGE = {"src/a.ts": "export const a = 2\n"}
# 일꾼은 /tmp/agent-run/shared 에서, 나머지는 엔진 폴더에서 typescript 를 찾는다
HAS_TYPESCRIPT = all(subprocess.run(["node", "-e", "require('typescript')"], cwd=folder, capture_output=True).returncode == 0
                     for folder in (ENGINE / "shared", "/tmp"))
BOT = {"login": "github-actions[bot]"}
REVIEW_COMMENT = {"user": BOT, "body": "## 🔍 Claude 코드 리뷰 — 수정\n\n지적"}
TEST_FAILED_COMMENT = {"user": BOT, "body": "## 🧪 Claude 테스트 — ❌ 실패\n\n실패"}


class Run:
    def __init__(self, status, sim):
        self.status = status
        self.calls = (sim / "calls").read_text().splitlines()
        self.claude_calls = (sim / "claude-calls").read_text().splitlines()
        self.claude_stdin = (sim / "claude-stdin").read_text() if (sim / "claude-stdin").exists() else ""
        refs = subprocess.run(["git", "-C", str(sim / "origin.git"), "for-each-ref", "--format=%(refname:short)"],
                              capture_output=True, text=True, check=True).stdout.split()
        self.remote_files = {ref: subprocess.run(
            ["git", "-C", str(sim / "origin.git"), "ls-tree", "-r", "--name-only", ref],
            capture_output=True, text=True, check=True).stdout.split() for ref in refs}

    def started(self, workflow):
        return [call for call in self.calls if call.startswith(f"POST actions/workflows/{workflow}/dispatches")]

    def labeled(self, label):
        return any(call.startswith("POST issues/17/labels") and label in call for call in self.calls)


class RolesTest(unittest.TestCase):
    def setUp(self):
        self.sim = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, self.sim)
        self.repo = self.sim / "repo"

    def run_role(self, role, *args, settings="X: 1\n", has_tester=True, comments=(), files=None, feat_files=None,
                 **env):
        """main 과 feat 브랜치가 있는 작업 저장소를 만들고 feat 에서 역할 프로그램을 돌립니다."""
        git = ["git", "-C", str(self.repo)]
        subprocess.run(["git", "init", "-q", "--bare", "-b", "main", str(self.sim / "origin.git")], check=True)
        subprocess.run(["git", "init", "-q", "-b", "main", str(self.repo)], check=True)
        for config in (["user.name", "t"], ["user.email", "t@t"]):
            subprocess.run(git + ["config"] + config, check=True)
        subprocess.run(git + ["remote", "add", "origin", str(self.sim / "origin.git")], check=True)
        (self.repo / ".github/workflows").mkdir(parents=True)
        (self.repo / ".github/claude.yml").write_text(settings)
        if has_tester:
            (self.repo / ".github/workflows/claude-test.yml").touch()
        (self.repo / "README.md").touch()
        for path, text in (files or {}).items():
            (self.repo / path).parent.mkdir(parents=True, exist_ok=True)
            (self.repo / path).write_text(text)
        for commands in (["add", "-A"], ["commit", "-qm", "base"], ["push", "-q", "origin", "main"],
                         ["checkout", "-q", "-b", "feat"]):
            subprocess.run(git + commands, check=True)
        (self.repo / "app.txt").write_text("x\n")
        for path, text in (feat_files or {}).items():
            if text is None:
                (self.repo / path).unlink()
            else:
                (self.repo / path).write_text(text)
        for commands in (["add", "-A"], ["commit", "-qm", "feat"], ["push", "-q", "origin", "feat"]):
            subprocess.run(git + commands, check=True)

        (self.sim / "calls").touch()
        (self.sim / "claude-calls").touch()
        (self.sim / "comments.json").write_text(json.dumps(list(comments), ensure_ascii=False))
        Path("/tmp/pr-was-told").unlink(missing_ok=True)
        full_env = {**os.environ, "SIM": str(self.sim), "REAL_GIT": shutil.which("git"),
                    "PATH": f"{FAKES}:{os.environ['PATH']}", "GITHUB_API_URL": "http://x", "GITHUB_REPOSITORY": "o/r",
                    "GITHUB_TOKEN": "t", "CLAUDE_DEFAULT_BRANCH": "main", **env}
        done = subprocess.run([str(ENGINE / role / role), *args], cwd=self.repo, env=full_env,
                              stdin=subprocess.DEVNULL, capture_output=True, text=True, timeout=120)
        run = Run(done.returncode, self.sim)
        run.stdout = done.stdout
        return run

    def work_on_issue(self, **options):
        return self.run_role("work", "--issue", "5", "--branch", "claude/issue-5", "--prompt", "고쳐", **options)

    def test_일꾼은_브랜치를_올리고_테스터를_띄운다(self):
        run = self.work_on_issue(settings=TESTER_SETTINGS, CLAUDE_WRITES="src/a.ts")

        self.assertEqual(run.status, 0)
        self.assertIn("src/a.ts", run.remote_files["claude/issue-5"])
        self.assertEqual(len(run.started("claude-test.yml")), 1)
        self.assertEqual(run.started("claude-review.yml"), [])

    def test_일꾼은_받은_프롬프트를_이슈에_올린다(self):
        run = self.work_on_issue(CLAUDE_WRITES="src/a.ts")

        prompt_comments = [call for call in run.calls if call.startswith("POST issues/5/comments") and "🧭" in call]
        self.assertEqual(len(prompt_comments), 1)
        self.assertIn("## 작업\\n\\n고쳐", prompt_comments[0])

    def test_이슈_대화에_코드_수정_요청이_있을_때만_일꾼에게_그_형식을_알린다(self):
        request = "제목\n\n## 이슈 대화\n\n**사람(maintainer)**:\n✏️ 코드 수정 요청\n\n- 파일: `src/a.ts`\n- 줄: 3\n\n요청:\n\n이름을 바꿔 주세요"
        for prompt, expected in ((request, True), ("고쳐", False)):
            with self.subTest(prompt=prompt):
                self.setUp()
                run = self.run_role("work", "--issue", "5", "--branch", "claude/issue-5", "--prompt", prompt,
                                    CLAUDE_WRITES="src/a.ts")
                calls = "\n".join(run.claude_calls)
                self.assertEqual("사람이 코드의 한 부분을 짚어 남긴 요청이다" in calls, expected)
                self.assertEqual("요청마다 한 줄씩" in calls, expected)

    def test_TDD_로_정하면_테스터가_없을_때만_일꾼이_테스트를_먼저_쓴다(self):
        cases = (('CLAUDE_DEV_MODE: "tdd"\n', False, "빨강:", True),
                 ('CLAUDE_DEV_MODE: "tdd"\n', True, "빨강:", False),
                 ('CLAUDE_DEV_MODE: "tdd"\n', True, "테스트 사례를", True),
                 ("X: 1\n", False, "TDD", False))
        for settings, has_tester, instruction, expected in cases:
            with self.subTest(settings=settings, has_tester=has_tester, instruction=instruction):
                self.setUp()
                run = self.work_on_issue(settings=settings, has_tester=has_tester, CLAUDE_WRITES="src/a.ts")

                self.assertEqual(instruction in "\n".join(run.claude_calls), expected)

    def test_brain_Main_md_가_있을_때만_개발일지를_남기게_한다(self):
        for files, expected in (({"brain/Main.md": "# Main\n"}, True), (None, False)):
            with self.subTest(files=files):
                self.setUp()
                run = self.work_on_issue(files=files, CLAUDE_WRITES="src/a.ts")

                self.assertEqual("brain/개발일지/" in "\n".join(run.claude_calls), expected)

    @unittest.skipUnless(HAS_TYPESCRIPT, "typescript 가 없어요")
    def test_JS_TS_저장소일_때만_일꾼에게_영향_범위_명령을_알린다(self):
        for files, has_tester, expected in ((TS_FILES, False, True), (TS_FILES, True, True), (None, False, False)):
            with self.subTest(files=files, has_tester=has_tester):
                self.setUp()
                run = self.work_on_issue(files=files, has_tester=has_tester, CLAUDE_WRITES="src/c.py")

                calls = "\n".join(run.claude_calls)
                self.assertEqual("## 영향 범위 확인" in calls, expected)
                # 지시문의 명령은 허용 무늬와 같은 글자로 시작해야 승인 없이 돈다
                self.assertEqual("`node /tmp/agent-run/shared/impact.js -- " in calls, expected)
                self.assertEqual("그 테스트를 실행해라" in calls, expected and not has_tester)
                self.assertIn("Bash(node /tmp/agent-run/shared/impact.js:*)", calls)

    @unittest.skipUnless(HAS_TYPESCRIPT, "typescript 가 없어요")
    def test_JS_TS_저장소일_때만_리뷰어에게_영향_범위를_싣고_코멘트에_요약을_남긴다(self):
        for files, feat_files, expected in ((TS_FILES, TS_CHANGE, True), (None, None, False)):
            with self.subTest(files=files):
                self.setUp()
                run = self.run_role("review", "--pr", "17", has_tester=False, files=files, feat_files=feat_files,
                                    CLAUDE_SAYS="VERDICT: APPROVED")

                review = [call for call in run.calls if call.startswith("POST issues/17/comments") and "## 🔍" in call]
                self.assertEqual("## 영향 범위\n" in run.claude_stdin, expected)
                self.assertEqual("- 1홉 src/b.ts" in run.claude_stdin, expected)
                self.assertEqual("'영향 범위' 절" in "\n".join(run.claude_calls), expected)
                self.assertEqual("\\n\\n---\\n\\n영향 범위: 바뀐 파일 2개 중 추적한 것 1개 → 영향 1개" in review[0], expected)
                self.assertEqual("영향 범위: 바뀐 파일 2개" in run.stdout, expected)

    @unittest.skipUnless(HAS_TYPESCRIPT, "typescript 가 없어요")
    def test_JS_TS_저장소일_때만_테스터에게_영향_범위를_싣는다(self):
        for files, feat_files, expected in ((TS_FILES, TS_CHANGE, True), (None, None, False)):
            with self.subTest(files=files):
                self.setUp()
                run = self.run_role("test", "--pr", "17", settings=TESTER_SETTINGS, files=files, feat_files=feat_files,
                                    CLAUDE_SAYS="VERDICT: PASSED")

                self.assertEqual("## 영향 범위\n" in run.claude_stdin, expected)
                self.assertEqual("- 1홉 src/b.ts" in run.claude_stdin, expected)
                self.assertEqual("'영향 범위' 절" in "\n".join(run.claude_calls), expected)

    @unittest.skipUnless(HAS_TYPESCRIPT, "typescript 가 없어요")
    def test_테스터가_Claude_를_부르지_않아도_영향_범위를_계산해_기록_브랜치에_올린다(self):
        # 사람이 push 한 변경에서 앞선 실행의 impact.json 이 폴더째 지워진 채로 남지 않는다
        run = self.run_role("test", "--pr", "17", "--command-only", settings=TESTER_SETTINGS, files=TS_FILES,
                            feat_files=TS_CHANGE)

        self.assertEqual(run.status, 0)
        self.assertEqual(run.claude_calls, [])
        impact = self.uploaded_impact()
        self.assertEqual(impact["sha"], self.git_out(self.repo, "rev-parse", "HEAD"))
        self.assertEqual(impact["total"], 1)

    @unittest.skipUnless(HAS_TYPESCRIPT, "typescript 가 없어요")
    def test_지워진_파일도_영향_범위_계산에_넘긴다(self):
        files = {**TS_FILES, "src/gone.ts": "export const gone = 1\n"}
        run = self.run_role("review", "--pr", "17", has_tester=False, files=files, feat_files={"src/gone.ts": None},
                            CLAUDE_SAYS="VERDICT: APPROVED")

        self.assertIn("지워졌거나 목록에 없음 1", run.claude_stdin)
        self.assertIn("상태: partial", run.claude_stdin)

    def test_문서만_바꾼_PR_에는_영향_범위를_싣지_않는다(self):
        run = self.run_role("review", "--pr", "17", has_tester=False, files=TS_FILES, feat_files={"NOTES.md": "메모\n"},
                            CLAUDE_SAYS="VERDICT: APPROVED")

        self.assertNotIn("## 영향 범위", run.claude_stdin)
        self.assertIn("싣지 않음", run.stdout)

    def test_영향_범위_계산이_오류로_끝나면_이유를_로그에_남긴다(self):
        broken = self.sim / "broken"
        broken.mkdir()
        (broken / "timeout").write_text("#!/bin/bash\ncat > /dev/null\necho '영향 범위 계산 오류: 부서짐' >&2\necho 'Node.js v22' >&2\nexit 1\n")
        (broken / "timeout").chmod(0o755)
        run = self.run_role("review", "--pr", "17", has_tester=False, files=TS_FILES, feat_files=TS_CHANGE,
                            CLAUDE_SAYS="VERDICT: APPROVED", PATH=f"{broken}:{FAKES}:{os.environ['PATH']}")

        self.assertIn("실패(종료 코드 0 1): 영향 범위 계산 오류: 부서짐 — 작업은 계속", run.stdout)
        self.assertTrue(run.labeled("claude-ci"))

    def test_영향_범위_계산이_실패해도_리뷰어가_판정_코멘트를_올린다(self):
        slow = self.sim / "slow"
        slow.mkdir()
        (slow / "timeout").write_text("#!/bin/bash\ncat > /dev/null\nexit 124\n")
        (slow / "timeout").chmod(0o755)
        run = self.run_role("review", "--pr", "17", has_tester=False, files=TS_FILES, feat_files=TS_CHANGE,
                            CLAUDE_SAYS="VERDICT: APPROVED", PATH=f"{slow}:{FAKES}:{os.environ['PATH']}")

        self.assertEqual(run.status, 0)
        self.assertIn("60초 안에 끝나지 않았어요", run.stdout)
        self.assertNotIn("영향 범위", run.claude_stdin + "\n".join(run.claude_calls))
        self.assertTrue(run.labeled("claude-ci"))

    def test_일꾼은_한_일을_활동_코멘트에_올린다(self):
        run = self.work_on_issue(CLAUDE_WRITES="src/a.ts")

        updates = [call for call in run.calls if call.startswith("PATCH issues/comments/900 ")]
        self.assertIn("✅ 완료", updates[-1])

    def test_활동_코멘트에_대시보드가_실행과_짝지을_숨은_표시를_남긴다(self):
        run = self.work_on_issue(CLAUDE_WRITES="src/a.ts", GITHUB_RUN_ID="77")

        updates = [call for call in run.calls if call.startswith("PATCH issues/comments/900 ")]
        self.assertRegex(updates[-1], r"<!-- claude-run:77 lines:[1-9][0-9]* -->")

    def test_테스터는_프롬프트와_활동을_PR_에_올린다(self):
        run = self.run_role("test", "--pr", "17", settings=TESTER_SETTINGS,
                            CLAUDE_WRITES="tests/a.py", CLAUDE_SAYS="VERDICT: PASSED")

        self.assertEqual(len([call for call in run.calls if call.startswith("POST issues/17/comments") and "🧭" in call]), 1)
        self.assertIn("✅ 완료", [call for call in run.calls if call.startswith("PATCH issues/comments/900 ")][-1])

    def test_리뷰어는_프롬프트와_활동을_PR_에_올린다(self):
        run = self.run_role("review", "--pr", "17", has_tester=False, CLAUDE_SAYS="VERDICT: APPROVED")

        self.assertEqual(len([call for call in run.calls if call.startswith("POST issues/17/comments") and "🧭" in call]), 1)
        self.assertIn("✅ 완료", [call for call in run.calls if call.startswith("PATCH issues/comments/900 ")][-1])

    def test_리뷰어는_PR_브랜치가_아니라_기본_브랜치의_설정과_MCP_를_읽는다(self):
        run = self.run_role("review", "--pr", "17", has_tester=False, CLAUDE_SAYS="VERDICT: APPROVED",
                            settings='CLAUDE_REVIEW_MODEL: "base-model"\n',
                            files={".mcp.json": '{"mcpServers": {"base": {"command": "x"}}}'},
                            feat_files={".github/claude.yml": 'CLAUDE_REVIEW_MODEL: "pr-model"\n',
                                        ".mcp.json": '{"mcpServers": {"pr": {"command": "x"}}}'})

        calls = "\n".join(run.claude_calls)
        self.assertIn("--model base-model", calls)
        self.assertIn("--mcp-config /tmp/default-mcp.json", calls)

    def test_기준_브랜치를_적으면_그_브랜치에서_시작해_그_브랜치로_PR_을_연다(self):
        run = self.work_on_issue(settings='CLAUDE_BASE_BRANCH: "main"\n', CLAUDE_DEFAULT_BRANCH="feat",
                                 CLAUDE_WRITES="src/a.ts")

        self.assertNotIn("app.txt", run.remote_files["claude/issue-5"])
        self.assertEqual(len([call for call in run.calls if call.startswith("POST pulls ") and '"base":"main"' in call]), 1)

    def test_테스트_명령이_남긴_캡처를_보관_폴더로_옮긴다(self):
        settings = ('CLAUDE_TEST_COMMAND: "mkdir -p shots && touch shots/home.png"\nCLAUDE_TEST_PATHS: "tests/*"\n'
                    'CLAUDE_TEST_CAPTURE_DIR: "shots"\n')
        run = self.run_role("test", "--pr", "17", settings=settings, CLAUDE_SAYS="VERDICT: PASSED")

        self.assertEqual(run.status, 0)
        self.assertTrue(Path("/tmp/test-captures/home.png").exists())

    def test_테스트_결과와_캡처를_대시보드가_읽을_기록_브랜치에_올린다(self):
        settings = ('CLAUDE_TEST_COMMAND: "mkdir -p shots/m && echo png > shots/m/home.png && echo x > shots/a.txt'
                    ' && echo \\"[$MCP_KEY]\\""\n'
                    'CLAUDE_TEST_PATHS: "tests/*"\nCLAUDE_TEST_CAPTURE_DIR: "shots"\n')
        run = self.run_role("test", "--pr", "17", settings=settings, CLAUDE_SAYS="VERDICT: PASSED", GITHUB_RUN_ID="88",
                            CLAUDE_MCP_ENV="MCP_KEY=s3cr3t")

        self.assertEqual(run.status, 0)
        files = run.remote_files["claude-tests"]
        for name in ("result.json", "report.md", "command.log", "captures/m/home.png"):
            self.assertIn(f"tests/pr-17/{name}", files)
        # 그림이 아닌 파일은 대시보드에 올리지 않는다. PR 의 파일도 따라 올라가지 않는다
        self.assertNotIn("tests/pr-17/captures/a.txt", files)
        self.assertNotIn("app.txt", files)
        result = json.loads(subprocess.run(
            ["git", "-C", str(self.sim / "origin.git"), "show", "claude-tests:tests/pr-17/result.json"],
            capture_output=True, text=True, check=True).stdout)
        self.assertEqual((result["run"], result["pr"], result["verdict"], result["captures"]),
                         (88, 17, "PASSED", ["m/home.png"]))
        test_comment = [call for call in run.calls if call.startswith("POST issues/17/comments") and "🧪" in call][-1]
        self.assertIn("<!-- claude-run:88 -->", test_comment)
        # 출력이 브랜치에 올라가므로 검사 명령은 MCP 비밀을 받지 못한다
        log = subprocess.run(["git", "-C", str(self.sim / "origin.git"), "show", "claude-tests:tests/pr-17/command.log"],
                             capture_output=True, text=True, check=True).stdout
        self.assertIn("[]", log)
        self.assertNotIn("s3cr3t", log)

    def git_out(self, folder, *args):
        return subprocess.run(["git", "-C", str(folder), *args], capture_output=True, text=True, check=True).stdout.strip()

    def uploaded_impact(self):
        return json.loads(self.git_out(self.sim / "origin.git", "show", "claude-tests:tests/pr-17/impact.json"))

    @unittest.skipUnless(HAS_TYPESCRIPT, "typescript 가 없어요")
    def test_테스터는_Claude_가_돌기_전에_계산한_영향_범위를_올릴_때의_머리_커밋과_함께_기록_브랜치에_올린다(self):
        # 테스터 Claude 가 /tmp/impact.json 을 써도 올라가는 것은 엔진이 먼저 계산해 둔 내용이다.
        # Claude 가 테스트를 써서 커밋이 하나 늘었으므로 sha 는 계산할 때가 아니라 push 한 머리 커밋이다
        run = self.run_role("test", "--pr", "17", settings=TESTER_SETTINGS, files=TS_FILES, feat_files=TS_CHANGE,
                            CLAUDE_SAYS="VERDICT: PASSED", CLAUDE_WRITES="/tmp/impact.json tests/x.test.ts")

        self.assertEqual(run.status, 0)
        self.assertTrue(Path("/tmp/impact.json").read_text().endswith("changed\n"))
        head = self.git_out(self.sim / "origin.git", "rev-parse", "feat")
        self.assertEqual(self.git_out(self.sim / "origin.git", "rev-list", "--count", "main..feat"), "2")
        self.assertEqual(self.uploaded_impact(), {
            "version": 1, "sha": head, "changed": 2, "tracked": 1, "total": 1, "tests": 0,
            "hops": [{"hop": 1, "files": 1, "tests": 0, "total": 1}],
            "files": [{"path": "src/b.ts", "hop": 1, "test": False}],
            "coverage": "complete", "reasons": [], "unresolved": [], "unresolvedCount": 0,
        })

    @unittest.skipUnless(HAS_TYPESCRIPT, "typescript 가 없어요")
    def test_테스터는_저장소_전체의_import_표를_테스트를_쓴_뒤의_머리_커밋과_함께_기록_브랜치에_올린다(self):
        # 대시보드의 「코드」 탭이 이 표로 아무 파일의 영향 범위를 그린다. 테스터가 쓴 테스트도 표에 든다
        run = self.run_role("test", "--pr", "17", settings=TESTER_SETTINGS, files=TS_FILES, feat_files=TS_CHANGE,
                            CLAUDE_SAYS="VERDICT: PASSED", CLAUDE_WRITES="tests/x.test.ts")

        self.assertEqual(run.status, 0)
        graph = json.loads(self.git_out(self.sim / "origin.git", "show", "claude-tests:tests/pr-17/graph.json"))
        self.assertEqual(graph["sha"], self.git_out(self.sim / "origin.git", "rev-parse", "feat"))
        self.assertEqual(graph["files"], ["src/a.ts", "src/b.ts", "tests/x.test.ts"])
        self.assertEqual(graph["importers"], [[1], [], []])
        self.assertEqual(graph["tests"], [2])

    def test_JS_TS_저장소가_아니면_import_표를_올리지_않고_테스트_결과는_올린다(self):
        run = self.run_role("test", "--pr", "17", settings=TESTER_SETTINGS, CLAUDE_SAYS="VERDICT: PASSED")

        self.assertEqual(run.status, 0)
        names = self.git_out(self.sim / "origin.git", "ls-tree", "--name-only", "claude-tests:tests/pr-17/")
        self.assertIn("result.json", names)
        self.assertNotIn("graph.json", names)

    @unittest.skipUnless(HAS_TYPESCRIPT, "typescript 가 없어요")
    def test_영향_범위를_올리기_전에_비밀_값을_가린다(self):
        run = self.run_role("test", "--pr", "17", settings=TESTER_SETTINGS, files=TS_FILES, feat_files=TS_CHANGE,
                            CLAUDE_SAYS="VERDICT: PASSED", X_API_KEY="src/b.ts")

        self.assertEqual(run.status, 0)
        self.assertEqual(self.uploaded_impact()["files"], [{"path": "***", "hop": 1, "test": False}])

    @unittest.skipUnless(HAS_TYPESCRIPT, "typescript 가 없어요")
    def test_영향_범위를_못_써도_테스트_결과는_기록_브랜치에_올린다(self):
        # 영향 범위의 비밀 지우기 단계에서만 실패하는 가짜 node
        broken = self.sim / "broken"
        broken.mkdir()
        (broken / "node").write_text(f"""#!/bin/bash
case "$1" in
  */scrub-secrets.js) text="$(cat)"
    case "$text" in *unresolvedCount*) exit 1 ;; esac
    printf '%s\\n' "$text" | exec {shutil.which("node")} "$@" ;;
  *) exec {shutil.which("node")} "$@" ;;
esac
""")
        (broken / "node").chmod(0o755)
        run = self.run_role("test", "--pr", "17", settings=TESTER_SETTINGS, files=TS_FILES, feat_files=TS_CHANGE,
                            CLAUDE_SAYS="VERDICT: PASSED", PATH=f"{broken}:{FAKES}:{os.environ['PATH']}")

        self.assertEqual(run.status, 0)
        self.assertIn("영향 범위를 대시보드에 올리지 못했어요", run.stdout)
        self.assertIn("tests/pr-17/result.json", run.remote_files["claude-tests"])
        self.assertNotIn("tests/pr-17/impact.json", run.remote_files["claude-tests"])

    def test_영향_범위를_계산하지_않았으면_기록_브랜치에_올리지_않는다(self):
        # 이전 실행이 남긴 /tmp/impact.json 은 올라가지 않는다
        cases = ({}, {"files": TS_FILES, "feat_files": {"NOTES.md": "메모\n"}})
        for options in cases:
            with self.subTest(options=options):
                self.setUp()
                Path("/tmp/impact.json").write_text('{"version": 1}\n')
                run = self.run_role("test", "--pr", "17", settings=TESTER_SETTINGS, CLAUDE_SAYS="VERDICT: PASSED", **options)

                self.assertEqual(run.status, 0)
                self.assertIn("tests/pr-17/result.json", run.remote_files["claude-tests"])
                self.assertNotIn("tests/pr-17/impact.json", run.remote_files["claude-tests"])

    def test_테스터는_숫자가_아닌_PR_번호를_받지_않는다(self):
        run = self.run_role("test", "--pr", "../x", settings=TESTER_SETTINGS, CLAUDE_SAYS="VERDICT: PASSED")

        self.assertNotEqual(run.status, 0)
        self.assertEqual(run.claude_calls, [])
        self.assertNotIn("claude-tests", run.remote_files)

    def test_기록_브랜치가_있으면_다른_기록을_두고_커밋_하나로_갈아_올린다(self):
        git = ["git", "-C", str(self.sim / "seed")]
        subprocess.run(["git", "init", "-q", "-b", "claude-tests", str(self.sim / "seed")], check=True)
        (self.sim / "seed/tests/pr-3").mkdir(parents=True)
        (self.sim / "seed/tests/pr-3/result.json").write_text("{}")
        (self.sim / "seed/tests/pr-17").mkdir(parents=True)
        (self.sim / "seed/tests/pr-17/old.png").write_text("old")
        for commands in (["add", "-A"], ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-qm", "seed"]):
            subprocess.run(git + commands, check=True)
        original = self.run_role

        def run_with_log_branch(*args, **kwargs):
            # 역할을 돌리기 전에 원격에 기록 브랜치를 넣는다
            subprocess.run(["git", "init", "-q", "--bare", "-b", "main", str(self.sim / "origin.git")], check=True)
            subprocess.run(git + ["push", "-q", str(self.sim / "origin.git"), "claude-tests"], check=True)
            return original(*args, **kwargs)

        run = run_with_log_branch("test", "--pr", "17", settings=TESTER_SETTINGS, CLAUDE_SAYS="VERDICT: PASSED")

        files = run.remote_files["claude-tests"]
        self.assertIn("tests/pr-3/result.json", files)
        self.assertIn("tests/pr-17/result.json", files)
        self.assertNotIn("tests/pr-17/old.png", files)
        # 지난 캡처가 기록에 쌓이지 않게 부모 없는 커밋 하나다
        count = subprocess.run(["git", "-C", str(self.sim / "origin.git"), "rev-list", "--count", "claude-tests"],
                               capture_output=True, text=True, check=True).stdout.strip()
        self.assertEqual(count, "1")

    def test_테스터가_없으면_일꾼이_리뷰어를_띄운다(self):
        run = self.work_on_issue(has_tester=False, CLAUDE_WRITES="src/a.ts")

        self.assertEqual(len(run.started("claude-review.yml")), 1)

    def test_일꾼이_스킬을_고치면_PR_브랜치에서_Eval_을_띄운다(self):
        run = self.work_on_issue(files={".github/workflows/claude-eval.yml": ""},
                                 CLAUDE_WRITES=".claude/skills/a/SKILL.md")

        started = run.started("claude-eval.yml")
        self.assertEqual(len(started), 1)
        self.assertEqual(json.loads(started[0].split(" ", 2)[2]),
                         {"ref": "claude/issue-5", "inputs": {"pr_number": "17"}})

    def test_일꾼이_설정_파일을_고치면_올리지_않는다(self):
        run = self.work_on_issue(settings=TESTER_SETTINGS, CLAUDE_WRITES="src/a.ts .github/claude.yml")

        self.assertEqual(run.status, 1)
        self.assertNotIn("claude/issue-5", run.remote_files)
        self.assertEqual(run.started("claude-test.yml"), [])

    def test_일꾼이_테스트_파일을_고치면_올리지_않는다(self):
        run = self.work_on_issue(settings=TESTER_SETTINGS, CLAUDE_WRITES="src/a.ts tests/a.py")

        self.assertEqual(run.status, 1)
        self.assertNotIn("claude/issue-5", run.remote_files)

    def test_테스트가_통과하면_쓴_테스트를_올리고_리뷰어를_띄운다(self):
        run = self.run_role("test", "--pr", "17", settings=TESTER_SETTINGS,
                            CLAUDE_WRITES="tests/a.py", CLAUDE_SAYS="VERDICT: PASSED")

        self.assertEqual(run.status, 0)
        self.assertIn("tests/a.py", run.remote_files["feat"])
        self.assertEqual(len(run.started("claude-review.yml")), 1)

    def test_CLAUDE_MCP_ENV_의_이름과_값을_Claude_에만_내보낸다(self):
        settings = 'CLAUDE_TEST_COMMAND: "test -z \\"$MCP_TOKEN\\""\nCLAUDE_TEST_PATHS: "tests/*"\n'
        run = self.run_role("test", "--pr", "17", settings=settings, CLAUDE_SAYS="VERDICT: PASSED",
                            CLAUDE_MCP_ENV="MCP_TOKEN=abc\nbad line\n")

        self.assertIn("MCP_TOKEN=abc", (self.sim / "claude-env").read_text())
        # 검사 명령의 출력은 브랜치에 올라가므로 비밀을 받지 못한다
        self.assertEqual(len(run.started("claude-review.yml")), 1)

    def skills_repo(self, files):
        for path, text in files.items():
            (self.sim / "skills-repo" / path).parent.mkdir(parents=True, exist_ok=True)
            (self.sim / "skills-repo" / path).write_text(text)

    def test_공유_스킬_저장소의_고른_그룹을_잇고_같은_이름의_로컬_스킬이_이긴다(self):
        self.skills_repo({"skills/web/shared-a/SKILL.md": "공유 A", "skills/web/local-b/SKILL.md": "공유 B",
                          "skills/mobile/other/SKILL.md": "다른 그룹"})
        settings = ('CLAUDE_SKILLS_REPO: "team/skills"\nCLAUDE_SKILLS_REF: "v1"\nCLAUDE_SKILLS_GROUPS: "web"\n'
                    'CLAUDE_WORK_SKILLS: "shared-a,local-b,other"\n')
        run = self.work_on_issue(settings=settings, files={".claude/skills/local-b/SKILL.md": "로컬 B"},
                                 CLAUDE_WRITES="src/a.ts")

        self.assertEqual(run.status, 0)
        self.assertTrue(any("/repos/team/skills/tarball/v1" in call for call in run.calls))
        self.assertIn("--add-dir /tmp/claude-skills", "\n".join(run.claude_calls))
        skills = Path("/tmp/agent-skills.md").read_text()
        self.assertIn("공유 A", skills)
        self.assertIn("로컬 B", skills)
        self.assertNotIn("공유 B", skills)
        self.assertNotIn("다른 그룹", skills)
        self.assertIn("name: markdown-style", skills)
        self.assertFalse(Path("/tmp/claude-skills/.claude/skills/local-b").exists())
        self.assertFalse([path for path in run.remote_files["claude/issue-5"] if "shared-a" in path])

    def test_공유_스킬_저장소에_없는_그룹이면_Claude_를_부르지_않고_멈춘다(self):
        self.skills_repo({"skills/web/shared-a/SKILL.md": "공유 A"})
        run = self.work_on_issue(settings='CLAUDE_SKILLS_REPO: "team/skills"\nCLAUDE_SKILLS_GROUPS: "web,nope"\n',
                                 CLAUDE_WRITES="src/a.ts")

        self.assertEqual(run.status, 2)
        self.assertEqual(run.claude_calls, [])

    def test_테스트_명령이_실패하면_일꾼에게_재작업을_시킨다(self):
        settings = 'CLAUDE_TEST_COMMAND: "false"\nCLAUDE_TEST_PATHS: "tests/*"\n'
        run = self.run_role("test", "--pr", "17", settings=settings, CLAUDE_SAYS="VERDICT: PASSED")

        self.assertEqual(len(run.started("claude-work.yml")), 1)
        self.assertIn('"node":"fix"', run.started("claude-work.yml")[0])
        self.assertEqual(run.started("claude-review.yml"), [])

    def test_테스트_명령이나_테스트_경로가_설정에_없으면_멈춘다(self):
        for settings in ('CLAUDE_TEST_PATHS: "tests/*"\n', 'CLAUDE_TEST_COMMAND: "true"\n'):
            with self.subTest(settings=settings):
                self.setUp()
                run = self.run_role("test", "--pr", "17", settings=settings, CLAUDE_SAYS="VERDICT: PASSED")

                self.assertEqual(run.status, 1)
                self.assertEqual(run.claude_calls, [])
                self.assertTrue(run.labeled("claude-halted"))
                self.assertEqual(run.started("claude-review.yml"), [])

    def test_테스터_보고에_판정이_없으면_한_번_더_물어_그_판정을_쓴다(self):
        run = self.run_role("test", "--pr", "17", settings=TESTER_SETTINGS, CLAUDE_WRITES="tests/a.py",
                            CLAUDE_SAYS="이제 결과를 정리해 보고해요.", CLAUDE_SAYS_AGAIN="VERDICT: PASSED\n\n다시 쓴 보고")

        again = [call for call in run.claude_calls if " --resume sim-session " in call]
        self.assertEqual(len(again), 1)
        # 다시 물을 때는 고치는 도구를 막는다
        self.assertIn("--disallowedTools Agent,Bash,Edit,Write,MultiEdit,NotebookEdit", again[0])
        self.assertIn("VERDICT: PASSED", again[0])
        self.assertEqual(len(run.started("claude-review.yml")), 1)
        self.assertFalse(run.labeled("claude-halted"))
        self.assertTrue(any("다시 쓴 보고" in call for call in run.calls if call.startswith("POST issues/17/comments")))

    def test_다시_물어도_판정이_없으면_한_번만_묻고_사람에게_넘긴다(self):
        run = self.run_role("test", "--pr", "17", settings=TESTER_SETTINGS, CLAUDE_WRITES="tests/a.py",
                            CLAUDE_SAYS="첫 보고: 21개 통과", CLAUDE_SAYS_AGAIN="둘째 답")

        self.assertEqual(len([call for call in run.claude_calls if " --resume sim-session " in call]), 1)
        self.assertTrue(run.labeled("claude-halted"))
        self.assertEqual(run.started("claude-review.yml"), [])
        # 판정이 없는 둘째 답으로 첫 보고를 덮어쓰지 않는다
        comments = [call for call in run.calls if call.startswith("POST issues/17/comments")]
        self.assertTrue(any("첫 보고: 21개 통과" in call for call in comments))
        self.assertFalse(any("둘째 답" in call for call in comments))

    def test_다시_묻는_실행이_사용량_한도에_걸리면_한도_라벨을_달고_멈춘다(self):
        run = self.run_role("test", "--pr", "17", settings=TESTER_SETTINGS, GITHUB_RUN_ID="99",
                            CLAUDE_SAYS="이제 결과를 정리해 보고해요.", CLAUDE_LIMIT_AGAIN_AT="1893456000")

        self.assert_stopped_by_limit(run)

    def test_리뷰어도_다시_묻는_실행이_사용량_한도에_걸리면_한도_라벨을_달고_멈춘다(self):
        run = self.run_role("review", "--pr", "17", has_tester=False, GITHUB_RUN_ID="99",
                            CLAUDE_SAYS="이제 정리해요.", CLAUDE_LIMIT_AGAIN_AT="1893456000")

        self.assert_stopped_by_limit(run)

    def assert_stopped_by_limit(self, run):
        self.assertEqual(run.status, 0)
        self.assertTrue(run.labeled("claude-limit"))
        self.assertFalse(run.labeled("claude-halted"))
        self.assertTrue(any("claude-resume at=1893456000 run=99" in call for call in run.calls))

    def test_Claude_가_대화를_만들기_전에_죽으면_다시_묻지_않는다(self):
        run = self.run_role("test", "--pr", "17", settings=TESTER_SETTINGS, CLAUDE_CRASH="1")

        self.assertEqual([call for call in run.claude_calls if " --resume " in call], [])
        self.assertTrue(run.labeled("claude-halted"))

    def test_판정이_있으면_다시_묻지_않는다(self):
        run = self.run_role("test", "--pr", "17", settings=TESTER_SETTINGS, CLAUDE_WRITES="tests/a.py", CLAUDE_SAYS="VERDICT: PASSED")

        self.assertEqual([call for call in run.claude_calls if " --resume sim-session " in call], [])

    def test_리뷰어_보고에_판정이_없으면_한_번_더_물어_그_판정을_쓴다(self):
        run = self.run_role("review", "--pr", "17", has_tester=False,
                            CLAUDE_SAYS="리뷰를 마쳤고 이제 정리해요.", CLAUDE_SAYS_AGAIN="VERDICT: APPROVED")

        again = [call for call in run.claude_calls if " --resume sim-session " in call]
        self.assertEqual(len(again), 1)
        self.assertIn("--disallowedTools Agent,Bash,Edit,Write,MultiEdit,NotebookEdit", again[0])
        self.assertIn("VERDICT: CHANGES_REQUESTED", again[0])
        self.assertTrue(run.labeled("claude-ci"))

    def test_이어_붙인_검사_명령은_토막마다_묻지_않고_돌리게_한다(self):
        settings = 'CLAUDE_TEST_COMMAND: "true && mkdir -p out; echo a, b"\nCLAUDE_TEST_PATHS: "tests/*"\n'
        for role, run in (("test", self.run_role("test", "--pr", "17", settings=settings, CLAUDE_SAYS="VERDICT: PASSED")),):
            with self.subTest(role=role):
                calls = "\n".join(run.claude_calls)
                # 전체와 토막 둘 다 허용한다. Claude Code 는 토막마다 따로 허락받는다
                self.assertIn(",Bash(true:*)", calls)
                self.assertIn(",Bash(mkdir -p out:*)", calls)
                # 쉼표가 든 토막은 allowedTools 의 항목을 깨뜨리므로 뺀다
                self.assertNotIn("Bash(echo a", calls)
        self.setUp()
        work = self.work_on_issue(settings=settings, CLAUDE_WRITES="src/a.ts")
        self.assertIn(",Bash(mkdir -p out:*)", "\n".join(work.claude_calls))

    def test_이슈에서_다시_착수하면_열린_PR_의_본문을_새_명세로_고친다(self):
        run = self.run_role("work", "--issue", "5", "--branch", "claude/issue-5", "--prompt", "✏️ 코드 수정 요청\n구분선을 넣어 주세요",
                            has_tester=False, CLAUDE_WRITES="src/a.ts", CLAUDE_SAYS="고쳤어요", OPEN_PR="17")

        patches = [call for call in run.calls if call.startswith("PATCH pulls/17 ")]
        self.assertEqual(len(patches), 1)
        # 리뷰어와 테스터는 PR 본문에서 요청을 읽는다. 사람이 뒤에 단 요청이 거기 있어야 한다
        self.assertIn("구분선을 넣어 주세요", patches[0])
        self.assertIn("고쳤어요", patches[0])
        self.assertEqual([call for call in run.calls if call.startswith("POST pulls ")], [])

    def test_새_PR_을_만들_때는_본문을_따로_고치지_않는다(self):
        run = self.work_on_issue(has_tester=False, CLAUDE_WRITES="src/a.ts")

        self.assertEqual([call for call in run.calls if call.startswith("PATCH pulls/")], [])

    def test_일꾼은_Claude_의_결과_보고를_이슈에_남긴다(self):
        run = self.work_on_issue(has_tester=False, CLAUDE_WRITES="src/a.ts", CLAUDE_SAYS="한 일을 적은 보고")

        result_comments = [call for call in run.calls if call.startswith("POST issues/5/comments") and "실행 결과" in call]
        self.assertEqual(len(result_comments), 1)
        self.assertIn("한 일을 적은 보고", result_comments[0])
        # 보고 뒤에 엔진이 뽑은 실제 변경이 붙는다
        self.assertIn("## 바뀐 코드", result_comments[0])
        self.assertIn("<code>src/a.ts</code> +2 −0", result_comments[0])
        # 커밋 하나씩 싣는다
        self.assertIn("커밋 1개, 파일 1개, +2 −0.", result_comments[0])
        self.assertIn("#### 1. 남은 변경 정리", result_comments[0])
        # 일꾼에게 준 커밋 크기 기준과 보고의 기준이 같은 값이다
        self.assertIn("커밋 하나의 코드 변경은 200줄", "\n".join(run.claude_calls))
        self.assertIn("+changed", result_comments[0])
        # PR 본문에는 넣지 않는다
        self.assertFalse(any("바뀐 코드" in call for call in run.calls if call.startswith("POST pulls")))

    def result_comment_bodies(self, run):
        return [json.loads(call.split(" ", 2)[2])["body"] for call in run.calls
                if call.startswith("POST issues/5/comments") and "실행 결과" in call]

    def test_바뀐_코드에_든_비밀_값은_가려서_올린다(self):
        secret = "ghp_abcdefghijklmnopqrstuvwxyz0123456789"
        run = self.work_on_issue(has_tester=False, files={"src/a.ts": f"token {secret}\n"}, CLAUDE_WRITES="src/a.ts")

        [body] = self.result_comment_bodies(run)
        self.assertIn("+changed", body)
        self.assertIn(" token ***", body)
        self.assertNotIn(secret, body)

    def test_push_를_취소한_변경은_코멘트에_싣지_않는다(self):
        run = self.work_on_issue(settings=TESTER_SETTINGS, CLAUDE_WRITES="src/a.ts .github/claude.yml", CLAUDE_SAYS="보고")

        self.assertNotIn("claude/issue-5", run.remote_files)
        [body] = self.result_comment_bodies(run)
        self.assertIn("보고", body)
        self.assertNotIn("바뀐 코드", body)

    def test_바뀐_코드를_뽑지_못해도_보고는_올린다(self):
        run = self.work_on_issue(has_tester=False, CLAUDE_WRITES="src/a.ts", CLAUDE_SAYS="보고", BREAK_DIFF_REPORT="1")

        [body] = self.result_comment_bodies(run)
        self.assertIn("보고", body)
        self.assertNotIn("바뀐 코드", body)

    def test_바뀐_코드까지_실어_코멘트가_거절되면_보고만_다시_올린다(self):
        run = self.work_on_issue(has_tester=False, CLAUDE_WRITES="src/a.ts", CLAUDE_SAYS="a" * 65400, REPORT_MAX_LENGTH="65450")

        rejected, posted = self.result_comment_bodies(run)
        self.assertIn("바뀐 코드", rejected)
        self.assertNotIn("바뀐 코드", posted)
        self.assertLessEqual(len(posted), 65536)

    def test_테스터가_제품_코드를_고치면_올리지_않고_멈춘다(self):
        run = self.run_role("test", "--pr", "17", settings=TESTER_SETTINGS,
                            CLAUDE_WRITES="tests/a.py src/a.ts", CLAUDE_SAYS="VERDICT: PASSED")

        self.assertEqual(run.status, 1)
        self.assertNotIn("tests/a.py", run.remote_files["feat"])
        self.assertTrue(run.labeled("claude-halted"))

    def test_테스터가_설정_파일을_고치면_올리지_않고_멈춘다(self):
        settings = 'CLAUDE_TEST_COMMAND: "true"\nCLAUDE_TEST_PATHS: "*"\n'
        run = self.run_role("test", "--pr", "17", settings=settings,
                            CLAUDE_WRITES=".github/claude.yml", CLAUDE_SAYS="VERDICT: PASSED")

        self.assertEqual(run.status, 1)
        self.assertEqual(run.started("claude-review.yml"), [])

    def test_대상_브랜치를_받지_못하면_Claude_를_부르지_않고_멈춘다(self):
        for role in ("test", "review"):
            with self.subTest(role=role):
                self.setUp()
                run = self.run_role(role, "--pr", "17", settings=TESTER_SETTINGS, has_tester=False,
                                    BREAK_FETCH="1", CLAUDE_SAYS="VERDICT: APPROVED")

                self.assertEqual(run.status, 1)
                self.assertEqual(run.claude_calls, [])
                self.assertTrue(run.labeled("claude-halted"))
                self.assertFalse(run.labeled("claude-passed"))

    def test_리뷰가_통과하면_CI_확인으로_넘기고_머지하지_않는다(self):
        run = self.run_role("review", "--pr", "17", settings='CLAUDE_AUTO_MERGE: "on"\n',
                            CLAUDE_DEFAULT_BRANCH="release", CLAUDE_SAYS="VERDICT: APPROVED")

        self.assertEqual(run.status, 0)
        self.assertTrue(run.labeled("claude-ci"))
        self.assertEqual(run.started("claude-work.yml"), [])
        self.assertEqual([call for call in run.calls if call.startswith("PUT")], [])
        review = [call for call in run.calls if call.startswith("POST issues/17/comments") and "## 🔍" in call]
        self.assertIn("claude-review sha=", review[0])

    def test_사용량_한도에_걸리면_재개_표시를_남기고_조용히_끝낸다(self):
        for role in ("work", "test", "review"):
            with self.subTest(role=role):
                self.setUp()
                args = ("--pr", "17") if role != "work" else ("--issue", "5", "--branch", "b", "--prompt", "고쳐")
                run = self.run_role(role, *args, settings=TESTER_SETTINGS, has_tester=False,
                                    CLAUDE_LIMIT_AT="1900000000", GITHUB_RUN_ID="42")

                number = "17" if role != "work" else "5"
                self.assertEqual(run.status, 0)
                self.assertTrue(any(call.startswith(f"POST issues/{number}/labels") and "claude-limit" in call
                                    for call in run.calls))
                self.assertTrue(any("claude-resume at=1900000000 run=42" in call for call in run.calls))
                self.assertEqual([call for call in run.calls if "dispatches" in call], [])
                self.assertFalse(run.labeled("claude-halted"))

    def test_리뷰_지적이_있으면_일꾼에게_재작업을_시킨다(self):
        run = self.run_role("review", "--pr", "17", CLAUDE_SAYS="VERDICT: CHANGES_REQUESTED")

        self.assertEqual(len(run.started("claude-work.yml")), 1)
        self.assertTrue(run.labeled("claude-fixing"))

    def test_재작업_회차는_코멘트가_100개를_넘어도_끝까지_센다(self):
        chatter = [{"body": "잡담"}] * 100
        run = self.run_role("review", "--pr", "17", comments=chatter + [REVIEW_COMMENT] * 3,
                            CLAUDE_SAYS="VERDICT: CHANGES_REQUESTED")

        self.assertEqual(run.started("claude-work.yml"), [])
        self.assertTrue(run.labeled("claude-halted"))

    def test_재작업_상한이_숫자가_아니면_기본값_3_에서_멈춘다(self):
        run = self.run_role("review", "--pr", "17", settings='CLAUDE_MAX_ROUNDS: "3회"\n',
                            comments=[REVIEW_COMMENT] * 3, CLAUDE_SAYS="VERDICT: CHANGES_REQUESTED")

        self.assertEqual(run.started("claude-work.yml"), [])
        self.assertTrue(run.labeled("claude-halted"))
        # 멈춤 코멘트는 무슨 일 / 왜 / 사람이 할 일 순서로 남긴다. 첫 줄의 ⚠️ 와 첫 낱말은 대시보드가 읽는 표식이다
        stop = next(call for call in run.calls if call.startswith("POST issues/17/comments") and "⚠️ 리뷰" in call)
        self.assertLess(stop.index("멈췄어요"), stop.index("**왜**"))
        self.assertLess(stop.index("**왜**"), stop.index("**사람이 할 일**"))

    def why_of_stop(self, run):
        stop = next(call for call in run.calls if call.startswith("POST issues/17/comments") and "**왜**" in call)
        return stop[stop.index("**왜**"):stop.index("**사람이 할 일**")]

    def test_멈춤_코멘트의_왜에는_역할이_적은_까닭을_그_자리에_적는다(self):
        reason = "화면 쪽 빌드는 실행 권한이 없어 돌리지 못했어요."
        run = self.run_role("test", "--pr", "17", settings=TESTER_SETTINGS,
                            CLAUDE_SAYS=f"VERDICT: BLOCKED\nREASON: {reason}\n\n## 완료 기준별 결과")

        self.assertTrue(run.labeled("claude-halted"))
        self.assertIn(reason, self.why_of_stop(run))
        self.assertNotIn("바로 위", self.why_of_stop(run))
        # 까닭 줄은 판정 줄처럼 엔진이 읽는 줄이라 결과 코멘트에는 싣지 않는다
        report = next(call for call in run.calls if call.startswith("POST issues/17/comments") and "## 🧪" in call)
        self.assertNotIn("REASON:", report)
        self.assertIn("완료 기준별 결과", report)

        self.setUp()
        run = self.run_role("review", "--pr", "17", comments=[REVIEW_COMMENT] * 3,
                            CLAUDE_SAYS="VERDICT: CHANGES_REQUESTED\nREASON: 음수 수량을 막지 않았어요.\n\n## 지적")
        self.assertIn("마지막 결과: 음수 수량을 막지 않았어요.", self.why_of_stop(run))

    def ask_of_stop(self, run):
        stop = next(call for call in run.calls if call.startswith("POST issues/17/comments") and "**사람이 할 일**" in call)
        return stop[stop.index("**사람이 할 일**"):]

    def test_멈춤_코멘트의_사람이_할_일에는_역할이_적은_부탁을_적는다(self):
        ask = "화면 쪽 빌드가 되는지 직접 돌려 보고, 되면 병합해 주세요."
        run = self.run_role("test", "--pr", "17", settings=TESTER_SETTINGS,
                            CLAUDE_SAYS=f"VERDICT: BLOCKED\nREASON: 못 돌렸어요.\nASK: {ask}\n\n## 완료 기준별 결과")
        self.assertIn(ask, self.ask_of_stop(run))
        # 부탁 줄도 엔진이 읽는 줄이라 결과 코멘트에는 싣지 않는다
        report = next(call for call in run.calls if call.startswith("POST issues/17/comments") and "## 🧪" in call)
        self.assertNotIn("ASK:", report)

        self.setUp()
        ask = "수량에 음수를 넣으면 오류를 낼지 0 으로 볼지 알려 주세요."
        run = self.run_role("review", "--pr", "17", comments=[REVIEW_COMMENT] * 3,
                            CLAUDE_SAYS=f"VERDICT: CHANGES_REQUESTED\nREASON: 음수.\nASK: {ask}\n\n## 지적")
        self.assertIn(ask, self.ask_of_stop(run))

    def test_부탁_줄이_없거나_부탁이_아니면_정해_둔_문장을_쓴다(self):
        for said in ("VERDICT: BLOCKED\n\n보고", "VERDICT: BLOCKED\nASK: 표를 참고\n\n보고"):
            with self.subTest(said=said):
                self.setUp()
                run = self.run_role("test", "--pr", "17", settings=TESTER_SETTINGS, CLAUDE_SAYS=said)
                self.assertIn("직접 해 보고, 되면 이 PR 을 병합해 주세요.", self.ask_of_stop(run))

    def test_까닭_줄이_없는_보고면_멈춤_코멘트는_예전_문장을_쓴다(self):
        run = self.run_role("test", "--pr", "17", settings=TESTER_SETTINGS, CLAUDE_SAYS="VERDICT: BLOCKED\n\n보고")
        self.assertIn("바로 위 테스트 결과에 있어요", self.why_of_stop(run))

        self.setUp()
        run = self.run_role("review", "--pr", "17", comments=[REVIEW_COMMENT] * 3, CLAUDE_SAYS="VERDICT: CHANGES_REQUESTED")
        self.assertIn("남은 문제는 바로 위 결과에 있어요", self.why_of_stop(run))

    def test_테스트_명령이_실패해_멈추면_왜에_명령과_종료_코드를_적는다(self):
        settings = 'CLAUDE_TEST_COMMAND: "false"\nCLAUDE_TEST_PATHS: "tests/*"\n'
        run = self.run_role("test", "--pr", "17", "--command-only", settings=settings)

        self.assertTrue(run.labeled("claude-halted"))
        self.assertIn("테스트 명령(false)이 통과하지 못했어요(종료 코드 1).", self.why_of_stop(run))

    def test_제목을_인용한_코멘트는_회차로_세지_않는다(self):
        quoting = {"user": BOT, "body": "앞선 지적: ## 🔍 Claude 코드 리뷰 — 수정"}
        run = self.run_role("review", "--pr", "17", comments=[quoting] * 3,
                            CLAUDE_SAYS="VERDICT: CHANGES_REQUESTED")

        self.assertEqual(len(run.started("claude-work.yml")), 1)

    def test_남이_리뷰_결과처럼_쓴_코멘트는_회차로_세지_않는다(self):
        fake_review = {**REVIEW_COMMENT, "user": {"login": "stranger"}}
        run = self.run_role("review", "--pr", "17", comments=[fake_review] * 3,
                            CLAUDE_SAYS="VERDICT: CHANGES_REQUESTED")

        self.assertEqual(len(run.started("claude-work.yml")), 1)

    def test_테스트_실패_회차는_리뷰_코멘트를_세지_않는다(self):
        settings = 'CLAUDE_TEST_COMMAND: "false"\nCLAUDE_TEST_PATHS: "tests/*"\n'
        run = self.run_role("test", "--pr", "17", settings=settings,
                            comments=[REVIEW_COMMENT] * 3 + [TEST_FAILED_COMMENT], CLAUDE_SAYS="VERDICT: PASSED")

        self.assertEqual(len(run.started("claude-work.yml")), 1)

    def workspace(self, settings="X: 1\n", **options):
        env = {"CLAUDE_WORKSPACE": "web", "CLAUDE_BRANCH": "ws/web", "CLAUDE_THREAD": "t1",
               "CLAUDE_PROMPT": "버튼 색 바꿔", "GITHUB_RUN_ID": "77", "ACTIVITY_INTERVAL_SECONDS": "1", **options}
        return self.run_role("workspace", settings=settings, **env)

    def test_작업_공간은_브랜치에_커밋을_올리고_대화를_두_번_남긴다(self):
        run = self.workspace(CLAUDE_WRITES="src/a.ts", CLAUDE_SAYS="색을 바꿨어요")

        self.assertEqual(run.status, 0)
        self.assertIn("src/a.ts", run.remote_files["ws/web"])
        saves = [call for call in run.calls if call.startswith("PUT contents/threads/web/t1.json")]
        self.assertEqual(len(saves), 2)
        self.assertIn('"branch":"claude-workspace"', saves[-1])
        self.assertEqual(len([call for call in run.calls if call.startswith("PUT contents/logs/web/t1/77.jsonl")]), 1)
        self.assertEqual(run.started("claude-review.yml") + run.started("claude-test.yml"), [])

    def test_작업_공간은_도는_동안_활동을_대화에_남긴다(self):
        run = self.workspace(CLAUDE_SLEEP="3")

        saves = [call for call in run.calls if call.startswith("PUT contents/threads/web/t1.json")]
        self.assertGreaterEqual(len(saves), 3)

    def test_작업_공간은_다시_돌릴_때_있던_전체_기록을_sha_로_고친다(self):
        run = self.workspace(LOG_EXISTS="1")

        logs = [call for call in run.calls if call.startswith("PUT contents/logs/web/t1/77.jsonl")]
        self.assertEqual(len(logs), 1)
        self.assertIn('"sha":"old"', logs[0])

    def test_작업_공간은_1MB_를_넘는_대화도_앞선_차례를_지키며_잇는다(self):
        # 지시문이 128KB 를 넘어도 Claude 가 돌아야 한다
        old_turns = [{"run": run, "at": "2026-01-01T00:00:00Z", "prompt": f"앞선 부탁 {run}" + "가" * 900, "state": "done",
                      "reply": f"앞선 답 {run}" + "나" * 4000, "activity": "", "commits": []} for run in range(1, 11)]
        thread = {"workspace": "web", "branch": "ws/web", "folder": "", "title": "큰 대화", "turns": old_turns}
        (self.sim / "large-thread.json").write_text(json.dumps(thread, ensure_ascii=False))
        run = self.workspace(CLAUDE_SAYS="새 답")

        saves = [call for call in run.calls if call.startswith("PUT contents/threads/web/t1.json")]
        body = json.loads(saves[-1].split(" ", 2)[2])
        saved = json.loads(base64.b64decode(body["content"]))
        self.assertEqual(body["sha"], "big")
        self.assertEqual(saved["turns"][:-1], old_turns)
        self.assertEqual((saved["turns"][-1]["prompt"], saved["turns"][-1]["reply"]), ("버튼 색 바꿔", "새 답"))
        self.assertIn("앞선 답 10", "\n".join(run.claude_calls))
        self.assertEqual(run.status, 0)

    def test_이슈_초안_대화는_읽기만_하고_기록만_남긴다(self):
        run = self.workspace(CLAUDE_MODE="issue-draft", CLAUDE_WORKSPACE="_issue-draft", CLAUDE_BRANCH="claude-draft/t1",
                             CLAUDE_WRITES="src/a.ts", CLAUDE_SAYS="<issue>\n# 제목\n## 완료 기준\n- [ ] 된다\n</issue>")

        self.assertEqual(run.status, 0)
        self.assertNotIn("claude-draft/t1", run.remote_files)
        calls = "\n".join(run.claude_calls)
        self.assertIn("--allowedTools Read,Glob,Grep", calls)
        self.assertIn("Edit,Write", calls)
        self.assertNotIn("git commit", calls)
        saves = [call for call in run.calls if call.startswith("PUT contents/threads/_issue-draft/t1.json")]
        self.assertEqual(len(saves), 2)

    def test_스킬_설정이_없어도_마크다운_스타일은_늘_붙는다(self):
        run = self.workspace(CLAUDE_MODE="issue-draft", CLAUDE_WORKSPACE="_issue-draft", CLAUDE_BRANCH="claude-draft/t1")

        self.assertIn("--append-system-prompt-file /tmp/agent-skills.md", "\n".join(run.claude_calls))
        self.assertIn("name: markdown-style", Path("/tmp/agent-skills.md").read_text())

    def test_설정한_마크다운_스타일은_로컬이_이기고_두_번_붙지_않는다(self):
        run = self.work_on_issue(settings='CLAUDE_WORK_SKILLS: "markdown-style"\n',
                                 files={".claude/skills/markdown-style/SKILL.md": "로컬 마크다운 규칙"}, CLAUDE_WRITES="src/a.ts")

        self.assertEqual(run.status, 0)
        self.assertEqual(Path("/tmp/agent-skills.md").read_text().count("로컬 마크다운 규칙"), 1)
        self.assertNotIn("name: markdown-style", Path("/tmp/agent-skills.md").read_text())

    def test_엔진의_마크다운_스타일은_템플릿_사본과_같다(self):
        engine = Path(__file__).resolve().parents[1]
        self.assertEqual((engine / "shared/skills/markdown-style/SKILL.md").read_text(),
                         (engine / "template/.claude/skills/markdown-style/SKILL.md").read_text())

    def test_작업_공간이_설정_파일을_고치면_올리지_않는다(self):
        run = self.workspace(CLAUDE_WRITES=".github/claude.yml")

        self.assertEqual(run.status, 1)
        self.assertNotIn("ws/web", run.remote_files)

    def test_서브_에이전트와_모델_설정을_Claude_에_넘긴다(self):
        run = self.workspace(settings='CLAUDE_SUBAGENTS: "on"\nCLAUDE_MODEL: "opus"\n')

        calls = "\n".join(run.claude_calls)
        self.assertIn("--model opus", calls)
        self.assertNotIn("--disallowedTools Agent", calls)

    def test_요청에서_고른_모델과_노력과_스킬이_설정을_이긴다(self):
        prompt = "/review 버튼을 봐 줘\n\n<!-- claude-options model=sonnet effort=high skills=review -->"
        files = {".claude/skills/review/SKILL.md": "리뷰 스킬 글"}
        run = self.workspace(settings='CLAUDE_MODEL: "opus"\n', files=files, CLAUDE_PROMPT=prompt)

        calls = "\n".join(run.claude_calls)
        self.assertIn("--model sonnet --effort high", calls)
        self.assertNotIn("--model opus", calls)
        self.assertIn("리뷰 스킬 글", Path("/tmp/agent-skills.md").read_text())
        self.assertIn("/review 버튼을 봐 줘", calls)
        self.assertNotIn("claude-options", calls)

    def test_요청에서_고른_값이_이상하면_설정대로_돈다(self):
        prompt = "고쳐\n\n<!-- claude-options model=$(id) effort=--resume skills=../../etc -->"
        run = self.workspace(settings='CLAUDE_MODEL: "opus"\n', CLAUDE_PROMPT=prompt)

        calls = "\n".join(run.claude_calls)
        self.assertIn("--model opus", calls)
        self.assertNotIn("--effort", calls)
        self.assertNotIn("--resume", calls)

    def test_다시_고칠_때는_보고에_든_고른_것을_따르지_않는다(self):
        run = self.run_role("work", "--pr", "7", "--branch", "feat", "--node", "fix", "--prompt",
                            "보고\n\n<!-- claude-options model=haiku -->", settings='CLAUDE_MODEL: "opus"\n')

        calls = "\n".join(run.claude_calls)
        self.assertIn("--model opus", calls)
        self.assertNotIn("--model haiku", calls)

    def test_브랜치에_없는_스킬을_부르면_답에_알리게_한다(self):
        run = self.workspace(CLAUDE_PROMPT="/gone 해 줘\n\n<!-- claude-options model=default skills=gone -->")

        self.assertIn("스킬 `gone` 는 이 브랜치에 없어", "\n".join(run.claude_calls))

    def test_글_가운데에_든_고른_것은_읽지_않는다(self):
        run = self.workspace(CLAUDE_PROMPT="고쳐\n<!-- claude-options model=haiku -->\n끝")

        self.assertNotIn("--model", "\n".join(run.claude_calls))

    def test_설정한_테스트_명령은_일꾼이_묻지_않고_돌린다(self):
        run = self.work_on_issue(settings='CLAUDE_TEST_COMMAND: "npm test"\n', CLAUDE_WRITES="src/a.ts")

        self.assertIn("Bash(npm test:*)", "\n".join(run.claude_calls))

    def test_따옴표_없는_on_도_적힌_그대로_읽는다(self):
        run = self.workspace(settings="CLAUDE_SUBAGENTS: on\n")

        self.assertNotIn("--disallowedTools Agent", "\n".join(run.claude_calls))

    def eval_skill(self, **env):
        files = {".claude/skills/code-reviewer/SKILL.md": "---\nname: code-reviewer\n---\n",
                 ".claude/evals/code-reviewer/detect-comment/prompt.md": "---\ndescription: 주석을 짚는가\n---\n리뷰해 줘\n"}
        return self.run_role("eval", files=files, EVAL_OUT=str(self.sim / "eval"), **env)

    def test_Eval_은_기준_결과보다_떨어지면_막고_PR_에_남긴다(self):
        baseline = self.sim / "baseline.json"
        baseline.write_text(json.dumps({"skill": "code-reviewer", "model": "sonnet", "judgeModel": "haiku", "runs": 3,
                                        "overall": 1, "criteria": {"detect": 1, "fp": 1}, "cases": []}))
        run = self.eval_skill(EVAL_PASS="0", EVAL_BASELINE=str(baseline), CLAUDE_PR_NUMBER="7")

        self.assertEqual(run.status, 1)
        comments = [call for call in run.calls if call.startswith("POST issues/7/comments")]
        self.assertEqual(len(comments), 1)
        self.assertIn("막음", comments[0])
        self.assertIn("--model sonnet --judge-model haiku --runs 3", run.claude_calls[0])

    def test_Eval_은_공유_스킬_저장소에만_있는_스킬도_평가한다(self):
        self.skills_repo({"skills/review/code-reviewer/SKILL.md": "---\nname: code-reviewer\n---\n공유"})
        files = {".claude/evals/code-reviewer/detect-comment/prompt.md": "리뷰해 줘\n"}
        run = self.run_role("eval", files=files, settings='CLAUDE_SKILLS_REPO: "team/skills"\n',
                            EVAL_OUT=str(self.sim / "eval"))

        self.assertEqual(run.status, 0)
        self.assertIn("공유", (self.sim / "eval/plugin/skills/code-reviewer/SKILL.md").read_text())

    def test_Eval_은_공유_스킬_저장소의_사례를_쓰고_로컬_사례가_먼저다(self):
        shared = {"skills/review/code-reviewer/SKILL.md": "---\nname: code-reviewer\n---\n",
                  "skills/review/minimal-tests/SKILL.md": "---\nname: minimal-tests\n---\n",
                  "skills/other/unused/SKILL.md": "---\nname: unused\n---\n",
                  "evals/code-reviewer/shared-case/prompt.md": "공유 사례\n",
                  "evals/minimal-tests/shared-case/prompt.md": "공유 사례\n",
                  "evals/unused/shared-case/prompt.md": "잇지 않은 스킬\n"}
        self.skills_repo(shared)
        files = {".claude/evals/minimal-tests/local-case/prompt.md": "로컬 사례\n"}
        settings = 'CLAUDE_SKILLS_REPO: "team/skills"\nCLAUDE_SKILLS_GROUPS: "review"\n'

        listed = self.run_role("eval", "--list", files=files, settings=settings)
        self.assertEqual(listed.stdout.split(), ["code-reviewer", "minimal-tests"])

        self.setUp()
        self.skills_repo(shared)
        run = self.run_role("eval", files=files, settings=settings, EVAL_OUT=str(self.sim / "eval"),
                            CLAUDE_EVAL_SKILL="code-reviewer")
        self.assertEqual(run.status, 0)
        self.assertTrue((self.sim / "eval/plugin/evals/shared-case/prompt.md").exists())

        self.setUp()
        self.skills_repo(shared)
        run = self.run_role("eval", files=files, settings=settings, EVAL_OUT=str(self.sim / "eval"),
                            CLAUDE_EVAL_SKILL="minimal-tests")
        self.assertEqual(run.status, 0)
        self.assertEqual(sorted(p.name for p in (self.sim / "eval/plugin/evals").iterdir()), ["local-case"])

    def test_Eval_은_기본_브랜치_결과를_기록_브랜치에_쌓는다(self):
        run = self.eval_skill(CLAUDE_EVAL_SAVE="true")

        self.assertEqual(run.status, 0)
        saved = run.remote_files["claude-eval"]
        self.assertIn("results/code-reviewer/latest.json", saved)
        self.assertIn("results/code-reviewer/history.json", saved)
        self.assertIn("results/code-reviewer/failures.md", saved)
        self.assertNotIn("README.md", saved)
        self.assertNotIn("results/code-reviewer/pr/7.json", saved)

    def test_Eval_은_PR_결과를_기록_브랜치의_pr_폴더에_따로_남긴다(self):
        run = self.eval_skill(EVAL_PASS="0", CLAUDE_PR_NUMBER="7")

        self.assertEqual(run.status, 0)
        saved = run.remote_files["claude-eval"]
        self.assertIn("results/code-reviewer/pr/7.json", saved)
        self.assertNotIn("results/code-reviewer/latest.json", saved)
        summary = json.loads(subprocess.run(
            ["git", "-C", str(self.sim / "origin.git"), "show", "claude-eval:results/code-reviewer/pr/7.json"],
            capture_output=True, text=True, check=True).stdout)
        self.assertEqual(summary["pr"], 7)
        self.assertEqual(summary["judgeRepro"], 0)
        self.assertEqual(summary["latencyP50"], 25)
        self.assertEqual(summary["allGatesPass"], 0)
        case = summary["cases"][0]
        self.assertEqual(case["description"], "주석을 짚는가")
        self.assertEqual(case["output"], "## 판정: 통과")
        self.assertEqual([(cell["name"], cell["type"], cell["passRate"]) for cell in case["graders"]],
                         [("detect-comment", "llm", 0), ("evidence-location", "regex", 1), ("fp-no-findings", "llm", 0)])

    def notify_failure(self, role, **env):
        (self.sim / "calls").touch()
        Path("/tmp/pr-was-told").unlink(missing_ok=True)
        full_env = {**os.environ, "SIM": str(self.sim), "PATH": f"{FAKES}:{os.environ['PATH']}",
                    "GITHUB_API_URL": "http://x", "GITHUB_REPOSITORY": "o/r", "GITHUB_TOKEN": "t", **env}
        subprocess.run([str(ENGINE / "shared/notify-failure"), role], env=full_env, check=True, capture_output=True)
        return (self.sim / "calls").read_text().splitlines()

    def test_일꾼_실패_알림은_이슈의_작업_중_라벨을_뗀다(self):
        calls = self.notify_failure("work", CLAUDE_CONTEXT_TYPE="issue", CLAUDE_CONTEXT_NUMBER="5")

        self.assertIn("DELETE issues/5/labels/claude-working ", calls)
        comment = next(call for call in calls if call.startswith("POST issues/5/comments"))
        self.assertIn("작업이 끝까지 가지 못했어요", comment)
        self.assertIn("이 이슈에 「다시 해 주세요」라고 코멘트를 남겨 주세요.", comment)
        self.assertFalse(any(call.startswith("POST issues/5/labels") for call in calls))

    def test_리뷰어_실패_알림은_PR_에_남기고_멈춤_라벨을_붙인다(self):
        calls = self.notify_failure("review", CLAUDE_PR_NUMBER="17")

        comment = next(call for call in calls if call.startswith("POST issues/17/comments"))
        self.assertIn("리뷰가 끝까지 가지 못했어요", comment)
        self.assertTrue(any(call.startswith("POST issues/17/labels") and "claude-halted" in call for call in calls))

    def test_failure_notice_also_runs_on_cancel(self):
        """대시보드에서 취소해도 claude-working 라벨을 떼도록 실패 알림이 취소에도 돌아요."""
        for workflow in ("work", "test", "review"):
            steps = yaml.safe_load((ENGINE / f".github/workflows/{workflow}.yml").read_text())["jobs"][workflow]["steps"]
            notice = next(step for step in steps if step.get("name") == "실패 알림")
            self.assertEqual(notice["if"], "failure() || cancelled()", workflow)
            self.assertTrue(notice["run"].startswith(f"/tmp/engine/shared/notify-failure {workflow} "), workflow)

    def test_역할_실행_로그를_비밀_값을_가려_claude_logs_브랜치에_남긴다(self):
        secret = "oauth-secret-value-1234"
        github_token = "ghp_" + "a" * 36
        run = self.work_on_issue(CLAUDE_WRITES="src/a.ts")
        role_log = self.sim / "role.log"
        role_log.write_text(run.stdout + f"토큰 {secret} 과 {github_token}\n")
        jsonl = self.sim / "claude-log.jsonl"
        jsonl.write_text(json.dumps({"type": "assistant", "text": secret}) + "\n")
        (self.sim / "calls").write_text("")
        full_env = {**os.environ, "SIM": str(self.sim), "PATH": f"{FAKES}:{os.environ['PATH']}",
                    "GITHUB_API_URL": "http://x", "GITHUB_REPOSITORY": "o/r", "GITHUB_TOKEN": "t",
                    "GITHUB_RUN_ID": "123", "GITHUB_RUN_ATTEMPT": "2", "CLAUDE_JOB_STATUS": "success",
                    "CLAUDE_CONTEXT_TYPE": "issue", "CLAUDE_CONTEXT_NUMBER": "5", "CLAUDE_CODE_OAUTH_TOKEN": secret,
                    "ROLE_LOG": str(role_log), "CLAUDE_LOG_JSONL": str(jsonl),
                    "ROLE_STARTED_FILE": str(self.sim / "none")}
        done = subprocess.run([str(ENGINE / "shared/save-run-log"), "work"], env=full_env,
                              capture_output=True, text=True, timeout=60)

        self.assertEqual(done.returncode, 0, done.stderr)
        puts = {}
        for call in (self.sim / "calls").read_text().splitlines():
            method, path, body = call.split(" ", 2)
            if method == "PUT":
                body = json.loads(body)
                self.assertEqual(body["branch"], "claude-logs")
                puts[path] = base64.b64decode(body["content"]).decode()
        self.assertEqual(sorted(puts), ["contents/logs/work/123-2.jsonl", "contents/logs/work/123-2.log"])
        log = puts["contents/logs/work/123-2.log"]
        # 역할이 마지막에 찍은 「한 일: 」 줄은 머리말 맨 끝의 did= 칸에 실린다
        self.assertRegex(log.splitlines()[0], r"^# claude-log role=work run=123 attempt=2 target=issue#5 issue=5 status=success "
                                              r"started=\S+Z finished=\S+Z did=파일 1개를 고쳐 커밋 1개를 만들었어요\. PR #\d+ 을 열었어요\.$")
        self.assertIn("토큰 *** 과 ***", log)
        self.assertNotIn(secret, log + puts["contents/logs/work/123-2.jsonl"])
        self.assertNotIn(github_token, log)

    def test_실행_로그_머리말에_기반_이슈_번호를_싣는다(self):
        """PR 로 도는 테스터와 리뷰어는 PR 의 head 브랜치(claude/issue-N)에서 이슈 번호를 읽어요."""
        def header(**extra):
            (self.sim / "calls").write_text("")
            env = {**os.environ, "SIM": str(self.sim), "PATH": f"{FAKES}:{os.environ['PATH']}",
                   "GITHUB_API_URL": "http://x", "GITHUB_REPOSITORY": "o/r", "GITHUB_TOKEN": "t",
                   "GITHUB_RUN_ID": "7", "ROLE_LOG": str(self.sim / "no-role.log"),
                   "CLAUDE_LOG_JSONL": str(self.sim / "no.jsonl"), "ROLE_STARTED_FILE": str(self.sim / "none"), **extra}
            done = subprocess.run([str(ENGINE / "shared/save-run-log"), "review"], env=env,
                                  capture_output=True, text=True, timeout=60)
            self.assertEqual(done.returncode, 0, done.stderr)
            put = next(call for call in (self.sim / "calls").read_text().splitlines() if call.startswith("PUT "))
            return base64.b64decode(json.loads(put.split(" ", 2)[2])["content"]).decode().splitlines()[0]

        self.assertIn(" target=pr#18 issue=5 status=", header(CLAUDE_PR_NUMBER="18"))
        # 일꾼 브랜치가 아니거나 PR 을 못 읽으면 칸을 빼고 로그는 그대로 남긴다
        for ref in ("feat/claude/issue-5", "claude/issue-5abc", "claude/issue-5/extra", "claude/issue-0", "claude/issue-007",
                    "claude/issue-99999999999999999999999"):
            self.assertIn(" target=pr#18 status=", header(CLAUDE_PR_NUMBER="18", PR_HEAD_REF=ref), ref)
        # 포크의 브랜치 이름은 남이 정한다
        self.assertIn(" target=pr#18 status=", header(CLAUDE_PR_NUMBER="18", PR_HEAD_REPO="stranger/r"))
        for body in ("{", '{"title": "t"}', '{"head": {"ref": "claude/issue-5", "repo": null}}'):
            self.assertIn(" target=pr#18 status=", header(CLAUDE_PR_NUMBER="18", PR_BODY=body), body)
        self.assertIn(" target=pr#99 status=", header(CLAUDE_PR_NUMBER="99"))
        # 번호가 숫자가 아니면 PR 을 읽지 않는다
        self.assertIn(" target=pr#18 x status=", header(CLAUDE_PR_NUMBER="18 x"))
        self.assertNotIn("GET pulls/", (self.sim / "calls").read_text())
        self.assertIn(" target=issue#0 status=", header(CLAUDE_CONTEXT_NUMBER="0"))
        self.assertIn(" target=- status=", header())
        # 역할이 한 일을 찍지 않았으면 did= 칸을 뺀다
        self.assertRegex(header(), r" finished=\S+Z$")

    def test_5MB_를_넘는_로그는_잘린_첫_줄을_버리고_메모는_log_에만_적는다(self):
        secret = "cut-secret-value-1234"
        role_log = self.sim / "role.log"
        # 뒤 5MB 가 비밀 값 가운데(뒤 10자 "value-1234")에서 시작하게 맞춘다
        role_log.write_bytes(f"x{secret}\n".encode() + b"y\n" * ((5 * 1024 * 1024 - 16) // 2) + "끝!\n".encode())
        jsonl = self.sim / "claude-log.jsonl"
        line = json.dumps({"type": "assistant", "text": "z" * 1000}) + "\n"
        jsonl.write_text(line * (5 * 1024 * 1024 // len(line) + 10))
        (self.sim / "calls").write_text("")
        env = {**os.environ, "SIM": str(self.sim), "PATH": f"{FAKES}:{os.environ['PATH']}",
               "GITHUB_API_URL": "http://x", "GITHUB_REPOSITORY": "o/r", "GITHUB_TOKEN": "t",
               "GITHUB_RUN_ID": "9", "ROLE_LOG": str(role_log), "CLAUDE_LOG_JSONL": str(jsonl),
               "ROLE_STARTED_FILE": str(self.sim / "none")}
        done = subprocess.run([str(ENGINE / "shared/save-run-log"), "test"], env=env,
                              capture_output=True, text=True, timeout=60)

        self.assertEqual(done.returncode, 0, done.stderr)
        puts = {}
        for call in (self.sim / "calls").read_text().splitlines():
            method, path, body = call.split(" ", 2)
            if method == "PUT":
                puts[path] = base64.b64decode(json.loads(body)["content"]).decode()
        log, claude = puts["contents/logs/test/9-1.log"], puts["contents/logs/test/9-1.jsonl"]
        self.assertIn("5MB 제한으로 잘랐어요", log.splitlines()[1])
        self.assertIn("Claude 기록(.jsonl)", log.splitlines()[2])
        self.assertTrue(log.splitlines()[3].startswith("y"))
        self.assertTrue(log.endswith("끝!\n"))
        self.assertNotIn("value-1234", log)
        for row in claude.splitlines():
            json.loads(row)

    def test_모든_역할_워크플로는_출력을_모으고_끝에_로그를_남긴다(self):
        for role in ("dispatch", "watch", "cleanup", "work", "test", "review", "eval", "workspace"):
            steps = yaml.safe_load((ENGINE / f".github/workflows/{role}.yml").read_text())["jobs"][role]["steps"]
            self.assertTrue(any("| tee -a /tmp/role.log" in step.get("run", "") and "set -o pipefail" in step["run"]
                                for step in steps), role)
            last = steps[-1]
            self.assertEqual((last["name"], last["if"]), ("로그 남기기", "always()"), role)
            self.assertTrue(last["run"].startswith(f"/tmp/engine/shared/save-run-log {role} "), role)
            self.assertEqual((last["timeout-minutes"], last["continue-on-error"]), (2, True), role)


if __name__ == "__main__":
    unittest.main()
