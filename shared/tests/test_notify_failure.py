import subprocess
import sys
import unittest
from pathlib import Path

import yaml

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "tests"))

from role_case import ENGINE, RoleCase


class NotifyFailureTest(RoleCase):
    def notify_failure(self, role, **env):
        (self.sim / "calls").touch()
        Path("/tmp/pr-was-told").unlink(missing_ok=True)
        subprocess.run([str(ENGINE / "shared/notify-failure"), role], env=self.make_env(**env), check=True, capture_output=True)
        return (self.sim / "calls").read_text().splitlines()

    def test_일꾼_실패_알림은_이슈의_작업_중_라벨을_뗀다(self):
        calls = self.notify_failure("work", CLAUDE_CONTEXT_TYPE="issue", CLAUDE_CONTEXT_NUMBER="5")

        self.assertIn("DELETE issues/5/labels/claude-working ", calls)
        comment = next(call for call in calls if call.startswith("POST issues/5/comments"))
        self.assertIn("작업이 끝까지 가지 못했어요", comment)
        self.assertIn("이 이슈에 「다시 해 주세요」라고 코멘트를 남겨 주세요.", comment)
        self.assertFalse(any(call.startswith("POST issues/5/labels") for call in calls))

    def test_새_요청을_하던_일꾼이_끊기면_열린_PR_도_멈춘다(self):
        calls = self.notify_failure("work", CLAUDE_CONTEXT_TYPE="issue", CLAUDE_CONTEXT_NUMBER="5",
                                    CLAUDE_BRANCH="claude/issue-5", OPEN_PR="17")

        self.assertTrue(any(call.startswith("POST issues/17/labels") and "claude-halted" in call for call in calls))

    def test_리뷰어_실패_알림은_PR_에_남기고_멈춤_라벨을_붙인다(self):
        calls = self.notify_failure("review", CLAUDE_PR_NUMBER="17")

        comment = next(call for call in calls if call.startswith("POST issues/17/comments"))
        self.assertIn("리뷰가 끝까지 가지 못했어요", comment)
        self.assertTrue(any(call.startswith("POST issues/17/labels") and "claude-halted" in call for call in calls))

    def test_failure_notice_also_runs_on_cancel(self):
        for workflow in ("work", "test", "review"):
            steps = yaml.safe_load((ENGINE / f".github/workflows/{workflow}.yml").read_text())["jobs"][workflow]["steps"]
            notice = next(step for step in steps if step.get("name") == "실패 알림")
            self.assertEqual(notice["if"], "failure() || cancelled()", workflow)
            self.assertEqual(notice["run"], f"/tmp/engine/shared/notify-failure {workflow}")


if __name__ == "__main__":
    unittest.main()
