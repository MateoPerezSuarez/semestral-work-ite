// Expenses & incomes of a month: totals, list, add form.
import { t } from "../../i18n.js";
import { h, toISO, pageHeader, stat, noStayState, mount, dual } from "../ui.js";
import { listTransactions, listTrips } from "../data.js";
import { transactionForm, transactionList } from "../forms.js";

export const titleKey = "navExpenses";

let month = null;      // 'YYYY-MM'
let filter = "ALL";    // ALL | EXPENSE | INCOME

export async function render(root, ctx) {
  const stay = ctx.state.stay;
  if (!stay) {
    mount(root, pageHeader(t("navExpenses")), noStayState());
    return;
  }
  const now = new Date();
  if (!month) month = toISO(now).slice(0, 7);
  const [y, m] = month.split("-").map(Number);
  const from = `${month}-01`;
  const to = toISO(new Date(y, m, 0));

  const [txs, trips] = await Promise.all([listTransactions(stay.id, { from, to }), listTrips(stay.id)]);
  const cur = stay.local_currency;

  const income = txs.filter((x) => x.kind === "INCOME").reduce((s, x) => s + Number(x.amount), 0);
  const expense = txs.filter((x) => x.kind === "EXPENSE").reduce((s, x) => s + Number(x.amount), 0);
  const shown = filter === "ALL" ? txs : txs.filter((x) => x.kind === filter);

  const monthInput = h("input", {
    type: "month", value: month, "aria-label": t("month"),
    onchange: (e) => { if (e.target.value) { month = e.target.value; ctx.rerender(); } },
  });

  const filterBtn = (value, key) => h("button", {
    type: "button", class: "seg-btn", "aria-pressed": String(filter === value),
    onclick: () => { filter = value; ctx.rerender(); },
  }, t(key));

  mount(root,
    pageHeader(t("navExpenses"), t("expensesSubtitle"), monthInput),
    h("div", { class: "stats" },
      stat(t("incomes"), dual(income, cur), null, "ok"),
      stat(t("expenses"), dual(expense, cur)),
      stat(t("net"), dual(income - expense, cur), null, income - expense < 0 ? "danger" : "ok")),
    h("div", { class: "two-col" },
      h("section", { class: "card" },
        h("div", { class: "card-head" },
          h("h2", {}, t("movements")),
          h("div", { class: "segmented small", role: "group", "aria-label": t("filter") },
            filterBtn("ALL", "all"), filterBtn("EXPENSE", "expensesShort"), filterBtn("INCOME", "incomesShort"))),
        shown.length
          ? transactionList(shown, { currency: cur, trips, onChange: ctx.rerender })
          : h("p", { class: "muted small" }, t("noMovementsMonth"))),
      h("section", { class: "card" },
        h("h2", {}, t("addMovement")),
        transactionForm({ stay, trips, onSaved: ctx.rerender }))));
}
