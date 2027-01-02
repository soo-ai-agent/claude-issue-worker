import json
import shutil
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "shared/tests"))

from role_case import HAS_TYPESCRIPT, REVIEW_COMMENT, TESTER_SETTINGS, TEST_FAILED_COMMENT, TS_CHANGE, TS_FILES, RoleCase, run_git


class TesterTest(RoleCase):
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
        run = self.run_role("test", "--pr", "17", "--command-only", settings=TESTER_SETTINGS, files=TS_FILES,
                            feat_files=TS_CHANGE)

        self.assertEqual(run.status, 0)
        self.assertEqual(run.claude_calls, [])
        impact = self.read_uploaded_impact()
        self.assertEqual(impact["sha"], run_git(self.repo, "rev-parse", "HEAD"))
        self.assertEqual(impact["total"], 1)

    def test_테스터는_프롬프트와_활동을_PR_에_올린다(self):
        run = self.run_role("test", "--pr", "17", settings=TESTER_SETTINGS,
                            CLAUDE_WRITES="tests/a.py", CLAUDE_SAYS="VERDICT: PASSED")

        self.assertEqual(len([call for call in run.calls if call.startswith("POST issues/17/comments") and "🧭" in call]), 1)
        self.assertIn("✅ 완료", [call for call in run.calls if call.startswith("PATCH issues/comments/900 ")][-1])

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
        self.assertNotIn("tests/pr-17/captures/a.txt", files)
        self.assertNotIn("app.txt", files)
        result = json.loads(run_git(self.origin, "show", "claude-tests:tests/pr-17/result.json"))
        self.assertEqual((result["run"], result["pr"], result["verdict"], result["captures"]),
                         (88, 17, "PASSED", ["m/home.png"]))
        test_comment = [call for call in run.calls if call.startswith("POST issues/17/comments") and "🧪" in call][-1]
        self.assertIn("<!-- claude-run:88 -->", test_comment)
        log = run_git(self.origin, "show", "claude-tests:tests/pr-17/command.log")
        self.assertIn("[]", log)
        self.assertNotIn("s3cr3t", log)

    def read_uploaded_impact(self):
        return json.loads(run_git(self.origin, "show", "claude-tests:tests/pr-17/impact.json"))

    @unittest.skipUnless(HAS_TYPESCRIPT, "typescript 가 없어요")
    def test_테스터는_Claude_가_돌기_전에_계산한_영향_범위를_올릴_때의_머리_커밋과_함께_기록_브랜치에_올린다(self):
        run = self.run_role("test", "--pr", "17", settings=TESTER_SETTINGS, files=TS_FILES, feat_files=TS_CHANGE,
                            CLAUDE_SAYS="VERDICT: PASSED", CLAUDE_WRITES="/tmp/impact.json tests/x.test.ts")

        self.assertEqual(run.status, 0)
        self.assertTrue(Path("/tmp/impact.json").read_text().endswith("changed\n"))
        head = run_git(self.origin, "rev-parse", "feat")
        self.assertEqual(run_git(self.origin, "rev-list", "--count", "main..feat"), "2")
        self.assertEqual(self.read_uploaded_impact(), {
            "version": 1, "sha": head, "changed": 2, "tracked": 1, "total": 1, "tests": 0,
            "hops": [{"hop": 1, "files": 1, "tests": 0, "total": 1}],
            "files": [{"path": "src/b.ts", "hop": 1, "test": False}],
            "coverage": "complete", "reasons": [], "unresolved": [], "unresolvedCount": 0,
        })

    @unittest.skipUnless(HAS_TYPESCRIPT, "typescript 가 없어요")
    def test_테스터는_저장소_전체의_import_표를_테스트를_쓴_뒤의_머리_커밋과_함께_기록_브랜치에_올린다(self):
        run = self.run_role("test", "--pr", "17", settings=TESTER_SETTINGS, files=TS_FILES, feat_files=TS_CHANGE,
                            CLAUDE_SAYS="VERDICT: PASSED", CLAUDE_WRITES="tests/x.test.ts")

        self.assertEqual(run.status, 0)
        graph = json.loads(run_git(self.origin, "show", "claude-tests:tests/pr-17/graph.json"))
        self.assertEqual(graph["sha"], run_git(self.origin, "rev-parse", "feat"))
        self.assertEqual(graph["files"], ["src/a.ts", "src/b.ts", "tests/x.test.ts"])
        self.assertEqual(graph["importers"], [[1], [], []])
        self.assertEqual(graph["tests"], [2])

    def test_JS_TS_저장소가_아니면_import_표를_올리지_않고_테스트_결과는_올린다(self):
        run = self.run_role("test", "--pr", "17", settings=TESTER_SETTINGS, CLAUDE_SAYS="VERDICT: PASSED")

        self.assertEqual(run.status, 0)
        names = run_git(self.origin, "ls-tree", "--name-only", "claude-tests:tests/pr-17/")
        self.assertIn("result.json", names)
        self.assertNotIn("graph.json", names)

    @unittest.skipUnless(HAS_TYPESCRIPT, "typescript 가 없어요")
    def test_영향_범위를_올리기_전에_비밀_값을_가린다(self):
        run = self.run_role("test", "--pr", "17", settings=TESTER_SETTINGS, files=TS_FILES, feat_files=TS_CHANGE,
                            CLAUDE_SAYS="VERDICT: PASSED", X_API_KEY="src/b.ts")

        self.assertEqual(run.status, 0)
        self.assertEqual(self.read_uploaded_impact()["files"], [{"path": "***", "hop": 1, "test": False}])

    @unittest.skipUnless(HAS_TYPESCRIPT, "typescript 가 없어요")
    def test_영향_범위를_못_써도_테스트_결과는_기록_브랜치에_올린다(self):
        path = self.replace_command("node", f"""#!/bin/bash
case "$1" in
  */scrub-secrets.ts) text="$(cat)"
    case "$text" in *unresolvedCount*) exit 1 ;; esac
    printf '%s\\n' "$text" | exec {shutil.which("node")} "$@" ;;
  *) exec {shutil.which("node")} "$@" ;;
esac
""")
        run = self.run_role("test", "--pr", "17", settings=TESTER_SETTINGS, files=TS_FILES, feat_files=TS_CHANGE,
                            CLAUDE_SAYS="VERDICT: PASSED", PATH=path)

        self.assertEqual(run.status, 0)
        self.assertIn("영향 범위를 대시보드에 올리지 못했어요", run.stdout)
        self.assertIn("tests/pr-17/result.json", run.remote_files["claude-tests"])
        self.assertNotIn("tests/pr-17/impact.json", run.remote_files["claude-tests"])

    def test_영향_범위를_계산하지_않았으면_기록_브랜치에_올리지_않는다(self):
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
        seed = self.sim / "seed"
        (seed / "tests/pr-3").mkdir(parents=True)
        (seed / "tests/pr-3/result.json").write_text("{}")
        (seed / "tests/pr-17").mkdir(parents=True)
        (seed / "tests/pr-17/old.png").write_text("old")
        run_git(seed, "init", "-q", "-b", "claude-tests")
        run_git(seed, "add", "-A")
        run_git(seed, "-c", "user.name=t", "-c", "user.email=t@t", "commit", "-qm", "seed")
        run_git(self.sim, "init", "-q", "--bare", "-b", "main", "origin.git")
        run_git(seed, "push", "-q", str(self.origin), "claude-tests")

        run = self.run_role("test", "--pr", "17", settings=TESTER_SETTINGS, CLAUDE_SAYS="VERDICT: PASSED")

        files = run.remote_files["claude-tests"]
        self.assertIn("tests/pr-3/result.json", files)
        self.assertIn("tests/pr-17/result.json", files)
        self.assertNotIn("tests/pr-17/old.png", files)
        self.assertEqual(run_git(self.origin, "rev-list", "--count", "claude-tests"), "1")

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
        self.assertEqual(len(run.started("claude-review.yml")), 1)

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
        comments = [call for call in run.calls if call.startswith("POST issues/17/comments")]
        self.assertTrue(any("첫 보고: 21개 통과" in call for call in comments))
        self.assertFalse(any("둘째 답" in call for call in comments))

    def test_Claude_가_대화를_만들기_전에_죽으면_다시_묻지_않는다(self):
        run = self.run_role("test", "--pr", "17", settings=TESTER_SETTINGS, CLAUDE_CRASH="1")

        self.assertEqual([call for call in run.claude_calls if " --resume " in call], [])
        self.assertTrue(run.labeled("claude-halted"))

    def test_판정이_있으면_다시_묻지_않는다(self):
        run = self.run_role("test", "--pr", "17", settings=TESTER_SETTINGS, CLAUDE_WRITES="tests/a.py", CLAUDE_SAYS="VERDICT: PASSED")

        self.assertEqual([call for call in run.claude_calls if " --resume sim-session " in call], [])

    def test_이어_붙인_검사_명령은_토막마다_묻지_않고_돌리게_한다(self):
        settings = 'CLAUDE_TEST_COMMAND: "true && mkdir -p out; echo a, b"\nCLAUDE_TEST_PATHS: "tests/*"\n'
        run = self.run_role("test", "--pr", "17", settings=settings, CLAUDE_SAYS="VERDICT: PASSED")

        calls = "\n".join(run.claude_calls)
        # Claude Code 는 이어 붙인 명령을 토막마다 따로 허락받는다
        self.assertIn(",Bash(true:*)", calls)
        self.assertIn(",Bash(mkdir -p out:*)", calls)
        # 쉼표가 든 토막은 allowedTools 의 항목을 깨뜨리므로 뺀다
        self.assertNotIn("Bash(echo a", calls)

        self.setUp()
        work = self.work_on_issue(settings=settings, CLAUDE_WRITES="src/a.ts")
        self.assertIn(",Bash(mkdir -p out:*)", "\n".join(work.claude_calls))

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

    def test_테스트_실패_회차는_리뷰_코멘트를_세지_않는다(self):
        settings = 'CLAUDE_TEST_COMMAND: "false"\nCLAUDE_TEST_PATHS: "tests/*"\n'
        run = self.run_role("test", "--pr", "17", settings=settings,
                            comments=[REVIEW_COMMENT] * 3 + [TEST_FAILED_COMMENT], CLAUDE_SAYS="VERDICT: PASSED")

        self.assertEqual(len(run.started("claude-work.yml")), 1)

    def test_테스트_로그에_아주_긴_줄이_있어도_결과_코멘트를_올린다(self):
        settings = 'CLAUDE_TEST_COMMAND: "printf %70000d 1"\nCLAUDE_TEST_PATHS: "tests/*"\n'
        run = self.run_role("test", "--pr", "17", "--command-only", settings=settings)

        comment = next(call for call in run.calls if call.startswith("POST issues/17/comments") and "## 🧪" in call)
        self.assertLess(len(comment), 65536)


if __name__ == "__main__":
    unittest.main()
