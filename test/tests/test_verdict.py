"""최종 판정 검사. 네트워크 없이 돕니다: python3 -m unittest discover -s tests"""
import subprocess
import tempfile
import unittest
from pathlib import Path

LIB = Path(__file__).resolve().parent.parent / "lib.sh"
SHARED_LIB = LIB.parent.parent / "shared" / "lib.sh"


def final_verdict(report_text, test_exit_code):
    with tempfile.NamedTemporaryFile("w", suffix=".md") as report:
        report.write(report_text)
        report.flush()
        script = f'. "{SHARED_LIB}"; . "{LIB}"; final_verdict "{report.name}" "{test_exit_code}"'
        return subprocess.run(["bash", "-c", script], capture_output=True, text=True, check=True).stdout.strip()


class FinalVerdictTest(unittest.TestCase):
    def test_테스터가_통과라고_해도_테스트_명령이_실패하면_실패다(self):
        verdict = final_verdict("VERDICT: PASSED\n\n## 쓴 테스트\n없음\n", test_exit_code=1)

        self.assertEqual(verdict, "FAILED")

    def test_판정_줄이_없으면_테스트_명령이_통과해도_판정은_비어_있다(self):
        verdict = final_verdict("테스트를 다 돌렸습니다.\n", test_exit_code=0)

        self.assertEqual(verdict, "")


if __name__ == "__main__":
    unittest.main()
