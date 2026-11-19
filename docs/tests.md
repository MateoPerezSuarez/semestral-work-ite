# Tests

Run all of them with:

```bash
python test_main.py
```

`test_main.py` finds every `test_*.py` file in `tests/` and runs it with `unittest`
(from the Python standard library, so nothing has to be installed).
It returns exit code 0 when all the tests pass and 1 otherwise.

## Approach

The program has three parts, and each one has its own test file:

| File | What it tests | Kind of test |
|---|---|---|
| `tests/test_models.py` | Calculations of `Expense`, `Income` and `Stay` | Unit tests |
| `tests/test_storage.py` | Saving a stay to JSON and reading it back | Unit tests + one with a real file |
| `tests/test_cli.py` | The commands, run like a user would | Integration tests |

Why this way:

- **The calculations are the important part**, so most tests are there. Each test checks
  one small example that can be calculated by hand.
- **Boundary values** for the dates: before the stay, first day, last day and after the stay.
  Off-by-one errors are the most likely mistake when counting days.
- **Invalid inputs** must be rejected with a clear error (amount ≤ 0, unknown category,
  end before start, budget ≤ 0, missing file).
- **Dates are passed as a parameter** (`today`) instead of using the real date, so the
  tests give the same result any day.
- The CLI and storage tests use a **temporary folder**, so they never touch real data.

The web app (`web/`) is not tested automatically: it only shows the data and uses the
same rules as `src/models.py`, which are tested here. It was tested by hand in the browser.

## Sample inputs and outputs

### Transactions (`test_models.py`)

| Input | Expected output |
|---|---|
| `Expense(50, 2026-10-01, "FOOD").signed_amount()` | `-50` |
| `Income(200, 2026-10-01).signed_amount()` | `200` |
| `Expense(0, ..., "FOOD")` or `Income(-5, ...)` | `ValueError` |
| `Expense(10, ..., "PIZZA")` | `ValueError` (unknown category) |

### Stay (`test_models.py`)

Stay from 2026-10-01 to 2026-10-10, budget 1000, with: income 500, expenses
FOOD 100, FOOD 50, HOUSING 300.

| Method | Expected output |
|---|---|
| `balance()` | `50` (500 − 450) |
| `total_spent()` | `450` |
| `spent_by_category()` | `{"FOOD": 150, "HOUSING": 300}` |
| `remaining_budget()` | `550` |
| Empty stay: `balance()`, `total_spent()`, `remaining_budget()` | `0`, `0`, `1000` |
| `Stay(start=10 Oct, end=1 Oct)` | `ValueError` |
| `Stay(budget=0)` | `ValueError` |

### Days and money per day (`test_models.py`)

Same stay (1–10 October, budget 1000).

| Input | Expected output |
|---|---|
| `days_left(2026-09-20)` (before the stay) | `10` |
| `days_left(2026-10-01)` (first day) | `10` |
| `days_left(2026-10-10)` (last day) | `1` |
| `days_left(2026-10-11)` (after the stay) | `0` |
| Expense 200, `daily_allowance(2026-10-06)` | `160` (800 left / 5 days) |
| Expense 1500 (over budget), `daily_allowance(2026-10-02)` | `0` |
| `daily_allowance(2026-11-01)` (after the stay) | `0` |

### Storage (`test_storage.py`)

| Input | Expected output |
|---|---|
| `stay_to_dict(stay)` | dict with `"start": "2026-10-01"` and the expense as `{"kind": "expense", "amount": 100, "date": "2026-10-02", "description": "Groceries", "category": "FOOD"}` |
| `stay_to_dict(stay_from_dict(d))` | the same dict `d` |
| A transaction with `"kind": "gift"` | `ValueError` |
| `save_stay` then `load_stay` | same city, balance `400`, 2 transactions |

### Commands (`test_cli.py`)

All of them with `--file <temporary file>`.

| Commands | Expected output |
|---|---|
| `new --city Prague --start 2026-10-01 --end 2026-10-10 --budget 1000 --currency CZK` | `Stay in Prague saved ...`, exit code 0, the file exists |
| `income 500`, `expense 200 food`, then `summary --today 2026-10-06` | contains `Spent: 200.00 CZK`, `Balance: 300.00 CZK`, `Per day: 160.00 CZK` |
| `expense 45.5 FOOD --date 2026-10-02 --description Pizza`, then `list` | `2026-10-02  FOOD  -45.50  Pizza` |
| `expense 1200 TRAVEL`, then `summary` | contains `over budget` |
| `list` with no file | `Error: ... not found ...`, exit code 1 |
| `new ... --start 2026-10-10 --end 2026-10-01` | `Error: End date cannot be before start date`, exit code 1 |
| `expense -5 FOOD` | `Error: Amount must be greater than 0`, exit code 1 |

## Result

```
Ran 29 tests in 0.07s

OK
```
