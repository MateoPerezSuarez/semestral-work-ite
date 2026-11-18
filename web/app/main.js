// App shell: session check, sidebar, language, and hash router (#/dashboard, #/trips/<id>, ...).
import { supabase } from "../supabase.js";
import { t, setLang, getLang, getLocale, applyTranslations } from "../i18n.js";
import { h, icon, fmtRange, toast } from "./ui.js";
import { getProfile, getActiveStay, setSecondaryCurrency, listTransactions, changeStayCurrency } from "./data.js";
import { CURRENCIES, setupSecondary, getRate, getDailyRates } from "./currency.js";
import * as dashboard from "./views/dashboard.js";
import * as stay from "./views/stay.js";
import * as trips from "./views/trips.js";
import * as expenses from "./views/expenses.js";

const VIEWS = { dashboard, stay, trips, expenses };
const COLLAPSE_KEY = "erasmus-budget-sidebar-collapsed";

const state = { user: null, profile: null, stay: null };
const $ = (id) => document.getElementById(id);
const layout = $("layout");

const ctx = {
  state,
  rerender: () => route(),
  async reloadStay() {
    state.stay = await getActiveStay();
    await prepareSecondary();
    renderSidebarInfo();
  },
  changeMainCurrency: (currency) => changeMainCurrency(currency),
};

// ---------- Secondary currency ----------

function prepareSecondary() {
  return setupSecondary(state.stay?.local_currency, state.profile?.secondary_currency);
}

function renderCurrencySelect() {
  const sel = $("secondary-currency");
  const current = state.profile?.secondary_currency || "";
  sel.replaceChildren(
    h("option", { value: "" }, t("noSecondary")),
    ...CURRENCIES.filter((c) => c !== state.stay?.local_currency)
      .map((c) => h("option", { value: c, selected: c === current }, c)));
  sel.value = current;
}

async function changeSecondary(currency) {
  try {
    await setSecondaryCurrency(state.user.id, currency);
    if (state.profile) state.profile.secondary_currency = currency || null;
    await prepareSecondary();
    route();
  } catch (err) {
    console.error(err);
    renderCurrencySelect();
  }
}

// ---------- Main currency (the stay's local currency) ----------

function renderMainCurrencySelect() {
  const sel = $("main-currency");
  $("main-currency-wrap").hidden = !state.stay;
  if (!state.stay) return;
  sel.replaceChildren(...CURRENCIES.map((c) =>
    h("option", { value: c, selected: c === state.stay.local_currency }, c)));
  sel.value = state.stay.local_currency;
  sel.disabled = false;
}

/**
 * Converts the whole stay to another currency. Returns true if it was changed.
 * Movements use the ECB rate of their own day, budgets today's rate.
 */
async function changeMainCurrency(currency) {
  const stay = state.stay;
  if (!stay || currency === stay.local_currency) return false;
  const from = stay.local_currency;
  const sel = $("main-currency");
  try {
    sel.disabled = true;
    const { rate } = await getRate(from, currency);
    const rateText = new Intl.NumberFormat(getLocale(), { maximumFractionDigits: 4 }).format(rate);
    if (!confirm(t("confirmMainCurrency", { from, to: currency, rate: rateText }))) {
      renderMainCurrencySelect();
      return false;
    }
    toast(t("convertingCurrency"));
    const txs = await listTransactions(stay.id);
    const daily = await getDailyRates(from, currency, txs.map((x) => x.date));
    await changeStayCurrency(stay.id, currency, rate, daily);

    // The old main currency becomes the secondary one if it was the same as the new main
    if (state.profile?.secondary_currency === currency) {
      await setSecondaryCurrency(state.user.id, from);
      state.profile.secondary_currency = from;
    }
    await ctx.reloadStay();
    toast(t("mainCurrencyChanged", { currency }));
    route();
    return true;
  } catch (err) {
    console.error(err);
    toast(/exchange rate|fetch/i.test(err.message) ? t("fxError") : err.message, "error");
    renderMainCurrencySelect();
    return false;
  }
}

// ---------- Sidebar ----------

function fillIcons() {
  // <span data-icon="x"> becomes the icon; <button data-icon="x"> gets the icon inside
  document.querySelectorAll("[data-icon]").forEach((el) => {
    if (el.tagName === "SPAN") el.replaceWith(icon(el.dataset.icon));
    else if (!el.firstChild) el.append(icon(el.dataset.icon));
  });
}

function renderSidebarInfo() {
  const s = state.stay;
  $("sb-stay").replaceChildren(s
    ? h("a", { href: "#/stay", class: "sb-stay-card" },
        h("span", { class: "sb-stay-city" }, s.city),
        h("span", { class: "sb-stay-dates" }, fmtRange(s.start_date, s.end_date)))
    : h("a", { href: "#/stay", class: "sb-stay-card empty" }, t("createStay")));

  const name = state.profile?.name || state.user.email.split("@")[0];
  $("sb-name").textContent = name;
  $("sb-email").textContent = state.user.email;
  $("avatar").textContent = name.trim().charAt(0).toUpperCase();

  const collapsed = layout.classList.contains("collapsed");
  $("collapse").setAttribute("aria-label", t(collapsed ? "expandMenu" : "collapseMenu"));
  $("collapse").title = t(collapsed ? "expandMenu" : "collapseMenu");
  $("collapse").setAttribute("aria-expanded", String(!collapsed));
  $("drawer-open").setAttribute("aria-label", t("openMenu"));
  $("drawer-close").setAttribute("aria-label", t("closeMenu"));
  document.querySelectorAll(".sb-nav a").forEach((a) => {
    a.title = collapsed ? t("nav" + capitalizeRoute(a.dataset.route)) : "";
  });
  document.querySelectorAll(".lang-switch button").forEach((b) =>
    b.setAttribute("aria-pressed", String(b.dataset.lang === getLang())));
  renderCurrencySelect();
  renderMainCurrencySelect();
}

const capitalizeRoute = (r) => r.charAt(0).toUpperCase() + r.slice(1);

function setCollapsed(collapsed) {
  layout.classList.toggle("collapsed", collapsed);
  try { localStorage.setItem(COLLAPSE_KEY, collapsed ? "1" : "0"); } catch { /* ignore */ }
  renderSidebarInfo();
}

function openDrawer() {
  layout.classList.add("open");
  $("backdrop").hidden = false;
  $("drawer-open").setAttribute("aria-expanded", "true");
  document.querySelector(".sb-nav a")?.focus();
}

function closeDrawer() {
  if (!layout.classList.contains("open")) return;
  layout.classList.remove("open");
  $("backdrop").hidden = true;
  $("drawer-open").setAttribute("aria-expanded", "false");
}

function setupShell() {
  fillIcons();
  try { layout.classList.toggle("collapsed", localStorage.getItem(COLLAPSE_KEY) === "1"); } catch { /* ignore */ }

  $("collapse").addEventListener("click", () => setCollapsed(!layout.classList.contains("collapsed")));
  $("drawer-open").addEventListener("click", openDrawer);
  $("drawer-close").addEventListener("click", closeDrawer);
  $("backdrop").addEventListener("click", closeDrawer);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeDrawer(); });
  $("logout").addEventListener("click", () => supabase.auth.signOut());
  $("secondary-currency").addEventListener("change", (e) => changeSecondary(e.target.value));
  $("main-currency").addEventListener("change", (e) => changeMainCurrency(e.target.value));
  document.querySelectorAll(".lang-switch button").forEach((b) =>
    b.addEventListener("click", () => setLang(b.dataset.lang)));

  window.addEventListener("languagechange-app", () => {
    applyTranslations();
    renderSidebarInfo();
    route();
  });

  applyTranslations();
  renderSidebarInfo();
}

// ---------- Router ----------

let renderToken = 0;

async function route() {
  const [name, param] = location.hash.replace(/^#\/?/, "").split("/");
  const viewName = VIEWS[name] ? name : "dashboard";
  const view = VIEWS[viewName];

  document.querySelectorAll(".sb-nav a").forEach((a) => {
    if (a.dataset.route === viewName) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
  closeDrawer();

  const title = t(view.titleKey);
  $("topbar-title").textContent = title;
  document.title = `${title} · Erasmus Budget`;

  const token = ++renderToken;
  const root = $("view");
  const next = h("div", { class: "view-inner" });
  // Only show "loading" if the data takes a moment (avoids flicker)
  const loadingTimer = setTimeout(() => {
    if (token === renderToken) root.replaceChildren(h("div", { class: "loading" }, t("loading")));
  }, 250);

  try {
    await view.render(next, ctx, param ? decodeURIComponent(param) : undefined);
    if (token !== renderToken) return;
    const sameView = root.dataset.view === viewName + (param || "");
    const scroll = window.scrollY;
    root.replaceChildren(next);
    root.dataset.view = viewName + (param || "");
    // Same page re-rendered (e.g. after adding an expense): keep the scroll position
    window.scrollTo(0, sameView ? scroll : 0);
  } catch (err) {
    if (token !== renderToken) return;
    console.error(err);
    root.replaceChildren(h("div", { class: "card error-box" },
      h("h2", {}, t("errorTitle")), h("p", { class: "muted" }, err.message || String(err)),
      h("button", { type: "button", class: "btn", onclick: () => route() }, t("retry"))));
  } finally {
    clearTimeout(loadingTimer);
  }
}

// ---------- Start ----------

supabase.auth.onAuthStateChange((event) => {
  if (event === "SIGNED_OUT") location.replace("index.html");
});

async function start() {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) {
    location.replace("index.html");
    return;
  }
  state.user = session.user;
  [state.profile, state.stay] = await Promise.all([getProfile(state.user.id), getActiveStay()]);
  await prepareSecondary();

  setupShell();
  window.addEventListener("hashchange", route);
  if (!location.hash) history.replaceState(null, "", state.stay ? "#/dashboard" : "#/stay");
  route();
}

start().catch((err) => {
  console.error(err);
  $("view").replaceChildren(h("div", { class: "card error-box" }, h("p", {}, err.message || String(err))));
});
