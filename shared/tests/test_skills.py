import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "tests"))

from role_case import ENGINE, RoleCase


class SkillsTest(RoleCase):
    def test_공유_스킬_저장소의_고른_그룹을_잇고_같은_이름의_로컬_스킬이_이긴다(self):
        self.make_skills_repo({"skills/web/shared-a/SKILL.md": "공유 A", "skills/web/local-b/SKILL.md": "공유 B",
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
        self.make_skills_repo({"skills/web/shared-a/SKILL.md": "공유 A"})
        run = self.work_on_issue(settings='CLAUDE_SKILLS_REPO: "team/skills"\nCLAUDE_SKILLS_GROUPS: "web,nope"\n',
                                 CLAUDE_WRITES="src/a.ts")

        self.assertEqual(run.status, 2)
        self.assertEqual(run.claude_calls, [])

    def test_설정한_마크다운_스타일은_로컬이_이기고_두_번_붙지_않는다(self):
        run = self.work_on_issue(settings='CLAUDE_WORK_SKILLS: "markdown-style"\n',
                                 files={".claude/skills/markdown-style/SKILL.md": "로컬 마크다운 규칙"}, CLAUDE_WRITES="src/a.ts")

        self.assertEqual(run.status, 0)
        self.assertEqual(Path("/tmp/agent-skills.md").read_text().count("로컬 마크다운 규칙"), 1)
        self.assertNotIn("name: markdown-style", Path("/tmp/agent-skills.md").read_text())

    def test_엔진의_마크다운_스타일은_템플릿_사본과_같다(self):
        self.assertEqual((ENGINE / "shared/skills/markdown-style/SKILL.md").read_text(),
                         (ENGINE / "template/.claude/skills/markdown-style/SKILL.md").read_text())


if __name__ == "__main__":
    unittest.main()
