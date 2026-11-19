"""Command line interface of Erasmus Budget.

Commands (all of them read and write the JSON file given with ``--file``)::

    new      --city C --start YYYY-MM-DD --end YYYY-MM-DD --budget N [--currency X]
    expense  AMOUNT CATEGORY [--date D] [--description T]
    income   AMOUNT [--date D] [--description T]
    list
    summary  [--today D]
"""

import argparse
from datetime import date

from src.models import CATEGORIES, Expense, Income, Stay, parse_date
from src.storage import load_stay, save_stay

DEFAULT_FILE = "stay.json"


def format_list(stay):
    """Return the transactions of the stay as text, one per line, oldest first."""
    if not stay.transactions:
        return "No transactions yet."
    lines = []
    for t in sorted(stay.transactions, key=lambda t: t.day):
        label = t.category if isinstance(t, Expense) else "INCOME"
        lines.append(f"{t.day}  {label:<10} {t.signed_amount():>10.2f}  {t.description}")
    return "\n".join(lines)


def format_summary(stay, today):
    """Return the summary of the stay on the day ``today`` as text."""
    cur = stay.currency
    lines = [
        f"Stay in {stay.city} ({stay.start} to {stay.end})",
        f"Budget:           {stay.budget:10.2f} {cur}",
        f"Spent:            {stay.total_spent():10.2f} {cur}",
        f"Remaining budget: {stay.remaining_budget():10.2f} {cur}",
        f"Balance:          {stay.balance():10.2f} {cur}",
        f"Days left:        {stay.days_left(today):10d}",
        f"Per day:          {stay.daily_allowance(today):10.2f} {cur}",
    ]
    by_category = stay.spent_by_category()
    if by_category:
        lines.append("Spent by category:")
        for category, amount in sorted(by_category.items()):
            lines.append(f"  {category:<10} {amount:10.2f} {cur}")
    if stay.remaining_budget() < 0:
        lines.append("WARNING: you are over budget!")
    return "\n".join(lines)


def build_parser():
    """Create the argparse parser with all the commands."""
    parser = argparse.ArgumentParser(prog="main.py", description="Budget for Erasmus students")
    parser.add_argument("--file", default=DEFAULT_FILE, help="JSON file of the stay")
    commands = parser.add_subparsers(dest="command", required=True)

    new = commands.add_parser("new", help="create a new stay")
    new.add_argument("--city", required=True)
    new.add_argument("--start", required=True, type=parse_date)
    new.add_argument("--end", required=True, type=parse_date)
    new.add_argument("--budget", required=True, type=float)
    new.add_argument("--currency", default="EUR")

    expense = commands.add_parser("expense", help="add an expense")
    expense.add_argument("amount", type=float)
    expense.add_argument("category", type=str.upper, choices=CATEGORIES)

    income = commands.add_parser("income", help="add an income")
    income.add_argument("amount", type=float)

    for cmd in (expense, income):
        cmd.add_argument("--date", type=parse_date, default=date.today())
        cmd.add_argument("--description", default="")

    commands.add_parser("list", help="show all the transactions")
    summary = commands.add_parser("summary", help="show the budget summary")
    summary.add_argument("--today", type=parse_date, default=date.today())
    return parser


def run(args):
    """Execute one parsed command and return the text to print."""
    if args.command == "new":
        stay = Stay(args.city, args.start, args.end, args.budget, args.currency.upper())
        save_stay(stay, args.file)
        return f"Stay in {stay.city} saved in {args.file}"

    stay = load_stay(args.file)
    if args.command == "expense":
        stay.add(Expense(args.amount, args.date, args.category, args.description))
    elif args.command == "income":
        stay.add(Income(args.amount, args.date, args.description))
    elif args.command == "list":
        return format_list(stay)
    elif args.command == "summary":
        return format_summary(stay, args.today)
    save_stay(stay, args.file)
    return f"{args.command.capitalize()} of {args.amount:.2f} {stay.currency} added"


def main(argv=None):
    """Entry point: parse ``argv``, run the command and return the exit code."""
    args = build_parser().parse_args(argv)
    try:
        print(run(args))
        return 0
    except FileNotFoundError:
        print(f"Error: {args.file} not found. Create a stay first with the 'new' command.")
    except ValueError as error:
        print(f"Error: {error}")
    return 1
