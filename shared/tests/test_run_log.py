import base64
import json
import subprocess
import sys
import unittest
from pathlib import Path

import yaml

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "tests"))

from role_case import ENGINE, RoleCase


class RunLogTest(RoleCase):
    def save_run_log(self, role, **env):
        (self.sim / "calls").write_text("")
        full_env = self.make_env(ROLE_STARTED_FILE=str(self.sim / "none"), **env)
        done = subprocess.run([str(ENGINE / "shared/save-run-log"), role], env=full_env,
                              capture_output=True, text=True, timeout=60)
        self.assertEqual(done.returncode, 0, done.stderr)

        saved = {}
        for call in (self.sim / "calls").read_text().splitlines():
            method, path, body = call.split(" ", 2)
            if method == "PUT":
                body = json.loads(body)
                self.assertEqual(body["branch"], "claude-logs")
                saved[path] = base64.b64decode(body["content"]).decode()
        return saved

    def test_역할_실행_로그를_비밀_값을_가려_claude_logs_브랜치에_남긴다(self):
        secret = "oauth-secret-value-1234"
        github_token = "ghp_" + "a" * 36
        run = self.work_on_issue(CLAUDE_WRITES="src/a.ts")
        role_log = self.sim / "role.log"
        role_log.write_text(run.stdout + f"토큰 {secret} 과 {github_token}\n")
        jsonl = self.sim / "claude-log.jsonl"
        jsonl.write_text(json.dumps({"type": "assistant", "text": secret}) + "\n")

        saved = self.save_run_log(
            "work", GITHUB_RUN_ID="123", GITHUB_RUN_ATTEMPT="2", CLAUDE_JOB_STATUS="success", CLAUDE_CONTEXT_TYPE="issue",
            CLAUDE_CONTEXT_NUMBER="5", CLAUDE_CODE_OAUTH_TOKEN=secret, ROLE_LOG=str(role_log), CLAUDE_LOG_JSONL=str(jsonl))

        self.assertEqual(sorted(saved), ["contents/logs/work/123-2.jsonl", "contents/logs/work/123-2.log"])
        log = saved["contents/logs/work/123-2.log"]
        self.assertRegex(log.splitlines()[0], r"^# claude-log role=work run=123 attempt=2 target=issue#5 issue=5 status=success "
                                              r"started=\S+Z finished=\S+Z did=파일 1개를 고쳐 커밋 1개를 만들었어요\. PR #\d+ 을 열었어요\.$")
        self.assertIn("토큰 *** 과 ***", log)
        self.assertNotIn(secret, log + saved["contents/logs/work/123-2.jsonl"])
        self.assertNotIn(github_token, log)

    def test_실행_로그_머리말에_기반_이슈_번호를_싣는다(self):
        def get_header(**extra):
            saved = self.save_run_log("review", GITHUB_RUN_ID="7", ROLE_LOG=str(self.sim / "no-role.log"),
                                      CLAUDE_LOG_JSONL=str(self.sim / "no.jsonl"), **extra)
            return saved["contents/logs/review/7-1.log"].splitlines()[0]

        self.assertIn(" target=pr#18 issue=5 status=", get_header(CLAUDE_PR_NUMBER="18"))
        for ref in ("feat/claude/issue-5", "claude/issue-5abc", "claude/issue-5/extra", "claude/issue-0", "claude/issue-007",
                    "claude/issue-99999999999999999999999"):
            self.assertIn(" target=pr#18 status=", get_header(CLAUDE_PR_NUMBER="18", PR_HEAD_REF=ref), ref)
        # 포크의 브랜치 이름은 남이 정한다
        self.assertIn(" target=pr#18 status=", get_header(CLAUDE_PR_NUMBER="18", PR_HEAD_REPO="stranger/r"))
        for body in ("{", '{"title": "t"}', '{"head": {"ref": "claude/issue-5", "repo": null}}'):
            self.assertIn(" target=pr#18 status=", get_header(CLAUDE_PR_NUMBER="18", PR_BODY=body), body)
        self.assertIn(" target=pr#99 status=", get_header(CLAUDE_PR_NUMBER="99"))
        self.assertIn(" target=pr#18 x status=", get_header(CLAUDE_PR_NUMBER="18 x"))
        self.assertNotIn("GET pulls/", (self.sim / "calls").read_text())
        self.assertIn(" target=issue#0 status=", get_header(CLAUDE_CONTEXT_NUMBER="0"))
        self.assertIn(" target=- status=", get_header())
        self.assertRegex(get_header(), r" finished=\S+Z$")

    def test_5MB_를_넘는_로그는_잘린_첫_줄을_버리고_메모는_log_에만_적는다(self):
        secret = "cut-secret-value-1234"
        role_log = self.sim / "role.log"
        # 뒤 5MB 가 비밀 값 가운데(뒤 10자 "value-1234")에서 시작하게 맞춘다
        role_log.write_bytes(f"x{secret}\n".encode() + b"y\n" * ((5 * 1024 * 1024 - 16) // 2) + "끝!\n".encode())
        jsonl = self.sim / "claude-log.jsonl"
        line = json.dumps({"type": "assistant", "text": "z" * 1000}) + "\n"
        jsonl.write_text(line * (5 * 1024 * 1024 // len(line) + 10))

        saved = self.save_run_log("test", GITHUB_RUN_ID="9", ROLE_LOG=str(role_log), CLAUDE_LOG_JSONL=str(jsonl))

        log, claude = saved["contents/logs/test/9-1.log"], saved["contents/logs/test/9-1.jsonl"]
        self.assertIn("5MB 제한으로 잘랐어요", log.splitlines()[1])
        self.assertIn("Claude 기록(.jsonl)", log.splitlines()[2])
        self.assertTrue(log.splitlines()[3].startswith("y"))
        self.assertTrue(log.endswith("끝!\n"))
        self.assertNotIn("value-1234", log)
        for row in claude.splitlines():
            json.loads(row)

    def test_run_role_은_출력과_시작_시각을_남기고_실패를_그대로_알린다(self):
        role_log, started = Path("/tmp/role.log"), Path("/tmp/role-started")
        role_log.unlink(missing_ok=True)
        done = subprocess.run([str(ENGINE / "shared/run-role"), "shared/no-such-program"], capture_output=True, text=True)

        self.assertNotEqual(done.returncode, 0)
        self.assertEqual(role_log.read_text(), done.stdout)
        self.assertRegex(started.read_text(), r"^\S+Z$")

    def test_모든_역할_워크플로는_출력을_모으고_끝에_로그를_남긴다(self):
        for role in ("dispatch", "watch", "cleanup", "work", "test", "review", "eval", "workspace"):
            steps = yaml.safe_load((ENGINE / f".github/workflows/{role}.yml").read_text())["jobs"][role]["steps"]
            program = "eval/eval-all" if role == "eval" else f"{role}/{role}"
            self.assertIn(f"/tmp/engine/shared/run-role {program}", [step.get("run") for step in steps])
            last = steps[-1]
            self.assertEqual((last["name"], last["if"]), ("로그 남기기", "always()"), role)
            self.assertEqual(last["run"], f"/tmp/engine/shared/save-run-log {role}")
            self.assertEqual((last["timeout-minutes"], last["continue-on-error"]), (2, True), role)


if __name__ == "__main__":
    unittest.main()
