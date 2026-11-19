// The app after login: one stay, its movements and the summary.
// The calculations follow the same rules as src/models.py (Python).
import { supabase } from "./supabase.js";
import { t, setupLanguageButtons } from "./i18n.js";

const CATEGORIES = ["HOUSING", "FOOD", "TRANSPORT", "LEISURE", "TRAVEL", "UNIVERSITY", "OTHER"];
const $ = (id) => document.getElementById(id);

let stay = null;          // row of the "stays" table (null = not created yet)
let transactions = [];    // rows of the "transactions" table

// ---------- Calculations ----------

const today = () => new Date().toISOString().slice(0, 10);
const dayNumber = (iso) => Date.parse(iso) / 86400000;   // days since 1970

function calculateSummary(stay, transactions, todayIso) {
  let spent = 0;
  let incomes = 0;
  for (const tx of transactions) {
    if (tx.kind === "EXPENSE") spent += Number(tx.amount);
    else incomes += Number(tx.amount);
  }
  const remaining = Number(stay.budget) - spent;
  const first = Math.max(dayNumber(todayIso), dayNumber(stay.start_date));
  const daysLeft = Math.max(0, dayNumber(stay.end_date) - first + 1);
  const perDay = daysLeft > 0 && remaining > 0 ? remaining / daysLeft : 0;
  return { spent, remaining, balance: incomes - spent, daysLeft, perDay };
}

// ---------- Drawing ----------

function money(amount) {
  return `${Number(amount).toFixed(2)} ${stay.currency}`;
}

function showMessage(text, type = "ok") {
  $("message").textContent = text;
  $("message").className = "message " + type;
}

function render() {
  // Stay form
  const form = $("stay-form");
  if (stay) {
    for (const name of ["city", "start_date", "end_date", "budget", "currency"]) {
      form.elements[name].value = stay[name];
    }
  }

  // Summary
  if (!stay) {
    $("summary").textContent = t("createStayFirst");
  } else {
    const s = calculateSummary(stay, transactions, today());
    const rows = [
      [t("budget"), money(stay.budget)],
      [t("spent"), money(s.spent)],
      [t("remaining"), money(s.remaining)],
      [t("balance"), money(s.balance)],
      [t("daysLeft"), s.daysLeft],
      [t("perDay"), money(s.perDay)],
    ];
    $("summary").innerHTML = rows.map(([label, value]) =>
      `<div class="row"><span>${label}</span><strong>${value}</strong></div>`).join("");
    if (s.remaining < 0) $("summary").innerHTML += `<p class="message error">${t("overBudget")}</p>`;
  }

  // Movements table (textContent avoids injecting HTML from the description)
  const table = $("tx-table");
  table.replaceChildren();
  if (!transactions.length) table.insertRow().insertCell().textContent = t("noMovements");
  for (const tx of transactions) {
    const row = table.insertRow();
    const sign = tx.kind === "EXPENSE" ? -1 : 1;
    row.insertCell().textContent = tx.date;
    row.insertCell().textContent = tx.kind === "EXPENSE" ? tx.category : t("income");
    row.insertCell().textContent = tx.description || "";
    const amountCell = row.insertCell();
    amountCell.textContent = money(sign * tx.amount);
    amountCell.className = sign < 0 ? "negative" : "positive";
    const button = document.createElement("button");
    button.textContent = t("delete");
    button.onclick = () => deleteTransaction(tx.id);
    row.insertCell().append(button);
  }
}

// ---------- Database (Supabase). Row Level Security only returns your own data ----------

async function loadData() {
  const stays = await supabase.from("stays").select("*").order("start_date", { ascending: false }).limit(1);
  if (stays.error) return showMessage(stays.error.message, "error");
  stay = stays.data[0] || null;
  transactions = [];
  if (stay) {
    const txs = await supabase.from("transactions").select("*")
      .eq("stay_id", stay.id).order("date", { ascending: false });
    if (txs.error) return showMessage(txs.error.message, "error");
    transactions = txs.data;
  }
  render();
}

async function saveStay(event) {
  event.preventDefault();
  const fields = Object.fromEntries(new FormData($("stay-form")));
  fields.currency = fields.currency.toUpperCase();
  const query = stay
    ? supabase.from("stays").update(fields).eq("id", stay.id)
    : supabase.from("stays").insert(fields);
  const { error } = await query;
  if (error) return showMessage(error.message, "error");
  showMessage(t("saved"));
  loadData();
}

async function addTransaction(event) {
  event.preventDefault();
  if (!stay) return showMessage(t("createStayFirst"), "error");
  const kind = event.submitter.value;   // which button was clicked: EXPENSE or INCOME
  const fields = Object.fromEntries(new FormData($("tx-form")));
  const row = {
    stay_id: stay.id,
    kind,
    amount: fields.amount,
    date: fields.date,
    description: fields.description,
    category: kind === "EXPENSE" ? fields.category : null,
  };
  const { error } = await supabase.from("transactions").insert(row);
  if (error) return showMessage(error.message, "error");
  $("tx-form").elements.amount.value = "";
  $("tx-form").elements.description.value = "";
  loadData();
}

async function deleteTransaction(id) {
  const { error } = await supabase.from("transactions").delete().eq("id", id);
  if (error) return showMessage(error.message, "error");
  loadData();
}

// ---------- Start ----------

async function start() {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return location.replace("index.html");

  const profile = await supabase.from("users").select("name").eq("id", session.user.id).maybeSingle();
  $("user-name").textContent = profile.data?.name || session.user.email;

  $("category").innerHTML = CATEGORIES.map((c) => `<option>${c}</option>`).join("");
  $("tx-form").elements.date.value = today();
  $("stay-form").addEventListener("submit", saveStay);
  $("tx-form").addEventListener("submit", addTransaction);
  $("logout").addEventListener("click", async () => {
    await supabase.auth.signOut();
    location.replace("index.html");
  });
  setupLanguageButtons(render);
  loadData();
}

start();
