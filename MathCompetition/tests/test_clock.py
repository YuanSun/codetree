"""The exam clocks live in the browser (static/js/aqjm.js and exam.js), so their tests are JavaScript, run with Node."""

import shutil
import subprocess
import unittest
from pathlib import Path


@unittest.skipUnless(shutil.which("node"), "needs Node.js")
class ClockTests(unittest.TestCase):
    def run_js(self, name):
        run = subprocess.run(["node", str(Path(__file__).with_name(name))], capture_output=True, text=True, timeout=60)
        self.assertEqual(run.returncode, 0, "\n" + run.stdout + run.stderr)

    def test_aqjm_exam_clock(self):
        self.run_js("aqjm_clock.js")

    def test_mock_exam_clock(self):           # Gauss, AMC 8, CJMC
        self.run_js("exam_clock.js")


if __name__ == "__main__":
    unittest.main()
