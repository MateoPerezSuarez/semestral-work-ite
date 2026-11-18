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

### Languages

The app is in **English** by default. The EN / CS / ES buttons on the card
switch to Czech or Spanish (the choice is remembered in the browser).
All texts are in `web/i18n.js`: any new text needs the three languages.
The Supabase emails (confirmation, password reset) use the templates in
*Authentication → Emails → Templates*, which are in English.

### Supabase settings (dashboard → Authentication)

- **Sign In / Providers → Email → Confirm email**: must be ON.
- **URL Configuration → Site URL**: `http://localhost:3000`
  (and add it to *Redirect URLs*, plus the real URL if you deploy the page).
- **Emails**: the built-in mail server only sends a few emails per hour and only
  to members of the Supabase organization. To send to any address, set up a
  custom SMTP (e.g. Resend, Brevo, Gmail) in *Authentication → Emails → SMTP Settings*.
