/**
 * Builds the app's static data from Amtrak's official GTFS feed.
 *
 * Outputs:
 *   public/data/routes.geojson  — simplified route line geometry per named train route
 *   src/data/stations.json      — train-served stations with coords + timezone
 *   src/data/schedule.json      — compact trip/stop-time database for the search API
 *
 * Usage:  node scripts/build-data.mjs [path-to-extracted-gtfs-dir]
 * Without an argument it downloads https://content.amtrak.com/content/gtfs/GTFS.zip
 * into .gtfs-cache/ and extracts it there.
 *
 * Note: Amtrak GTFS stop_times are on a continuous clock in America/New_York;
 * stops.txt carries each station's own timezone for local display.
 */
import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.join(import.meta.dirname, "..");
const GTFS_URL = "https://content.amtrak.com/content/gtfs/GTFS.zip";

// ---------- acquire GTFS ----------
let gtfsDir = process.argv[2];
if (!gtfsDir) {
  const cache = path.join(ROOT, ".gtfs-cache");
  gtfsDir = path.join(cache, "gtfs");
  if (!fs.existsSync(path.join(gtfsDir, "stops.txt"))) {
    fs.mkdirSync(gtfsDir, { recursive: true });
    const zip = path.join(cache, "GTFS.zip");
    console.log("Downloading Amtrak GTFS…");
    execSync(`curl -sL -o "${zip}" "${GTFS_URL}"`, { stdio: "inherit" });
    execSync(`unzip -o "${zip}" -d "${gtfsDir}"`, { stdio: "ignore" });
  }
}
console.log("Using GTFS at", gtfsDir);

// ---------- tiny CSV parser (handles quoted fields) ----------
function parseCSV(file) {
  const text = fs.readFileSync(path.join(gtfsDir, file), "utf8").replace(/^﻿/, "");
  const rows = [];
  let field = "", row = [], inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; }
        else inQuotes = false;
      } else field += c;
    } else if (c === '"') inQuotes = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n" || c === "\r") {
      if (field !== "" || row.length) { row.push(field); rows.push(row); }
      field = ""; row = [];
      if (c === "\r" && text[i + 1] === "\n") i++;
    } else field += c;
  }
  if (field !== "" || row.length) { row.push(field); rows.push(row); }
  const header = rows.shift();
  return rows.map((r) => Object.fromEntries(header.map((h, i) => [h, r[i] ?? ""])));
}

// ---------- load ----------
const routesRaw = parseCSV("routes.txt");
const tripsRaw = parseCSV("trips.txt");
const stopsRaw = parseCSV("stops.txt");
const stopTimesRaw = parseCSV("stop_times.txt");
const calendarRaw = parseCSV("calendar.txt");

// route_type 2 = rail. Everything else (Thruway buses etc.) is excluded from v1.
const trainRoutes = new Map(); // route_id -> {name, slug}
for (const r of routesRaw) {
  if (r.route_type === "2") {
    trainRoutes.set(r.route_id, { name: r.route_long_name });
  }
}

// Merge GTFS route rows that share a long name (e.g. seasonal variants).
const slugOf = (name) =>
  name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const ROUTE_COLORS = {
  "california-zephyr": "#f59e0b",
  "empire-builder": "#38bdf8",
  "coast-starlight": "#a78bfa",
  "southwest-chief": "#fb7185",
  "sunset-limited": "#f97316",
  "texas-eagle": "#22d3ee",
  "city-of-new-orleans": "#facc15",
  crescent: "#34d399",
  "silver-meteor": "#60a5fa",
  "auto-train": "#e879f9",
  "lake-shore-limited": "#4ade80",
  cardinal: "#f87171",
  acela: "#ff4d6d",
  "northeast-regional": "#3b82f6",
  "amtrak-cascades": "#10b981",
  "pacific-surfliner": "#06b6d4",
  "capitol-limited": "#c084fc",
  "empire-service": "#818cf8",
  "san-joaquins": "#fbbf24",
  "capitol-corridor": "#2dd4bf",
  "hiawatha-service": "#f472b6",
  adirondack: "#a3e635",
  vermonter: "#4ade80",
  "maple-leaf": "#fb923c",
  "silver-star": "#93c5fd",
  palmetto: "#fda4af",
  "heartland-flyer": "#fcd34d",
  "missouri-river-runner": "#67e8f9",
  "borealis": "#7dd3fc",
  "winter-park-express": "#c4b5fd",
  "floridian": "#f9a8d4",
};
const FALLBACK = ["#5eead4", "#fca5a5", "#fdba74", "#86efac", "#93c5fd", "#f0abfc", "#fde047", "#a5b4fc", "#6ee7b7", "#fdd3ee"];
let fbIdx = 0;
function colorFor(slug) {
  if (ROUTE_COLORS[slug]) return ROUTE_COLORS[slug];
  return FALLBACK[fbIdx++ % FALLBACK.length];
}

// canonical route list keyed by slug
const routes = new Map(); // slug -> {slug, name, color, gtfsIds:Set}
for (const [id, r] of trainRoutes) {
  const slug = slugOf(r.name);
  if (!routes.has(slug)) routes.set(slug, { slug, name: r.name, color: colorFor(slug), gtfsIds: new Set() });
  routes.get(slug).gtfsIds.add(id);
}

// ---------- calendar ----------
const services = new Map(); // service_id -> {days:[7 x 0|1], start, end}
for (const c of calendarRaw) {
  services.set(c.service_id, {
    days: [c.monday, c.tuesday, c.wednesday, c.thursday, c.friday, c.saturday, c.sunday].map(Number),
    start: c.start_date,
    end: c.end_date,
  });
}

// ---------- stop_times grouped by trip ----------
const toMin = (t) => {
  const [h, m] = t.split(":");
  return Number(h) * 60 + Number(m);
};
const stByTrip = new Map();
for (const st of stopTimesRaw) {
  let arr = stByTrip.get(st.trip_id);
  if (!arr) stByTrip.set(st.trip_id, (arr = []));
  arr.push({
    seq: Number(st.stop_sequence),
    stop: st.stop_id,
    arr: toMin(st.arrival_time),
    dep: toMin(st.departure_time),
    pickup: st.pickup_type === "1",
    dropoff: st.drop_off_type === "1",
  });
}
for (const arr of stByTrip.values()) arr.sort((a, b) => a.seq - b.seq);

// ---------- trips (trains only) ----------
const gtfsIdToSlug = new Map();
for (const r of routes.values()) for (const id of r.gtfsIds) gtfsIdToSlug.set(id, r.slug);

const trips = [];
const usedStations = new Set();
const routeShapeIds = new Map(); // slug -> Set(shape_id)
for (const t of tripsRaw) {
  const slug = gtfsIdToSlug.get(t.route_id);
  if (!slug) continue;
  const svc = services.get(t.service_id);
  const stops = stByTrip.get(t.trip_id);
  if (!svc || !stops || stops.length < 2) continue;
  for (const s of stops) usedStations.add(s.stop);
  if (t.shape_id) {
    if (!routeShapeIds.has(slug)) routeShapeIds.set(slug, new Set());
    routeShapeIds.get(slug).add(t.shape_id);
  }
  trips.push({
    route: slug,
    num: t.trip_short_name || t.trip_id,
    headsign: t.trip_headsign,
    days: svc.days,
    start: svc.start,
    end: svc.end,
    stops: stops.map((s) => [s.stop, s.arr, s.dep, (s.pickup ? 1 : 0) | (s.dropoff ? 2 : 0)]),
  });
}
console.log(`Train trips: ${trips.length}, stations used: ${usedStations.size}, routes: ${routes.size}`);

// ---------- stations ----------
const stations = [];
for (const s of stopsRaw) {
  if (!usedStations.has(s.stop_id)) continue;
  stations.push({
    id: s.stop_id,
    name: s.stop_name
      .replace(/ Amtrak Station$| Amtrak$/i, "")
      .replace(/^Ny /, "NY ")
      .replace(/ At /g, " at ")
      .replace(/\bMc(\p{Ll})/gu, (_, c) => "Mc" + c.toUpperCase()),
    lat: Number(s.stop_lat),
    lon: Number(s.stop_lon),
    tz: s.stop_timezone || "America/New_York",
  });
}

// station -> routes serving it (for autocomplete context + map filtering)
const stationRoutes = new Map();
for (const t of trips) {
  for (const [stop] of t.stops) {
    if (!stationRoutes.has(stop)) stationRoutes.set(stop, new Set());
    stationRoutes.get(stop).add(t.route);
  }
}
for (const s of stations) s.routes = [...(stationRoutes.get(s.id) ?? [])];

// ---------- shapes -> simplified geojson ----------
console.log("Parsing shapes…");
const shapePts = new Map(); // shape_id -> [[lon,lat],...] (sequence-ordered)
{
  const text = fs.readFileSync(path.join(gtfsDir, "shapes.txt"), "utf8");
  const lines = text.split(/\r?\n/);
  const header = lines[0].split(",");
  const iId = header.indexOf("shape_id");
  const iLat = header.indexOf("shape_pt_lat");
  const iLon = header.indexOf("shape_pt_lon");
  const iSeq = header.indexOf("shape_pt_sequence");
  const wanted = new Set();
  for (const set of routeShapeIds.values()) for (const id of set) wanted.add(id);
  for (let li = 1; li < lines.length; li++) {
    if (!lines[li]) continue;
    const p = lines[li].split(",");
    const id = p[iId];
    if (!wanted.has(id)) continue;
    let arr = shapePts.get(id);
    if (!arr) shapePts.set(id, (arr = []));
    arr.push([Number(p[iSeq]), Number(p[iLon]), Number(p[iLat])]);
  }
  for (const arr of shapePts.values()) arr.sort((a, b) => a[0] - b[0]);
}

// Douglas–Peucker simplification
function simplify(points, tol) {
  if (points.length < 3) return points;
  const sqTol = tol * tol;
  const keep = new Uint8Array(points.length);
  keep[0] = keep[points.length - 1] = 1;
  const stack = [[0, points.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    let maxD = 0, idx = -1;
    const [ax, ay] = points[a], [bx, by] = points[b];
    const dx = bx - ax, dy = by - ay;
    const len2 = dx * dx + dy * dy || 1e-12;
    for (let i = a + 1; i < b; i++) {
      const [px, py] = points[i];
      let t = ((px - ax) * dx + (py - ay) * dy) / len2;
      t = Math.max(0, Math.min(1, t));
      const ex = px - (ax + t * dx), ey = py - (ay + t * dy);
      const d = ex * ex + ey * ey;
      if (d > maxD) { maxD = d; idx = i; }
    }
    if (maxD > sqTol) { keep[idx] = 1; stack.push([a, idx], [idx, b]); }
  }
  return points.filter((_, i) => keep[i]);
}

const features = [];
for (const r of routes.values()) {
  const shapeIds = routeShapeIds.get(r.slug);
  if (!shapeIds) continue;
  const seen = new Set();
  const linesOut = [];
  for (const id of shapeIds) {
    const raw = shapePts.get(id);
    if (!raw || raw.length < 2) continue;
    const pts = raw.map((p) => [p[1], p[2]]);
    const simp = simplify(pts, 0.002).map(([x, y]) => [
      Math.round(x * 1e5) / 1e5,
      Math.round(y * 1e5) / 1e5,
    ]);
    // dedupe near-identical direction variants by a coarse signature
    const sig = [simp[0], simp[Math.floor(simp.length / 2)], simp[simp.length - 1]]
      .map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`)
      .sort()
      .join("|") + `#${Math.round(simp.length / 20)}`;
    if (seen.has(sig)) continue;
    seen.add(sig);
    linesOut.push(simp);
  }
  if (!linesOut.length) continue;
  features.push({
    type: "Feature",
    properties: { slug: r.slug, name: r.name, color: r.color },
    geometry: { type: "MultiLineString", coordinates: linesOut },
  });
}

// ---------- write ----------
const pubData = path.join(ROOT, "public", "data");
const srcData = path.join(ROOT, "src", "data");
fs.mkdirSync(pubData, { recursive: true });
fs.mkdirSync(srcData, { recursive: true });

// canonical stop sequence per route = stops of its longest trip
const routeStops = new Map();
for (const t of trips) {
  const cur = routeStops.get(t.route);
  if (!cur || t.stops.length > cur.length) routeStops.set(t.route, t.stops.map((s) => s[0]));
}

const geojson = { type: "FeatureCollection", features };
fs.writeFileSync(path.join(pubData, "routes.geojson"), JSON.stringify(geojson));
fs.writeFileSync(
  path.join(srcData, "routes.json"),
  JSON.stringify(
    [...routes.values()]
      .filter((r) => routeStops.has(r.slug))
      .map(({ slug, name, color }) => ({ slug, name, color, stations: routeStops.get(slug) }))
  )
);
fs.writeFileSync(path.join(srcData, "stations.json"), JSON.stringify(stations));
fs.writeFileSync(
  path.join(srcData, "schedule.json"),
  JSON.stringify({
    generated: new Date().toISOString(),
    routes: [...routes.values()].map(({ slug, name, color }) => ({ slug, name, color })),
    trips,
  })
);

const kb = (f) => Math.round(fs.statSync(f).size / 1024) + " KB";
console.log("routes.geojson:", kb(path.join(pubData, "routes.geojson")));
console.log("stations.json:", kb(path.join(srcData, "stations.json")));
console.log("schedule.json:", kb(path.join(srcData, "schedule.json")));
