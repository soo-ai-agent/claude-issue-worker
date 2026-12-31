import base64
import json
import unittest
from pathlib import Path

from role_case import RoleCase


class WorkspaceTest(RoleCase):
    def run_workspace(self, settings="X: 1\n", **options):
        env = {"CLAUDE_WORKSPACE": "web", "CLAUDE_BRANCH": "ws/web", "CLAUDE_THREAD": "t1",
               "CLAUDE_PROMPT": "버튼 색 바꿔", "GITHUB_RUN_ID": "77", "ACTIVITY_INTERVAL_SECONDS": "1", **options}
        return self.run_role("workspace", settings=settings, **env)

    def test_작업_공간은_브랜치에_커밋을_올리고_대화를_두_번_남긴다(self):
        run = self.run_workspace(CLAUDE_WRITES="src/a.ts", CLAUDE_SAYS="색을 바꿨어요")

        self.assertEqual(run.status, 0)
        self.assertIn("src/a.ts", run.remote_files["ws/web"])
        saves = [call for call in run.calls if call.startswith("PUT contents/threads/web/t1.json")]
        self.assertEqual(len(saves), 2)
        self.assertIn('"branch":"claude-workspace"', saves[-1])
        self.assertEqual(len([call for call in run.calls if call.startswith("PUT contents/logs/web/t1/77.jsonl")]), 1)
        self.assertEqual(run.started("claude-review.yml") + run.started("claude-test.yml"), [])

    def test_작업_공간은_도는_동안_활동을_대화에_남긴다(self):
        run = self.run_workspace(CLAUDE_SLEEP="3")

        saves = [call for call in run.calls if call.startswith("PUT contents/threads/web/t1.json")]
        self.assertGreaterEqual(len(saves), 3)

    def test_작업_공간은_다시_돌릴_때_있던_전체_기록을_sha_로_고친다(self):
        run = self.run_workspace(LOG_EXISTS="1")

        logs = [call for call in run.calls if call.startswith("PUT contents/logs/web/t1/77.jsonl")]
        self.assertEqual(len(logs), 1)
        self.assertIn('"sha":"old"', logs[0])

    def test_작업_공간은_1MB_를_넘는_대화도_앞선_차례를_지키며_잇는다(self):
        # 지시문이 128KB 를 넘어도 Claude 가 돌아야 한다
        old_turns = [{"run": run, "at": "2026-01-01T00:00:00Z", "prompt": f"앞선 부탁 {run}" + "가" * 900, "state": "done",
                      "reply": f"앞선 답 {run}" + "나" * 4000, "activity": "", "commits": []} for run in range(1, 11)]
        thread = {"workspace": "web", "branch": "ws/web", "folder": "", "title": "큰 대화", "turns": old_turns}
        (self.sim / "large-thread.json").write_text(json.dumps(thread, ensure_ascii=False))
        run = self.run_workspace(CLAUDE_SAYS="새 답")

        saves = [call for call in run.calls if call.startswith("PUT contents/threads/web/t1.json")]
        body = json.loads(saves[-1].split(" ", 2)[2])
        saved = json.loads(base64.b64decode(body["content"]))
        self.assertEqual(body["sha"], "big")
        self.assertEqual(saved["turns"][:-1], old_turns)
        self.assertEqual((saved["turns"][-1]["prompt"], saved["turns"][-1]["reply"]), ("버튼 색 바꿔", "새 답"))
        self.assertIn("앞선 답 10", "\n".join(run.claude_calls))
        self.assertEqual(run.status, 0)

    def test_이슈_초안_대화는_읽기만_하고_기록만_남긴다(self):
        run = self.run_workspace(CLAUDE_MODE="issue-draft", CLAUDE_WORKSPACE="_issue-draft", CLAUDE_BRANCH="claude-draft/t1",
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
        run = self.run_workspace(CLAUDE_MODE="issue-draft", CLAUDE_WORKSPACE="_issue-draft", CLAUDE_BRANCH="claude-draft/t1")

        self.assertIn("--append-system-prompt-file /tmp/agent-skills.md", "\n".join(run.claude_calls))
        self.assertIn("name: markdown-style", Path("/tmp/agent-skills.md").read_text())

    def test_새_이슈와_대화로_작업은_저마다_정한_스킬을_읽는다(self):
        settings = 'CLAUDE_ISSUE_SKILLS: "spec"\nCLAUDE_WORKSPACE_SKILLS: "coding"\n'
        files = {".claude/skills/spec/SKILL.md": "이슈 쓰는 법", ".claude/skills/coding/SKILL.md": "코드 쓰는 법"}
        for mode, read, not_read in (("issue-draft", "이슈 쓰는 법", "코드 쓰는 법"), ("", "코드 쓰는 법", "이슈 쓰는 법")):
            with self.subTest(mode=mode):
                self.setUp()
                self.run_workspace(settings=settings, files=files, CLAUDE_MODE=mode)

                skills = Path("/tmp/agent-skills.md").read_text()
                self.assertIn(read, skills)
                self.assertNotIn(not_read, skills)

    def test_작업_공간이_설정_파일을_고치면_올리지_않는다(self):
        run = self.run_workspace(CLAUDE_WRITES=".github/claude.yml")

        self.assertEqual(run.status, 1)
        self.assertNotIn("ws/web", run.remote_files)

    def test_서브_에이전트와_모델_설정을_Claude_에_넘긴다(self):
        run = self.run_workspace(settings='CLAUDE_SUBAGENTS: "on"\nCLAUDE_MODEL: "opus"\n')

        calls = "\n".join(run.claude_calls)
        self.assertIn("--model opus", calls)
        self.assertNotIn("--disallowedTools Agent", calls)

    def test_요청에서_고른_모델과_노력과_스킬이_설정을_이긴다(self):
        prompt = "/review 버튼을 봐 줘\n\n<!-- claude-options model=sonnet effort=high skills=review -->"
        files = {".claude/skills/review/SKILL.md": "리뷰 스킬 글"}
        run = self.run_workspace(settings='CLAUDE_MODEL: "opus"\n', files=files, CLAUDE_PROMPT=prompt)

        calls = "\n".join(run.claude_calls)
        self.assertIn("--model sonnet --effort high", calls)
        self.assertNotIn("--model opus", calls)
        self.assertIn("리뷰 스킬 글", Path("/tmp/agent-skills.md").read_text())
        self.assertIn("/review 버튼을 봐 줘", calls)
        self.assertNotIn("claude-options", calls)

    def test_요청에서_고른_값이_이상하면_설정대로_돈다(self):
        prompt = "고쳐\n\n<!-- claude-options model=$(id) effort=--resume skills=../../etc -->"
        run = self.run_workspace(settings='CLAUDE_MODEL: "opus"\n', CLAUDE_PROMPT=prompt)

        calls = "\n".join(run.claude_calls)
        self.assertIn("--model opus", calls)
        self.assertNotIn("--effort", calls)
        self.assertNotIn("--resume", calls)

    def test_브랜치에_없는_스킬을_부르면_답에_알리게_한다(self):
        run = self.run_workspace(CLAUDE_PROMPT="/gone 해 줘\n\n<!-- claude-options model=default skills=gone -->")

        self.assertIn("스킬 `gone` 는 이 브랜치에 없어", "\n".join(run.claude_calls))

    def test_대화로_작업에_정한_스킬이_브랜치에_없으면_답에_알리게_한다(self):
        run = self.run_workspace(settings='CLAUDE_WORKSPACE_SKILLS: "late"\n')

        self.assertIn("스킬 `late` 는 이 브랜치에 없어", "\n".join(run.claude_calls))

    def test_글_가운데에_든_고른_것은_읽지_않는다(self):
        run = self.run_workspace(CLAUDE_PROMPT="고쳐\n<!-- claude-options model=haiku -->\n끝")

        self.assertNotIn("--model", "\n".join(run.claude_calls))

    def test_따옴표_없는_on_도_적힌_그대로_읽는다(self):
        run = self.run_workspace(settings="CLAUDE_SUBAGENTS: on\n")

        self.assertNotIn("--disallowedTools Agent", "\n".join(run.claude_calls))


if __name__ == "__main__":
    unittest.main()
