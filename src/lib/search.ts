import scheduleJson from "@/data/schedule.json";
import stationsJson from "@/data/stations.json";
import {
  addDays,
  epochForServiceMinutes,
  fmtDuration,
  localDate,
  localDayLabel,
  localTime,
  tzAbbr,
  weekdayMon0,
} from "./time";

// stop tuple: [stationId, arrMin, depMin, flags] flags bit0 = no pickup, bit1 = no dropoff
type StopTuple = [string, number, number, number];
interface Trip {
  route: string;
  num: string;
  headsign: string;
  days: number[];
  start: string; // YYYYMMDD
  end: string;
  stops: StopTuple[];
}
interface RouteMeta {
  slug: string;
  name: string;
  color: string;
}

const schedule = scheduleJson as unknown as { routes: RouteMeta[]; trips: Trip[] };
const stations = stationsJson as { id: string; name: string; lat: number; lon: number; tz: string; routes: string[] }[];

export const routeMeta = new Map(schedule.routes.map((r) => [r.slug, r]));
export const stationById = new Map(stations.map((s) => [s.id, s]));

// station -> [tripIdx, stopIdx][]
let stationIndex: Map<string, [number, number][]> | null = null;
function getStationIndex() {
  if (!stationIndex) {
    stationIndex = new Map();
    schedule.trips.forEach((t, ti) => {
      t.stops.forEach(([id], si) => {
        let arr = stationIndex!.get(id);
        if (!arr) stationIndex!.set(id, (arr = []));
        arr.push([ti, si]);
      });
    });
  }
  return stationIndex;
}

function tripActiveOn(trip: Trip, dateStr: string): boolean {
  const compact = dateStr.replaceAll("-", "");
  if (compact < trip.start || compact > trip.end) return false;
  return trip.days[weekdayMon0(dateStr)] === 1;
}

export interface Leg {
  route: string;
  routeName: string;
  color: string;
  trainNum: string;
  headsign: string;
  from: string;
  fromName: string;
  to: string;
  toName: string;
  depEpoch: number;
  arrEpoch: number;
  depLocal: string;
  depTz: string;
  arrLocal: string;
  arrTz: string;
  depDay: string;
  arrDay: string;
  stops: number; // intermediate stop count
}

export interface Itinerary {
  legs: Leg[];
  depEpoch: number;
  arrEpoch: number;
  duration: string;
  durationMs: number;
  transfer?: { station: string; stationName: string; layover: string };
}

function makeLeg(trip: Trip, serviceDate: string, fromIdx: number, toIdx: number): Leg {
  const meta = routeMeta.get(trip.route)!;
  const fromStop = trip.stops[fromIdx];
  const toStop = trip.stops[toIdx];
  const fromSt = stationById.get(fromStop[0])!;
  const toSt = stationById.get(toStop[0])!;
  const depEpoch = epochForServiceMinutes(serviceDate, fromStop[2]);
  const arrEpoch = epochForServiceMinutes(serviceDate, toStop[1]);
  return {
    route: trip.route,
    routeName: meta.name,
    color: meta.color,
    trainNum: trip.num,
    headsign: trip.headsign,
    from: fromSt.id,
    fromName: fromSt.name,
    to: toSt.id,
    toName: toSt.name,
    depEpoch,
    arrEpoch,
    depLocal: localTime(depEpoch, fromSt.tz),
    depTz: tzAbbr(depEpoch, fromSt.tz),
    arrLocal: localTime(arrEpoch, toSt.tz),
    arrTz: tzAbbr(arrEpoch, toSt.tz),
    depDay: localDayLabel(depEpoch, fromSt.tz),
    arrDay: localDayLabel(arrEpoch, toSt.tz),
    stops: toIdx - fromIdx - 1,
  };
}

const MIN_LAYOVER_MS = 25 * 60_000;
const MAX_LAYOVER_MS = 10 * 60 * 60_000;

/**
 * Find direct and one-transfer itineraries departing `from` on local date `dateStr`.
 */
export function searchItineraries(from: string, to: string, dateStr: string): Itinerary[] {
  const fromSt = stationById.get(from);
  const toSt = stationById.get(to);
  if (!fromSt || !toSt || from === to) return [];

  const idx = getStationIndex();
  const results: Itinerary[] = [];
  const seen = new Set<string>();

  // service dates whose trips could depart `from` on dateStr local time
  const serviceDates = [addDays(dateStr, -2), addDays(dateStr, -1), dateStr];

  const originEntries = idx.get(from) ?? [];
  const destTripSet = new Map<number, number>(); // tripIdx -> earliest destination stopIdx
  for (const [ti, si] of idx.get(to) ?? []) {
    const cur = destTripSet.get(ti);
    if (cur === undefined || si < cur) destTripSet.set(ti, si);
  }

  for (const [ti, si] of originEntries) {
    const trip = schedule.trips[ti];
    if (trip.stops[si][3] & 1) continue; // no pickup here
    for (const serviceDate of serviceDates) {
      if (!tripActiveOn(trip, serviceDate)) continue;
      const depEpoch = epochForServiceMinutes(serviceDate, trip.stops[si][2]);
      if (localDate(depEpoch, fromSt.tz) !== dateStr) continue;

      // ---- direct ----
      const dj = destTripSet.get(ti);
      if (dj !== undefined && dj > si && !(trip.stops[dj][3] & 2)) {
        const leg = makeLeg(trip, serviceDate, si, dj);
        const key = `D${trip.num}@${leg.depEpoch}`;
        if (!seen.has(key)) {
          seen.add(key);
          results.push({
            legs: [leg],
            depEpoch: leg.depEpoch,
            arrEpoch: leg.arrEpoch,
            durationMs: leg.arrEpoch - leg.depEpoch,
            duration: fmtDuration(leg.arrEpoch - leg.depEpoch),
          });
        }
      }

      // ---- one transfer ----
      for (let k = si + 1; k < trip.stops.length; k++) {
        const xStop = trip.stops[k];
        if (xStop[0] === to || xStop[3] & 2) continue; // can't alight
        const xArr = epochForServiceMinutes(serviceDate, xStop[1]);
        const xSt = stationById.get(xStop[0]);
        if (!xSt) continue;
        for (const [t2i, p] of idx.get(xStop[0]) ?? []) {
          if (t2i === ti) continue;
          const t2 = schedule.trips[t2i];
          if (t2.stops[p][3] & 1) continue; // no boarding at transfer
          const q = destTripSet.get(t2i);
          if (q === undefined || q <= p || t2.stops[q][3] & 2) continue;
          // second leg may start same service date or the next two
          for (const s2 of [serviceDate, addDays(serviceDate, 1)]) {
            if (!tripActiveOn(t2, s2)) continue;
            const dep2 = epochForServiceMinutes(s2, t2.stops[p][2]);
            const layover = dep2 - xArr;
            if (layover < MIN_LAYOVER_MS || layover > MAX_LAYOVER_MS) continue;
            const leg1 = makeLeg(trip, serviceDate, si, k);
            const leg2 = makeLeg(t2, s2, p, q);
            const key = `T${trip.num}@${leg1.depEpoch}>${t2.num}@${leg2.depEpoch}`;
            if (seen.has(key)) continue;
            seen.add(key);
            results.push({
              legs: [leg1, leg2],
              depEpoch: leg1.depEpoch,
              arrEpoch: leg2.arrEpoch,
              durationMs: leg2.arrEpoch - leg1.depEpoch,
              duration: fmtDuration(leg2.arrEpoch - leg1.depEpoch),
              transfer: {
                station: xSt.id,
                stationName: xSt.name,
                layover: fmtDuration(layover),
              },
            });
          }
        }
      }
    }
  }

  // Prefer directs; drop transfer itineraries dominated by a direct one
  // (departs earlier AND arrives later than some direct).
  const directs = results.filter((r) => r.legs.length === 1);
  let final = results;
  if (directs.length) {
    final = results.filter((r) => {
      if (r.legs.length === 1) return true;
      return !directs.some((d) => d.depEpoch >= r.depEpoch && d.arrEpoch <= r.arrEpoch);
    });
  }

  // For the same train pair keep only the best (shortest) variant
  final.sort((a, b) => a.depEpoch - b.depEpoch || a.durationMs - b.durationMs);
  const byCombo = new Map<string, Itinerary>();
  for (const r of final) {
    const combo = r.legs.map((l) => `${l.trainNum}@${l.depEpoch}`).join(">");
    const cur = byCombo.get(combo);
    if (!cur || r.durationMs < cur.durationMs) byCombo.set(combo, r);
  }
  return [...byCombo.values()]
    .sort((a, b) => a.depEpoch - b.depEpoch || a.durationMs - b.durationMs)
    .slice(0, 20);
}
