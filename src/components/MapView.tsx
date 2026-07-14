"use client";

import { useEffect, useRef } from "react";
import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { STATIONS, routeMap, type LiveTrain } from "@/lib/client";

const STYLE_URL = "https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json";
const FONT = ["Montserrat Regular"];

interface Props {
  selectedRoute: string | null;
  onSelectRoute: (slug: string | null) => void;
  onPickStation: (kind: "from" | "to", id: string) => void;
  trains: LiveTrain[];
  showTrains: boolean;
  /** bump this counter to re-fit the selected route */
  focusNonce: number;
}

type FC = GeoJSON.FeatureCollection;

function stationsGeoJSON(): FC {
  return {
    type: "FeatureCollection",
    features: STATIONS.map((s) => ({
      type: "Feature",
      properties: {
        id: s.id,
        name: s.name,
        routes: s.routes.join("|"),
        major: s.routes.length >= 2 ? 1 : 0,
      },
      geometry: { type: "Point", coordinates: [s.lon, s.lat] },
    })),
  };
}

function trainsGeoJSON(trains: LiveTrain[]): FC {
  return {
    type: "FeatureCollection",
    features: trains.map((t) => ({
      type: "Feature",
      properties: {
        id: t.id,
        num: t.num,
        route: t.route,
        mph: t.mph ?? 0,
        timely: t.timely ?? "",
        next: t.next ?? "",
        dest: t.dest ?? "",
        state: t.state ?? "",
      },
      geometry: { type: "Point", coordinates: [t.lon, t.lat] },
    })),
  };
}

export default function MapView({
  selectedRoute,
  onSelectRoute,
  onPickStation,
  trains,
  showTrains,
  focusNonce,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const loadedRef = useRef(false);
  const routesDataRef = useRef<FC | null>(null);
  const popupRef = useRef<maplibregl.Popup | null>(null);
  // keep latest callbacks reachable from stable map handlers
  const cbRef = useRef({ onSelectRoute, onPickStation });
  cbRef.current = { onSelectRoute, onPickStation };

  // ---------- init ----------
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    // Dev-only: embedded preview browsers report the tab as hidden, which
    // suspends requestAnimationFrame and freezes MapLibre's render loop.
    // Fall back to timers so the map still draws while hidden.
    if (process.env.NODE_ENV === "development" && typeof document !== "undefined") {
      const nativeRaf = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = (cb: FrameRequestCallback) => {
        if (document.visibilityState === "hidden") {
          return setTimeout(() => cb(performance.now()), 33) as unknown as number;
        }
        return nativeRaf(cb);
      };
    }
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: STYLE_URL,
      center: [-97, 39],
      zoom: 3.7,
      minZoom: 2.5,
      maxZoom: 15,
      attributionControl: { compact: true },
    });
    // fit continental US, leaving room for the side panel (desktop) / bottom sheet (mobile);
    // done on 'load' so the container has its final size
    const fitConus = () => {
      map.resize(); // container size can be stale if layout settled after construction
      const w = map.getContainer().clientWidth;
      const h = map.getContainer().clientHeight;
      map.fitBounds(
        [[-125.5, 24], [-66.5, 49.5]],
        {
          padding:
            w >= 768
              ? { top: 40, right: 40, bottom: 40, left: 440 }
              : { top: 20, right: 20, bottom: Math.round(h * 0.5), left: 20 },
          duration: 0,
        }
      );
    };
    map.once("load", fitConus);

    // Dev-only: embedded preview browsers can start the page with a 0x0
    // viewport and never fire ResizeObserver, leaving a stale canvas.
    // Watch for the container gaining real size and recover.
    let devSizeWatch: ReturnType<typeof setInterval> | undefined;
    if (process.env.NODE_ENV === "development") {
      let hadRealSize = false;
      devSizeWatch = setInterval(() => {
        const el = map.getContainer();
        if (!el.clientWidth || !el.clientHeight) return;
        const cssW = parseFloat(map.getCanvas().style.width || "0");
        if (Math.abs(el.clientWidth - cssW) > 1) {
          map.resize();
          if (!hadRealSize && map.isStyleLoaded()) fitConus();
        }
        hadRealSize = true;
      }, 500);
    }
    mapRef.current = map;
    if (process.env.NODE_ENV === "development") {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (window as any).__map = map;
    }
    map.on("error", (e) => console.error("[map error]", e.error?.message ?? e));
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "bottom-right");

    map.on("load", async () => {
      const res = await fetch("/data/routes.geojson");
      const routesData = (await res.json()) as FC;
      routesDataRef.current = routesData;

      map.addSource("routes", { type: "geojson", data: routesData });
      map.addSource("stations", { type: "geojson", data: stationsGeoJSON() });
      map.addSource("trains", { type: "geojson", data: { type: "FeatureCollection", features: [] } });

      // soft glow under the lines
      map.addLayer({
        id: "routes-glow",
        type: "line",
        source: "routes",
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-color": ["get", "color"],
          "line-width": ["interpolate", ["linear"], ["zoom"], 3, 5, 8, 14],
          "line-opacity": 0.14,
          "line-blur": 4,
        },
      });
      map.addLayer({
        id: "routes-line",
        type: "line",
        source: "routes",
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-color": ["get", "color"],
          "line-width": ["interpolate", ["linear"], ["zoom"], 3, 1.5, 8, 3.5],
          "line-opacity": 0.9,
        },
      });

      map.addLayer({
        id: "stations-dots",
        type: "circle",
        source: "stations",
        minzoom: 4,
        paint: {
          "circle-radius": ["interpolate", ["linear"], ["zoom"], 4, ["case", ["==", ["get", "major"], 1], 2.5, 0], 6, ["case", ["==", ["get", "major"], 1], 4, 2.5], 10, 6],
          "circle-color": "#0b0c14",
          "circle-stroke-color": "#dfe3f2",
          "circle-stroke-width": ["interpolate", ["linear"], ["zoom"], 4, 1, 8, 1.8],
          "circle-opacity": 0.95,
        },
      });
      map.addLayer({
        id: "stations-labels",
        type: "symbol",
        source: "stations",
        minzoom: 6.2,
        layout: {
          "text-field": ["get", "name"],
          "text-font": FONT,
          "text-size": 11,
          "text-offset": [0, 1.1],
          "text-anchor": "top",
          "text-max-width": 8,
        },
        paint: {
          "text-color": "#c3c8dd",
          "text-halo-color": "#0b0c14",
          "text-halo-width": 1.4,
        },
      });

      map.addLayer({
        id: "trains-glow",
        type: "circle",
        source: "trains",
        paint: {
          "circle-radius": ["interpolate", ["linear"], ["zoom"], 3, 9, 8, 14],
          "circle-color": "#fbbf24",
          "circle-opacity": 0.18,
          "circle-blur": 0.6,
        },
      });
      map.addLayer({
        id: "trains-dots",
        type: "circle",
        source: "trains",
        paint: {
          "circle-radius": ["interpolate", ["linear"], ["zoom"], 3, 3.5, 8, 5.5],
          "circle-color": "#fbbf24",
          "circle-stroke-color": "#1c1503",
          "circle-stroke-width": 1.5,
        },
      });
      map.addLayer({
        id: "trains-labels",
        type: "symbol",
        source: "trains",
        minzoom: 5.5,
        layout: {
          "text-field": ["get", "num"],
          "text-font": FONT,
          "text-size": 10,
          "text-offset": [0, -1.4],
        },
        paint: {
          "text-color": "#fde68a",
          "text-halo-color": "#0b0c14",
          "text-halo-width": 1.2,
        },
      });

      // ---------- interactions ----------
      const canvas = map.getCanvas();
      for (const layer of ["routes-line", "stations-dots", "trains-dots"]) {
        map.on("mouseenter", layer, () => (canvas.style.cursor = "pointer"));
        map.on("mouseleave", layer, () => (canvas.style.cursor = ""));
      }

      map.on("click", (e) => {
        const hits = map.queryRenderedFeatures(e.point, {
          layers: ["trains-dots", "stations-dots", "routes-line"],
        });
        if (!hits.length) {
          cbRef.current.onSelectRoute(null);
          return;
        }
        const f = hits[0];
        popupRef.current?.remove();

        if (f.layer.id === "trains-dots") {
          const p = f.properties as Record<string, string>;
          const mph = Number(p.mph);
          const html = `
            <div style="font-weight:600;font-size:14px;margin-bottom:2px">${p.route} <span style="color:#fbbf24">#${p.num}</span></div>
            <div style="color:#9ca3af">${p.dest ? "to " + p.dest : ""}</div>
            <div style="margin-top:6px;line-height:1.5">
              ${p.timely ? `<div>Status: <b>${p.timely}</b></div>` : ""}
              ${p.next ? `<div>Next stop: <b>${p.next}</b></div>` : ""}
              ${mph > 0 ? `<div>Speed: <b>${mph} mph</b></div>` : ""}
            </div>`;
          popupRef.current = new maplibregl.Popup({ offset: 12 })
            .setLngLat((f.geometry as GeoJSON.Point).coordinates as [number, number])
            .setHTML(html)
            .addTo(map);
          return;
        }

        if (f.layer.id === "stations-dots") {
          const p = f.properties as Record<string, string>;
          const routes = (p.routes || "")
            .split("|")
            .filter(Boolean)
            .map((slug) => {
              const r = routeMap.get(slug);
              return r
                ? `<span style="display:inline-block;margin:2px 4px 0 0;padding:1px 7px;border-radius:99px;background:${r.color}22;color:${r.color};font-size:11px">${r.name}</span>`
                : "";
            })
            .join("");
          const el = document.createElement("div");
          el.innerHTML = `
            <div style="font-weight:600;font-size:14px">${p.name} <span style="color:#6b7280;font-family:monospace">${p.id}</span></div>
            <div style="margin-top:4px">${routes}</div>
            <button class="popup-btn" data-kind="from">Depart from here</button>
            <button class="popup-btn" data-kind="to">Travel here</button>`;
          el.querySelectorAll("button").forEach((btn) =>
            btn.addEventListener("click", () => {
              cbRef.current.onPickStation(btn.dataset.kind as "from" | "to", p.id);
              popupRef.current?.remove();
            })
          );
          popupRef.current = new maplibregl.Popup({ offset: 10 })
            .setLngLat((f.geometry as GeoJSON.Point).coordinates as [number, number])
            .setDOMContent(el)
            .addTo(map);
          return;
        }

        // route line
        cbRef.current.onSelectRoute(f.properties?.slug ?? null);
      });

      loadedRef.current = true;
      map.fire("railview.ready");
    });

    return () => {
      if (devSizeWatch) clearInterval(devSizeWatch);
      map.remove();
      mapRef.current = null;
      loadedRef.current = false;
    };
  }, []);

  // ---------- selected route dim/highlight + fit ----------
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const apply = () => {
      const lineOpacity = selectedRoute
        ? ["case", ["==", ["get", "slug"], selectedRoute], 1, 0.08]
        : 0.9;
      const glowOpacity = selectedRoute
        ? ["case", ["==", ["get", "slug"], selectedRoute], 0.25, 0.02]
        : 0.14;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      map.setPaintProperty("routes-line", "line-opacity", lineOpacity as any);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      map.setPaintProperty("routes-glow", "line-opacity", glowOpacity as any);

      if (selectedRoute && routesDataRef.current) {
        const feat = routesDataRef.current.features.find((f) => f.properties?.slug === selectedRoute);
        if (feat && feat.geometry.type === "MultiLineString") {
          let minX = 180, minY = 90, maxX = -180, maxY = -90;
          for (const line of feat.geometry.coordinates)
            for (const [x, y] of line) {
              if (x < minX) minX = x;
              if (x > maxX) maxX = x;
              if (y < minY) minY = y;
              if (y > maxY) maxY = y;
            }
          map.fitBounds(
            [[minX, minY], [maxX, maxY]],
            { padding: { top: 60, bottom: 60, left: 440, right: 60 }, duration: 900, maxZoom: 9 }
          );
        }
      }
    };
    if (loadedRef.current) apply();
    else map.once("railview.ready", apply);
  }, [selectedRoute, focusNonce]);

  // ---------- live trains ----------
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const apply = () => {
      const src = map.getSource("trains") as maplibregl.GeoJSONSource | undefined;
      if (src) src.setData(trainsGeoJSON(showTrains ? trains : []));
    };
    if (loadedRef.current) apply();
    else map.once("railview.ready", apply);
  }, [trains, showTrains]);

  // inline style because maplibre-gl.css overrides Tailwind's `absolute` with position:relative
  return <div ref={containerRef} style={{ position: "absolute", inset: 0 }} />;
}
