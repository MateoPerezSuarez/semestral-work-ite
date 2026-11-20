# Erasmus Budget

Small budget tool for Erasmus students. You create your stay (city, dates, total
budget), add your expenses and incomes, and it tells you how much you have spent,
how much budget is left and **how much you can spend per day** until the end of the stay.

There are two ways to use it:

- **Command line program in Python** (`main.py`): the main program, with tests.
- **Web app** (`web/`): the same idea in the browser, with login and data in Supabase.

## Structure

| Path | What it is |
|---|---|
| `main.py` | Runs the program |
| `src/models.py` | `Transaction`, `Expense`, `Income`, `Stay` and the calculations |
| `src/storage.py` | Saves / loads a stay as a JSON file |
| `src/cli.py` | The commands (`new`, `expense`, `income`, `list`, `summary`) |
| `tests/` + `test_main.py` | Automated tests ([docs/tests.md](docs/tests.md)) |
| `examples/prague.json` | Example stay |
| `docs/diagrams.md` | Class diagram, program flow and database diagram |
| `web/` | Web app (HTML + JavaScript) |
| `DATABASE/` | Database of the web app and a demo account |

## Installation

You only need **Python 3.9 or newer**. No extra packages are used
(`requirements.txt` is empty on purpose).

```bash
git clone https://github.com/MateoPerezSuarez/semestral-work-ite.git
cd semestral-work-ite
```

## Usage (command line)

Every command reads and writes a JSON file (`stay.json` by default, or `--file PATH`).
Dates are `YYYY-MM-DD`; if `--date` is not given, today is used.

```bash
python main.py new --city Prague --start 2026-09-15 --end 2027-01-31 --budget 85000 --currency CZK
python main.py income 15000 --description "Erasmus grant"
python main.py expense 9000 HOUSING --date 2026-10-01 --description "Rent"
python main.py list
python main.py summary
```

Categories: `HOUSING, FOOD, TRANSPORT, LEISURE, TRAVEL, UNIVERSITY, OTHER`.

Example with the file in `examples/`:

```
$ python main.py --file examples/prague.json summary --today 2026-11-18
Stay in Prague (2026-09-15 to 2027-01-31)
Budget:             85000.00 CZK
Spent:              20400.00 CZK
Remaining budget:   64600.00 CZK
Balance:             -400.00 CZK
Days left:                75
Per day:              861.33 CZK
Spent by category:
  FOOD           650.00 CZK
  HOUSING      18000.00 CZK
  TRANSPORT      550.00 CZK
  TRAVEL        1200.00 CZK
```

- **Per day** = remaining budget ÷ days left (0 if the stay is over or the budget is used up).
- **Balance** = incomes − expenses.
- Errors (wrong date, amount ≤ 0, missing file...) are printed as `Error: ...` with exit code 1.

## Tests

```bash
python test_main.py
```

Approach and the sample inputs/outputs: [docs/tests.md](docs/tests.md).

## Web app

```bash
npx --yes http-server@14.1.1 web -p 3000 -c-1
```

Open http://localhost:3000, sign up (Supabase sends a confirmation email) and log in.
The app has one page: your stay, the summary, a form to add expenses/incomes and the list.
Languages: English (default), Czech and Spanish.

- `web/login.js`: login and sign up. `web/app.js`: the app. `web/i18n.js`: texts.
- Database: `DATABASE/supabase_schema.sql` (tables `users`, `stays`, `transactions`,
  with Row Level Security so each user only sees their own data).
- Demo account: `DATABASE/seed_demo.sql` (email and password at the top of the file).

## Limitations

- One currency per stay; there is no currency conversion.
- The command line program keeps one stay per JSON file.
- Transactions cannot be edited or deleted from the command line (only in the web app).
- The web app is not covered by automated tests (its calculations repeat the ones in `src/models.py`).
- The free Supabase email service only sends a few emails per hour.

## License

[MIT](LICENSE)
