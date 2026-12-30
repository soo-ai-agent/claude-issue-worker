import json
import os
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path

HOOKS = Path(__file__).resolve().parent.parent / "template/.claude/hooks"
BLOCKED = 2


class HooksTest(unittest.TestCase):
    def setUp(self):
        self.repo = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, self.repo)
        self.git("init", "-q", "-b", "main")
        self.git("config", "user.name", "t")
        self.git("config", "user.email", "t@t")
        (self.repo / "app.txt").write_text("처음\n")
        self.git("add", "-A")
        self.git("commit", "-qm", "base")

    def git(self, *args):
        return subprocess.run(["git", "-C", str(self.repo), *args], capture_output=True, text=True,
                              check=True).stdout

    def hook(self, name, payload=None, *args):
        return subprocess.run(["bash", str(HOOKS / name), *args], cwd=self.repo, input=json.dumps(payload or {}),
                              capture_output=True, text=True, env={**os.environ, "CLAUDE_PROJECT_DIR": str(self.repo)})

    def bash(self, command):
        return self.hook("guard-bash.sh", {"tool_name": "Bash", "tool_input": {"command": command}})

    def edit(self, file_path):
        return self.hook("guard-edit.sh", {"tool_name": "Edit", "tool_input": {"file_path": file_path}})

    def checkpoints(self):
        return self.git("for-each-ref", "--format=%(refname)", "refs/claude/checkpoints").split()

    def test_되돌릴_수_없는_명령은_막는다(self):
        for command in ("rm -rf /", "rm -rf ~", "rm -fr .", "sudo rm -r --force /*", "cd x && rm -rf ..",
                        "rm -rf $HOME", "git push --force origin main", "git push -f", "git push origin x 2>&1 --force", 'git commit -m "$(git reset --hard)"', "git reset --hard HEAD~1",
                        "git clean -fd", "git checkout -- .", "psql -c 'drop table users'",
                        "mysql -e 'DROP DATABASE app'", "chmod -R 777 .", "git push -uf origin x",
                        "git push origin +main", "git -C sub reset --hard", "rm -rf .git", "git -C . checkout .",
                        "git -C . restore .", "git -C . clean --force", "git -C . checkout -f",
                        "git -C . push origin --delete main", "git -C . push origin :main", "git -C . branch -D x",
                        "git -C . update-ref -d refs/claude/checkpoints/1-001", "git -C . stash drop",
                        "git restore --staged --worktree .", "git branch -d --force x",
                        'rm -rf "/"', "rm -rf '.git'", 'git checkout -- "."', "git push \\\n --force"):
            with self.subTest(command=command):
                done = self.bash(command)

                self.assertEqual(done.returncode, BLOCKED)
                self.assertIn("훅이 막았어요", done.stderr)

    def test_평소_명령과_엔진이_쓰는_명령은_막지_않는다(self):
        for command in ("git add -A", "git commit -m 'feat:기능'", "git status --porcelain", "git diff HEAD",
                        "git log --oneline -5", "git -C sub status", "git push -u origin claude/issue-5",
                        "git push --force-with-lease", "npm ci && npx tsc --noEmit && npm test",
                        "rm -rf node_modules", "rm -rf ./dist /tmp/agent-run", "rm -f .", "git clean -n",
                        "git checkout -- src/a.ts", "chmod +x run.sh", "git restore --staged .", "git restore src/a.ts",
                        "git checkout -b fix-foo", "git branch -d done", "git push origin HEAD:refs/heads/x",
                        "git checkout -b fix && git add .", "git restore src/a.ts && git add .",
                        "git push origin x && rm -f y", 'git commit -m "drop table 문구 고침"',
                        'grep -rn "git checkout ." docs', 'echo "a; rm -rf /"'):
            with self.subTest(command=command):
                self.assertEqual(self.bash(command).returncode, 0)

    def test_엔진과_훅의_설정_파일은_고치지_못하게_막는다(self):
        for file_path in (".github/claude.yml", ".claude/settings.json", ".github/workflows/claude-work.yml",
                          str(self.repo / ".claude/hooks/guard-bash.sh")):
            with self.subTest(file_path=file_path):
                self.assertEqual(self.edit(file_path).returncode, BLOCKED)
        self.assertEqual(self.checkpoints(), [])

    def test_고치기_전에_체크포인트를_남기고_되돌릴_수_있다(self):
        (self.repo / "app.txt").write_text("Claude 가 고치기 전\n")

        done = self.edit(str(self.repo / "app.txt"))
        (self.repo / "app.txt").write_text("망가진 내용\n")
        self.git("checkout", "--", "app.txt")
        listed = self.hook("restore.sh").stdout
        restored = self.hook("restore.sh", None, "restore", listed.split()[0])

        self.assertEqual(done.returncode, 0)
        self.assertEqual(len(self.checkpoints()), 1)
        self.assertIn("바뀐 파일 1개", listed)
        self.assertEqual(restored.returncode, 0)
        self.assertEqual((self.repo / "app.txt").read_text(), "Claude 가 고치기 전\n")

    def test_체크포인트_번호는_0_을_빼고_적어도_찾는다(self):
        (self.repo / "app.txt").write_text("고치기 전\n")
        self.edit(str(self.repo / "app.txt"))
        self.git("checkout", "--", "app.txt")
        short = self.checkpoints()[0].rsplit("/", 1)[1].replace("-001", "-1")

        self.assertEqual(self.hook("restore.sh", None, "restore", short).returncode, 0)
        self.assertEqual((self.repo / "app.txt").read_text(), "고치기 전\n")

    def test_깨끗한_작업_트리에서는_HEAD_를_체크포인트로_남긴다(self):
        self.edit("app.txt")

        self.assertEqual(self.git("rev-parse", self.checkpoints()[0]), self.git("rev-parse", "HEAD"))

    def test_체크포인트는_최근_50개만_남긴다(self):
        for number in range(55):
            self.git("update-ref", f"refs/claude/checkpoints/1000000000-{number:02d}", "HEAD")

        self.edit("app.txt")

        self.assertEqual(len(self.checkpoints()), 50)
        self.assertNotIn("refs/claude/checkpoints/1000000000-00", self.checkpoints())

    def test_git_저장소가_아니어도_편집을_막지_않는다(self):
        shutil.rmtree(self.repo / ".git")

        self.assertEqual(self.edit("app.txt").returncode, 0)

    def test_압축_뒤에_CLAUDE_md_와_brain_Main_md_앞부분을_다시_넣는다(self):
        (self.repo / "brain").mkdir()
        (self.repo / "brain/Main.md").write_text("".join(f"줄 {number}\n" for number in range(1, 61)))

        output = self.hook("after-compact.sh").stdout

        self.assertIn("CLAUDE.md", output)
        self.assertIn("줄 40\n", output)
        self.assertNotIn("줄 41", output)


if __name__ == "__main__":
    unittest.main()
