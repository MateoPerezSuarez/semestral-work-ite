// Main panel: budget of the month + calendar that turns red with spending.
import { t, getLocale } from "../../i18n.js";
import {
  h, icon, money, numberShort, toISO, todayISO, fmtDate, capitalize,
  pageHeader, stat, progressBar, noStayState, mount, dual, secondaryText,
} from "../ui.js";
import { listTransactions, listTrips } from "../data.js";
import { transactionForm, transactionList } from "../forms.js";
import { stayMonths, stayBudgetChart } from "../chart.js";

export const titleKey = "navDashboard";

let selectedMonth = null; // Date: first day of the month shown
let selectedDay = null;   // 'YYYY-MM-DD'

/**
 * Colour level of a day = spent that day vs the daily budget
 * (monthly budget / days of the month).
 *   0: nothing  1: ≤25%  2: ≤50%  3: ≤75%  4: ≤100%  5: over budget
 */
function level(amount, dailyBudget) {
  if (!amount) return 0;
  if (!dailyBudget) return 1;
  const p = amount / dailyBudget;
  if (p <= 0.25) return 1;
  if (p <= 0.5) return 2;
  if (p <= 0.75) return 3;
  if (p <= 1) return 4;
  return 5;
}

export async function render(root, ctx) {
  const stay = ctx.state.stay;
  if (!stay) {
    mount(root, pageHeader(t("navDashboard")), noStayState());
    return;
  }

  const today = new Date();
  const thisMonth = new Date(today.getFullYear(), today.getMonth(), 1);
  if (!selectedMonth) selectedMonth = thisMonth;
  const y = selectedMonth.getFullYear();
  const m = selectedMonth.getMonth();
  const daysInMonth = new Date(y, m + 1, 0).getDate();
  const from = toISO(new Date(y, m, 1));
  const to = toISO(new Date(y, m, daysInMonth));

  const [allTxs, trips] = await Promise.all([listTransactions(stay.id), listTrips(stay.id)]);
  const txs = allTxs.filter((x) => x.date >= from && x.date <= to);

  const cur = stay.local_currency;
  const budget = Number(stay.monthly_budget) || 0;
  const dailyBudget = budget > 0 ? budget / daysInMonth : 0;

  const byDay = new Map();
  let spent = 0;
  for (const x of txs) {
    if (x.kind !== "EXPENSE") continue;
    const a = Number(x.amount);
    spent += a;
    byDay.set(x.date, (byDay.get(x.date) || 0) + a);
  }

  const todayIso = todayISO();
  if (!selectedDay || selectedDay < from || selectedDay > to) {
    selectedDay = todayIso >= from && todayIso <= to ? todayIso : from;
  }

  // ---------- Header with month navigation ----------
  const goMonth = (delta) => { selectedMonth = new Date(y, m + delta, 1); ctx.rerender(); };
  const isCurrent = selectedMonth.getTime() === thisMonth.getTime();
  const monthLabel = capitalize(selectedMonth.toLocaleDateString(getLocale(), { month: "long", year: "numeric" }));

  const monthNav = h("div", { class: "month-nav" },
    h("button", { type: "button", class: "icon-btn", "aria-label": t("prevMonth"), title: t("prevMonth"), onclick: () => goMonth(-1) }, icon("chevronLeft")),
    h("span", { class: "month-label" }, monthLabel),
    h("button", { type: "button", class: "icon-btn", "aria-label": t("nextMonth"), title: t("nextMonth"), onclick: () => goMonth(1) }, icon("chevronRight")),
    !isCurrent && h("button", {
      type: "button", class: "btn ghost small",
      onclick: () => { selectedMonth = null; selectedDay = null; ctx.rerender(); },
    }, t("thisMonth")));

  // ---------- Stats ----------
  const remaining = budget - spent;
  let perDay = null;
  let perDayNote;
  if (isCurrent) {
    const daysLeft = daysInMonth - today.getDate() + 1;
    perDay = budget > 0 ? Math.max(0, remaining) / daysLeft : null;
    perDayNote = t("daysLeftInMonth", { n: daysLeft });
  } else if (selectedMonth < thisMonth) {
    perDayNote = t("monthClosed");
  } else {
    perDay = budget > 0 ? dailyBudget : null;
    perDayNote = t("perDayPlanned");
  }
  const pct = budget > 0 ? spent / budget : 0;

  const stats = h("div", { class: "stats" },
    stat(t("monthlyBudget"), budget > 0 ? dual(budget, cur) : t("notSet"),
      budget > 0 ? t("perDayBudget", { amount: money(dailyBudget, cur) }) : h("a", { href: "#/stay" }, t("setBudget"))),
    stat(t("spentThisMonth"), dual(spent, cur),
      budget > 0 ? t("pctOfBudget", { pct: Math.round(pct * 100) }) : null, pct > 1 ? "danger" : ""),
    stat(t("remaining"), budget > 0 ? dual(remaining, cur) : "—",
      remaining < 0 && budget > 0 ? t("overBudget") : null, remaining < 0 && budget > 0 ? "danger" : ""),
    stat(t("canSpendPerDay"), perDay == null ? "—" : dual(perDay, cur), perDayNote));

  // ---------- Calendar ----------
  const weekdays = Array.from({ length: 7 }, (_, i) =>
    new Date(2024, 0, 1 + i).toLocaleDateString(getLocale(), { weekday: "short" })); // 1 Jan 2024 = Monday
  const offset = (new Date(y, m, 1).getDay() + 6) % 7; // Monday first

  const cells = [];
  for (let i = 0; i < offset; i++) cells.push(h("div", { class: "cal-pad", "aria-hidden": "true" }));
  for (let d = 1; d <= daysInMonth; d++) {
    const iso = toISO(new Date(y, m, d));
    const amount = byDay.get(iso) || 0;
    const lv = level(amount, dailyBudget);
    const inStay = iso >= stay.start_date && iso <= stay.end_date;
    const pctDay = dailyBudget ? Math.round((amount / dailyBudget) * 100) : null;
    const sec = amount ? secondaryText(amount, cur) : null;
    const label = `${fmtDate(iso, { day: "numeric", month: "long" })}: ${money(amount, cur)}${sec ? ` (${sec})` : ""}`
      + (pctDay != null && amount ? ` (${t("pctOfDaily", { pct: pctDay })})` : "");
    cells.push(h("button", {
      type: "button",
      class: `cal-day lv${lv}${iso === todayIso ? " today" : ""}${inStay ? "" : " outside"}`,
      "data-date": iso, "aria-pressed": String(iso === selectedDay), "aria-label": label, title: label,
      onclick: () => selectDay(iso),
    },
    h("span", { class: "cal-num" }, d),
    amount > 0 && h("span", { class: "cal-amt" }, numberShort(amount))));
  }

  const legendSteps = [[0, "0%"], [1, "≤25%"], [2, "≤50%"], [3, "≤75%"], [4, "≤100%"], [5, ">100%"]];
  const legend = h("div", { class: "legend" },
    h("span", { class: "legend-title" },
      dailyBudget ? t("legendTitle", { amount: money(dailyBudget, cur) }) : t("legendNoBudget")),
    dailyBudget && h("span", { class: "legend-scale" }, legendSteps.map(([lv, txt]) =>
      h("span", { class: "legend-item" }, h("span", { class: `swatch lv${lv}`, "aria-hidden": "true" }), txt))));

  const grid = h("div", { class: "cal-grid" }, cells);
  const calendar = h("section", { class: "card calendar", "aria-label": t("calendar") },
    h("div", { class: "card-head" }, h("h2", {}, t("dailySpending")), monthNav),
    h("div", { class: "cal-weekdays", "aria-hidden": "true" }, weekdays.map((w) => h("span", {}, w))),
    grid,
    legend);

  // ---------- Stay budget chart (accumulated per month vs total budget) ----------
  const months = stayMonths(stay, allTxs);
  const totalLimit = Number(stay.total_limit) || 0;
  const totalBudget = totalLimit > 0 ? totalLimit : budget * months.length;
  const budgetNote = totalLimit > 0 ? t("chartBudgetTotal")
    : budget > 0 ? t("chartBudgetPlanned", { n: months.length }) : t("chartNoBudget");
  const chart = stayBudgetChart({ months, totalBudget, budgetNote, currency: cur });

  // ---------- Day detail ----------
  const daySlot = h("div", { class: "day-slot" });

  function dayPanel() {
    const dayTx = txs.filter((x) => x.date === selectedDay);
    const amount = byDay.get(selectedDay) || 0;
    const lv = level(amount, dailyBudget);
    return h("section", { class: "card day-panel", "aria-live": "polite" },
      h("h2", {}, capitalize(fmtDate(selectedDay, { weekday: "long", day: "numeric", month: "long" }))),
      h("p", { class: "day-total" },
        h("strong", {}, dual(amount, cur)),
        dailyBudget > 0 && h("span", { class: `chip lv${lv}` },
          t("pctOfDaily", { pct: Math.round((amount / dailyBudget) * 100) }))),
      dayTx.length
        ? transactionList(dayTx, { currency: cur, trips, onChange: ctx.rerender, showDate: false })
        : h("p", { class: "muted small" }, t("noMovementsDay")),
      h("h3", { class: "subhead" }, t("addToThisDay")),
      transactionForm({ stay, trips, defaultDate: selectedDay, onSaved: ctx.rerender }));
  }

  function selectDay(iso) {
    selectedDay = iso;
    grid.querySelectorAll(".cal-day").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.date === iso)));
    daySlot.replaceChildren(dayPanel());
  }
  daySlot.append(dayPanel());

  mount(root,
    pageHeader(t("navDashboard"), `${stay.city}${stay.country ? ", " + stay.country : ""}`),
    stats,
    budget > 0 && h("div", { class: "card month-progress" },
      h("div", { class: "row-between" },
        h("span", {}, t("monthProgress", { month: monthLabel })),
        h("strong", {}, `${Math.round(pct * 100)}%`)),
      progressBar(pct, t("budgetUsed"))),
    chart,
    h("div", { class: "dash-grid" }, calendar, daySlot));
}
