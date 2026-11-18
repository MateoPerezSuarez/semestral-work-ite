// Stay budget chart: total budget of the stay (reference line) vs the
// accumulated spending at the end of each month (line) + what was spent in
// each month (bars). Plain SVG, redrawn when its card changes width.
import { t, getLocale } from "../i18n.js";
import { h, mount, money, numberShort, capitalize, todayISO } from "./ui.js";

const SVG = "http://www.w3.org/2000/svg";

function s(tag, attrs = {}, text) {
  const el = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null) el.setAttribute(k, v);
  if (text != null) el.textContent = text;
  return el;
}

/** Months of the stay with spent / accumulated (accumulated = null for future months). */
export function stayMonths(stay, txs) {
  const months = [];
  const [sy, sm] = stay.start_date.split("-").map(Number);
  const [ey, em] = stay.end_date.split("-").map(Number);
  for (let y = sy, m = sm; y < ey || (y === ey && m <= em); m === 12 ? (y++, m = 1) : m++) {
    months.push({ key: `${y}-${String(m).padStart(2, "0")}`, date: new Date(y, m - 1, 1), spent: 0 });
  }
  const index = new Map(months.map((mo, i) => [mo.key, i]));
  for (const x of txs) {
    if (x.kind !== "EXPENSE") continue;
    const i = index.get(x.date.slice(0, 7));
    if (i != null) months[i].spent += Number(x.amount);
  }
  const nowKey = todayISO().slice(0, 7);
  let acc = 0;
  for (const mo of months) {
    acc += mo.spent;
    mo.future = mo.key > nowKey;
    mo.accumulated = mo.future ? null : acc;
  }
  return months;
}

/**
 * Card with the chart. totalBudget > 0 draws the reference line;
 * budgetNote explains where it comes from (set total or monthly × months).
 */
export function stayBudgetChart({ months, totalBudget, budgetNote, currency }) {
  const wrap = h("div", { class: "chart-wrap" });
  const tip = h("div", { class: "chart-tip", role: "status", hidden: true });
  const lastAcc = [...months].reverse().find((mo) => mo.accumulated != null)?.accumulated ?? 0;
  const over = totalBudget > 0 && lastAcc > totalBudget;

  const legend = h("div", { class: "chart-legend" },
    h("span", {}, h("i", { class: "key bar", "aria-hidden": "true" }), t("chartMonthSpent")),
    h("span", {}, h("i", { class: "key line", "aria-hidden": "true" }), t("chartAccumulated")),
    totalBudget > 0 && h("span", {}, h("i", { class: "key budget", "aria-hidden": "true" }), t("chartTotalBudget")));

  const monthName = (mo, style = "short") =>
    capitalize(mo.date.toLocaleDateString(getLocale(), { month: style, year: style === "long" ? "numeric" : undefined }));

  // Accessible table (also the text alternative of the chart)
  const table = h("table", { class: "sr-only" },
    h("caption", {}, t("stayBudgetChart")),
    h("thead", {}, h("tr", {},
      h("th", { scope: "col" }, t("chartMonth")),
      h("th", { scope: "col" }, t("chartMonthSpent")),
      h("th", { scope: "col" }, t("chartAccumulated")))),
    h("tbody", {}, months.map((mo) => h("tr", {},
      h("th", { scope: "row" }, monthName(mo, "long")),
      h("td", {}, money(mo.spent, currency)),
      h("td", {}, mo.accumulated == null ? "—" : money(mo.accumulated, currency))))));

  function draw() {
    const W = Math.max(280, wrap.clientWidth || 600);
    const H = W < 500 ? 220 : 260;
    const pad = { top: 18, right: 14, bottom: 28, left: 46 };
    const iw = W - pad.left - pad.right;
    const ih = H - pad.top - pad.bottom;

    const maxVal = Math.max(totalBudget || 0, lastAcc, ...months.map((mo) => mo.spent), 1) * 1.08;
    // "nice" step for 4 gridlines
    const raw = maxVal / 4;
    const mag = 10 ** Math.floor(Math.log10(raw));
    const step = [1, 2, 2.5, 5, 10].map((k) => k * mag).find((v) => v >= raw);
    const top = step * Math.ceil(maxVal / step);
    const y = (v) => pad.top + ih - (v / top) * ih;
    const band = iw / months.length;
    const cx = (i) => pad.left + band * (i + 0.5);
    const barW = Math.min(36, band * 0.5);

    const svg = s("svg", { width: W, height: H, viewBox: `0 0 ${W} ${H}`, "aria-hidden": "true", class: "chart" });

    // grid + y labels
    for (let v = 0; v <= top + 1e-9; v += step) {
      svg.append(s("line", { x1: pad.left, x2: W - pad.right, y1: y(v), y2: y(v), class: v === 0 ? "axis" : "grid" }));
      svg.append(s("text", { x: pad.left - 8, y: y(v) + 4, class: "tick", "text-anchor": "end" }, numberShort(v)));
    }

    // x labels (skip some if they don't fit)
    const every = Math.ceil(months.length / Math.max(1, Math.floor(iw / 44)));
    months.forEach((mo, i) => {
      if (i % every) return;
      svg.append(s("text", { x: cx(i), y: H - 8, class: "tick", "text-anchor": "middle" }, monthName(mo)));
    });

    // monthly bars (rounded top, flat on the baseline)
    months.forEach((mo, i) => {
      if (!mo.spent) return;
      const x0 = cx(i) - barW / 2;
      const y0 = y(mo.spent);
      const hgt = y(0) - y0;
      const r = Math.min(4, hgt, barW / 2);
      svg.append(s("path", {
        class: "bar",
        d: `M${x0},${y(0)}V${y0 + r}Q${x0},${y0} ${x0 + r},${y0}H${x0 + barW - r}Q${x0 + barW},${y0} ${x0 + barW},${y0 + r}V${y(0)}Z`,
      }));
    });

    // total budget reference line
    if (totalBudget > 0) {
      svg.append(s("line", { x1: pad.left, x2: W - pad.right, y1: y(totalBudget), y2: y(totalBudget), class: `budget-line${over ? " over" : ""}` }));
      svg.append(s("text", { x: W - pad.right, y: y(totalBudget) - 6, class: "budget-label", "text-anchor": "end" },
        `${t("chartTotalBudget")}: ${money(totalBudget, currency)}`));
    }

    // accumulated line + markers
    const pts = months.map((mo, i) => mo.accumulated == null ? null : [cx(i), y(mo.accumulated)]).filter(Boolean);
    if (pts.length) {
      svg.append(s("path", { class: `acc-line${over ? " over" : ""}`, d: "M" + pts.map((p) => p.join(",")).join("L") }));
      pts.forEach(([px, py]) => svg.append(s("circle", { cx: px, cy: py, r: 4.5, class: `acc-dot${over ? " over" : ""}` })));
      // direct label on the latest point
      const [lx, ly] = pts[pts.length - 1];
      const anchor = lx > W - 90 ? "end" : "middle";
      svg.append(s("text", { x: anchor === "end" ? lx - 8 : lx, y: ly - 10, class: "acc-label", "text-anchor": anchor },
        money(lastAcc, currency)));
    }

    // hover layer: one column per month
    const hover = s("line", { class: "hover-line", y1: pad.top, y2: pad.top + ih, visibility: "hidden" });
    svg.append(hover);
    months.forEach((mo, i) => {
      const hit = s("rect", { x: pad.left + band * i, y: pad.top, width: band, height: ih, class: "hit" });
      const show = () => {
        hover.setAttribute("x1", cx(i)); hover.setAttribute("x2", cx(i));
        hover.setAttribute("visibility", "visible");
        tip.replaceChildren();
        mount(tip,
          h("strong", {}, monthName(mo, "long")),
          (!mo.future || mo.spent > 0) &&
            h("span", {}, `${t("chartMonthSpent")}: `, h("b", {}, money(mo.spent, currency))),
          mo.future
            ? h("span", { class: "muted" }, t("chartFuture"))
            : [
              h("span", {}, `${t("chartAccumulated")}: `, h("b", {}, money(mo.accumulated, currency))),
              totalBudget > 0 && h("span", { class: mo.accumulated > totalBudget ? "danger-text" : "muted" },
                t("pctOfTotalBudget", { pct: Math.round((mo.accumulated / totalBudget) * 100) })),
            ]);
        tip.hidden = false;
        const tw = tip.offsetWidth;
        tip.style.left = `${Math.min(Math.max(0, cx(i) - tw / 2), W - tw)}px`;
        tip.style.top = `${Math.max(0, (mo.accumulated != null ? y(mo.accumulated) : pad.top) - tip.offsetHeight - 12)}px`;
      };
      hit.addEventListener("mouseenter", show);
      hit.addEventListener("click", show);
      svg.append(hit);
    });
    svg.addEventListener("mouseleave", () => { tip.hidden = true; hover.setAttribute("visibility", "hidden"); });

    wrap.replaceChildren(svg, tip);
  }

  let lastW = 0;
  const ro = new ResizeObserver(() => {
    if (!wrap.isConnected) { ro.disconnect(); return; }
    if (wrap.clientWidth !== lastW) { lastW = wrap.clientWidth; draw(); }
  });
  ro.observe(wrap);

  return h("section", { class: "card stay-chart", "aria-label": t("stayBudgetChart") },
    h("div", { class: "card-head" },
      h("div", {},
        h("h2", {}, t("stayBudgetChart")),
        h("p", { class: "muted small chart-sub" }, budgetNote)),
      legend),
    wrap,
    table);
}
