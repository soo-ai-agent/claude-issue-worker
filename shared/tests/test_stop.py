import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "tests"))

from role_case import REVIEW_COMMENT, TESTER_SETTINGS, RoleCase


class StopTest(RoleCase):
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

    def read_why(self, run):
        stop = next(call for call in run.calls if call.startswith("POST issues/17/comments") and "**왜**" in call)
        return stop[stop.index("**왜**"):stop.index("**사람이 할 일**")]

    def test_멈춤_코멘트의_왜에는_역할이_적은_까닭을_그_자리에_적는다(self):
        reason = "화면 쪽 빌드는 실행 권한이 없어 돌리지 못했어요."
        run = self.run_role("test", "--pr", "17", settings=TESTER_SETTINGS,
                            CLAUDE_SAYS=f"VERDICT: BLOCKED\nREASON: {reason}\n\n## 완료 기준별 결과")

        self.assertTrue(run.labeled("claude-halted"))
        self.assertIn(reason, self.read_why(run))
        self.assertNotIn("바로 위", self.read_why(run))
        report = next(call for call in run.calls if call.startswith("POST issues/17/comments") and "## 🧪" in call)
        self.assertNotIn("REASON:", report)
        self.assertIn("완료 기준별 결과", report)

        self.setUp()
        run = self.run_role("review", "--pr", "17", comments=[REVIEW_COMMENT] * 3,
                            CLAUDE_SAYS="VERDICT: CHANGES_REQUESTED\nREASON: 음수 수량을 막지 않았어요.\n\n## 지적")
        self.assertIn("마지막 결과: 음수 수량을 막지 않았어요.", self.read_why(run))

    def read_ask(self, run):
        stop = next(call for call in run.calls if call.startswith("POST issues/17/comments") and "**사람이 할 일**" in call)
        return stop[stop.index("**사람이 할 일**"):]

    def test_멈춤_코멘트의_사람이_할_일에는_역할이_적은_부탁을_적는다(self):
        ask = "화면 쪽 빌드가 되는지 직접 돌려 보고, 되면 병합해 주세요."
        run = self.run_role("test", "--pr", "17", settings=TESTER_SETTINGS,
                            CLAUDE_SAYS=f"VERDICT: BLOCKED\nREASON: 못 돌렸어요.\nASK: {ask}\n\n## 완료 기준별 결과")
        self.assertIn(ask, self.read_ask(run))
        report = next(call for call in run.calls if call.startswith("POST issues/17/comments") and "## 🧪" in call)
        self.assertNotIn("ASK:", report)

        self.setUp()
        ask = "수량에 음수를 넣으면 오류를 낼지 0 으로 볼지 알려 주세요."
        run = self.run_role("review", "--pr", "17", comments=[REVIEW_COMMENT] * 3,
                            CLAUDE_SAYS=f"VERDICT: CHANGES_REQUESTED\nREASON: 음수.\nASK: {ask}\n\n## 지적")
        self.assertIn(ask, self.read_ask(run))

    def test_부탁_줄이_없거나_부탁이_아니면_정해_둔_문장을_쓴다(self):
        for said in ("VERDICT: BLOCKED\n\n보고", "VERDICT: BLOCKED\nASK: 표를 참고\n\n보고"):
            with self.subTest(said=said):
                self.setUp()
                run = self.run_role("test", "--pr", "17", settings=TESTER_SETTINGS, CLAUDE_SAYS=said)
                self.assertIn("직접 해 보고, 되면 이 PR 을 병합해 주세요.", self.read_ask(run))

    def test_까닭_줄이_없는_보고면_멈춤_코멘트는_예전_문장을_쓴다(self):
        run = self.run_role("test", "--pr", "17", settings=TESTER_SETTINGS, CLAUDE_SAYS="VERDICT: BLOCKED\n\n보고")
        self.assertIn("바로 위 테스트 결과에 있어요", self.read_why(run))

        self.setUp()
        run = self.run_role("review", "--pr", "17", comments=[REVIEW_COMMENT] * 3, CLAUDE_SAYS="VERDICT: CHANGES_REQUESTED")
        self.assertIn("남은 문제는 바로 위 결과에 있어요", self.read_why(run))

    def test_테스트_명령이_실패해_멈추면_왜에_명령과_종료_코드를_적는다(self):
        settings = 'CLAUDE_TEST_COMMAND: "false"\nCLAUDE_TEST_PATHS: "tests/*"\n'
        run = self.run_role("test", "--pr", "17", "--command-only", settings=settings)

        self.assertTrue(run.labeled("claude-halted"))
        self.assertIn("테스트 명령(false)이 통과하지 못했어요(종료 코드 1).", self.read_why(run))

    def test_옵션에_값이_없으면_끝없이_돌지_않고_멈춘다(self):
        for role in ("work", "test", "review"):
            with self.subTest(role=role):
                self.setUp()
                self.assertEqual(self.run_role(role, "--pr").status, 2)


if __name__ == "__main__":
    unittest.main()
