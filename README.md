# Erasmus Budget

Budget app for Erasmus students: stays, expenses, incomes and limits per category.

## Structure

| Folder | What it is |
|---|---|
| `src/erasmusbudget/` | Java model (User, ErasmusStay, Transaction, Expense, Income) |
| `DATABASE/` | Database: `supabase_schema.sql` (current, PostgreSQL on Supabase) and the old SQLite version (`schema.sql`, `sample_data.sql`, `queries.sql`, `erasmus.db`) |
| `web/` | Login / register page (Supabase Auth) with an animated map of Europe |

## Database (Supabase)

Project `infor_tech` (`https://fokakdgegusnrgrrbjdx.supabase.co`).
The schema in `DATABASE/supabase_schema.sql` is already applied. It has:

- `users` — one row per account, created automatically by the trigger
  `on_auth_user_created` when someone registers (takes `name` and `home_currency`
  from the register form).
- `stays`, `category_limits`, `transactions` — same model as the Java classes.
- Row Level Security on every table: each user only sees their own data.

## Login web

```bash
npx --yes http-server@14.1.1 web -p 3000 -c-1
```

Open http://localhost:3000.

1. **Sign up**: name, email, password and home currency. Supabase sends an
   email with a confirmation link.
2. The link brings you back to the page already logged in.
3. Until the email is confirmed, login says so and lets you resend the email.

### The app (`app.html`, after login)

Side menu (collapsible on desktop, drawer on mobile) with:

| Section | What you can do |
|---|---|
| **Dashboard** | Monthly budget, spent, remaining, how much you can spend per day, and a calendar of the month: each day turns redder the more of the *daily* budget (monthly budget ÷ days of the month) you spent. Click a day to see and add its movements. |
| **My stay** | Create / edit the stay (city, dates, currency), monthly and total budget, monthly limits per category. |
| **Trips** | Create trips with their own budget, add expenses to them, edit or delete them. |
| **Expenses** | All incomes and expenses of a month, add or delete them. |

Code: `web/app/main.js` (menu + router), `web/app/views/*.js` (one file per section),
`web/app/data.js` (Supabase queries), `web/app/forms.js`, `web/app/ui.js`.

**Currencies** (`web/app/currency.js`):

- Every expense can be typed in any currency. It is converted to the stay's local
  currency with the European Central Bank rate of that day (free API
  [Frankfurter](https://frankfurter.dev), no key needed) and the original amount,
  currency and rate are saved too (`original_amount`, `original_currency`, `exchange_rate`).
- Each trip can have the local currency of its destination; its expenses use it by default.
- *Main currency* (side menu or *My stay*): changing it converts the whole stay with the
  database function `change_stay_currency` (all or nothing): each movement with the ECB rate
  of its own day (one time-series request), budgets and limits with today's rate. What was
  really paid stays in `original_amount`; if it was paid in the new currency, that exact
  amount is used, so going back and forth doesn't change the expenses.
- *Secondary currency* (side menu): every total also shows, in small, its value in
  that currency at today's rate. It is saved per user (`users.secondary_currency`).

**Demo account:** `DATABASE/seed_demo.sql` creates a test user with a stay in Prague,
trips and two months of expenses (the email and password are at the top of that file).

### Languages

The app is in **English** by default. The EN / CS / ES buttons on the card
switch to Czech or Spanish (the choice is remembered in the browser).
Texts are in `web/i18n.js` (login) and `web/strings-app.js` (app): any new text needs the three languages.
The Supabase emails (confirmation, password reset) use the templates in
*Authentication → Emails → Templates*, which are in English.

### Supabase settings (dashboard → Authentication)

- **Sign In / Providers → Email → Confirm email**: must be ON.
- **URL Configuration → Site URL**: `http://localhost:3000`
  (and add it to *Redirect URLs*, plus the real URL if you deploy the page).
- **Emails**: the built-in mail server only sends a few emails per hour and only
  to members of the Supabase organization. To send to any address, set up a
  custom SMTP (e.g. Resend, Brevo, Gmail) in *Authentication → Emails → SMTP Settings*.
