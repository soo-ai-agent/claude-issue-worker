import json
import os
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path

ENGINE = Path(__file__).resolve().parent.parent
FAKES = Path(__file__).resolve().parent / "bin"
TESTER_SETTINGS = 'CLAUDE_TEST_COMMAND: "true"\nCLAUDE_TEST_PATHS: "tests/*"\n'
TS_FILES = {"src/a.ts": "export const a = 1\n", "src/b.ts": 'import { a } from "./a"\n'}
TS_CHANGE = {"src/a.ts": "export const a = 2\n"}
# 일꾼은 /tmp/agent-run/shared 에서, 나머지는 엔진 폴더에서 typescript 를 찾는다
HAS_TYPESCRIPT = all(subprocess.run(["node", "-e", "require('typescript')"], cwd=folder, capture_output=True).returncode == 0
                     for folder in (ENGINE / "shared", "/tmp"))
BOT = {"login": "github-actions[bot]"}
REVIEW_COMMENT = {"user": BOT, "body": "## 🔍 Claude 코드 리뷰 — 수정\n\n지적"}
TEST_FAILED_COMMENT = {"user": BOT, "body": "## 🧪 Claude 테스트 — ❌ 실패\n\n실패"}


def write_files(folder, files):
    for path, text in files.items():
        if text is None:
            (folder / path).unlink()
            continue
        (folder / path).parent.mkdir(parents=True, exist_ok=True)
        (folder / path).write_text(text)


def run_git(folder, *args):
    return subprocess.run(["git", "-C", str(folder), *args], capture_output=True, text=True, check=True).stdout.strip()


class Run:
    def __init__(self, done, sim):
        self.status = done.returncode
        self.stdout = done.stdout
        self.calls = (sim / "calls").read_text().splitlines()
        self.claude_calls = (sim / "claude-calls").read_text().splitlines()
        self.claude_stdin = (sim / "claude-stdin").read_text() if (sim / "claude-stdin").exists() else ""
        origin = sim / "origin.git"
        refs = run_git(origin, "for-each-ref", "--format=%(refname:short)").split()
        self.remote_files = {ref: run_git(origin, "ls-tree", "-r", "--name-only", ref).split() for ref in refs}

    def started(self, workflow):
        return [call for call in self.calls if call.startswith(f"POST actions/workflows/{workflow}/dispatches")]

    def labeled(self, label):
        return any(call.startswith("POST issues/17/labels") and label in call for call in self.calls)


# 역할 프로그램이 /tmp 의 고정 경로를 쓰므로 한 번에 하나씩만 돌린다
class RoleCase(unittest.TestCase):
    def setUp(self):
        self.sim = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, self.sim)
        self.repo = self.sim / "repo"
        self.origin = self.sim / "origin.git"

    def run_role(self, role, *args, settings="X: 1\n", has_tester=True, comments=(), files=None, feat_files=None,
                 **env):
        self.make_repo(settings, has_tester, files or {}, feat_files or {})
        (self.sim / "calls").touch()
        (self.sim / "claude-calls").touch()
        (self.sim / "comments.json").write_text(json.dumps(list(comments), ensure_ascii=False))
        Path("/tmp/pr-was-told").unlink(missing_ok=True)
        done = subprocess.run([str(ENGINE / role / role), *args], cwd=self.repo,
                              env=self.make_env(**{"CLAUDE_DEFAULT_BRANCH": "main", **env}),
                              stdin=subprocess.DEVNULL, capture_output=True, text=True, timeout=120)
        return Run(done, self.sim)

    def make_repo(self, settings, has_tester, files, feat_files):
        run_git(self.sim, "init", "-q", "--bare", "-b", "main", "origin.git")
        run_git(self.sim, "init", "-q", "-b", "main", "repo")
        run_git(self.repo, "config", "user.name", "t")
        run_git(self.repo, "config", "user.email", "t@t")
        run_git(self.repo, "remote", "add", "origin", str(self.origin))

        base_files = {"README.md": "", ".github/claude.yml": settings, **files}
        if has_tester:
            base_files[".github/workflows/claude-test.yml"] = ""
        write_files(self.repo, base_files)
        self.commit_and_push("base", "main")

        run_git(self.repo, "checkout", "-q", "-b", "feat")
        write_files(self.repo, {"app.txt": "x\n", **feat_files})
        self.commit_and_push("feat", "feat")

    def commit_and_push(self, message, branch):
        run_git(self.repo, "add", "-A")
        run_git(self.repo, "commit", "-qm", message)
        run_git(self.repo, "push", "-q", "origin", branch)

    def make_env(self, **env):
        return {**os.environ, "SIM": str(self.sim), "REAL_GIT": shutil.which("git"),
                "PATH": f"{FAKES}:{os.environ['PATH']}", "GITHUB_API_URL": "http://x", "GITHUB_REPOSITORY": "o/r",
                "GITHUB_TOKEN": "t", **env}

    def work_on_issue(self, **options):
        return self.run_role("work", "--issue", "5", "--branch", "claude/issue-5", "--prompt", "고쳐", **options)

    def replace_command(self, name, script):
        folder = self.sim / "replaced"
        folder.mkdir()
        (folder / name).write_text(script)
        (folder / name).chmod(0o755)
        return f"{folder}:{FAKES}:{os.environ['PATH']}"

    def make_skills_repo(self, files):
        write_files(self.sim / "skills-repo", files)
