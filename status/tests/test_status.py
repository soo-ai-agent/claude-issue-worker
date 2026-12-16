"""상태 페이지 검사. 네트워크 없이 돕니다: python3 -m unittest discover -s tests"""
import importlib.machinery
import importlib.util
import unittest
from datetime import datetime, timezone
from pathlib import Path

loader = importlib.machinery.SourceFileLoader("status", str(Path(__file__).resolve().parent.parent / "status"))
spec = importlib.util.spec_from_loader("status", loader)
status = importlib.util.module_from_spec(spec)
loader.exec_module(status)

NOW = datetime(2026, 12, 16, 3, 0, tzinfo=timezone.utc)


def status_with(last_schedule_run_at, prs=()):
    return status.Status(repository="owner/repo", now=NOW, last_schedule_run_at=last_schedule_run_at,
                         issues=(), prs=prs, failed_runs=())


class PageTest(unittest.TestCase):
    def test_silent_schedule_is_shown_as_broken(self):
        page = status.page(status_with(datetime(2026, 12, 16, 1, 30, tzinfo=timezone.utc)))
        self.assertIn('data-state="bad">끊김', page)
        self.assertIn("90분 전", page)

    def test_recent_schedule_is_shown_as_alive(self):
        page = status.page(status_with(datetime(2026, 12, 16, 2, 55, tzinfo=timezone.utc)))
        self.assertIn('data-state="good">정상', page)

    def test_title_is_escaped(self):
        pr = status.Row(number=7, title="<script>", url="https://x", state_text="멈춤", state="bad", detail="→ main")
        page = status.page(status_with(NOW, prs=(pr,)))
        self.assertNotIn("<script>", page)
        self.assertIn("#7 &lt;script&gt;", page)
