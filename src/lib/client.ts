// Shared client-side types and helpers.
import stationsJson from "@/data/stations.json";
import routesJson from "@/data/routes.json";

export interface Station {
  id: string;
  name: string;
  lat: number;
  lon: number;
  tz: string;
  routes: string[];
}

export interface RouteInfo {
  slug: string;
  name: string;
  color: string;
  stations: string[];
}

export interface LiveTrain {
  id: string;
  num: string;
  route: string;
  lat: number;
  lon: number;
  heading: string | null;
  mph: number | null;
  state: string | null;
  timely: string | null;
  next: string | null;
  dest: string | null;
}

export interface LegDto {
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
  stops: number;
}

export interface ItineraryDto {
  legs: LegDto[];
  depEpoch: number;
  arrEpoch: number;
  duration: string;
  durationMs: number;
  transfer?: { station: string; stationName: string; layover: string };
}

export const STATIONS = stationsJson as Station[];
export const ROUTES = routesJson as RouteInfo[];
export const stationMap = new Map(STATIONS.map((s) => [s.id, s]));
export const routeMap = new Map(ROUTES.map((r) => [r.slug, r]));

/**
 * Deep link into Amtrak's fare finder. Amtrak has no officially documented
 * booking URL API; this uses the widely-used wdf_* parameter form and, at
 * worst, lands the user on amtrak.com with the codes shown in our UI.
 */
export function bookingUrl(from: string, to: string, dateISO: string): string {
  const [y, m, d] = dateISO.split("-");
  const params = new URLSearchParams({
    "wdf_TripType": "OneWay",
    "wdf_origin": from,
    "wdf_destination": to,
    "departdate": `${m}/${d}/${y}`,
    "wdf_persontype1number": "1",
  });
  return `https://www.amtrak.com/tickets/departure.html?${params.toString()}`;
}

export function todayISO(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}
