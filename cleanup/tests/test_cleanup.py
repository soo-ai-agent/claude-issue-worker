import importlib.machinery
import importlib.util
import os
import sys
import unittest
from unittest import mock
from pathlib import Path

os.environ.setdefault("GITHUB_REPOSITORY", "owner/repo")
os.environ.setdefault("GITHUB_TOKEN", "test-token")
CLEANUP = Path(__file__).resolve().parent.parent / "cleanup"
sys.path.insert(0, str(CLEANUP.parent.parent / "shared"))

import github  # noqa: E402

loader = importlib.machinery.SourceFileLoader("cleanup", str(CLEANUP))
cleanup = importlib.util.module_from_spec(importlib.util.spec_from_loader("cleanup", loader))
loader.exec_module(cleanup)


class CloseMergedIssueTest(unittest.TestCase):
    def close_with(self, remaining_work, comments=()):
        pages = {"issues?labels=claude,claude-sent&state=open": [{"number": 4}], "issues/4/comments": list(comments)}
        prs = {"open": [], "closed": [{"number": 7, "merged_at": "2026-12-16T00:00:00Z"}]}
        with mock.patch.object(cleanup, "get_all_pages", side_effect=pages.get), \
                mock.patch.object(cleanup, "get_branch_prs", side_effect=lambda branch, state: prs[state]), \
                mock.patch.object(cleanup, "find_remaining_work", return_value=remaining_work), \
                mock.patch.object(cleanup, "close_issue") as close:
            cleanup.close_merged_issues()
        return close.called

    def test_병합된_이슈를_닫는다(self):
        self.assertTrue(self.close_with(""))

    def test_병합_뒤에_다시_착수한_일이_있으면_닫지_않는다(self):
        start = {"user": {"login": "github-actions[bot]"}, "body": "🤖 착수했어요."}
        before, after = "2026-12-15T00:00:00Z", "2026-12-17T00:00:00Z"
        self.assertTrue(self.close_with("", [{**start, "created_at": before}]))
        self.assertFalse(self.close_with("", [{**start, "created_at": after}]))
        self.assertTrue(self.close_with("", [{**start, "created_at": after, "user": {"login": "someone"}}]))

    def test_차례를_기다리는_요청이_있으면_닫지_않는다(self):
        self.assertFalse(self.close_with("새 요청이 차례를 기다려요"))


class AllPagesTest(unittest.TestCase):
    def test_reads_until_short_page(self):
        pages = {1: [{}] * 100, 2: [{}] * 3}
        with mock.patch.object(github, "call_github_api", side_effect=lambda path: pages[int(path.rsplit("=", 1)[1])]) as api:
            items = github.get_all_pages("issues?state=open")
        self.assertEqual(len(items), 103)
        self.assertEqual(api.call_args_list[0].args[0], "issues?state=open&per_page=100&page=1")


class DecisionLogTest(unittest.TestCase):
    def test_정리할_것이_없으면_확인한_수를_남긴다(self):
        import contextlib
        import io
        issue = {"number": 4}
        pages = {"issues?labels=claude,claude-sent&state=open": [issue], "pulls?state=open": []}
        out = io.StringIO()
        with mock.patch.object(cleanup, "get_all_pages", side_effect=pages.get), \
                mock.patch.object(cleanup, "find_remaining_work", return_value="작업 중이에요"), contextlib.redirect_stdout(out):
            cleanup.main()
        self.assertIn("issue #4: 건너뜀 — 작업 중이에요", out.getvalue())
        self.assertIn("정리할 것이 없어요 (이슈 1개, PR 0개 확인)", out.getvalue())
        self.assertIn("한 일: 끝난 일이 없어 정리한 것이 없어요.", out.getvalue())


if __name__ == "__main__":
    unittest.main()
