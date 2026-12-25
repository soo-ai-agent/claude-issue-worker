"""작업 중 판정 검사. 네트워크 없이 돕니다: python3 -m unittest discover -s tests"""
import os
import sys
import unittest
from unittest import mock
from datetime import datetime, timezone
from pathlib import Path

os.environ.setdefault("GITHUB_REPOSITORY", "owner/repo")
os.environ.setdefault("GITHUB_TOKEN", "test-token")
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import github  # noqa: E402  sys.path 에 상위 폴더를 넣은 뒤에야 import 할 수 있음

NOW = datetime(2026, 12, 16, 3, 0, tzinfo=timezone.utc)


def labeled(label, created_at):
    return {"createdAt": created_at, "label": {"name": label}}


class IsWorkingTest(unittest.TestCase):
    def test_recent_label_is_working(self):
        events = [labeled("claude-working", "2026-12-16T01:01:00Z")]
        self.assertTrue(github.is_working(["claude", "claude-working"], events, NOW))

    def test_label_older_than_limit_is_not_working(self):
        events = [labeled("claude-working", "2026-12-16T00:59:00Z")]
        self.assertFalse(github.is_working(["claude", "claude-working"], events, NOW))

    def test_last_labeling_decides(self):
        events = [labeled("claude-working", "2026-12-15T00:00:00Z"), labeled("claude", "2026-12-16T02:59:00Z"),
                  labeled("claude-working", "2026-12-16T02:00:00Z")]
        self.assertTrue(github.is_working(["claude-working"], events, NOW))

    def test_removed_label_is_not_working(self):
        events = [labeled("claude-working", "2026-12-16T02:59:00Z")]
        self.assertFalse(github.is_working(["claude"], events, NOW))

    def test_label_without_record_is_not_working(self):
        self.assertFalse(github.is_working(["claude-working"], [labeled("claude", "2026-12-16T02:59:00Z")], NOW))


class AllPagesTest(unittest.TestCase):
    def test_reads_until_short_page(self):
        pages = {1: [{}] * 100, 2: [{}] * 3}
        with mock.patch.object(github, "github_api", side_effect=lambda path: pages[int(path.rsplit("=", 1)[1])]) as api:
            items = github.all_pages("issues?state=open")
        self.assertEqual(len(items), 103)
        self.assertEqual(api.call_args_list[0].args[0], "issues?state=open&per_page=100&page=1")


class DecisionLogTest(unittest.TestCase):
    def test_정리할_것이_없으면_확인한_수를_남긴다(self):
        import contextlib
        import importlib.machinery
        import importlib.util
        import io
        loader = importlib.machinery.SourceFileLoader("cleanup", str(Path(__file__).resolve().parent.parent / "cleanup"))
        cleanup = importlib.util.module_from_spec(importlib.util.spec_from_loader("cleanup", loader))
        loader.exec_module(cleanup)
        issue = {"number": 4, "labels": [{"name": "claude-working"}]}
        pages = {"issues?labels=claude,claude-sent&state=open": [issue], "pulls?state=open": []}
        out = io.StringIO()
        with mock.patch.object(cleanup, "all_pages", side_effect=pages.get), \
                mock.patch.object(cleanup, "issue_is_working", return_value=True), contextlib.redirect_stdout(out):
            cleanup.main()
        self.assertIn("issue #4: 작업 중이라 건너뜀", out.getvalue())
        self.assertIn("정리할 것이 없어요 (이슈 1개, PR 0개 확인)", out.getvalue())
        self.assertIn("한 일: 끝난 일이 없어 정리한 것이 없어요.", out.getvalue())


if __name__ == "__main__":
    unittest.main()
