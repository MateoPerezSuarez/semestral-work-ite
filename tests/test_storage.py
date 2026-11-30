"""Tests of src/storage.py: a Stay is saved to JSON and read back the same."""

import os
import tempfile
import unittest
from datetime import date

from src.models import Expense, Income, Stay
from src.storage import load_stay, save_stay, stay_from_dict, stay_to_dict


def make_stay():
    """Stay with one income and one expense."""
    stay = Stay("Prague", date(2026, 10, 1), date(2026, 10, 10), 1000, "CZK")
    stay.add(Income(500, date(2026, 10, 1), "Grant"))
    stay.add(Expense(100, date(2026, 10, 2), "FOOD", "Groceries"))
    return stay


class TestStorage(unittest.TestCase):
    """Conversion to dict and to a file."""

    def test_to_dict(self):
        """A stay is converted to a dict with dates as text."""
        data = stay_to_dict(make_stay())
        self.assertEqual(data["city"], "Prague")
        self.assertEqual(data["start"], "2026-10-01")
        self.assertEqual(data["transactions"][1],
                         {"kind": "expense", "amount": 100, "date": "2026-10-02",
                          "description": "Groceries", "category": "FOOD"})

    def test_dict_round_trip(self):
        """Converting to a dict and back gives the same data."""
        data = stay_to_dict(make_stay())
        self.assertEqual(stay_to_dict(stay_from_dict(data)), data)

    def test_unknown_kind(self):
        """An unknown transaction kind is rejected."""
        data = stay_to_dict(make_stay())
        data["transactions"][0]["kind"] = "gift"
        with self.assertRaises(ValueError):
            stay_from_dict(data)

    def test_file_round_trip(self):
        """A stay saved to a file is loaded back the same."""
        with tempfile.TemporaryDirectory() as folder:
            path = os.path.join(folder, "stay.json")
            save_stay(make_stay(), path)
            stay = load_stay(path)
        self.assertEqual(stay.city, "Prague")
        self.assertEqual(stay.balance(), 400)
        self.assertEqual(len(stay.transactions), 2)


if __name__ == "__main__":
    unittest.main()
