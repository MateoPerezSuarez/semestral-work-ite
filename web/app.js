// The app after login: the stay, its trips, the movements and the statistics.
// The calculations follow the same rules as src/models.py (Python).
// Trip expenses are saved in the currency of the trip and converted to the
// main currency (the currency of the stay) with today's exchange rates.
import { supabase } from "./supabase.js";
import { t, applyTranslations, setupLanguageButtons } from "./i18n.js";

const CATEGORIES = ["HOUSING", "FOOD", "TRANSPORT", "LEISURE", "TRAVEL", "UNIVERSITY", "OTHER"];
const CURRENCIES = ["EUR", "CZK", "USD", "GBP", "PLN", "HUF", "CHF", "SEK", "DKK", "NOK", "RON", "TRY"];
const RATES_URL = "https://api.frankfurter.dev/v1/latest?base=";   // free ECB rates, no key
const $ = (id) => document.getElementById(id);

let stay = null;            // row of the "stays" table (null = not created yet)
let trips = [];             // rows of the "trips" table
let transactions = [];      // rows of the "transactions" table (+ "main": amount in the main currency)
let rates = {};             // 1 main currency = rates[X] units of currency X
const openTrips = new Set(); // ids of the trips whose drop-down is open

// ---------- Calculations ----------

const today = () => new Date().toISOString().slice(0, 10);
const dayNumber = (iso) => Date.parse(iso) / 86400000;   // days since 1970
const tripOf = (tx) => trips.find((trip) => trip.id === tx.trip_id);
const options = (values) => values.map((v) => `<option>${v}</option>`).join("");

/** Convert an amount to the main currency. Returns null if the rate is unknown. */
function toMain(amount, currency) {
  if (currency === stay.currency) return Number(amount);
  return rates[currency] ? Number(amount) / rates[currency] : null;
}

/** Amount of a movement in the main currency (trip expenses are converted). */
function mainAmount(tx) {
  const trip = tripOf(tx);
  return trip ? toMain(tx.amount, trip.currency) : Number(tx.amount);
}

function calculateSummary(stay, transactions, todayIso) {
  let spent = 0;
  let incomes = 0;
  for (const tx of transactions) {
    if (tx.kind === "EXPENSE") spent += tx.main ?? 0;   // unknown rate: not counted
    else incomes += tx.main ?? 0;
  }
  const remaining = Number(stay.budget) - spent;
  const first = Math.max(dayNumber(todayIso), dayNumber(stay.start_date));
  const daysLeft = Math.max(0, dayNumber(stay.end_date) - first + 1);
  const perDay = daysLeft > 0 && remaining > 0 ? remaining / daysLeft : 0;
  return { spent, remaining, balance: incomes - spent, daysLeft, perDay };
}

/** Total of the expenses grouped by keyOf(tx), in the main currency. */
function expensesBy(keyOf) {
  const totals = {};
  for (const tx of transactions) {
    const key = keyOf(tx);
    if (tx.kind === "EXPENSE" && key) totals[key] = (totals[key] || 0) + (tx.main ?? 0);
  }
  return totals;
}

// ---------- Drawing ----------

function money(amount, currency = stay.currency) {
  return amount == null ? "?" : `${Number(amount).toFixed(2)} ${currency}`;
}

function showMessage(text, type = "ok") {
  $("message").textContent = text;
  $("message").className = "message " + type;
}

/** Create an element with a class and a text (textContent never injects HTML). */
function el(tag, className, text = "") {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = text;
  return element;
}

/** Show the page of the URL hash (#home, #trips, #stats) and hide the others. */
function showPage() {
  let page = location.hash.slice(1);
  if (!document.querySelector(`[data-page="${page}"]`)) page = "home";
  document.querySelectorAll("[data-page]").forEach((s) => { s.hidden = s.dataset.page !== page; });
  document.querySelectorAll(".nav a").forEach((a) => a.classList.toggle("active", a.hash === "#" + page));
  showMessage("");
}

function render() {
  renderHome();
  renderTrips();
  renderStats();
}

function renderHome() {
  const form = $("stay-form");
  if (stay) {
    for (const name of ["city", "start_date", "end_date", "budget", "currency"]) {
      form.elements[name].value = stay[name];
    }
  }

  if (!stay) {
    $("summary").textContent = t("createStayFirst");
  } else {
    const s = calculateSummary(stay, transactions, today());
    const tiles = [
      [t("perDay"), money(s.perDay), "highlight"],
      [t("budget"), money(stay.budget)],
      [t("spent"), money(s.spent)],
      [t("remaining"), money(s.remaining), s.remaining < 0 ? "bad" : ""],
      [t("balance"), money(s.balance)],
      [t("daysLeft"), s.daysLeft],
    ];
    const used = Math.min(100, (s.spent / stay.budget) * 100);
    const grid = el("div", "tiles");
    for (const [label, value, extra = ""] of tiles) {
      const tile = el("div", "tile " + extra);
      tile.append(el("span", "", label), el("strong", "", value));
      grid.append(tile);
    }
    const bar = el("div", "bar");
    bar.append(el("div", used >= 100 ? "fill bad" : "fill"));
    bar.firstChild.style.width = used + "%";
    $("summary").replaceChildren(grid, bar, el("p", "muted", t("budgetUsed", { percent: used.toFixed(0) })));
    if (s.remaining < 0) $("summary").append(el("p", "message error", t("overBudget")));
  }

  fillTable($("tx-table"), transactions);
}

/** One row per movement: date, category (and trip), description, amount, delete button. */
function fillTable(table, list) {
  table.replaceChildren();
  if (!list.length) table.insertRow().insertCell().textContent = t("noMovements");
  for (const tx of list) {
    const row = table.insertRow();
    const trip = tripOf(tx);
    const sign = tx.kind === "EXPENSE" ? -1 : 1;
    row.insertCell().textContent = tx.date;
    row.insertCell().textContent = tx.kind === "EXPENSE" ? tx.category : t("income");
    const description = row.insertCell();
    description.textContent = tx.description || "";
    if (trip) description.append(el("span", "tag", "✈ " + trip.destination));
    const amount = row.insertCell();
    amount.className = sign < 0 ? "negative" : "positive";
    amount.textContent = money(tx.main == null ? null : sign * tx.main);
    if (trip && trip.currency !== stay.currency) {
      amount.append(el("small", "muted", money(sign * tx.amount, trip.currency)));
    }
    const button = el("button", "", t("delete"));
    button.onclick = () => deleteTransaction(tx.id);
    row.insertCell().append(button);
  }
}

function renderTrips() {
  const list = $("trip-list");
  list.replaceChildren();
  if (!trips.length) list.textContent = t("noTrips");
  for (const trip of trips) list.append(tripCard(trip));
}

/** The drop-down of one trip: budget, exchange rate, form to add an expense and its expenses. */
function tripCard(trip) {
  const card = $("trip-template").content.firstElementChild.cloneNode(true);
  const q = (selector) => card.querySelector(selector);
  const expenses = transactions.filter((tx) => tx.trip_id === trip.id);
  const spent = expenses.reduce((sum, tx) => sum + Number(tx.amount), 0);   // in the trip currency
  const over = spent > trip.budget;

  card.open = openTrips.has(trip.id);
  card.ontoggle = () => (card.open ? openTrips.add(trip.id) : openTrips.delete(trip.id));
  q(".trip-name").textContent = "✈ " + trip.destination;
  q(".trip-dates").textContent = `${trip.start_date} → ${trip.end_date}`;
  q(".trip-total").textContent = `${money(spent, trip.currency)} / ${money(trip.budget, trip.currency)}`;
  q(".trip-total").classList.toggle("over", over);
  q(".fill").style.width = Math.min(100, (spent / trip.budget) * 100) + "%";
  q(".fill").classList.toggle("bad", over);
  q(".trip-info").textContent = [
    over ? t("tripOver") : t("tripLeft", { amount: money(trip.budget - spent, trip.currency) }),
    trip.currency === stay.currency ? t("sameCurrency") : `1 ${trip.currency} = ${money(toMain(1, trip.currency))}`,
  ].join(" · ");

  const form = q("form");
  q(".trip-amount-label").textContent = `${t("amount")} (${trip.currency})`;
  form.elements.category.innerHTML = options(CATEGORIES);
  form.elements.date.value = trip.start_date;
  form.onsubmit = (event) => addTripExpense(event, trip);
  fillTable(q("table"), expenses);
  q(".delete-trip").onclick = () => deleteTrip(trip.id);
  applyTranslations(card);
  return card;
}

function renderStats() {
  drawBars($("category-bars"), expensesBy((tx) => tx.category), (key) => key);
  drawBars($("trip-bars"), expensesBy((tx) => tx.trip_id), (key) => "✈ " + trips.find((x) => x.id === key).destination);
}

/** Horizontal bars: one per key, the longest one is the biggest total. */
function drawBars(container, totals, labelOf) {
  container.replaceChildren();
  const entries = Object.entries(totals).sort((a, b) => b[1] - a[1]);
  if (!stay || !entries.length) return (container.textContent = t("noExpenses"));
  const max = entries[0][1];
  for (const [key, value] of entries) {
    const bar = el("div", "bar");
    bar.append(el("div", "fill"));
    bar.firstChild.style.width = (value / max) * 100 + "%";
    const row = el("div", "bar-row");
    row.append(el("span", "", labelOf(key)), bar, el("strong", "", money(value)));
    container.append(row);
  }
}

// ---------- Database (Supabase). Row Level Security only returns your own data ----------

async function loadData() {
  const stays = await supabase.from("stays").select("*").order("start_date", { ascending: false }).limit(1);
  if (stays.error) return showMessage(stays.error.message, "error");
  stay = stays.data[0] || null;
  trips = [];
  transactions = [];
  if (stay) {
    const [tripRows, txRows] = await Promise.all([
      supabase.from("trips").select("*").eq("stay_id", stay.id).order("start_date", { ascending: false }),
      supabase.from("transactions").select("*").eq("stay_id", stay.id).order("date", { ascending: false }),
    ]);
    if (tripRows.error || txRows.error) return showMessage((tripRows.error || txRows.error).message, "error");
    trips = tripRows.data;
    transactions = txRows.data;
    await loadRates();
    for (const tx of transactions) tx.main = mainAmount(tx);
    if (transactions.some((tx) => tx.main == null)) showMessage(t("ratesError"), "error");
  }
  render();
}

/** Ask for today's exchange rates, only if some trip uses another currency. */
async function loadRates() {
  rates = {};
  if (trips.every((trip) => trip.currency === stay.currency)) return;
  try {
    const response = await fetch(RATES_URL + stay.currency);
    rates = (await response.json()).rates || {};
  } catch {
    rates = {};   // no internet or service down: amounts are shown as "?"
  }
}

async function saveStay(event) {
  event.preventDefault();
  const fields = Object.fromEntries(new FormData($("stay-form")));
  const query = stay
    ? supabase.from("stays").update(fields).eq("id", stay.id)
    : supabase.from("stays").insert(fields);
  const { error } = await query;
  if (error) return showMessage(error.message, "error");
  showMessage(t("saved"));
  loadData();
}

/** Insert a movement and reload. The form keeps the date and category for the next one. */
async function insertTransaction(row, form) {
  const { error } = await supabase.from("transactions").insert(row);
  if (error) return showMessage(error.message, "error");
  form.elements.amount.value = "";
  form.elements.description.value = "";
  loadData();
}

function addTransaction(event) {
  event.preventDefault();
  if (!stay) return showMessage(t("createStayFirst"), "error");
  const kind = event.submitter.value;   // which button was clicked: EXPENSE or INCOME
  const fields = Object.fromEntries(new FormData($("tx-form")));
  insertTransaction({
    stay_id: stay.id,
    kind,
    amount: fields.amount,
    date: fields.date,
    description: fields.description,
    category: kind === "EXPENSE" ? fields.category : null,
  }, $("tx-form"));
}

function addTripExpense(event, trip) {
  event.preventDefault();
  const fields = Object.fromEntries(new FormData(event.target));
  insertTransaction({
    stay_id: stay.id,
    trip_id: trip.id,
    kind: "EXPENSE",
    amount: fields.amount,          // in the currency of the trip
    date: fields.date,
    description: fields.description,
    category: fields.category,
  }, event.target);
}

async function deleteTransaction(id) {
  const { error } = await supabase.from("transactions").delete().eq("id", id);
  if (error) return showMessage(error.message, "error");
  loadData();
}

async function addTrip(event) {
  event.preventDefault();
  if (!stay) return showMessage(t("createStayFirst"), "error");
  const fields = Object.fromEntries(new FormData($("trip-form")));
  const { data, error } = await supabase.from("trips").insert({ ...fields, stay_id: stay.id }).select().single();
  if (error) return showMessage(error.message, "error");
  $("trip-form").reset();
  showMessage(t("saved"));
  openTrips.add(data.id);   // show the new trip open
  loadData();
}

async function deleteTrip(id) {
  if (!confirm(t("confirmDeleteTrip"))) return;
  const { error } = await supabase.from("trips").delete().eq("id", id);   // its expenses are deleted too
  if (error) return showMessage(error.message, "error");
  openTrips.delete(id);
  loadData();
}

// ---------- Start ----------

async function start() {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return location.replace("index.html");

  const profile = await supabase.from("users").select("name").eq("id", session.user.id).maybeSingle();
  $("user-name").textContent = profile.data?.name || session.user.email;

  document.querySelectorAll(".category-select").forEach((s) => { s.innerHTML = options(CATEGORIES); });
  document.querySelectorAll(".currency-select").forEach((s) => { s.innerHTML = options(CURRENCIES); });
  $("tx-form").elements.date.value = today();

  $("stay-form").addEventListener("submit", saveStay);
  $("tx-form").addEventListener("submit", addTransaction);
  $("trip-form").addEventListener("submit", addTrip);
  $("logout").addEventListener("click", async () => {
    await supabase.auth.signOut();
    location.replace("index.html");
  });
  window.addEventListener("hashchange", showPage);
  showPage();
  setupLanguageButtons(render);
  loadData();
}

start();
