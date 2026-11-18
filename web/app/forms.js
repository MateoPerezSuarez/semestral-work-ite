// Reusable forms and lists: add expense/income, create/edit trip, list of movements.
import { t, getLocale } from "../i18n.js";
import { h, icon, field, select, toast, money, fmtDate, todayISO, secondaryText } from "./ui.js";
import { addTransaction, deleteTransaction, saveTrip } from "./data.js";
import { CURRENCIES, getRate } from "./currency.js";

export { CURRENCIES };
export const CATEGORIES = ["HOUSING", "FOOD", "TRANSPORT", "LEISURE", "TRAVEL", "UNIVERSITY", "OTHER"];
export const PAYMENT_METHODS = ["CASH", "CARD", "BANK_TRANSFER", "BIZUM"];
export const SOURCES = ["ERASMUS_GRANT", "NATIONAL_GRANT", "FAMILY", "JOB", "OTHER"];

const round2 = (n) => Math.round(n * 100) / 100;

export function currencySelect(name, value, { allowNone = false } = {}) {
  const options = CURRENCIES.map((c) => ({ value: c, label: c }));
  if (allowNone) options.unshift({ value: "", label: t("noSecondary") });
  return select(name, options, value || "");
}

/**
 * Form to add an expense (or an income if allowIncome).
 * The amount can be typed in any currency: it is converted to the stay's
 * currency with the ECB rate of that day, and the original is kept.
 * fixedTrip: the expense always goes to this trip (trip detail page).
 */
export function transactionForm({
  stay, trips = [], fixedTrip = null, defaultDate, defaultCategory = "FOOD",
  allowIncome = true, onSaved,
}) {
  let kind = "EXPENSE";
  const base = stay.local_currency;

  const amount = h("input", { type: "number", name: "amount", min: "0.01", step: "0.01", inputmode: "decimal", required: true });
  const currency = currencySelect("currency", fixedTrip?.currency || base);
  const date = h("input", { type: "date", name: "date", value: defaultDate || todayISO(), required: true });
  const desc = h("input", { type: "text", name: "description", maxlength: "120", placeholder: t("descriptionPlaceholder") });
  const category = select("category", CATEGORIES.map((c) => ({ value: c, label: t("cat_" + c) })), defaultCategory);
  const payment = select("payment_method",
    [{ value: "", label: "—" }, ...PAYMENT_METHODS.map((p) => ({ value: p, label: t("pay_" + p) }))], "CARD");
  const source = select("source", SOURCES.map((s) => ({ value: s, label: t("src_" + s) })), "ERASMUS_GRANT");
  const trip = !fixedTrip && trips.length
    ? select("trip_id", [{ value: "", label: t("noTrip") }, ...trips.map((tr) => ({ value: tr.id, label: tr.name }))], "")
    : null;

  // Choosing a trip switches to the currency of its destination
  trip?.addEventListener("change", () => {
    const chosen = trips.find((tr) => tr.id === trip.value);
    currency.value = chosen?.currency || base;
    updatePreview();
  });

  // "≈ 851,25 Kč · 1 EUR = 24,32 CZK (6 Nov)" under the amount
  const preview = h("p", { class: "fx-preview", "aria-live": "polite", hidden: true });
  let previewToken = 0;
  async function updatePreview() {
    const cur = currency.value;
    const token = ++previewToken;
    if (cur === base) { preview.hidden = true; return; }
    preview.hidden = false;
    preview.classList.remove("error");
    preview.textContent = t("fxLoading");
    try {
      const { rate, date: rateDate } = await getRate(cur, base, date.value);
      if (token !== previewToken) return;
      const value = Number(amount.value);
      const rateText = new Intl.NumberFormat(getLocale(), { maximumFractionDigits: 4 }).format(rate);
      preview.textContent = (value > 0 ? `≈ ${money(value * rate, base)} · ` : "")
        + t("fxRate", { from: cur, rate: rateText, to: base, date: fmtDate(rateDate, { day: "numeric", month: "short" }) });
    } catch {
      if (token !== previewToken) return;
      preview.classList.add("error");
      preview.textContent = t("fxError");
    }
  }
  amount.addEventListener("input", updatePreview);
  currency.addEventListener("change", updatePreview);
  date.addEventListener("change", updatePreview);

  const expenseFields = h("div", { class: "form-row" },
    field(t("category"), category), field(t("paymentMethod"), payment), trip && field(t("trip"), trip));
  const incomeFields = h("div", { class: "form-row", hidden: true }, field(t("source"), source));
  const error = h("p", { class: "form-error", role: "alert" });
  const submitText = h("span", {}, t("addExpense"));
  const submit = h("button", { type: "submit", class: "btn primary" }, icon("plus"), submitText);

  let kindSwitch = null;
  if (allowIncome) {
    const btn = (k, key) => h("button", {
      type: "button", class: "seg-btn", "data-kind": k, "aria-pressed": String(k === kind),
      onclick: () => setKind(k),
    }, t(key));
    kindSwitch = h("div", { class: "segmented", role: "group", "aria-label": t("type") },
      btn("EXPENSE", "expense"), btn("INCOME", "income"));
  }

  function setKind(k) {
    kind = k;
    kindSwitch.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.kind === k)));
    expenseFields.hidden = k !== "EXPENSE";
    incomeFields.hidden = k !== "INCOME";
    submitText.textContent = t(k === "EXPENSE" ? "addExpense" : "addIncome");
  }

  const form = h("form", { class: "tx-form", novalidate: true },
    kindSwitch,
    h("div", { class: "form-row amount-row" },
      field(t("amount"), amount), h("div", { class: "field currency-field" }, field(t("currency"), currency)),
      field(t("date"), date)),
    preview,
    field(t("description"), desc),
    expenseFields, incomeFields, error, submit);

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    error.textContent = "";
    const value = Number(amount.value);
    if (!(value > 0)) { error.textContent = t("errAmount"); amount.focus(); return; }
    if (!date.value) { error.textContent = t("errDate"); date.focus(); return; }

    submit.disabled = true;
    try {
      const row = { stay_id: stay.id, kind, amount: value, date: date.value, description: desc.value.trim() || null };
      if (currency.value !== base) {
        // Convert to the stay currency with the rate of that day and keep the original
        const { rate } = await getRate(currency.value, base, date.value);
        row.amount = round2(value * rate);
        row.original_amount = value;
        row.original_currency = currency.value;
        row.exchange_rate = rate;
        if (!(row.amount > 0)) throw new Error(t("errAmount"));
      }
      if (kind === "EXPENSE") {
        row.category = category.value;
        row.payment_method = payment.value || null;
        row.trip_id = fixedTrip?.id || (trip && trip.value) || null;
      } else {
        row.source = source.value;
      }
      await addTransaction(row);
      toast(t(kind === "EXPENSE" ? "expenseAdded" : "incomeAdded"));
      onSaved && onSaved(row);
    } catch (err) {
      error.textContent = /exchange rate|fetch/i.test(err.message) ? t("fxError") : err.message;
    } finally {
      submit.disabled = false;
    }
  });

  updatePreview();
  return form;
}

/** Create (trip = null) or edit a trip. */
export function tripForm({ stay, trip = null, onSaved }) {
  const name = h("input", { type: "text", name: "name", required: true, maxlength: "80", value: trip?.name || "", placeholder: t("tripNamePlaceholder") });
  const destination = h("input", { type: "text", name: "destination", maxlength: "80", value: trip?.destination || "", placeholder: t("destinationPlaceholder") });
  const start = h("input", { type: "date", name: "start_date", required: true, value: trip?.start_date || "" });
  const end = h("input", { type: "date", name: "end_date", required: true, value: trip?.end_date || "" });
  const budget = h("input", { type: "number", name: "budget", min: "0", step: "0.01", inputmode: "decimal", value: trip ? Number(trip.budget) || "" : "" });
  const currency = currencySelect("currency", trip?.currency || stay.local_currency);
  const error = h("p", { class: "form-error", role: "alert" });
  const submit = h("button", { type: "submit", class: "btn primary" }, t(trip ? "saveChanges" : "createTrip"));

  const form = h("form", { class: "stack-form", novalidate: true },
    field(t("tripName"), name),
    field(t("destination"), destination),
    h("div", { class: "form-row" }, field(t("startDate"), start), field(t("endDate"), end)),
    field(t("tripCurrency"), currency, t("tripCurrencyHint")),
    field(t("tripBudget") + ` (${stay.local_currency})`, budget, t("tripBudgetHint")),
    error, submit);

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    error.textContent = "";
    if (!name.value.trim()) { error.textContent = t("errName"); name.focus(); return; }
    if (!start.value || !end.value) { error.textContent = t("errDates"); return; }
    if (end.value < start.value) { error.textContent = t("errEndBeforeStart"); end.focus(); return; }
    const value = budget.value === "" ? 0 : Number(budget.value);
    if (!(value >= 0)) { error.textContent = t("errAmount"); budget.focus(); return; }

    submit.disabled = true;
    try {
      const saved = await saveTrip({
        id: trip?.id, stay_id: stay.id, name: name.value.trim(),
        destination: destination.value.trim() || null,
        start_date: start.value, end_date: end.value, budget: value,
        // null = same currency as the stay
        currency: currency.value === stay.local_currency ? null : currency.value,
      });
      toast(t(trip ? "tripUpdated" : "tripCreated"));
      onSaved && onSaved(saved);
    } catch (err) {
      error.textContent = err.message;
      submit.disabled = false;
    }
  });
  return form;
}

/** List of movements with a delete button. */
export function transactionList(txs, { currency, trips = [], onChange, showDate = true }) {
  const tripName = Object.fromEntries(trips.map((tr) => [tr.id, tr.name]));
  return h("ul", { class: "tx-list" }, txs.map((x) => {
    const isExpense = x.kind === "EXPENSE";
    const typeLabel = t(isExpense ? "cat_" + x.category : "src_" + x.source);
    const meta = [
      showDate && fmtDate(x.date),
      x.description && typeLabel,
      x.trip_id && tripName[x.trip_id] && `✈ ${tripName[x.trip_id]}`,
      x.payment_method && t("pay_" + x.payment_method),
    ].filter(Boolean).join(" · ");

    return h("li", { class: "tx" },
      h("span", { class: `tx-dot ${isExpense ? "cat-" + x.category.toLowerCase() : "income"}`, "aria-hidden": "true" }),
      h("div", { class: "tx-main" },
        h("span", { class: "tx-desc" }, x.description || typeLabel),
        meta && h("span", { class: "tx-meta" }, meta)),
      h("span", { class: "tx-amounts" },
        h("span", { class: `tx-amt ${isExpense ? "" : "pos"}` }, (isExpense ? "−" : "+") + money(x.amount, currency)),
        // small line: what was really paid (other currency) or the secondary currency
        x.original_currency
          ? h("span", { class: "tx-sub", title: t("paidIn", { currency: x.original_currency }) }, money(x.original_amount, x.original_currency))
          : secondaryText(x.amount, currency) && h("span", { class: "tx-sub" }, secondaryText(x.amount, currency))),
      h("button", {
        type: "button", class: "icon-btn subtle", "aria-label": t("delete"), title: t("delete"),
        onclick: async () => {
          if (!confirm(t("confirmDeleteTx"))) return;
          try {
            await deleteTransaction(x.id);
            toast(t("deleted"));
            onChange && onChange();
          } catch (err) {
            toast(err.message, "error");
          }
        },
      }, icon("trash")));
  }));
}
