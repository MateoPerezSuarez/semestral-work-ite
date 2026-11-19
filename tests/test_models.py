"""Tests of src/models.py: transactions and the calculations of a Stay."""

import unittest
from datetime import date

from src.models import Expense, Income, Stay


def make_stay():
    """Stay used by the tests: 10 days in Prague with a budget of 1000."""
    return Stay("Prague", date(2026, 10, 1), date(2026, 10, 10), 1000, "CZK")


class TestTransactions(unittest.TestCase):
    """Expense and Income."""

    def test_expense_is_negative(self):
        self.assertEqual(Expense(50, date(2026, 10, 1), "FOOD").signed_amount(), -50)

    def test_income_is_positive(self):
        self.assertEqual(Income(200, date(2026, 10, 1)).signed_amount(), 200)

    def test_amount_must_be_positive(self):
        with self.assertRaises(ValueError):
            Expense(0, date(2026, 10, 1), "FOOD")
        with self.assertRaises(ValueError):
            Income(-5, date(2026, 10, 1))

    def test_unknown_category(self):
        with self.assertRaises(ValueError):
            Expense(10, date(2026, 10, 1), "PIZZA")


class TestStay(unittest.TestCase):
    """Balance, spending and budget of a Stay."""

    def setUp(self):
        self.stay = make_stay()
        self.stay.add(Income(500, date(2026, 10, 1), "Grant"))
        self.stay.add(Expense(100, date(2026, 10, 1), "FOOD"))
        self.stay.add(Expense(50, date(2026, 10, 2), "FOOD"))
        self.stay.add(Expense(300, date(2026, 10, 3), "HOUSING"))

    def test_end_before_start(self):
        with self.assertRaises(ValueError):
            Stay("Prague", date(2026, 10, 10), date(2026, 10, 1), 1000)

    def test_budget_must_be_positive(self):
        with self.assertRaises(ValueError):
            Stay("Prague", date(2026, 10, 1), date(2026, 10, 10), 0)

    def test_empty_stay(self):
        stay = make_stay()
        self.assertEqual(stay.balance(), 0)
        self.assertEqual(stay.total_spent(), 0)
        self.assertEqual(stay.remaining_budget(), 1000)

    def test_balance(self):
        self.assertEqual(self.stay.balance(), 500 - 100 - 50 - 300)

    def test_total_spent(self):
        self.assertEqual(self.stay.total_spent(), 450)

    def test_spent_by_category(self):
        self.assertEqual(self.stay.spent_by_category(), {"FOOD": 150, "HOUSING": 300})

    def test_remaining_budget(self):
        self.assertEqual(self.stay.remaining_budget(), 550)


class TestDays(unittest.TestCase):
    """Days left and money per day (the stay is 1-10 October)."""

    def test_days_left_before_start(self):
        self.assertEqual(make_stay().days_left(date(2026, 9, 20)), 10)

    def test_days_left_first_day(self):
        self.assertEqual(make_stay().days_left(date(2026, 10, 1)), 10)

    def test_days_left_last_day(self):
        self.assertEqual(make_stay().days_left(date(2026, 10, 10)), 1)

    def test_days_left_after_end(self):
        self.assertEqual(make_stay().days_left(date(2026, 10, 11)), 0)

    def test_daily_allowance(self):
        stay = make_stay()
        stay.add(Expense(200, date(2026, 10, 1), "FOOD"))
        # 800 left, 5 days left (6, 7, 8, 9, 10)
        self.assertEqual(stay.daily_allowance(date(2026, 10, 6)), 160)

    def test_daily_allowance_over_budget(self):
        stay = make_stay()
        stay.add(Expense(1500, date(2026, 10, 1), "TRAVEL"))
        self.assertEqual(stay.daily_allowance(date(2026, 10, 2)), 0)

    def test_daily_allowance_after_end(self):
        self.assertEqual(make_stay().daily_allowance(date(2026, 11, 1)), 0)


if __name__ == "__main__":
    unittest.main()
