// My stay: create / edit the Erasmus stay, its budgets and monthly limits per category.
import { t } from "../../i18n.js";
import {
  h, money, todayISO, daysBetween, pageHeader, stat, field, select, toast, progressBar, mount, dual,
} from "../ui.js";
import { listTransactions, getCategoryLimits, saveStay, saveCategoryLimits } from "../data.js";
import { CATEGORIES, CURRENCIES } from "../forms.js";

export const titleKey = "navStay";

export async function render(root, ctx) {
  const stay = ctx.state.stay;
  const today = todayISO();
  const monthStart = today.slice(0, 7) + "-01";

  const [txs, limits] = stay
    ? await Promise.all([listTransactions(stay.id), getCategoryLimits(stay.id)])
    : [[], []];
  const cur = stay?.local_currency || ctx.state.profile?.home_currency || "EUR";

  // ---------- Summary (only when the stay exists) ----------
  let summary = null;
  if (stay) {
    let balance = 0;
    let totalSpent = 0;
    for (const x of txs) {
      const a = Number(x.amount);
      if (x.kind === "EXPENSE") { totalSpent += a; balance -= a; } else balance += a;
    }
    const totalLimit = Number(stay.total_limit);
    const daysTotal = daysBetween(stay.start_date, stay.end_date);
    const daysLeft = today > stay.end_date ? 0
      : daysBetween(today < stay.start_date ? stay.start_date : today, stay.end_date);
    const elapsed = Math.min(1, Math.max(0, (daysTotal - daysLeft) / daysTotal));

    summary = [
      h("div", { class: "stats" },
        stat(t("balance"), dual(balance, cur), t("balanceNote"), balance < 0 ? "danger" : "ok"),
        stat(t("totalSpent"), dual(totalSpent, cur)),
        stat(t("totalBudgetLeft"), totalLimit > 0 ? dual(totalLimit - totalSpent, cur) : "—",
          totalLimit > 0 ? t("ofAmount", { amount: money(totalLimit, cur) }) : t("notSet"),
          totalLimit > 0 && totalSpent > totalLimit ? "danger" : ""),
        stat(t("daysLeft"), String(daysLeft), t("ofNDays", { n: daysTotal }))),
      h("div", { class: "card month-progress" },
        h("div", { class: "row-between" },
          h("span", {}, t("stayProgress")), h("strong", {}, `${Math.round(elapsed * 100)}%`)),
        h("div", { class: "progress neutral" }, h("span", { style: `width:${(elapsed * 100).toFixed(1)}%` }))),
    ];
  }

  // ---------- Stay form ----------
  const input = (name, attrs = {}) => h("input", { name, value: stay?.[name] ?? "", ...attrs });
  const city = input("city", { type: "text", required: true, maxlength: "80", placeholder: t("cityPlaceholder") });
  const country = input("country", { type: "text", maxlength: "80", placeholder: t("countryPlaceholder") });
  const university = input("university", { type: "text", maxlength: "120", placeholder: t("universityPlaceholder") });
  const start = input("start_date", { type: "date", required: true });
  const end = input("end_date", { type: "date", required: true });
  const currency = select("local_currency", CURRENCIES.map((c) => ({ value: c, label: c })), stay?.local_currency || "CZK");
  const totalLimit = h("input", { name: "total_limit", type: "number", min: "0", step: "0.01", inputmode: "decimal", value: stay && Number(stay.total_limit) ? Number(stay.total_limit) : "" });
  const monthlyBudget = h("input", { name: "monthly_budget", type: "number", min: "0", step: "0.01", inputmode: "decimal", value: stay && Number(stay.monthly_budget) ? Number(stay.monthly_budget) : "" });
  const error = h("p", { class: "form-error", role: "alert" });
  const submit = h("button", { type: "submit", class: "btn primary" }, t(stay ? "saveChanges" : "createStay"));

  // ---------- Category limits (this month) ----------
  const limitInputs = {};
  let limitsCard = null;
  if (stay) {
    const spentThisMonth = {};
    for (const x of txs) {
      if (x.kind === "EXPENSE" && x.date >= monthStart) {
        spentThisMonth[x.category] = (spentThisMonth[x.category] || 0) + Number(x.amount);
      }
    }
    const limitOf = Object.fromEntries(limits.map((l) => [l.category, Number(l.monthly_limit)]));
    limitsCard = h("section", { class: "card" },
      h("h2", {}, t("categoryLimits")),
      h("p", { class: "muted small" }, t("categoryLimitsHint")),
      h("div", { class: "limits" }, CATEGORIES.map((c) => {
        const spentC = spentThisMonth[c] || 0;
        const limit = limitOf[c] || 0;
        limitInputs[c] = h("input", { type: "number", min: "0", step: "0.01", inputmode: "decimal", value: limit || "", placeholder: "—", "aria-label": t("cat_" + c) });
        return h("div", { class: "limit-row" },
          h("span", { class: `tx-dot cat-${c.toLowerCase()}`, "aria-hidden": "true" }),
          h("div", { class: "limit-info" },
            h("span", { class: "limit-name" }, t("cat_" + c)),
            h("span", { class: `small ${limit && spentC > limit ? "danger-text" : "muted"}` },
              t("spentThisMonthAmount", { amount: money(spentC, cur) })),
            limit > 0 && progressBar(spentC / limit)),
          limitInputs[c]);
      })));
  }

  const form = h("form", { class: "stay-form", novalidate: true },
    h("section", { class: "card" },
      h("h2", {}, t("stayDetails")),
      h("div", { class: "form-row" }, field(t("city"), city), field(t("country"), country)),
      field(t("university"), university),
      h("div", { class: "form-row" }, field(t("startDate"), start), field(t("endDate"), end)),
      field(t("localCurrency"), currency, t("localCurrencyHint"))),
    h("section", { class: "card" },
      h("h2", {}, t("budgets")),
      h("div", { class: "form-row" },
        field(t("monthlyBudget"), monthlyBudget, t("monthlyBudgetHint")),
        field(t("totalBudget"), totalLimit, t("totalBudgetHint")))),
    limitsCard,
    h("div", { class: "form-actions" }, error, submit));

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    error.textContent = "";
    if (!city.value.trim()) { error.textContent = t("errCity"); city.focus(); return; }
    if (!start.value || !end.value) { error.textContent = t("errDates"); return; }
    if (end.value < start.value) { error.textContent = t("errEndBeforeStart"); end.focus(); return; }
    const numbers = [monthlyBudget, totalLimit, ...Object.values(limitInputs)];
    if (numbers.some((i) => i.value !== "" && !(Number(i.value) >= 0))) { error.textContent = t("errAmount"); return; }

    submit.disabled = true;
    try {
      const saved = await saveStay({
        id: stay?.id,
        city: city.value.trim(),
        country: country.value.trim() || null,
        university: university.value.trim() || null,
        start_date: start.value,
        end_date: end.value,
        // changing the currency of an existing stay converts everything (see below)
        local_currency: stay ? stay.local_currency : currency.value,
        total_limit: Number(totalLimit.value) || 0,
        monthly_budget: Number(monthlyBudget.value) || 0,
      });
      if (stay) {
        await saveCategoryLimits(saved.id,
          Object.fromEntries(Object.entries(limitInputs).map(([c, i]) => [c, Number(i.value) || 0])));
      }
      await ctx.reloadStay();
      if (stay && currency.value !== stay.local_currency) {
        // asks for confirmation, converts all the amounts and re-renders
        await ctx.changeMainCurrency(currency.value);
        return;
      }
      toast(t(stay ? "stayUpdated" : "stayCreated"));
      if (stay) ctx.rerender(); else location.hash = "#/dashboard";
    } catch (err) {
      error.textContent = err.message;
      submit.disabled = false;
    }
  });

  mount(root,
    pageHeader(t("navStay"),
      stay ? `${stay.city}${stay.university ? " · " + stay.university : ""}` : t("createStaySubtitle")),
    summary,
    form);
}
