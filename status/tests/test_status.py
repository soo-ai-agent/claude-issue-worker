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


def run(status_text, conclusion):
    return {"display_title": "claude-test PR #7", "name": "claude-test", "event": "workflow_dispatch",
            "html_url": "https://x", "created_at": "2026-12-16T02:59:00Z", "status": status_text,
            "conclusion": conclusion}


RUNS = [run("in_progress", None), run("queued", None), run("completed", "failure"), run("completed", "success")]


class RunsTest(unittest.TestCase):
    def test_running_runs_are_the_ones_not_completed(self):
        self.assertEqual(len(status.running_runs(RUNS)), 2)

    def test_failed_runs_are_the_ones_concluded_failure(self):
        self.assertEqual(len(status.failed_runs(RUNS)), 1)


class PageTest(unittest.TestCase):
    def test_page_shows_running_run_and_escapes_title(self):
        pr = status.Row(number=7, title="<script>", url="https://x", state_text="멈춤", state="bad", detail="→ main")
        page = status.page(status.Status(
            repository="owner/repo", now=NOW, last_schedule_run_at=datetime(2026, 12, 16, 1, 30, tzinfo=timezone.utc),
            issues=(), prs=(pr,), running_runs=status.running_runs(RUNS), failed_runs=()))
        self.assertIn("지금 도는 실행 (2)", page)
        self.assertIn("claude-test PR #7 (claude-test, workflow_dispatch)", page)
        self.assertIn("마지막 예약 실행 90분 전", page)
        self.assertNotIn("<script>", page.replace("<script>setTimeout", ""))
        self.assertIn("#7 &lt;script&gt;", page)
