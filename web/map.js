// Background: map of Europe with a plane flying from city to city.
import * as d3 from "https://cdn.jsdelivr.net/npm/d3@7.9.0/+esm";
import { feature } from "https://cdn.jsdelivr.net/npm/topojson-client@3.1.0/+esm";
import { CITY_NAMES, getLang } from "./i18n.js";

const WORLD_URL = "https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/countries-50m.json";

// [longitude, latitude], same order as CITY_NAMES in i18n.js
const CITIES = [
  [-2.93, 43.26],  // Bilbao
  [-3.70, 40.42],  // Madrid
  [-9.14, 38.72],  // Lisbon
  [2.35, 48.86],   // Paris
  [-0.13, 51.51],  // London
  [-6.26, 53.35],  // Dublin
  [4.90, 52.37],   // Amsterdam
  [13.40, 52.52],  // Berlin
  [12.57, 55.68],  // Copenhagen
  [18.07, 59.33],  // Stockholm
  [24.94, 60.17],  // Helsinki
  [21.01, 52.23],  // Warsaw
  [19.94, 50.06],  // Kraków
  [14.42, 50.08],  // Prague
  [16.37, 48.21],  // Vienna
  [19.04, 47.50],  // Budapest
  [12.50, 41.90],  // Rome
  [23.73, 37.98],  // Athens
];

// Plane silhouette pointing to the right (east), centred on (0,0)
const PLANE_PATH =
  "M14 0 L4 -2 L-2 -11 L-5 -11 L-1 -2 L-8 -2 L-11 -6 L-13 -6 L-11 0 " +
  "L-13 6 L-11 6 L-8 2 L-1 2 L-5 11 L-2 11 L4 2 Z";

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const svg = d3.select("#map");

const projection = d3.geoConicConformal().parallels([40, 60]).rotate([-12, 0]);
const path = d3.geoPath(projection);

const gGrat = svg.append("g");
const gLand = svg.append("g");
const gRoutes = svg.append("g");
const gCities = svg.append("g");
const plane = svg.append("path").attr("class", "plane").attr("d", PLANE_PATH);

let countries = null;
let cityNodes = null;
let current = 0;      // index of the city the plane departs from
let next = 1;
let flightStart = 0;
let flightDuration = 4000;
const history = [];   // last flights [from, to]

function layout() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  svg.attr("viewBox", `0 0 ${w} ${h}`);

  // Fit the Europe box (with margin) to the screen
  const europeBox = {
    type: "MultiPoint",
    coordinates: [[-12, 35], [32, 35], [-12, 63], [32, 63], [10, 66], [10, 34]],
  };
  const pad = Math.min(w, h) * 0.04;
  // On wide screens the card sits on the right: keep Europe on the left part
  const right = w >= 1000 ? w - (400 + w * 0.06 + 24) : w - pad;
  projection.fitExtent([[pad, pad], [right, h - pad]], europeBox);

  // Portrait screens (phones): zoom in so Europe fills more of the height
  if (h > w * 1.2) {
    const zoom = Math.min(h / w, 1.7);
    const cx = w / 2, cy = h / 2; // zoom around the screen centre
    const [tx, ty] = projection.translate();
    projection.scale(projection.scale() * zoom)
      .translate([cx + (tx - cx) * zoom, cy + (ty - cy) * zoom]);
  }

  gGrat.selectAll("path").data([d3.geoGraticule().step([10, 10])()])
    .join("path").attr("class", "graticule").attr("d", path);

  if (countries) {
    gLand.selectAll("path").data(countries.features)
      .join("path").attr("class", "country").attr("d", path);
  }

  cityNodes = gCities.selectAll("g.city").data(CITIES).join((enter) => {
    const g = enter.append("g").attr("class", "city");
    g.append("circle").attr("class", "city-pulse").attr("r", 16);
    g.append("circle").attr("class", "city-dot").attr("r", 3);
    g.append("text").attr("class", "city-label").attr("x", 6).attr("y", -6).text((_, i) => CITY_NAMES[getLang()][i]);
    return g;
  }).attr("transform", (d) => `translate(${projection(d)})`);

  drawOldRoutes();
}

function drawOldRoutes() {
  gRoutes.selectAll("path.route-old")
    .data(history, (d) => d.join("-"))
    .join("path")
    .attr("class", "route-old")
    .attr("d", ([a, b]) => path({ type: "LineString", coordinates: [cityCoord(a), cityCoord(b)] }));
}

const cityCoord = (i) => CITIES[i];

function pickNext(from) {
  let i;
  do { i = Math.floor(Math.random() * CITIES.length); } while (i === from);
  return i;
}

function startFlight(now) {
  const dist = d3.geoDistance(cityCoord(current), cityCoord(next)); // radians
  flightDuration = 2500 + dist * 18000; // longer trips take longer
  flightStart = now;
  highlight(next);
}

function highlight(target) {
  cityNodes.select("text").classed("active", (_, i) => i === target || i === current);
  cityNodes.classed("target", (_, i) => i === target);
}

const trail = gRoutes.append("path").attr("class", "route-done");

function frame(now) {
  if (!flightStart) startFlight(now);
  let t = (now - flightStart) / flightDuration;

  if (t >= 1) {
    history.push([current, next]);
    if (history.length > 6) history.shift();
    drawOldRoutes();
    current = next;
    next = pickNext(current);
    startFlight(now);
    t = 0;
  }

  const eased = d3.easeSinInOut(t);
  const interp = d3.geoInterpolate(cityCoord(current), cityCoord(next));
  const pos = projection(interp(eased));
  const ahead = projection(interp(Math.min(1, eased + 0.01)));
  const behind = projection(interp(Math.max(0, eased - 0.01)));
  const angle = Math.atan2(ahead[1] - behind[1], ahead[0] - behind[0]) * 180 / Math.PI;

  // Plane is a bit bigger in the middle of the flight (as if it climbs)
  const scale = 1 + 0.35 * Math.sin(Math.PI * t);
  plane.attr("transform", `translate(${pos}) rotate(${angle}) scale(${scale})`);

  // Dashed trail behind the plane
  const steps = 40;
  const coords = d3.range(steps + 1).map((k) => interp((k / steps) * eased));
  trail.attr("d", path({ type: "LineString", coordinates: coords }));

  requestAnimationFrame(frame);
}

async function init() {
  layout();
  window.addEventListener("resize", layout);
  window.addEventListener("languagechange-app", () => {
    cityNodes.select("text").text((_, i) => CITY_NAMES[getLang()][i]);
  });

  try {
    const world = await d3.json(WORLD_URL);
    countries = feature(world, world.objects.countries);
    layout();
  } catch (err) {
    console.warn("Could not load the world map", err);
  }

  current = 0; // Bilbao
  next = pickNext(current);

  if (reduceMotion) {
    // Static picture: plane parked half way of its first route
    const interp = d3.geoInterpolate(cityCoord(current), cityCoord(next));
    const pos = projection(interp(0.5));
    plane.attr("transform", `translate(${pos})`);
    return;
  }
  requestAnimationFrame(frame);
}

init();
