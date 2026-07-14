"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Featured from "./Featured";
import ItineraryCard from "./ItineraryCard";
import RouteDetail from "./RouteDetail";
import StationInput from "./StationInput";
import { todayISO, type ItineraryDto, type LiveTrain } from "@/lib/client";

const MapView = dynamic(() => import("./MapView"), { ssr: false });

export default function App() {
  const [from, setFrom] = useState<string | null>(null);
  const [to, setTo] = useState<string | null>(null);
  const [date, setDate] = useState(todayISO());
  const [results, setResults] = useState<ItineraryDto[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const [selectedRoute, setSelectedRoute] = useState<string | null>(null);
  const [focusNonce, setFocusNonce] = useState(0);

  const [trains, setTrains] = useState<LiveTrain[]>([]);
  const [showTrains, setShowTrains] = useState(true);
  const [liveUpdated, setLiveUpdated] = useState<number | null>(null);

  // ---------- live trains polling ----------
  useEffect(() => {
    let stop = false;
    const load = async () => {
      try {
        const res = await fetch("/api/trains");
        const data = await res.json();
        if (!stop && Array.isArray(data.trains)) {
          setTrains(data.trains);
          setLiveUpdated(data.updated ?? Date.now());
        }
      } catch {
        /* keep last data */
      }
    };
    load();
    const iv = setInterval(load, 60_000);
    return () => {
      stop = true;
      clearInterval(iv);
    };
  }, []);

  // ---------- trip search ----------
  const searchSeq = useRef(0);
  useEffect(() => {
    if (!from || !to || !date || from === to) {
      setResults(null);
      setSearching(false);
      return;
    }
    const seq = ++searchSeq.current;
    setSearching(true);
    setSearchError(null);
    fetch(`/api/search?from=${from}&to=${to}&date=${date}`)
      .then((r) => r.json())
      .then((data) => {
        if (searchSeq.current !== seq) return;
        setResults(data.itineraries ?? []);
        setSearching(false);
      })
      .catch(() => {
        if (searchSeq.current !== seq) return;
        setSearchError("Search failed — please try again.");
        setSearching(false);
      });
  }, [from, to, date]);

  const onPickStation = useCallback((kind: "from" | "to", id: string) => {
    if (kind === "from") setFrom(id);
    else setTo(id);
    setSelectedRoute(null);
  }, []);

  const onSelectRoute = useCallback((slug: string | null) => {
    setSelectedRoute(slug);
    if (slug) setFocusNonce((n) => n + 1);
  }, []);

  const swap = () => {
    setFrom(to);
    setTo(from);
  };

  const showingResults = from && to && from !== to;

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#09090f]">
      <MapView
        selectedRoute={selectedRoute}
        onSelectRoute={onSelectRoute}
        onPickStation={onPickStation}
        trains={trains}
        showTrains={showTrains}
        focusNonce={focusNonce}
      />

      {/* ---------- left panel ---------- */}
      <div className="absolute inset-x-2 bottom-2 top-auto z-10 flex max-h-[55%] flex-col rounded-2xl border border-white/10 bg-[var(--panel)] shadow-2xl shadow-black/50 backdrop-blur-xl md:inset-x-auto md:left-4 md:top-4 md:bottom-4 md:max-h-none md:w-[400px]">
        {/* header */}
        <div className="flex items-center gap-2.5 border-b border-white/[0.07] px-4 py-3.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-sky-400 to-indigo-500 text-[13px] font-bold text-white shadow-lg shadow-sky-500/30">
            R
          </div>
          <div>
            <div className="text-[15px] font-semibold leading-none tracking-tight">Railview</div>
            <div className="mt-0.5 text-[10px] text-zinc-500">The Amtrak network, live</div>
          </div>
          <button
            onClick={() => setShowTrains((v) => !v)}
            className={`ml-auto flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
              showTrains
                ? "border-amber-400/30 bg-amber-400/10 text-amber-300"
                : "border-white/10 bg-white/5 text-zinc-500"
            }`}
            title={liveUpdated ? `Updated ${new Date(liveUpdated).toLocaleTimeString()}` : ""}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${showTrains ? "bg-amber-400 live-pulse" : "bg-zinc-600"}`} />
            {trains.length} live trains
          </button>
        </div>

        {/* search */}
        <div className="border-b border-white/[0.07] px-4 py-3.5">
          <div className="relative space-y-2.5">
            <StationInput label="From" value={from} onChange={setFrom} placeholder="City or station…" />
            <StationInput label="To" value={to} onChange={setTo} placeholder="City or station…" />
            <button
              onClick={swap}
              title="Swap"
              className="absolute right-2 top-[46px] z-20 flex h-7 w-7 items-center justify-center rounded-full border border-white/10 bg-[#181a26] text-zinc-400 transition hover:text-white"
            >
              <svg width="12" height="12" viewBox="0 0 14 14" fill="none">
                <path d="M4 2v8M4 10L2 8m2 2l2-2M10 12V4m0 0l2 2m-2-2L8 6" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
            <div>
              <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-zinc-500">
                Date
              </label>
              <input
                type="date"
                value={date}
                min={todayISO()}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5 text-sm text-zinc-100 outline-none [color-scheme:dark] focus:border-sky-400/50"
              />
            </div>
          </div>
        </div>

        {/* content */}
        <div className="panel-scroll flex-1 overflow-y-auto px-4 py-4">
          {selectedRoute ? (
            <RouteDetail
              slug={selectedRoute}
              onBack={() => setSelectedRoute(null)}
              onPickStation={onPickStation}
            />
          ) : showingResults ? (
            <div>
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-[13px] font-semibold text-zinc-200">
                  {searching ? "Searching…" : `${results?.length ?? 0} option${results?.length === 1 ? "" : "s"}`}
                </h3>
                <button
                  onClick={() => {
                    setFrom(null);
                    setTo(null);
                  }}
                  className="text-[11px] text-zinc-500 hover:text-zinc-300"
                >
                  Clear
                </button>
              </div>
              {searchError && <div className="text-[13px] text-rose-400">{searchError}</div>}
              {!searching && results && results.length === 0 && (
                <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4 text-[13px] leading-relaxed text-zinc-400">
                  No trains found for this day — try a nearby date, or a bigger hub station.
                  Some long-distance trains run only a few days a week.
                </div>
              )}
              <div className="space-y-2.5">
                {results?.map((it, i) => (
                  <ItineraryCard key={i} itin={it} date={date} from={from!} to={to!} />
                ))}
              </div>
            </div>
          ) : (
            <Featured onSelectRoute={onSelectRoute} />
          )}
        </div>

        <div className="border-t border-white/[0.07] px-4 py-2 text-[10px] leading-relaxed text-zinc-600">
          Schedules from Amtrak GTFS · live positions via Amtraker · unofficial, times shown in each station&apos;s local zone
        </div>
      </div>
    </div>
  );
}
