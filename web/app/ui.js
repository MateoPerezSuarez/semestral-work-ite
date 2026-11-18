// Small UI helpers: element builder, icons, formatting, toasts, modals.
import { t, getLocale } from "../i18n.js";
import { toSecondary } from "./currency.js";

/** h("div", { class: "x", onclick: fn }, child1, "text", [more]) */
export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === "class") el.className = v;
    else if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2), v);
    else if (v === true) el.setAttribute(k, "");
    else el.setAttribute(k, v);
  }
  for (const c of children.flat(Infinity)) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : String(c));
  }
  return el;
}

/** Append children to a parent, skipping null/false and flattening arrays. */
export function mount(parent, ...children) {
  for (const c of children.flat(Infinity)) {
    if (c == null || c === false) continue;
    parent.append(c instanceof Node ? c : String(c));
  }
  return parent;
}

// ---------- Icons (inline SVG, stroke = currentColor) ----------

const ICONS = {
  dashboard: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
  pin: '<path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>',
  plane: '<path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z"/>',
  receipt: '<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8"/><path d="M12 17.5v-11"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>',
  chevronLeft: '<polyline points="15 18 9 12 15 6"/>',
  chevronRight: '<polyline points="9 18 15 12 9 6"/>',
  menu: '<line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/>',
  plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
  trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
  close: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
  sidebar: '<rect x="3" y="3" width="18" height="18" rx="2"/><line x1="9" y1="3" x2="9" y2="21"/>',
  arrowLeft: '<line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>',
};

export function icon(name, cls = "icon") {
  const span = document.createElement("span");
  span.className = cls;
  span.setAttribute("aria-hidden", "true");
  span.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONS[name] || ""}</svg>`;
  return span;
}

// ---------- Dates (always 'YYYY-MM-DD' strings, local time) ----------

export const toISO = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export function parseISO(s) {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export const todayISO = () => toISO(new Date());

export function fmtDate(iso, opts = { day: "numeric", month: "short", year: "numeric" }) {
  return parseISO(iso).toLocaleDateString(getLocale(), opts);
}

export function fmtRange(from, to) {
  const sameYear = from.slice(0, 4) === to.slice(0, 4);
  const a = fmtDate(from, sameYear ? { day: "numeric", month: "short" } : undefined);
  return `${a} – ${fmtDate(to)}`;
}

/** Days between two ISO dates, both included. */
export function daysBetween(from, to) {
  return Math.round((parseISO(to) - parseISO(from)) / 86400000) + 1;
}

export const capitalize = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// ---------- Money ----------

export function money(amount, currency) {
  try {
    return new Intl.NumberFormat(getLocale(), { style: "currency", currency, maximumFractionDigits: 2 })
      .format(Number(amount) || 0);
  } catch {
    return `${(Number(amount) || 0).toFixed(2)} ${currency}`;
  }
}

/** Amount in the secondary currency as text ("≈ €12.30"), or null. */
export function secondaryText(amount, currency) {
  const sec = toSecondary(amount, currency);
  return sec ? "≈ " + money(sec.amount, sec.currency) : null;
}

/** Amount + the same amount in the secondary currency, small, underneath. */
export function dual(amount, currency) {
  const sec = secondaryText(amount, currency);
  return h("span", { class: "dual" },
    h("span", { class: "dual-main" }, money(amount, currency)),
    sec && h("span", { class: "dual-sec" }, sec));
}

/** Short number for small spaces (calendar cells): no currency, no decimals, compact if big. */
export function numberShort(amount) {
  return new Intl.NumberFormat(getLocale(), {
    maximumFractionDigits: amount >= 10000 ? 1 : 0,
    notation: amount >= 10000 ? "compact" : "standard",
  }).format(amount);
}

// ---------- Building blocks ----------

export function pageHeader(title, subtitle, ...actions) {
  return h("header", { class: "page-header" },
    h("div", {}, h("h1", { class: "page-title" }, title), subtitle && h("p", { class: "page-sub" }, subtitle)),
    actions.length ? h("div", { class: "page-actions" }, actions) : null);
}

export function stat(label, value, note, tone = "") {
  return h("div", { class: `card stat ${tone}` },
    h("span", { class: "stat-label" }, label),
    h("span", { class: "stat-value" }, value),
    note && h("span", { class: "stat-note" }, note));
}

/** pct: 0..1 (or more). Turns red when over 100%. */
export function progressBar(pct, label) {
  const clamped = Math.max(0, Math.min(pct, 1));
  const tone = pct > 1 ? "over" : pct > 0.85 ? "warn" : "";
  return h("div", {
    class: `progress ${tone}`, role: "progressbar",
    "aria-valuemin": "0", "aria-valuemax": "100", "aria-valuenow": String(Math.round(pct * 100)),
    "aria-label": label || "",
  }, h("span", { style: `width:${(clamped * 100).toFixed(1)}%` }));
}

/** Spent vs budget: bar + "X of Y" + remaining / over. */
export function budgetBlock(spent, budget, currency) {
  if (!(budget > 0)) {
    return h("div", { class: "budget-block" },
      h("p", { class: "budget-line" }, h("strong", {}, money(spent, currency)), " ", t("spentNoBudget")));
  }
  const left = budget - spent;
  return h("div", { class: "budget-block" },
    progressBar(spent / budget, t("budgetUsed")),
    h("p", { class: "budget-line" },
      h("span", {}, t("spentOf", { spent: money(spent, currency), budget: money(budget, currency) })),
      h("span", { class: left < 0 ? "danger-text" : "muted" },
        left < 0 ? t("overBy", { amount: money(-left, currency) }) : t("leftAmount", { amount: money(left, currency) }))));
}

export function emptyState(iconName, title, text, action) {
  return h("div", { class: "card empty" },
    icon(iconName, "empty-icon"),
    h("h2", {}, title),
    text && h("p", { class: "muted" }, text),
    action);
}

export function noStayState() {
  return emptyState("pin", t("noStayTitle"), t("noStayText"),
    h("a", { class: "btn primary", href: "#/stay" }, t("createStay")));
}

export function field(label, input, hint) {
  return h("label", { class: "field" },
    h("span", { class: "field-label" }, label),
    input,
    hint && h("span", { class: "field-hint" }, hint));
}

export function select(name, options, value) {
  return h("select", { name },
    options.map((o) => h("option", { value: o.value, selected: String(o.value) === String(value) }, o.label)));
}

// ---------- Toast ----------

let toastTimer = null;
export function toast(message, type = "ok") {
  const el = document.getElementById("toast");
  el.textContent = message;
  el.className = `toast show ${type}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.className = "toast"), 2600);
}

// ---------- Modal (native <dialog>) ----------

/** build(close) must return the body element. */
export function openModal(title, build) {
  const dialog = h("dialog", { class: "modal", "aria-label": title });
  const close = () => { dialog.close(); dialog.remove(); };
  dialog.append(
    h("div", { class: "modal-head" },
      h("h2", {}, title),
      h("button", { type: "button", class: "icon-btn", "aria-label": t("close"), onclick: close }, icon("close"))),
    build(close));
  dialog.addEventListener("cancel", (e) => { e.preventDefault(); close(); });
  document.body.append(dialog);
  dialog.showModal();
  return close;
}
