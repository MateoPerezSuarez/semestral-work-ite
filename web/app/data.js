// All the queries to Supabase used by the app.
// Row Level Security makes every query return only the logged-in user's data.
import { supabase } from "../supabase.js";
import { todayISO } from "./ui.js";

function unwrap({ data, error }) {
  if (error) throw error;
  return data;
}

// ---------- User ----------

export async function getProfile(userId) {
  return unwrap(await supabase.from("users").select("*").eq("id", userId).maybeSingle());
}

export async function setSecondaryCurrency(userId, currency) {
  unwrap(await supabase.from("users").update({ secondary_currency: currency || null }).eq("id", userId));
}

// ---------- Stay ----------

/** The stay happening today, or else the most recent one (null if none). */
export async function getActiveStay() {
  const stays = unwrap(await supabase.from("stays").select("*").order("start_date", { ascending: false }));
  if (!stays.length) return null;
  const today = todayISO();
  return stays.find((s) => s.start_date <= today && today <= s.end_date) || stays[0];
}

export async function saveStay(stay) {
  const { id, ...fields } = stay;
  const query = id
    ? supabase.from("stays").update(fields).eq("id", id)
    : supabase.from("stays").insert(fields);
  return unwrap(await query.select().single());
}

/** Convert all the stay to another currency (see change_stay_currency in the schema). */
export async function changeStayCurrency(stayId, currency, rate, dailyRates) {
  unwrap(await supabase.rpc("change_stay_currency", {
    p_stay_id: stayId, p_currency: currency, p_rate: rate, p_rates: dailyRates,
  }));
}

export async function getCategoryLimits(stayId) {
  return unwrap(await supabase.from("category_limits").select("category, monthly_limit").eq("stay_id", stayId));
}

/** limits = { FOOD: 700, HOUSING: 0, ... }; 0 or empty removes the limit. */
export async function saveCategoryLimits(stayId, limits) {
  const entries = Object.entries(limits);
  const upserts = entries.filter(([, v]) => v > 0)
    .map(([category, monthly_limit]) => ({ stay_id: stayId, category, monthly_limit }));
  const removed = entries.filter(([, v]) => !(v > 0)).map(([category]) => category);
  if (upserts.length) unwrap(await supabase.from("category_limits").upsert(upserts));
  if (removed.length) {
    unwrap(await supabase.from("category_limits").delete().eq("stay_id", stayId).in("category", removed));
  }
}

// ---------- Transactions (expenses and incomes) ----------

export async function listTransactions(stayId, { from, to, tripId } = {}) {
  let q = supabase.from("transactions").select("*").eq("stay_id", stayId)
    .order("date", { ascending: false }).order("id");
  if (from) q = q.gte("date", from);
  if (to) q = q.lte("date", to);
  if (tripId) q = q.eq("trip_id", tripId);
  return unwrap(await q);
}

export async function addTransaction(row) {
  return unwrap(await supabase.from("transactions").insert(row).select().single());
}

export async function deleteTransaction(id) {
  unwrap(await supabase.from("transactions").delete().eq("id", id));
}

// ---------- Trips ----------

/** Trips of the stay, each with "spent" = sum of its expenses. */
export async function listTrips(stayId) {
  const [trips, expenses] = await Promise.all([
    supabase.from("trips").select("*").eq("stay_id", stayId)
      .order("start_date", { ascending: false }).then(unwrap),
    supabase.from("transactions").select("trip_id, amount").eq("stay_id", stayId)
      .eq("kind", "EXPENSE").not("trip_id", "is", null).then(unwrap),
  ]);
  const spent = {};
  for (const e of expenses) spent[e.trip_id] = (spent[e.trip_id] || 0) + Number(e.amount);
  return trips.map((trip) => ({ ...trip, spent: spent[trip.id] || 0 }));
}

export async function getTrip(id) {
  return unwrap(await supabase.from("trips").select("*").eq("id", id).maybeSingle());
}

export async function saveTrip(trip) {
  const { id, spent, created_at, ...fields } = trip;
  const query = id
    ? supabase.from("trips").update(fields).eq("id", id)
    : supabase.from("trips").insert(fields);
  return unwrap(await query.select().single());
}

export async function deleteTrip(id) {
  unwrap(await supabase.from("trips").delete().eq("id", id));
}
