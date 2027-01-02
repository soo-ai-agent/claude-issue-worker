import json
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "shared/tests"))

from role_case import BOT, HAS_TYPESCRIPT, TESTER_SETTINGS, TS_FILES, RoleCase, run_git


class WorkTest(RoleCase):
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

    def work_on(self, prompt, **options):
        return self.run_role("work", "--issue", "5", "--branch", "claude/issue-5", "--prompt", prompt, **options)

    def test_일꾼은_이슈의_종류와_분야에_맞는_규칙과_스킬만_받는다(self):
        settings = ("CLAUDE_ISSUE_KINDS: |\n  문서 정리: 문서만 고친다\n"
                    "CLAUDE_ISSUE_AREAS: |\n  백엔드: api-rules\n  데이터: sql-rules\n")
        skills = {f".claude/skills/{name}/SKILL.md": f"{name} 규칙" for name in ("api-rules", "sql-rules")}
        prompt = "제목\n\n### 종류\n\n문서 정리\n\n### 분야\n\n프론트엔드, 데이터\n\n### 목표\n\n고친다"
        run = self.work_on(prompt, settings=settings, files=skills, CLAUDE_WRITES="src/a.ts")

        self.assertIn("「문서 정리」다. 문서만 고친다", "\n".join(run.claude_calls))
        read_skills = Path("/tmp/agent-skills.md").read_text()
        self.assertIn("sql-rules 규칙", read_skills)
        self.assertNotIn("api-rules 규칙", read_skills)

    def test_종류가_없는_이슈는_예전처럼_일한다(self):
        run = self.work_on_issue(CLAUDE_WRITES="src/a.ts")

        self.assertEqual(run.status, 0)
        self.assertNotIn("이 일의 종류", "\n".join(run.claude_calls))

    def test_테스트를_더하는_이슈는_테스터가_있어도_일꾼이_테스트를_올린다(self):
        for kind, expected in (("테스트 추가", True), ("기능 추가", False)):
            with self.subTest(kind=kind):
                self.setUp()
                run = self.work_on(f"제목\n\n## 종류\n\n{kind}, 구조 개선\n\n## 이슈 대화\n\n## 종류\n\n버그 수정", settings=TESTER_SETTINGS, CLAUDE_WRITES="tests/a.py")

                self.assertEqual("tests/a.py" in run.remote_files.get("claude/issue-5", []), expected)
                self.assertEqual(len(run.started("claude-test.yml")), int(expected))
                self.assertEqual("테스트 코드는 쓰지도" in "\n".join(run.claude_calls), not expected)

    def test_다시_고칠_때는_PR_본문에_실린_이슈의_종류를_따른다(self):
        run = self.run_role("work", "--pr", "17", "--branch", "feat", "--node", "fix", "--prompt", "지적",
                            settings=TESTER_SETTINGS, CLAUDE_WRITES="tests/a.py", PR_TEXT="## 명세\n\n제목\n\n## 종류\n\n테스트 추가")

        self.assertIn("「테스트 추가」", "\n".join(run.claude_calls))
        self.assertIn("tests/a.py", run.remote_files["feat"])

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
                self.assertEqual("    node /tmp/agent-run/shared/impact.ts -- " in calls, expected)
                self.assertEqual("그 테스트를 실행해라" in calls, expected and not has_tester)
                self.assertIn("Bash(node /tmp/agent-run/shared/impact.ts:*)", calls)

    def test_일꾼은_한_일을_활동_코멘트에_올린다(self):
        run = self.work_on_issue(CLAUDE_WRITES="src/a.ts")

        updates = [call for call in run.calls if call.startswith("PATCH issues/comments/900 ")]
        self.assertIn("✅ 완료", updates[-1])

    def test_활동_코멘트에_대시보드가_실행과_짝지을_숨은_표시를_남긴다(self):
        run = self.work_on_issue(CLAUDE_WRITES="src/a.ts", GITHUB_RUN_ID="77")

        updates = [call for call in run.calls if call.startswith("PATCH issues/comments/900 ")]
        self.assertRegex(updates[-1], r"<!-- claude-run:77 lines:[1-9][0-9]* -->")

    def test_기준_브랜치를_적으면_그_브랜치에서_시작해_그_브랜치로_PR_을_연다(self):
        run = self.work_on_issue(settings='CLAUDE_BASE_BRANCH: "main"\n', CLAUDE_DEFAULT_BRANCH="feat",
                                 CLAUDE_WRITES="src/a.ts")

        self.assertNotIn("app.txt", run.remote_files["claude/issue-5"])
        self.assertEqual(len([call for call in run.calls if call.startswith("POST pulls ") and '"base":"main"' in call]), 1)

    def test_테스터가_없으면_일꾼이_리뷰어를_띄운다(self):
        run = self.work_on_issue(has_tester=False, CLAUDE_WRITES="src/a.ts")

        self.assertEqual(len(run.started("claude-review.yml")), 1)

    def test_일꾼은_도는_동안_이슈를_작업_중으로_표시한다(self):
        run = self.work_on_issue(CLAUDE_WRITES="src/a.ts")

        added = run.calls.index('POST issues/5/labels {"labels":["claude-working"]}')
        removed = next(index for index, call in enumerate(run.calls)
                       if call.startswith("DELETE issues/5/labels/claude-working"))
        self.assertLess(added, removed)

    def fix_pr(self, **options):
        return self.run_role("work", "--pr", "17", "--branch", "feat", "--node", "fix", "--prompt", "지적", **options)

    def test_재작업에서_바꾼_것이_없으면_멈추고_사람에게_알린다(self):
        run = self.fix_pr()

        self.assertEqual(run.status, 0)
        self.assertTrue(run.labeled("claude-halted"))
        self.assertTrue(any(call.startswith("POST issues/17/comments") and "⚠️ 일꾼이" in call for call in run.calls))
        self.assertEqual(run.started("claude-test.yml"), [])

    def test_한도로_쉬었다_다시_돈_재작업은_바꾼_것이_없어도_테스터에게_넘긴다(self):
        run = self.fix_pr(GITHUB_RUN_ATTEMPT="2", OPEN_PR="17")

        self.assertFalse(run.labeled("claude-halted"))
        self.assertEqual(len(run.started("claude-test.yml")), 1)

    def test_재작업에서_기준_브랜치를_들인_것만_있어도_테스터에게_넘긴다(self):
        path = self.replace_command("claude", "#!/bin/bash\ncat > /dev/null\necho '{\"type\":\"result\",\"result\":\"끝\"}'\n")
        self.move_base = True
        run = self.fix_pr(OPEN_PR="17", PATH=path)

        self.assertFalse(run.labeled("claude-halted"))
        self.assertEqual(len(run.started("claude-test.yml")), 1)
        self.assertIn("base.txt", run.remote_files["feat"])

    def make_repo(self, *args):
        super().make_repo(*args)
        if getattr(self, "move_base", False):
            run_git(self.repo, "checkout", "-q", "main")
            (self.repo / "base.txt").write_text("base\n")
            self.commit_and_push("base moved", "main")
            run_git(self.repo, "checkout", "-q", "feat")

    def answer_on_issue(self, **options):
        return self.run_role("work", "--issue", "5", "--branch", "feat", "--prompt", "질문", OPEN_PR="17", **options)

    def test_멈춘_PR_에_다시_해_달라고_하면_바꾼_것이_없어도_다시_확인받는다(self):
        run = self.answer_on_issue(OPEN_PR_LABEL="claude-halted")

        self.assertEqual(len(run.started("claude-test.yml")), 1)
        self.assertTrue(run.labeled("claude-testing"))

    def test_통과한_PR_에_질문만_하면_PR_의_단계를_바꾸지_않는다(self):
        run = self.answer_on_issue(OPEN_PR_LABEL="claude-passed")

        self.assertEqual(run.started("claude-test.yml"), [])
        self.assertFalse(any("issues/17/labels" in call for call in run.calls))

    def test_새_요청을_하다_멈추면_열린_PR_도_멈춰_그대로_병합되지_않게_한다(self):
        run = self.answer_on_issue(OPEN_PR_LABEL="claude-ci", CLAUDE_WRITES=".github/claude.yml")

        self.assertTrue(run.labeled("claude-halted"))

    def test_재작업에서_고치면_멈추지_않고_테스터를_띄운다(self):
        run = self.fix_pr(CLAUDE_WRITES="src/a.ts", OPEN_PR="17")

        self.assertFalse(run.labeled("claude-halted"))
        self.assertEqual(len(run.started("claude-test.yml")), 1)

    def test_재작업_지시에_앞선_CI_실패는_싣고_통과한_리뷰는_싣지_않는다(self):
        bodies = ["## 🔍 Claude 코드 리뷰 — ✅ 통과 (1/3)", "## 🛠 CI 실패 (1/2)\n\n첫 실패",
                  "## 🔍 Claude 코드 리뷰 — ✅ 통과 (2/3)", "## 🛠 CI 실패 (2/2)\n\n이번 실패"]
        run = self.fix_pr(comments=[{"user": BOT, "body": body} for body in bodies])

        self.assertIn("첫 실패", run.claude_stdin)
        self.assertNotIn("이번 실패", run.claude_stdin)
        self.assertNotIn("✅ 통과", run.claude_stdin)

    def test_일꾼이_설정_파일을_고치면_올리지_않는다(self):
        run = self.work_on_issue(settings=TESTER_SETTINGS, CLAUDE_WRITES="src/a.ts .github/claude.yml")

        self.assertEqual(run.status, 1)
        self.assertNotIn("claude/issue-5", run.remote_files)
        self.assertEqual(run.started("claude-test.yml"), [])

    def test_일꾼이_테스트_파일을_고치면_올리지_않는다(self):
        run = self.work_on_issue(settings=TESTER_SETTINGS, CLAUDE_WRITES="src/a.ts tests/a.py")

        self.assertEqual(run.status, 1)
        self.assertNotIn("claude/issue-5", run.remote_files)

    def test_이슈에서_다시_착수하면_열린_PR_의_본문을_새_명세로_고친다(self):
        run = self.run_role("work", "--issue", "5", "--branch", "claude/issue-5", "--prompt", "✏️ 코드 수정 요청\n구분선을 넣어 주세요",
                            has_tester=False, CLAUDE_WRITES="src/a.ts", CLAUDE_SAYS="고쳤어요", OPEN_PR="17")

        patches = [call for call in run.calls if call.startswith("PATCH pulls/17 ")]
        self.assertEqual(len(patches), 1)
        # 리뷰어와 테스터는 PR 본문에서 요청을 읽는다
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
        self.assertIn("## 바뀐 코드", result_comments[0])
        self.assertIn("<code>src/a.ts</code> +2 −0", result_comments[0])
        self.assertIn("커밋 1개, 파일 1개, +2 −0.", result_comments[0])
        self.assertIn("#### 1. 남은 변경 정리", result_comments[0])
        self.assertIn("커밋 하나의 코드 변경은 200줄", "\n".join(run.claude_calls))
        self.assertIn("+changed", result_comments[0])
        self.assertFalse(any("바뀐 코드" in call for call in run.calls if call.startswith("POST pulls")))

    def get_result_comments(self, run):
        return [json.loads(call.split(" ", 2)[2])["body"] for call in run.calls
                if call.startswith("POST issues/5/comments") and "실행 결과" in call]

    def test_바뀐_코드에_든_비밀_값은_가려서_올린다(self):
        secret = "ghp_abcdefghijklmnopqrstuvwxyz0123456789"
        run = self.work_on_issue(has_tester=False, files={"src/a.ts": f"token {secret}\n"}, CLAUDE_WRITES="src/a.ts")

        [body] = self.get_result_comments(run)
        self.assertIn("+changed", body)
        self.assertIn(" token ***", body)
        self.assertNotIn(secret, body)

    def test_push_를_취소한_변경은_코멘트에_싣지_않는다(self):
        run = self.work_on_issue(settings=TESTER_SETTINGS, CLAUDE_WRITES="src/a.ts .github/claude.yml", CLAUDE_SAYS="보고")

        self.assertNotIn("claude/issue-5", run.remote_files)
        [body] = self.get_result_comments(run)
        self.assertIn("보고", body)
        self.assertNotIn("바뀐 코드", body)

    def test_바뀐_코드를_뽑지_못해도_보고는_올린다(self):
        run = self.work_on_issue(has_tester=False, CLAUDE_WRITES="src/a.ts", CLAUDE_SAYS="보고", BREAK_DIFF_REPORT="1")

        [body] = self.get_result_comments(run)
        self.assertIn("보고", body)
        self.assertNotIn("바뀐 코드", body)

    def test_바뀐_코드까지_실어_코멘트가_거절되면_보고만_다시_올린다(self):
        run = self.work_on_issue(has_tester=False, CLAUDE_WRITES="src/a.ts", CLAUDE_SAYS="a" * 65400, REPORT_MAX_LENGTH="65450")

        rejected, posted = self.get_result_comments(run)
        self.assertIn("바뀐 코드", rejected)
        self.assertNotIn("바뀐 코드", posted)
        self.assertLessEqual(len(posted), 65536)

    def test_다시_고칠_때는_보고에_든_고른_것을_따르지_않는다(self):
        run = self.run_role("work", "--pr", "7", "--branch", "feat", "--node", "fix", "--prompt",
                            "보고\n\n<!-- claude-options model=haiku -->", settings='CLAUDE_MODEL: "opus"\n')

        calls = "\n".join(run.claude_calls)
        self.assertIn("--model opus", calls)
        self.assertNotIn("--model haiku", calls)

    def test_설정한_테스트_명령은_일꾼이_묻지_않고_돌린다(self):
        run = self.work_on_issue(settings='CLAUDE_TEST_COMMAND: "npm test"\n', CLAUDE_WRITES="src/a.ts")

        self.assertIn("Bash(npm test:*)", "\n".join(run.claude_calls))

    def test_push_가_끝내_거절되면_이슈에_알리고_테스터를_띄우지_않는다(self):
        # 도는 동안 올라간 커밋을 Claude 가 amend 하면 pull --rebase 가 충돌한다
        path = self.replace_command("claude", """#!/bin/bash
cat > /dev/null
case "$*" in
  *acceptEdits*)
    echo one > a.txt && git add a.txt && git commit -qm one && git push -q origin HEAD:refs/heads/claude/issue-5
    echo two > a.txt && git commit -qa --amend -m two ;;
esac
echo '{"type":"result","result":"끝"}'
""")
        run = self.work_on_issue(settings=TESTER_SETTINGS, OPEN_PR="17", PATH=path)

        self.assertEqual(run.status, 1)
        self.assertEqual(run.started("claude-test.yml"), [])
        self.assertTrue(any(call.startswith("POST issues/5/comments") and "⚠️ 일꾼" in call for call in run.calls))
        self.assertEqual(run_git(self.repo, "log", "-1", "--format=%s"), "two")

    def test_이름만_봐서는_비밀인지_모르는_MCP_값도_바뀐_코드에서_가린다(self):
        run = self.work_on_issue(has_tester=False, files={"src/a.ts": "postgres://u:pw123456@host/db\n"},
                                 CLAUDE_WRITES="src/a.ts", CLAUDE_MCP_ENV="DB_URL=postgres://u:pw123456@host/db")

        [body] = self.get_result_comments(run)
        self.assertIn("+changed", body)
        self.assertNotIn("pw123456", body)

    def test_일꾼이_한글_이름의_테스트_파일을_고쳐도_올리지_않는다(self):
        run = self.work_on_issue(settings=TESTER_SETTINGS, CLAUDE_WRITES="tests/장바구니.py")

        self.assertEqual(run.status, 1)
        self.assertNotIn("claude/issue-5", run.remote_files)


if __name__ == "__main__":
    unittest.main()
