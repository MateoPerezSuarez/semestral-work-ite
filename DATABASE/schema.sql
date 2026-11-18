-- =====================================================================
--  Erasmus Budget - Database schema (SQLite)
--  One table per class of src/erasmusbudget:
--    User              -> users
--    ErasmusStay       -> stays            (+ category_limits for the Map)
--    Transaction       -> transactions     (Expense and Income in the same
--      Expense / Income                     table, told apart by "kind")
--
--  SQLite types used:
--    TEXT -> String, UUID and dates ('YYYY-MM-DD', like LocalDate)
--    REAL -> double
-- =====================================================================

-- SQLite only checks foreign keys if this is ON (once per connection)
PRAGMA foreign_keys = ON;

DROP TABLE IF EXISTS transactions;
DROP TABLE IF EXISTS category_limits;
DROP TABLE IF EXISTS stays;
DROP TABLE IF EXISTS users;

-- ---------------------------------------------------------------------
-- User: name, email, homeCurrency
-- ---------------------------------------------------------------------
CREATE TABLE users (
    id             TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
    name           TEXT NOT NULL,
    email          TEXT UNIQUE,
    home_currency  TEXT NOT NULL DEFAULT 'EUR' CHECK (length(home_currency) = 3)
);

-- ---------------------------------------------------------------------
-- ErasmusStay: one user has many stays (List<ErasmusStay> stays)
-- total_limit = 0 means "no budget set", like in the Java class
-- ---------------------------------------------------------------------
CREATE TABLE stays (
    id              TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
    user_id         TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    city            TEXT NOT NULL,
    country         TEXT,
    university      TEXT,
    start_date      TEXT NOT NULL,
    end_date        TEXT NOT NULL,
    local_currency  TEXT NOT NULL CHECK (length(local_currency) = 3),
    total_limit     REAL NOT NULL DEFAULT 0 CHECK (total_limit >= 0),
    CHECK (end_date >= start_date)
);

-- ---------------------------------------------------------------------
-- Map<Category, Double> monthlyLimits of ErasmusStay
-- One row per (stay, category): a category can only have one limit
-- ---------------------------------------------------------------------
CREATE TABLE category_limits (
    stay_id        TEXT NOT NULL REFERENCES stays(id) ON DELETE CASCADE,
    category       TEXT NOT NULL
                   CHECK (category IN ('HOUSING','FOOD','TRANSPORT','LEISURE',
                                       'TRAVEL','UNIVERSITY','OTHER')),
    monthly_limit  REAL NOT NULL CHECK (monthly_limit > 0),
    PRIMARY KEY (stay_id, category)
);

-- ---------------------------------------------------------------------
-- Transaction (abstract) + Expense + Income  ->  one single table
-- "kind" says which subclass the row is (single table inheritance):
--   EXPENSE -> category required (+ optional payment_method), no source
--   INCOME  -> source required, no category, no payment_method
-- ---------------------------------------------------------------------
CREATE TABLE transactions (
    id              TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
    stay_id         TEXT NOT NULL REFERENCES stays(id) ON DELETE CASCADE,
    kind            TEXT NOT NULL CHECK (kind IN ('EXPENSE','INCOME')),
    amount          REAL NOT NULL CHECK (amount > 0),
    date            TEXT NOT NULL,
    description     TEXT,

    -- Expense attributes
    category        TEXT CHECK (category IN ('HOUSING','FOOD','TRANSPORT','LEISURE',
                                             'TRAVEL','UNIVERSITY','OTHER')),
    payment_method  TEXT CHECK (payment_method IN ('CASH','CARD','BANK_TRANSFER','BIZUM')),

    -- Income attributes
    source          TEXT CHECK (source IN ('ERASMUS_GRANT','NATIONAL_GRANT','FAMILY','JOB','OTHER')),

    CHECK (
        (kind = 'EXPENSE' AND category IS NOT NULL AND source IS NULL)
     OR (kind = 'INCOME'  AND source   IS NOT NULL AND category IS NULL
                          AND payment_method IS NULL)
    )
);

-- Speeds up "all the transactions of a stay" (the most common query)
CREATE INDEX idx_transactions_stay ON transactions(stay_id);
CREATE INDEX idx_stays_user        ON stays(user_id);
