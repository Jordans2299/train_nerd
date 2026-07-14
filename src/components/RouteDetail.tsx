"use client";

import { FEATURED } from "@/data/featured";
import { routeMap, stationMap } from "@/lib/client";

interface Props {
  slug: string;
  onBack: () => void;
  onPickStation: (kind: "from" | "to", id: string) => void;
}

export default function RouteDetail({ slug, onBack, onPickStation }: Props) {
  const route = routeMap.get(slug);
  if (!route) return null;

  const featured = FEATURED.flatMap((c) => c.routes).find((r) => r.slug === slug);
  const stations = route.stations.map((id) => stationMap.get(id)).filter(Boolean);

  return (
    <div>
      <button
        onClick={onBack}
        className="mb-3 flex items-center gap-1 text-[12px] text-zinc-400 transition hover:text-zinc-200"
      >
        ← All routes
      </button>

      <div className="flex items-center gap-2.5">
        <div
          className="h-3 w-3 rounded-full"
          style={{ background: route.color, boxShadow: `0 0 12px ${route.color}` }}
        />
        <h2 className="text-lg font-semibold tracking-tight">{route.name}</h2>
      </div>

      {featured && (
        <>
          <div className="mt-1.5 text-[12px] font-medium text-zinc-400">
            {featured.endpoints} · {featured.duration}
          </div>
          <p className="mt-2 text-[13px] leading-relaxed text-zinc-400">{featured.blurb}</p>
        </>
      )}

      <div className="mt-4 text-[11px] font-medium uppercase tracking-wider text-zinc-500">
        {stations.length} stations
      </div>
      <ol className="mt-2 space-y-0 border-l border-white/10 pl-0">
        {stations.map((s, i) => (
          <li key={s!.id} className="group relative flex items-center gap-2.5 py-1 pl-4">
            <span
              className="absolute -left-[4.5px] h-2 w-2 rounded-full border"
              style={{
                background: i === 0 || i === stations.length - 1 ? route.color : "#0b0c14",
                borderColor: route.color,
              }}
            />
            <span className="flex-1 truncate text-[13px] text-zinc-300">{s!.name}</span>
            <span className="hidden shrink-0 gap-1 group-hover:flex">
              <button
                onClick={() => onPickStation("from", s!.id)}
                className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-zinc-300 hover:bg-white/20"
              >
                From
              </button>
              <button
                onClick={() => onPickStation("to", s!.id)}
                className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-zinc-300 hover:bg-white/20"
              >
                To
              </button>
            </span>
            <span className="shrink-0 font-mono text-[10px] text-zinc-600">{s!.id}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
