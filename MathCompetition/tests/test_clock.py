"""The AQJM exam clock lives in the browser (static/js/aqjm.js), so its tests are JavaScript: tests/aqjm_clock.js, run with Node."""

import shutil
import subprocess
import unittest
from pathlib import Path


class ClockTests(unittest.TestCase):
    @unittest.skipUnless(shutil.which("node"), "needs Node.js")
    def test_aqjm_exam_clock(self):
        run = subprocess.run(["node", str(Path(__file__).with_name("aqjm_clock.js"))], capture_output=True, text=True, timeout=60)
        self.assertEqual(run.returncode, 0, "\n" + run.stdout + run.stderr)


if __name__ == "__main__":
    unittest.main()
