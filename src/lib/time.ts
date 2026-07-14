// Amtrak GTFS stop_times use a continuous clock in America/New_York.
// These helpers convert (serviceDate, ET-minutes) to epoch ms and format
// epochs in each station's own timezone.

const ET = "America/New_York";

const dtfCache = new Map<string, Intl.DateTimeFormat>();
function dtf(tz: string, opts: Intl.DateTimeFormatOptions, key: string) {
  const k = tz + key;
  let f = dtfCache.get(k);
  if (!f) {
    f = new Intl.DateTimeFormat("en-US", { timeZone: tz, ...opts });
    dtfCache.set(k, f);
  }
  return f;
}

function tzOffsetMs(epochMs: number, tz: string): number {
  const parts = dtf(
    tz,
    { year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false },
    "off"
  ).formatToParts(new Date(epochMs));
  const p: Record<string, number> = {};
  for (const { type, value } of parts) if (type !== "literal") p[type] = Number(value);
  const asUTC = Date.UTC(p.year, p.month - 1, p.day, p.hour === 24 ? 0 : p.hour, p.minute, p.second);
  return asUTC - epochMs;
}

/** Epoch ms for `minutes` past midnight (ET) on serviceDate "YYYY-MM-DD". */
export function epochForServiceMinutes(serviceDate: string, minutes: number): number {
  const [y, m, d] = serviceDate.split("-").map(Number);
  const noonUTC = Date.UTC(y, m - 1, d, 12);
  const midnightET = Date.UTC(y, m - 1, d, 0) - tzOffsetMs(noonUTC, ET);
  return midnightET + minutes * 60_000;
}

/** "YYYY-MM-DD" of the given epoch in tz. */
export function localDate(epochMs: number, tz: string): string {
  const parts = dtf(tz, { year: "numeric", month: "2-digit", day: "2-digit" }, "date").formatToParts(new Date(epochMs));
  const p: Record<string, string> = {};
  for (const { type, value } of parts) if (type !== "literal") p[type] = value;
  return `${p.year}-${p.month}-${p.day}`;
}

/** e.g. "2:35 PM" in the station's timezone. */
export function localTime(epochMs: number, tz: string): string {
  return dtf(tz, { hour: "numeric", minute: "2-digit" }, "time").format(new Date(epochMs));
}

/** Short zone label, e.g. "PDT". */
export function tzAbbr(epochMs: number, tz: string): string {
  const parts = dtf(tz, { hour: "numeric", timeZoneName: "short" }, "abbr").formatToParts(new Date(epochMs));
  return parts.find((p) => p.type === "timeZoneName")?.value ?? "";
}

/** e.g. "Sat, Jul 18" in the station's timezone. */
export function localDayLabel(epochMs: number, tz: string): string {
  return dtf(tz, { weekday: "short", month: "short", day: "numeric" }, "day").format(new Date(epochMs));
}

export function fmtDuration(ms: number): string {
  const min = Math.round(ms / 60_000);
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h ? `${h}h ${m}m` : `${m}m`;
}

/** Weekday index with Monday = 0 for "YYYY-MM-DD". */
export function weekdayMon0(dateStr: string): number {
  const [y, m, d] = dateStr.split("-").map(Number);
  return (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
}

export function addDays(dateStr: string, delta: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + delta));
  return dt.toISOString().slice(0, 10);
}
