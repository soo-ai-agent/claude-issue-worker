"""작업 중 판정 검사. 네트워크 없이 돕니다: python3 -m unittest discover -s tests"""
import os
import sys
import unittest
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


if __name__ == "__main__":
    unittest.main()
