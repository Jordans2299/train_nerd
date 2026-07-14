"use client";

import { bookingUrl, type ItineraryDto } from "@/lib/client";

interface Props {
  itin: ItineraryDto;
  date: string;
  from: string;
  to: string;
}

export default function ItineraryCard({ itin, date, from, to }: Props) {
  const first = itin.legs[0];
  const last = itin.legs[itin.legs.length - 1];
  const overnight = first.depDay !== last.arrDay;

  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3.5 transition hover:border-white/20 hover:bg-white/[0.05]">
      <div className="flex items-baseline justify-between gap-2">
        <div className="text-lg font-semibold tracking-tight">
          {first.depLocal}
          <span className="mx-1.5 text-zinc-500">→</span>
          {last.arrLocal}
          {overnight && (
            <span className="ml-1.5 align-top text-[10px] font-medium text-amber-400">
              {last.arrDay}
            </span>
          )}
        </div>
        <div className="text-sm font-medium text-zinc-400">{itin.duration}</div>
      </div>
      <div className="mt-0.5 text-[11px] text-zinc-500">
        {first.depTz !== last.arrTz ? `${first.depTz} → ${last.arrTz} · ` : ""}
        {itin.legs.length === 1 ? "Direct" : `1 transfer · ${itin.transfer?.stationName}`}
      </div>

      <div className="mt-2.5 space-y-2">
        {itin.legs.map((leg, i) => (
          <div key={i} className="flex items-start gap-2.5">
            <div
              className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full"
              style={{ background: leg.color, boxShadow: `0 0 8px ${leg.color}` }}
            />
            <div className="min-w-0 text-[13px] leading-snug">
              <span className="font-medium text-zinc-200">{leg.routeName}</span>
              <span className="ml-1.5 font-mono text-[11px] text-zinc-500">#{leg.trainNum}</span>
              <div className="text-[12px] text-zinc-500">
                {leg.depLocal} {leg.fromName} → {leg.arrLocal} {leg.toName}
                {leg.stops > 0 ? ` · ${leg.stops} stops` : ""}
              </div>
              {i === 0 && itin.transfer && itin.legs.length === 2 && (
                <div className="mt-1 text-[11px] text-amber-400/90">
                  ⏱ {itin.transfer.layover} layover in {itin.transfer.stationName}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      <a
        href={bookingUrl(from, to, date)}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-sky-500/15 px-3 py-1.5 text-[12px] font-medium text-sky-300 transition hover:bg-sky-500/25"
      >
        Book on Amtrak
        <svg width="11" height="11" viewBox="0 0 12 12" fill="none">
          <path d="M3.5 8.5L8.5 3.5M8.5 3.5H4.5M8.5 3.5V7.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </a>
    </div>
  );
}
