import { NextResponse } from "next/server";

// Proxy for the community Amtraker real-time API (avoids CORS and trims payload).
const AMTRAKER = "https://api-v3.amtraker.com/v3/trains";

export const revalidate = 0;

interface AmtrakerStation {
  name: string;
  code: string;
  arr?: string;
  dep?: string;
  status?: string;
}
interface AmtrakerTrain {
  routeName: string;
  trainNum: string;
  trainID: string;
  lat: number;
  lon: number;
  heading?: string;
  velocity?: number;
  trainState?: string;
  trainTimely?: string;
  eventCode?: string;
  stations: AmtrakerStation[];
}

let cache: { at: number; body: unknown } | null = null;

export async function GET() {
  if (cache && Date.now() - cache.at < 30_000) {
    return NextResponse.json(cache.body);
  }
  try {
    const res = await fetch(AMTRAKER, { cache: "no-store", signal: AbortSignal.timeout(15_000) });
    if (!res.ok) throw new Error(`amtraker ${res.status}`);
    const data = (await res.json()) as Record<string, AmtrakerTrain[]>;
    const trains = [];
    for (const group of Object.values(data)) {
      for (const t of group) {
        if (typeof t.lat !== "number" || typeof t.lon !== "number" || (!t.lat && !t.lon)) continue;
        if (t.trainState && t.trainState.toLowerCase() === "completed") continue;
        const next = t.eventCode
          ? t.stations.find((s) => s.code === t.eventCode)?.name ?? t.eventCode
          : undefined;
        trains.push({
          id: t.trainID,
          num: t.trainNum,
          route: t.routeName,
          lat: t.lat,
          lon: t.lon,
          heading: t.heading ?? null,
          mph: typeof t.velocity === "number" ? Math.round(t.velocity) : null,
          state: t.trainState ?? null,
          timely: t.trainTimely || null,
          next: next ?? null,
          dest: t.stations.at(-1)?.name ?? null,
        });
      }
    }
    const body = { updated: Date.now(), trains };
    cache = { at: Date.now(), body };
    return NextResponse.json(body);
  } catch {
    if (cache) return NextResponse.json(cache.body);
    return NextResponse.json({ updated: Date.now(), trains: [], error: "live data unavailable" }, { status: 200 });
  }
}
