"use client";

import { useEffect, useRef, useState } from "react";
import { STATIONS, stationMap, type Station } from "@/lib/client";

interface Props {
  label: string;
  value: string | null; // station id
  onChange: (id: string | null) => void;
  placeholder: string;
}

function rank(q: string): Station[] {
  const needle = q.trim().toLowerCase();
  if (!needle) return [];
  const starts: Station[] = [];
  const contains: Station[] = [];
  for (const s of STATIONS) {
    const name = s.name.toLowerCase();
    if (name.startsWith(needle) || s.id.toLowerCase() === needle) starts.push(s);
    else if (name.includes(needle) || s.id.toLowerCase().startsWith(needle)) contains.push(s);
  }
  const byImportance = (a: Station, b: Station) => b.routes.length - a.routes.length;
  return [...starts.sort(byImportance), ...contains.sort(byImportance)].slice(0, 8);
}

export default function StationInput({ label, value, onChange, placeholder }: Props) {
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(0);
  const wrapRef = useRef<HTMLDivElement>(null);

  const selected = value ? stationMap.get(value) : null;

  useEffect(() => {
    if (selected) setText(selected.name);
    else if (value === null) setText((t) => (open ? t : ""));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  const options = open ? rank(text) : [];

  const pick = (s: Station) => {
    onChange(s.id);
    setText(s.name);
    setOpen(false);
  };

  return (
    <div ref={wrapRef} className="relative">
      <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-zinc-500">
        {label}
      </label>
      <input
        value={text}
        placeholder={placeholder}
        onChange={(e) => {
          setText(e.target.value);
          setOpen(true);
          setHi(0);
          if (value) onChange(null);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => {
          if (!options.length) return;
          if (e.key === "ArrowDown") { e.preventDefault(); setHi((h) => Math.min(h + 1, options.length - 1)); }
          else if (e.key === "ArrowUp") { e.preventDefault(); setHi((h) => Math.max(h - 1, 0)); }
          else if (e.key === "Enter") { e.preventDefault(); pick(options[hi]); }
          else if (e.key === "Escape") setOpen(false);
        }}
        className="w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5 text-sm text-zinc-100 placeholder-zinc-600 outline-none transition focus:border-sky-400/50 focus:bg-white/[0.07]"
      />
      {selected && (
        <span className="pointer-events-none absolute right-3 top-[34px] font-mono text-[11px] text-zinc-500">
          {selected.id}
        </span>
      )}
      {open && options.length > 0 && (
        <ul className="absolute z-30 mt-1 max-h-64 w-full overflow-auto rounded-xl border border-white/10 bg-[#12131d] py-1 shadow-2xl shadow-black/60">
          {options.map((s, i) => (
            <li key={s.id}>
              <button
                className={`flex w-full items-center justify-between px-3 py-2 text-left text-sm ${
                  i === hi ? "bg-white/10 text-white" : "text-zinc-300"
                }`}
                onMouseEnter={() => setHi(i)}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pick(s)}
              >
                <span className="truncate">{s.name}</span>
                <span className="ml-2 shrink-0 font-mono text-[11px] text-zinc-500">{s.id}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
