"""Save and load a Stay as a JSON file.

File format (dates are 'YYYY-MM-DD')::

    {
      "city": "Prague", "start": "2026-09-15", "end": "2027-01-31",
      "budget": 85000, "currency": "CZK",
      "transactions": [
        {"kind": "expense", "amount": 9000, "date": "2026-09-15",
         "category": "HOUSING", "description": "Rent"},
        {"kind": "income", "amount": 15000, "date": "2026-09-15",
         "description": "Erasmus grant"}
      ]
    }
"""

import json

from src.models import Expense, Income, Stay, parse_date


def stay_to_dict(stay):
    """Convert a Stay into a dict that can be written as JSON."""
    transactions = []
    for t in stay.transactions:
        item = {
            "kind": "expense" if isinstance(t, Expense) else "income",
            "amount": t.amount,
            "date": t.day.isoformat(),
            "description": t.description,
        }
        if isinstance(t, Expense):
            item["category"] = t.category
        transactions.append(item)
    return {
        "city": stay.city,
        "start": stay.start.isoformat(),
        "end": stay.end.isoformat(),
        "budget": stay.budget,
        "currency": stay.currency,
        "transactions": transactions,
    }


def stay_from_dict(data):
    """Build a Stay (with its transactions) from a dict read from JSON."""
    stay = Stay(data["city"], parse_date(data["start"]), parse_date(data["end"]),
                data["budget"], data.get("currency", "EUR"))
    for item in data.get("transactions", []):
        day = parse_date(item["date"])
        description = item.get("description", "")
        if item["kind"] == "expense":
            stay.add(Expense(item["amount"], day, item["category"], description))
        elif item["kind"] == "income":
            stay.add(Income(item["amount"], day, description))
        else:
            raise ValueError(f"Unknown transaction kind: {item['kind']}")
    return stay


def save_stay(stay, path):
    """Write the stay to the JSON file ``path``."""
    with open(path, "w", encoding="utf-8") as f:
        json.dump(stay_to_dict(stay), f, indent=2, ensure_ascii=False)


def load_stay(path):
    """Read the stay from the JSON file ``path``."""
    with open(path, encoding="utf-8") as f:
        return stay_from_dict(json.load(f))
