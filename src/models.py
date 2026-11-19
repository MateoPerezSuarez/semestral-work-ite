"""Data model of Erasmus Budget: money movements and the Erasmus stay.

An ``Expense`` or an ``Income`` is a ``Transaction``. A ``Stay`` keeps a list
of transactions and calculates the balance, the spending and how much money
the student can still spend per day.
"""

from datetime import date

CATEGORIES = ("HOUSING", "FOOD", "TRANSPORT", "LEISURE", "TRAVEL", "UNIVERSITY", "OTHER")


class Transaction:
    """A money movement (base class of Expense and Income)."""

    def __init__(self, amount, day, description=""):
        """Create a movement. The amount must be positive.

        :param amount: money of the movement, always > 0
        :param day: ``datetime.date`` of the movement
        :param description: free text, e.g. "Rent"
        """
        if amount <= 0:
            raise ValueError("Amount must be greater than 0")
        self.amount = float(amount)
        self.day = day
        self.description = description

    def signed_amount(self):
        """Return the amount with sign: negative for expenses, positive for incomes."""
        raise NotImplementedError


class Expense(Transaction):
    """Money that goes out. It always has one of the ``CATEGORIES``."""

    def __init__(self, amount, day, category, description=""):
        """Create an expense. ``category`` must be one of ``CATEGORIES``."""
        super().__init__(amount, day, description)
        if category not in CATEGORIES:
            raise ValueError(f"Unknown category: {category}")
        self.category = category

    def signed_amount(self):
        """Return the amount as a negative number."""
        return -self.amount


class Income(Transaction):
    """Money that comes in (grant, family, job...)."""

    def signed_amount(self):
        """Return the amount as a positive number."""
        return self.amount


class Stay:
    """An Erasmus stay in one city, with a total budget and its movements."""

    def __init__(self, city, start, end, budget, currency="EUR"):
        """Create a stay.

        :param city: city of the stay
        :param start: first day (``datetime.date``)
        :param end: last day (``datetime.date``), not before ``start``
        :param budget: money the student plans to spend in the whole stay, > 0
        :param currency: currency code of all the amounts, e.g. "CZK"
        """
        if end < start:
            raise ValueError("End date cannot be before start date")
        if budget <= 0:
            raise ValueError("Budget must be greater than 0")
        self.city = city
        self.start = start
        self.end = end
        self.budget = float(budget)
        self.currency = currency
        self.transactions = []

    def add(self, transaction):
        """Add an Expense or an Income to the stay."""
        self.transactions.append(transaction)

    def balance(self):
        """Return incomes minus expenses."""
        return sum(t.signed_amount() for t in self.transactions)

    def total_spent(self):
        """Return the sum of all the expenses."""
        return sum(t.amount for t in self.transactions if isinstance(t, Expense))

    def spent_by_category(self):
        """Return a dict ``{category: money spent}`` with only the used categories."""
        result = {}
        for t in self.transactions:
            if isinstance(t, Expense):
                result[t.category] = result.get(t.category, 0) + t.amount
        return result

    def remaining_budget(self):
        """Return the budget minus the expenses (negative if over budget)."""
        return self.budget - self.total_spent()

    def days_left(self, today):
        """Return the days left in the stay, counting ``today`` (0 if it is over)."""
        if today > self.end:
            return 0
        first = max(today, self.start)
        return (self.end - first).days + 1

    def daily_allowance(self, today):
        """Return how much can be spent per day to finish the stay within budget."""
        days = self.days_left(today)
        if days == 0 or self.remaining_budget() <= 0:
            return 0.0
        return self.remaining_budget() / days


def parse_date(text):
    """Convert a 'YYYY-MM-DD' string to a ``datetime.date``."""
    return date.fromisoformat(text)
