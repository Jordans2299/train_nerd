"use client";

import { FEATURED } from "@/data/featured";
import { routeMap } from "@/lib/client";

interface Props {
  onSelectRoute: (slug: string) => void;
}

export default function Featured({ onSelectRoute }: Props) {
  return (
    <div className="space-y-5">
      {FEATURED.map((col) => (
        <section key={col.id}>
          <h3 className="text-[13px] font-semibold text-zinc-200">{col.title}</h3>
          <p className="mt-0.5 text-[11px] text-zinc-500">{col.tagline}</p>
          <div className="mt-2 space-y-1.5">
            {col.routes.map((r) => {
              const meta = routeMap.get(r.slug);
              if (!meta) return null;
              return (
                <button
                  key={col.id + r.slug}
                  onClick={() => onSelectRoute(r.slug)}
                  className="group block w-full rounded-xl border border-white/[0.07] bg-white/[0.02] p-3 text-left transition hover:border-white/20 hover:bg-white/[0.06]"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ background: meta.color, boxShadow: `0 0 8px ${meta.color}` }}
                    />
                    <span className="text-[13px] font-medium text-zinc-100">{meta.name}</span>
                    <span className="ml-auto shrink-0 text-[11px] text-zinc-500">{r.duration}</span>
                  </div>
                  <div className="mt-1 text-[11px] font-medium text-zinc-400">{r.endpoints}</div>
                  <p className="mt-1 line-clamp-2 text-[11.5px] leading-relaxed text-zinc-500 group-hover:text-zinc-400">
                    {r.blurb}
                  </p>
                </button>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
