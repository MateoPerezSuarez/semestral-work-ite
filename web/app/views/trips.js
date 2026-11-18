// Trips: list, create, edit budget, add expenses to an existing trip, delete.
import { t } from "../../i18n.js";
import {
  h, icon, fmtRange, todayISO, daysBetween, pageHeader, stat, budgetBlock,
  emptyState, noStayState, openModal, toast, mount, dual,
} from "../ui.js";
import { listTrips, getTrip, listTransactions, deleteTrip } from "../data.js";
import { tripForm, transactionForm, transactionList } from "../forms.js";

export const titleKey = "navTrips";

function statusChip(trip) {
  const today = todayISO();
  if (today < trip.start_date) return h("span", { class: "chip info" }, t("upcoming"));
  if (today > trip.end_date) return h("span", { class: "chip" }, t("finished"));
  return h("span", { class: "chip ok" }, t("ongoing"));
}

export async function render(root, ctx, tripId) {
  const stay = ctx.state.stay;
  if (!stay) {
    mount(root, pageHeader(t("navTrips")), noStayState());
    return;
  }
  if (tripId) return renderDetail(root, ctx, tripId);

  const trips = await listTrips(stay.id);
  const cur = stay.local_currency;

  const newTrip = () => openModal(t("newTrip"), (close) => tripForm({
    stay,
    onSaved: (trip) => { close(); location.hash = `#/trips/${trip.id}`; },
  }));

  const header = pageHeader(t("navTrips"), t("tripsSubtitle"),
    h("button", { type: "button", class: "btn primary", onclick: newTrip }, icon("plus"), t("newTrip")));

  if (!trips.length) {
    mount(root, header, emptyState("plane", t("noTripsTitle"), t("noTripsText"),
      h("button", { type: "button", class: "btn primary", onclick: newTrip }, icon("plus"), t("newTrip"))));
    return;
  }

  const totalBudget = trips.reduce((s, tr) => s + Number(tr.budget), 0);
  const totalSpent = trips.reduce((s, tr) => s + tr.spent, 0);

  mount(root,
    header,
    h("div", { class: "stats" },
      stat(t("tripsCount"), String(trips.length)),
      stat(t("tripsBudget"), dual(totalBudget, cur)),
      stat(t("tripsSpent"), dual(totalSpent, cur), null, totalBudget > 0 && totalSpent > totalBudget ? "danger" : "")),
    h("div", { class: "trip-grid" }, trips.map((trip) =>
      h("a", { class: "card trip-card", href: `#/trips/${trip.id}` },
        h("div", { class: "trip-top" },
          h("span", { class: "trip-icon" }, icon("plane")),
          h("div", { class: "trip-title" },
            h("h2", {}, trip.name),
            h("p", { class: "muted small" },
              [trip.destination, fmtRange(trip.start_date, trip.end_date), trip.currency].filter(Boolean).join(" · "))),
          statusChip(trip)),
        budgetBlock(trip.spent, Number(trip.budget), cur)))));
}

async function renderDetail(root, ctx, tripId) {
  const stay = ctx.state.stay;
  const cur = stay.local_currency;
  const [trip, txs, trips] = await Promise.all([
    getTrip(tripId),
    listTransactions(stay.id, { tripId }),
    listTrips(stay.id),
  ]);

  const back = h("a", { class: "back-link", href: "#/trips" }, icon("arrowLeft"), t("backToTrips"));

  if (!trip) {
    mount(root, back, emptyState("plane", t("tripNotFound"), null, null));
    return;
  }

  const spent = txs.filter((x) => x.kind === "EXPENSE").reduce((s, x) => s + Number(x.amount), 0);
  const budget = Number(trip.budget);
  const days = daysBetween(trip.start_date, trip.end_date);
  const today = todayISO();
  const defaultDate = today >= trip.start_date && today <= trip.end_date ? today : trip.start_date;

  const edit = () => openModal(t("editTrip"), (close) => tripForm({
    stay, trip, onSaved: () => { close(); ctx.rerender(); },
  }));

  const remove = async () => {
    if (!confirm(t("confirmDeleteTrip", { name: trip.name }))) return;
    try {
      await deleteTrip(trip.id);
      toast(t("tripDeleted"));
      location.hash = "#/trips";
    } catch (err) {
      toast(err.message, "error");
    }
  };

  mount(root,
    back,
    pageHeader(trip.name,
      [trip.destination, fmtRange(trip.start_date, trip.end_date), trip.currency].filter(Boolean).join(" · "),
      statusChip(trip),
      h("button", { type: "button", class: "btn", onclick: edit }, icon("edit"), t("edit")),
      h("button", { type: "button", class: "btn danger", onclick: remove }, icon("trash"), t("delete"))),
    h("div", { class: "stats" },
      stat(t("tripBudget"), budget > 0 ? dual(budget, cur) : t("notSet"),
        budget > 0 ? null : h("button", { type: "button", class: "link-btn", onclick: edit }, t("setBudget"))),
      stat(t("spent"), dual(spent, cur), budget > 0 ? t("pctOfBudget", { pct: Math.round((spent / budget) * 100) }) : null,
        budget > 0 && spent > budget ? "danger" : ""),
      stat(t("remaining"), budget > 0 ? dual(budget - spent, cur) : "—", null, budget > 0 && spent > budget ? "danger" : ""),
      stat(t("perDayTrip"), budget > 0 ? dual(budget / days, cur) : "—", t("nDays", { n: days }))),
    budget > 0 && h("div", { class: "card month-progress" }, budgetBlock(spent, budget, cur)),
    h("div", { class: "two-col" },
      h("section", { class: "card" },
        h("div", { class: "card-head" }, h("h2", {}, t("tripExpenses")), h("span", { class: "muted small" }, t("nMovements", { n: txs.length }))),
        txs.length
          // no "trips" passed: inside the trip there's no need to repeat its name on each line
          ? transactionList(txs, { currency: cur, onChange: ctx.rerender })
          : h("p", { class: "muted small" }, t("noTripExpenses"))),
      h("section", { class: "card" },
        h("h2", {}, t("addTripExpense")),
        transactionForm({
          stay, fixedTrip: trip, allowIncome: false, defaultCategory: "TRAVEL",
          defaultDate, onSaved: ctx.rerender,
        }))));
}
