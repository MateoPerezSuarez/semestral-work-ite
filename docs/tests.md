# Tests

Run: `python test_main.py` (uses `unittest`, runs every file in `tests/`).

## Approach

| File | Tests | Kind |
|---|---|---|
| `tests/test_models.py` | Calculations of `Expense`, `Income`, `Stay` | Unit |
| `tests/test_storage.py` | Save/load JSON | Unit |
| `tests/test_cli.py` | Commands as a user runs them | Integration |

- Most tests cover the calculations, with small examples checkable by hand.
- Boundary dates (before, first day, last day, after the stay) to catch off-by-one errors.
- Invalid inputs must raise an error.
- `today` is a parameter and files are temporary, so tests are repeatable.
- The web app was tested by hand.

## Sample inputs and outputs

### Transactions

| Input | Output |
|---|---|
| `Expense(50, 2026-10-01, "FOOD").signed_amount()` | `-50` |
| `Income(200, 2026-10-01).signed_amount()` | `200` |
| `Expense(0, ..., "FOOD")` / `Income(-5, ...)` | `ValueError` |
| `Expense(10, ..., "PIZZA")` | `ValueError` |

### Stay

Stay 2026-10-01 to 2026-10-10, budget 1000; income 500; expenses FOOD 100, FOOD 50, HOUSING 300.

| Input | Output |
|---|---|
| `balance()` | `50` |
| `total_spent()` | `450` |
| `spent_by_category()` | `{"FOOD": 150, "HOUSING": 300}` |
| `remaining_budget()` | `550` |
| Empty stay: `balance()`, `total_spent()`, `remaining_budget()` | `0`, `0`, `1000` |
| End before start / budget 0 | `ValueError` |

### Days and money per day

| Input | Output |
|---|---|
| `days_left(2026-09-20)` | `10` |
| `days_left(2026-10-01)` | `10` |
| `days_left(2026-10-10)` | `1` |
| `days_left(2026-10-11)` | `0` |
| Expense 200, `daily_allowance(2026-10-06)` | `160` |
| Expense 1500, `daily_allowance(2026-10-02)` | `0` |
| `daily_allowance(2026-11-01)` | `0` |

### Storage

| Input | Output |
|---|---|
| `stay_to_dict(stay)` | `"start": "2026-10-01"`, expense `{"kind": "expense", "amount": 100, "date": "2026-10-02", "description": "Groceries", "category": "FOOD"}` |
| `stay_to_dict(stay_from_dict(d))` | `d` |
| Transaction with `"kind": "gift"` | `ValueError` |
| `save_stay` + `load_stay` | city `Prague`, balance `400`, 2 transactions |

### Commands

| Commands | Output |
|---|---|
| `new --city Prague --start 2026-10-01 --end 2026-10-10 --budget 1000 --currency CZK` | `Stay in Prague saved ...`, exit 0 |
| `income 500`, `expense 200 food`, `summary --today 2026-10-06` | `Spent: 200.00`, `Balance: 300.00`, `Per day: 160.00` |
| `expense 45.5 FOOD --date 2026-10-02 --description Pizza`, `list` | `2026-10-02  FOOD  -45.50  Pizza` |
| `expense 1200 TRAVEL`, `summary` | `over budget` |
| `list` without file | `Error: ... not found ...`, exit 1 |
| `new` with end before start | `Error: End date cannot be before start date`, exit 1 |
| `expense -5 FOOD` | `Error: Amount must be greater than 0`, exit 1 |
