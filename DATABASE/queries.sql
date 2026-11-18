-- =====================================================================
--  Example queries (SQLite): the same results as the methods of ErasmusStay
-- =====================================================================

-- getTransactions(): all the movements of a stay (expenses in negative)
SELECT t.date, t.description, t.kind,
       CASE WHEN t.kind = 'EXPENSE' THEN -t.amount ELSE t.amount END AS signed_amount
FROM transactions t
JOIN stays s ON s.id = t.stay_id
WHERE s.city = 'Kraków'
ORDER BY t.date;

-- getBalance(), getTotalSpent(), getRemaining(), getDaysLeft()
SELECT s.city,
       SUM(CASE WHEN t.kind = 'EXPENSE' THEN -t.amount ELSE t.amount END) AS balance,
       SUM(CASE WHEN t.kind = 'EXPENSE' THEN t.amount ELSE 0 END)         AS total_spent,
       s.total_limit
         - SUM(CASE WHEN t.kind = 'EXPENSE' THEN t.amount ELSE 0 END)     AS budget_remaining,
       MAX(CAST(julianday(s.end_date)
                - julianday(MAX(date('now'), s.start_date)) AS INTEGER) + 1, 0) AS days_left
FROM stays s
JOIN transactions t ON t.stay_id = s.id
GROUP BY s.id;

-- getSpentIn(Category): spending per category during the whole stay
SELECT category, SUM(amount) AS spent
FROM transactions
WHERE kind = 'EXPENSE'
GROUP BY category
ORDER BY spent DESC;

-- getRemaining(Category) and isOverBudget(Category) for this month
-- (over_budget: 1 = true, 0 = false, because SQLite has no BOOLEAN type)
SELECT l.category,
       l.monthly_limit,
       COALESCE(SUM(t.amount), 0)                   AS spent_this_month,
       l.monthly_limit - COALESCE(SUM(t.amount), 0) AS remaining,
       COALESCE(SUM(t.amount), 0) > l.monthly_limit AS over_budget
FROM category_limits l
LEFT JOIN transactions t
       ON t.stay_id  = l.stay_id
      AND t.category = l.category
      AND t.kind     = 'EXPENSE'
      AND strftime('%Y-%m', t.date) = strftime('%Y-%m', 'now')
GROUP BY l.stay_id, l.category, l.monthly_limit;

-- Every user with their stays (User.getStays())
SELECT u.name, s.city, s.country, s.start_date, s.end_date
FROM users u
JOIN stays s ON s.user_id = u.id;
