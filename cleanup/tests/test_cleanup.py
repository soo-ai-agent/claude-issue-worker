import contextlib
import importlib.machinery
import importlib.util
import io
import os
import sys
import unittest
from unittest import mock
from pathlib import Path

os.environ.setdefault("GITHUB_REPOSITORY", "owner/repo")
os.environ.setdefault("GITHUB_TOKEN", "test-token")
CLEANUP_DIR = Path(__file__).resolve().parent.parent
sys.path[:0] = [str(CLEANUP_DIR), str(CLEANUP_DIR.parent / "shared")]

import branch_prs  # noqa: E402
import close_issues  # noqa: E402
import close_prs  # noqa: E402
import github  # noqa: E402

loader = importlib.machinery.SourceFileLoader("cleanup", str(CLEANUP_DIR / "cleanup"))
cleanup = importlib.util.module_from_spec(importlib.util.spec_from_loader("cleanup", loader))
loader.exec_module(cleanup)


class CloseMergedIssueTest(unittest.TestCase):
    def close_with(self, remaining_work="", comments=(), open_prs=(), merged_at="2026-12-16T00:00:00Z"):
        pages = {"issues?labels=claude,claude-sent&state=open": [{"number": 4}], "issues/4/comments": list(comments)}
        prs = {"open": list(open_prs), "closed": [{"number": 7, "merged_at": merged_at}]}
        with mock.patch.object(close_issues, "get_all_pages", side_effect=pages.get), \
                mock.patch.object(branch_prs, "get_prs", side_effect=lambda number, state: prs[state]), \
                mock.patch.object(close_issues, "find_remaining_work", return_value=remaining_work), \
                mock.patch.object(close_issues, "close_issue") as close:
            close_issues.close_merged_issues()
        return close.called

    def test_병합된_이슈만_닫는다(self):
        self.assertTrue(self.close_with())
        self.assertFalse(self.close_with(merged_at=None))
        self.assertFalse(self.close_with(open_prs=[{"number": 8}]))

    def test_병합_뒤에_다시_착수한_일이_있으면_닫지_않는다(self):
        start = {"user": {"login": "github-actions[bot]"}, "body": "🤖 착수했어요."}
        before, after = "2026-12-15T00:00:00Z", "2026-12-17T00:00:00Z"
        self.assertTrue(self.close_with(comments=[{**start, "created_at": before}]))
        self.assertFalse(self.close_with(comments=[{**start, "created_at": after}]))
        self.assertTrue(self.close_with(comments=[{**start, "created_at": after, "user": {"login": "someone"}}]))

    def test_차례를_기다리는_요청이_있으면_닫지_않는다(self):
        self.assertFalse(self.close_with("새 요청이 차례를 기다려요"))


class ClosePrTest(unittest.TestCase):
    def close_with(self, branch="claude/issue-4", repository="owner/repo", state="closed", remaining_work=""):
        head = {"ref": branch, "repo": {"full_name": repository}}
        with mock.patch.object(close_prs, "get_all_pages", return_value=[{"number": 7, "head": head}]), \
                mock.patch.object(close_prs, "read_one", return_value={"state": state}), \
                mock.patch.object(close_prs, "change") as change, \
                mock.patch.object(close_prs, "find_remaining_work", return_value=remaining_work), \
                mock.patch.object(close_prs, "write_comment"):
            close_prs.close_prs_of_closed_issues()
        return mock.call("DELETE", "git/refs/heads/claude/issue-4") in change.call_args_list

    def test_이슈가_닫힌_엔진의_PR_만_닫고_브랜치를_지운다(self):
        self.assertTrue(self.close_with())
        self.assertFalse(self.close_with(branch="claude/issue-4abc"))
        self.assertFalse(self.close_with(repository="stranger/repo"))
        self.assertFalse(self.close_with(state="open"))
        self.assertFalse(self.close_with(remaining_work="작업 중이에요"))


class AllPagesTest(unittest.TestCase):
    def test_reads_until_short_page(self):
        pages = {1: [{}] * 100, 2: [{}] * 3}
        with mock.patch.object(github, "read_list", side_effect=lambda path: pages[int(path.rsplit("=", 1)[1])]) as api:
            items = github.get_all_pages("issues?state=open")
        self.assertEqual(len(items), 103)
        self.assertEqual(api.call_args_list[0].args[0], "issues?state=open&per_page=100&page=1")


class DecisionLogTest(unittest.TestCase):
    def test_정리할_것이_없으면_확인한_수를_남긴다(self):
        issue = {"number": 4}
        pages = {"issues?labels=claude,claude-sent&state=open": [issue], "pulls?state=open": []}
        out = io.StringIO()
        with mock.patch.object(close_issues, "get_all_pages", side_effect=pages.get), \
                mock.patch.object(close_prs, "get_all_pages", side_effect=pages.get), \
                mock.patch.object(close_issues, "find_remaining_work", return_value="작업 중이에요"), contextlib.redirect_stdout(out):
            cleanup.main()
        self.assertIn("issue #4: 그대로 둬요 — 작업 중이에요", out.getvalue())
        self.assertIn("열린 PR 0개를 봐요", out.getvalue())
        self.assertIn("한 일: 끝난 일이 없어 정리한 것이 없어요.", out.getvalue())


if __name__ == "__main__":
    unittest.main()
