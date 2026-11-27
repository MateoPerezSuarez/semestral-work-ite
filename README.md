# Erasmus Budget

Budget tool for Erasmus students: register your stay, expenses and incomes, and see
how much budget is left and **how much you can spend per day** until the stay ends.

- Command line program (`main.py`), with tests.
- Web app (`web/`), with login and data in Supabase.

Diagrams: [docs/diagrams.md](docs/diagrams.md) · Tests: [docs/tests.md](docs/tests.md)

## Installation

Python 3.9+. No extra packages.

```bash
git clone https://github.com/MateoPerezSuarez/semestral-work-ite.git
cd semestral-work-ite
```

## Usage

Data is stored in a JSON file (`stay.json`, or `--file PATH`). Dates are `YYYY-MM-DD`
(default: today).

```bash
python main.py new --city Prague --start 2026-09-15 --end 2027-01-31 --budget 85000 --currency CZK
python main.py income 15000 --description "Erasmus grant"
python main.py expense 9000 HOUSING --date 2026-10-01 --description "Rent"
python main.py list
python main.py summary
```

Categories: `HOUSING, FOOD, TRANSPORT, LEISURE, TRAVEL, UNIVERSITY, OTHER`.

Example output:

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

Errors are printed as `Error: ...` with exit code 1.

Tests: `python test_main.py`

### Web app

```bash
python serve_web.py
```

Opens http://localhost:3000. Pages: Home (stay and transactions), Trips (with their own
currency, converted via [Frankfurter](https://frankfurter.dev)) and Statistics.
Languages: EN, CS, ES. Database schema and demo account are in `DATABASE/`.

## Limitations

- CLI: one stay per file, one currency, no editing or deleting transactions.
- Web: trips are converted with today's rate and need internet.
- Web app has no automated tests.

## License

[MIT](LICENSE)
