// Exchange rates (European Central Bank, through the free Frankfurter API)
// and the "secondary currency" shown in small under the amounts.
import { todayISO, parseISO, toISO } from "./ui.js";

const API = "https://api.frankfurter.dev/v1";

// Currencies offered in the app (all of them exist in the ECB rates)
export const CURRENCIES = ["EUR", "CZK", "PLN", "HUF", "SEK", "DKK", "NOK", "ISK", "CHF", "GBP", "RON", "TRY", "USD"];

const cache = new Map(); // "date|FROM" -> Promise<{ rates, date }>

function fetchRates(from, date) {
  const key = `${date}|${from}`;
  if (!cache.has(key)) {
    const promise = fetch(`${API}/${date}?from=${from}`)
      .then((r) => {
        if (!r.ok) throw new Error(`Exchange rate not available (${r.status})`);
        return r.json();
      })
      .catch((err) => { cache.delete(key); throw err; });
    cache.set(key, promise);
  }
  return cache.get(key);
}

/**
 * How many "to" you get for 1 "from" on a day ('YYYY-MM-DD').
 * Weekends/holidays use the previous working day; future days use the latest rate.
 */
export async function getRate(from, to, date) {
  if (from === to) return { rate: 1, date };
  const day = !date || date >= todayISO() ? "latest" : date;
  const data = await fetchRates(from, day);
  const rate = data.rates[to];
  if (!rate) throw new Error(`No exchange rate ${from} → ${to}`);
  return { rate, date: data.date };
}

/**
 * Rate of each given day ('YYYY-MM-DD'), in ONE request (ECB time series).
 * Days without a rate (weekends, holidays) take the previous working day.
 * Future days are left out (the caller uses today's rate).
 * Returns { "2026-11-07": 0.041068, ... }
 */
export async function getDailyRates(from, to, dates) {
  const today = todayISO();
  const past = [...new Set(dates)].filter((d) => d < today).sort();
  if (!past.length || from === to) return {};
  // start a week earlier so the first day always has a previous working day
  const start = parseISO(past[0]);
  start.setDate(start.getDate() - 7);
  const startISO = toISO(start);
  const r = await fetch(`${API}/${startISO}..${past[past.length - 1]}?from=${from}&to=${to}`);
  if (!r.ok) throw new Error(`Exchange rate not available (${r.status})`);
  const series = (await r.json()).rates; // { date: { TO: rate } }
  const known = Object.keys(series).sort();
  const result = {};
  let i = 0;
  let last = null;
  for (const d of past) {
    while (i < known.length && known[i] <= d) last = series[known[i++]][to];
    if (last) result[d] = last;
  }
  return result;
}

// ---------- Secondary currency (display only, today's rate) ----------

const secondary = { base: null, currency: null, rate: null };

/** Prepare the conversion base (stay currency) -> secondary currency. */
export async function setupSecondary(base, currency) {
  secondary.base = base;
  secondary.currency = currency || null;
  secondary.rate = null;
  if (!base || !currency || base === currency) return;
  try {
    secondary.rate = (await getRate(base, currency)).rate;
  } catch (err) {
    console.warn("Secondary currency not available:", err);
  }
}

/** Amount in the secondary currency, or null if there is none / it's the same currency. */
export function toSecondary(amount, currency) {
  if (!secondary.rate || currency !== secondary.base) return null;
  return { amount: Number(amount) * secondary.rate, currency: secondary.currency };
}

export const getSecondaryCurrency = () => secondary.currency;
