# Railview — the Amtrak network, live and beautiful

An interactive map of the entire Amtrak network with live train positions, real
schedule search, and curated scenic routes. Built because Amtrak's own maps are
static images and their interactive one is… not great.

![Next.js](https://img.shields.io/badge/Next.js-16-black) ![MapLibre](https://img.shields.io/badge/MapLibre_GL-5-blue)

## Features

- **Interactive dark map** — every named train route drawn with its own glowing
  color on a free Carto dark basemap (MapLibre GL, no API keys, no usage bills).
  Click a route to highlight it and see its full station list; click a station
  to set it as your origin/destination.
- **Live trains** — amber dots show every active Amtrak train, updated every
  minute from the community [Amtraker](https://amtraker.com) API. Click one for
  route, next stop, punctuality, and speed.
- **Trip search** — type origin + destination + date and get direct **and
  one-transfer** itineraries computed from Amtrak's official GTFS schedule,
  with times shown in each station's local timezone and a "Book on Amtrak"
  handoff link.
- **Curated collections** — Cross-Country Classics, Pacific Northwest,
  Northeast Corridor, California & the West, and Scenic East & South.

## Getting started

```bash
npm install
npm run dev        # http://localhost:3000
```

## Refreshing the schedule data

Route geometry, stations, and schedules are generated from Amtrak's official
GTFS feed into `public/data/` and `src/data/`. Amtrak updates the feed
regularly; regenerate any time with:

```bash
node scripts/build-data.mjs
```

(Downloads `https://content.amtrak.com/content/gtfs/GTFS.zip` into
`.gtfs-cache/`, filters to train routes — Thruway buses are excluded —
simplifies the 17 MB of shape geometry to ~500 KB, and rebuilds the schedule
database.)

## How the schedule math works

Amtrak GTFS `stop_times` use a continuous clock in **America/New_York** (a
train can depart at `67:57`, i.e. 7:57 PM ET on day 3 of its run). The search
engine (`src/lib/search.ts`) converts service date + ET minutes to epoch
timestamps, then formats them in each station's own timezone from `stops.txt`.
Transfer itineraries allow 25 min – 10 h layovers and drop options dominated by
a direct train.

## Notes & known limitations

- **Booking deep link**: Amtrak has no documented URL API for pre-filling the
  fare finder. The "Book on Amtrak" button uses the common `wdf_*` parameter
  format (`src/lib/client.ts` → `bookingUrl`); if Amtrak changes their site the
  link still lands on amtrak.com and the station codes are shown in the UI.
- Thruway bus connections aren't included in search (trains only, v1).
- Live positions come from an unofficial community API and can lag or drop out;
  the map degrades gracefully when it does.
- This is an unofficial fan project, not affiliated with Amtrak.

## Stack

Next.js 16 (App Router) · TypeScript · Tailwind 4 · MapLibre GL 5 ·
Carto dark-matter basemap · Amtrak GTFS · Amtraker v3 live API
