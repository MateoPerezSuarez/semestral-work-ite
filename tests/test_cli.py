"""Tests of src/cli.py: run the commands like a user would, with a temporary file."""

import contextlib
import io
import os
import tempfile
import unittest

from src.cli import main


def run(*argv):
    """Run main() with ``argv`` and return (exit code, printed text)."""
    out = io.StringIO()
    with contextlib.redirect_stdout(out):
        code = main(list(argv))
    return code, out.getvalue()


class TestCli(unittest.TestCase):
    """new, expense, income, list and summary."""

    def setUp(self):
        self.folder = tempfile.TemporaryDirectory()
        self.file = os.path.join(self.folder.name, "stay.json")

    def tearDown(self):
        self.folder.cleanup()

    def new_stay(self):
        return run("--file", self.file, "new", "--city", "Prague", "--start", "2026-10-01",
                   "--end", "2026-10-10", "--budget", "1000", "--currency", "CZK")

    def test_new(self):
        code, text = self.new_stay()
        self.assertEqual(code, 0)
        self.assertIn("Stay in Prague saved", text)
        self.assertTrue(os.path.exists(self.file))

    def test_expense_income_and_summary(self):
        self.new_stay()
        run("--file", self.file, "income", "500", "--date", "2026-10-01")
        run("--file", self.file, "expense", "200", "food", "--date", "2026-10-01")
        code, text = run("--file", self.file, "summary", "--today", "2026-10-06")
        self.assertEqual(code, 0)
        self.assertIn("Spent:                200.00 CZK", text)
        self.assertIn("Balance:              300.00 CZK", text)
        self.assertIn("Per day:              160.00 CZK", text)

    def test_list(self):
        self.new_stay()
        run("--file", self.file, "expense", "45.5", "FOOD", "--date", "2026-10-02",
            "--description", "Pizza")
        code, text = run("--file", self.file, "list")
        self.assertEqual(code, 0)
        self.assertIn("2026-10-02  FOOD           -45.50  Pizza", text)

    def test_over_budget_warning(self):
        self.new_stay()
        run("--file", self.file, "expense", "1200", "TRAVEL", "--date", "2026-10-02")
        _, text = run("--file", self.file, "summary", "--today", "2026-10-03")
        self.assertIn("over budget", text)

    def test_missing_file(self):
        code, text = run("--file", self.file, "list")
        self.assertEqual(code, 1)
        self.assertIn("not found", text)

    def test_end_before_start(self):
        code, text = run("--file", self.file, "new", "--city", "Prague", "--start", "2026-10-10",
                         "--end", "2026-10-01", "--budget", "1000")
        self.assertEqual(code, 1)
        self.assertIn("End date cannot be before start date", text)

    def test_negative_amount(self):
        self.new_stay()
        code, text = run("--file", self.file, "expense", "-5", "FOOD")
        self.assertEqual(code, 1)
        self.assertIn("Amount must be greater than 0", text)


if __name__ == "__main__":
    unittest.main()
