import json
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "shared/tests"))

from role_case import BOT, FAKES, HAS_TYPESCRIPT, REVIEW_COMMENT, TESTER_SETTINGS, TS_CHANGE, TS_FILES, RoleCase


class ReviewTest(RoleCase):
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
        path = self.replace_command("timeout", "#!/bin/bash\ncat > /dev/null\necho '영향 범위 계산 오류: 부서짐' >&2\necho 'Node.js v22' >&2\nexit 1\n")
        run = self.run_role("review", "--pr", "17", has_tester=False, files=TS_FILES, feat_files=TS_CHANGE,
                            CLAUDE_SAYS="VERDICT: APPROVED", PATH=path)

        self.assertIn("실패(종료 코드 0 1): 영향 범위 계산 오류: 부서짐 — 작업은 계속", run.stdout)
        self.assertTrue(run.labeled("claude-ci"))

    def test_영향_범위_계산이_실패해도_리뷰어가_판정_코멘트를_올린다(self):
        path = self.replace_command("timeout", "#!/bin/bash\ncat > /dev/null\nexit 124\n")
        run = self.run_role("review", "--pr", "17", has_tester=False, files=TS_FILES, feat_files=TS_CHANGE,
                            CLAUDE_SAYS="VERDICT: APPROVED", PATH=path)

        self.assertEqual(run.status, 0)
        self.assertIn("60초 안에 끝나지 않았어요", run.stdout)
        self.assertNotIn("영향 범위", run.claude_stdin + "\n".join(run.claude_calls))
        self.assertTrue(run.labeled("claude-ci"))

    def test_리뷰어는_종류의_규칙을_받고_테스트를_더하는_이슈면_테스트_코드도_본다(self):
        for kind, is_testing in (("테스트 추가", True), ("버그 수정", False)):
            with self.subTest(kind=kind):
                self.setUp()
                run = self.run_role("review", "--pr", "17", settings=TESTER_SETTINGS, CLAUDE_SAYS="VERDICT: APPROVED",
                                    PR_TEXT=f"## 명세\n\n제목\n\n## 종류\n\n{kind}")
                calls = "\n".join(run.claude_calls)
                self.assertIn(f"종류는 「{kind}」이고", calls)
                self.assertEqual("테스트 코드를 지적하지 않는다" in calls, not is_testing)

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

    def test_리뷰어_보고에_판정이_없으면_한_번_더_물어_그_판정을_쓴다(self):
        run = self.run_role("review", "--pr", "17", has_tester=False,
                            CLAUDE_SAYS="리뷰를 마쳤고 이제 정리해요.", CLAUDE_SAYS_AGAIN="VERDICT: APPROVED")

        again = [call for call in run.claude_calls if " --resume sim-session " in call]
        self.assertEqual(len(again), 1)
        self.assertIn("--disallowedTools Agent,Bash,Edit,Write,MultiEdit,NotebookEdit", again[0])
        self.assertIn("VERDICT: CHANGES_REQUESTED", again[0])
        self.assertTrue(run.labeled("claude-ci"))

    def test_리뷰가_통과하면_CI_확인으로_넘기고_머지하지_않는다(self):
        run = self.run_role("review", "--pr", "17", settings='CLAUDE_AUTO_MERGE: "on"\n',
                            CLAUDE_SAYS="VERDICT: APPROVED")

        self.assertEqual(run.status, 0)
        self.assertTrue(run.labeled("claude-ci"))
        self.assertEqual(run.started("claude-work.yml"), [])
        self.assertEqual([call for call in run.calls if call.startswith("PUT")], [])
        review = [call for call in run.calls if call.startswith("POST issues/17/comments") and "## 🔍" in call]
        self.assertIn("claude-review sha=", review[0])

    def test_리뷰_지적이_있으면_일꾼에게_재작업을_시킨다(self):
        run = self.run_role("review", "--pr", "17", CLAUDE_SAYS="VERDICT: CHANGES_REQUESTED")

        self.assertEqual(len(run.started("claude-work.yml")), 1)
        self.assertTrue(run.labeled("claude-fixing"))

    def approve_skill_change(self, workflow="claude-eval.yml", **options):
        return self.run_role("review", "--pr", "17", files={f".github/workflows/{workflow}": ""},
                             feat_files={".claude/skills/a/SKILL.md": "스킬\n"}, CLAUDE_SAYS="VERDICT: APPROVED", **options)

    def test_통과한_PR_이_스킬을_바꾸면_PR_브랜치에서_Eval_을_띄운다(self):
        run = self.approve_skill_change(PR_BRANCH="claude/issue-5")

        started = run.started("claude-eval.yml")
        self.assertEqual(len(started), 1)
        self.assertEqual(json.loads(started[0].split(" ", 2)[2]),
                         {"ref": "claude/issue-5", "inputs": {"pr_number": "17"}})

    def test_Eval_워크플로_이름을_바꾸면_그_이름으로_띄운다(self):
        run = self.approve_skill_change(workflow="my-eval.yml", PR_BRANCH="claude/issue-5",
                                        settings='CLAUDE_EVAL_WORKFLOW: "my-eval.yml"\n')

        self.assertEqual(len(run.started("my-eval.yml")), 1)

    def test_사람의_브랜치는_Eval_이_스스로_떠서_띄우지_않는다(self):
        self.assertEqual(self.approve_skill_change().started("claude-eval.yml"), [])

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
        # 첫 줄의 ⚠️ 와 첫 낱말은 대시보드가 읽는 표식이다
        stop = next(call for call in run.calls if call.startswith("POST issues/17/comments") and "⚠️ 리뷰" in call)
        self.assertLess(stop.index("멈췄어요"), stop.index("**왜**"))
        self.assertLess(stop.index("**왜**"), stop.index("**사람이 할 일**"))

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

    def test_앞선_회차를_세지_못하면_일꾼을_띄우지_않고_사람에게_넘긴다(self):
        path = self.replace_command("curl", f"""#!/bin/bash
case "$*" in
  *"--request GET"*issues/17/comments*) exit 22 ;;
esac
exec {FAKES}/curl "$@"
""")
        run = self.run_role("review", "--pr", "17", CLAUDE_SAYS="VERDICT: CHANGES_REQUESTED", PATH=path)

        self.assertEqual(run.started("claude-work.yml"), [])
        self.assertTrue(run.labeled("claude-halted"))


if __name__ == "__main__":
    unittest.main()
