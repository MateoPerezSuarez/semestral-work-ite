-- =====================================================================
--  Sample data: the same example as Main.java (a semester in Kraków)
--  Run after schema.sql
-- =====================================================================

PRAGMA foreign_keys = ON;

-- new User("Ana", "ana@example.com", "EUR")
INSERT INTO users (name, email, home_currency)
VALUES ('Ana', 'ana@example.com', 'EUR');

-- new ErasmusStay(...) + ana.addStay(krakow) + krakow.setBudget(15000)
-- Dates relative to today, like in Main
INSERT INTO stays (user_id, city, country, university, start_date, end_date, local_currency, total_limit)
VALUES ((SELECT id FROM users WHERE email = 'ana@example.com'),
        'Kraków', 'Poland', 'Jagiellonian University',
        date('now', '-45 days'), date('now', '+100 days'), 'PLN', 15000);

-- krakow.setCategoryLimit(...)
INSERT INTO category_limits (stay_id, category, monthly_limit) VALUES
    ((SELECT id FROM stays WHERE city = 'Kraków'), 'HOUSING', 2300),
    ((SELECT id FROM stays WHERE city = 'Kraków'), 'FOOD',    700),
    ((SELECT id FROM stays WHERE city = 'Kraków'), 'LEISURE', 400);

-- krakow.addTransaction(new Income(...))
INSERT INTO transactions (stay_id, kind, amount, date, description, source) VALUES
    ((SELECT id FROM stays WHERE city = 'Kraków'), 'INCOME', 6450, date('now', '-45 days'), 'Erasmus grant',     'ERASMUS_GRANT'),
    ((SELECT id FROM stays WHERE city = 'Kraków'), 'INCOME', 1290, date('now'),             'Help from parents', 'FAMILY');

-- krakow.addTransaction(new Expense(...))
INSERT INTO transactions (stay_id, kind, amount, date, description, category, payment_method) VALUES
    ((SELECT id FROM stays WHERE city = 'Kraków'), 'EXPENSE', 2200, date('now', '-45 days'), 'Rent month 1',        'HOUSING',   'BANK_TRANSFER'),
    ((SELECT id FROM stays WHERE city = 'Kraków'), 'EXPENSE', 2200, date('now'),             'Rent month 2',        'HOUSING',   'BANK_TRANSFER'),
    ((SELECT id FROM stays WHERE city = 'Kraków'), 'EXPENSE', 160,  date('now'),             'Transport pass',      'TRANSPORT', 'CARD'),
    ((SELECT id FROM stays WHERE city = 'Kraków'), 'EXPENSE', 650,  date('now'),             'Groceries',           'FOOD',      'CARD'),
    ((SELECT id FROM stays WHERE city = 'Kraków'), 'EXPENSE', 80,   date('now'),             'Dinner with friends', 'FOOD',      'BIZUM'),
    ((SELECT id FROM stays WHERE city = 'Kraków'), 'EXPENSE', 390,  date('now'),             'Weekend in Prague',   'TRAVEL',    'CARD');
