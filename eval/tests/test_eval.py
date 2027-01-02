import json
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "shared/tests"))

from role_case import RoleCase, run_git


class EvalTest(RoleCase):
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
        self.make_skills_repo({"skills/review/code-reviewer/SKILL.md": "---\nname: code-reviewer\n---\n공유"})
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
        self.make_skills_repo(shared)
        files = {".claude/evals/minimal-tests/local-case/prompt.md": "로컬 사례\n"}
        settings = 'CLAUDE_SKILLS_REPO: "team/skills"\nCLAUDE_SKILLS_GROUPS: "review"\n'

        listed = self.run_role("eval", "--list", files=files, settings=settings)
        self.assertEqual(listed.stdout.split(), ["code-reviewer", "minimal-tests"])

        self.setUp()
        self.make_skills_repo(shared)
        run = self.run_role("eval", files=files, settings=settings, EVAL_OUT=str(self.sim / "eval"),
                            CLAUDE_EVAL_SKILL="code-reviewer")
        self.assertEqual(run.status, 0)
        self.assertTrue((self.sim / "eval/plugin/evals/shared-case/prompt.md").exists())

        self.setUp()
        self.make_skills_repo(shared)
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

    def test_일부만_돈_Eval_결과는_다음_PR_의_기준으로_삼지_않는다(self):
        run = self.eval_skill(CLAUDE_EVAL_SAVE="true", EVAL_PARTIAL="true")

        saved = run.remote_files["claude-eval"]
        self.assertIn("results/code-reviewer/history.json", saved)
        self.assertNotIn("results/code-reviewer/latest.json", saved)

    def test_Eval_은_PR_결과를_기록_브랜치의_pr_폴더에_따로_남긴다(self):
        run = self.eval_skill(EVAL_PASS="0", CLAUDE_PR_NUMBER="7")

        self.assertEqual(run.status, 0)
        saved = run.remote_files["claude-eval"]
        self.assertIn("results/code-reviewer/pr/7.json", saved)
        self.assertNotIn("results/code-reviewer/latest.json", saved)
        summary = json.loads(run_git(self.origin, "show", "claude-eval:results/code-reviewer/pr/7.json"))
        self.assertEqual(summary["pr"], 7)
        # 대시보드가 이 판정을 그대로 보여 준다
        self.assertEqual(summary["problems"], [])
        self.assertEqual(summary["judgeRepro"], 0)
        self.assertEqual(summary["latencyP50"], 25)
        self.assertEqual(summary["allGatesPass"], 0)
        case = summary["cases"][0]
        self.assertEqual(case["description"], "주석을 짚는가")
        self.assertEqual(case["output"], "## 판정: 통과")
        self.assertEqual([(cell["name"], cell["type"], cell["passRate"]) for cell in case["graders"]],
                         [("detect-comment", "llm", 0), ("evidence-location", "regex", 1), ("fp-no-findings", "llm", 0)])


if __name__ == "__main__":
    unittest.main()
