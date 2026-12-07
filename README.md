# IU SkyLink

An interactive presentation of **IU SkyLink**, a concept for a rooftop-to-rooftop aerial cable transit network at Indiana University Bloomington. Stations sit on existing campus buildings, so the system adds cross-campus capacity without taking new land.

**Live site: <https://harunoid.github.io/IU-SkyLink/>**

![The IU SkyLink system map with the trip comparison on the left and the class-change service and network energy dashboard on the right](docs/images/overview.jpg)

The site has seven parts:

- **System map** – three lines, ten rooftop stations and simulated cabins on a tilted 3D map of campus.
- **Trip comparison** – door-to-door time by SkyLink, on foot and by campus bus for any station pair, checked against IU's 15-minute passing period.
- **Class-change service** – how many cabins run at class change and off-peak, the fleet behind them and the seats each passing period gets. Switching the pattern re-spaces the cabins on the map.
- **Network energy** – how much of a year's drive energy comes from rooftop solar and regenerative braking, with a slider for the solar on each roof.
- **Layout sandbox** – unlock the network, drag any station, and watch the cables, span lengths, trip times, fleet and energy follow.
- **Station surveys** – a panel per station with site photos, roof elevations and clearance notes.
- **Cabin viewer** – an orbitable 3D model of the 10-passenger cabin with annotated specifications.

The map also outlines each host building from OpenStreetMap and can show a 15 m clearance corridor around every cable, the trip panel draws an elevation profile with a regenerative-braking estimate, the header shows a live wind-based operating status, and **About the project** tells the story of the concept in a few paragraphs (link straight to it with `#about`).

<img src="docs/images/about.jpg" alt="The About dialog: the problem, the idea, the energy approach and how the network changed through testing and critique" width="640">

Built for Design Practice (W200) at IU Bloomington, Fall 2026.

## The network (v3)

| Line | Stations | Length |
| --- | --- | --- |
| Crimson Line (north–south) | Memorial Stadium · Wells Library · Indiana Memorial Union · Ballantine Hall · School of Optometry | 2.71 km |
| Limestone Line (east–west) | Von Lee Building · Indiana Memorial Union · Hamilton Lugar School · Eigenmann Hall · Forest Quadrangle | 2.46 km |
| 10th Street Relief Spur | Luddy Hall · Wells Library · Eigenmann Hall | 1.29 km |

Continuous-loop detachable monocable, 6.0 m/s line speed, 30-second peak headway, 10-passenger cabins. That gives a theoretical 1,200 riders per hour in each direction on each line.

Version 3 adds three stations asked for in the final critiques: the **Von Lee Building** on Kirkwood Avenue takes the Limestone Line west to a downtown gateway by the Sample Gates, **Forest Quadrangle** takes it on to the south-east residence halls, and **Luddy Hall** takes the 10th Street spur west so Luddy, Wells Library and Eigenmann are one ride apart.

## Tech stack

| Layer | What it uses |
| --- | --- |
| Page | Plain HTML, CSS custom properties and JavaScript ES modules, with no framework and no build step |
| Map | [MapLibre GL JS](https://maplibre.org/) 5.24 with [OpenFreeMap](https://openfreemap.org/) vector tiles and a custom dark style |
| Geometry | [Turf.js](https://turfjs.org/) 7.4 for distances, line lengths and the clearance buffer |
| Cabin viewer | Google's [`<model-viewer>`](https://modelviewer.dev/) 4.0 with a glTF (`.glb`) model |
| Data | GeoJSON and JSON files in `public/data/`, plus live [Open-Meteo](https://open-meteo.com/) wind |
| Tools | Node 18+ scripts in `tools/` for the bus matrix, the cabin model and the open-data refresh |
| Hosting | GitHub Pages, served straight from `main` |

MapLibre and Turf.js load from unpkg with Subresource Integrity hashes, and `<model-viewer>` loads from Google's CDN the first time the cabin viewer opens, so nothing needs installing to run or edit the site.

## Architecture

No build step and no framework: static files served as they are, with ES modules loaded natively by the browser.

```mermaid
flowchart LR
  app[app.js<br>entry point and wiring]

  app --> map[map.js<br>3D map and cabins]
  app --> planner[planner.js<br>trip comparison]
  app --> service[service-panel.js<br>class-change service]
  app --> energyPanel[energy-panel.js<br>network energy]
  app --> network[network.js<br>network model and routing]
  app --> survey[survey.js<br>station survey]
  app --> viewer[viewer.js<br>3D cabin viewer]
  app --> about[about.js<br>about dialog]
  app --> buildings[buildings.js<br>host footprints]
  app --> weather[weather.js<br>wind status]

  map --> basemap[basemap.js<br>map style]
  map --> geo[geo.js<br>Turf.js wrappers]
  map --> network
  planner --> profile[profile.js<br>elevation profile]
  planner --> network
  profile --> network
  service --> dom[dom.js<br>panel helpers]
  service --> network
  energyPanel --> dom
  energyPanel --> energy[energy.js<br>energy model]
  energy --> network
  survey --> network
  survey --> surveys[(stations.json)]
  network --> geo
  network --> geojson[(skylink-data.geojson)]
  network --> matrix[(transit-matrix.json)]
  viewer --> glb[(skylink-cabin.glb)]
  buildings --> osm[osm.js<br>Overpass parsing]
  buildings --> footprints[(campus-buildings.geojson)]

  geo -.->|"Turf.js 7"| unpkg((unpkg))
  map -.->|"MapLibre GL JS 5"| unpkg
  basemap -.->|"vector tiles"| ofm((OpenFreeMap))
  viewer -.->|"model-viewer 4"| google((Google CDN))
  buildings -.->|"fallback"| overpass((Overpass API))
  weather -.->|"wind and gusts"| meteo((Open-Meteo))
```

```
.
├── index.html                  Page markup: header, map, panels, dialogs
├── package.json                npm scripts for the local server and data tools
├── docs/
│   ├── updating-the-site.md    How to edit, preview and publish
│   └── images/                 README screenshots
├── public/
│   ├── data/
│   │   ├── skylink-data.geojson      Stations and alignments
│   │   ├── campus-buildings.geojson  Host building footprints (OpenStreetMap snapshot)
│   │   ├── stations.json             Survey photos and clearance notes
│   │   └── transit-matrix.json       Campus bus estimates (generated)
│   ├── images/stations/            Survey photos
│   └── models/skylink-cabin.glb    Cabin model (generated)
├── src/
│   ├── css/
│   │   ├── tokens.css          Colour, type and spacing tokens
│   │   └── main.css            Component styles
│   └── js/
│       ├── app.js              Loads data, connects the modules
│       ├── network.js          Network model, timing, fastest-route search
│       ├── geo.js              Distances, lengths and buffers (Turf.js)
│       ├── map.js              3D map, lines, stations, sandbox, cabins
│       ├── basemap.js          Dark map style with extruded buildings
│       ├── planner.js          SkyLink, walking and bus comparison
│       ├── profile.js          Elevation profile and energy estimate
│       ├── service-panel.js    Cabins, fleet and seats at class change and off-peak
│       ├── energy.js           Yearly drive energy, solar and regenerative braking
│       ├── energy-panel.js     Energy share, solar slider and break-even size
│       ├── about.js            About dialog
│       ├── dom.js              Small DOM helpers shared by the dashboard panels
│       ├── buildings.js        Host building footprints (snapshot or live)
│       ├── osm.js              Overpass query, geometry parsing, host matching
│       ├── weather.js          Live wind operating status
│       ├── survey.js           Station survey photos and section card
│       └── viewer.js           model-viewer setup, camera presets, hotspots
└── tools/
    ├── build-cabin-model.mjs   Regenerates the cabin .glb
    ├── build-transit-matrix.mjs  Regenerates the campus bus matrix
    └── fetch-campus-data.mjs   Refreshes footprints and elevations
```

Arrows point from a module to what it imports or reads; dotted arrows leave the site. `map.js`, `planner.js`, `survey.js`, `viewer.js` and the dashboard panels do not import one another. `app.js` passes callbacks between them (for example, a planned trip is handed to the map to highlight), which keeps each module usable on its own.

## Data schema

`public/data/skylink-data.geojson` is a single GeoJSON `FeatureCollection` in WGS 84 (`[longitude, latitude]`). Each feature has a stable string `id` and a `feature_type` of `station` or `alignment`.

**Station** (`Point`)

| Property | Type | Notes |
| --- | --- | --- |
| `name`, `short_name` | string | Full name and map label |
| `role` | string | Function in the network |
| `host_building`, `address` | string | Building carrying the rooftop station |
| `lines` | string[] | Ids of the alignments serving the station |
| `is_transfer` | boolean | More than one line stops here |
| `elevators` | number | Redundant elevator count (2 at every station) |
| `level_boarding` | boolean | Platform flush with cabin floor |
| `fare_media` | string[] | Accepted payment: CrimsonCard and open-loop contactless |
| `coordinate_source` | string | Where the position came from |
| `ground_elevation_m` | number | Ground level above sea level (USGS 3DEP) |
| `platform_height_m` | number | Rooftop platform height above the ground |
| `ground_elevation_source`, `platform_height_source` | string | Provenance of the two values above |

**Alignment** (`LineString`)

| Property | Type | Notes |
| --- | --- | --- |
| `name`, `description` | string | Display name and role |
| `service` | `"main"` \| `"spur"` | Controls line styling |
| `color` | string | Hex stroke colour |
| `stations` | string[] | Station ids in order along the line |
| `line_speed_mps` | number | 6.0 |
| `peak_headway_s` | number | 30 |

Spans are straight because a monocable can only change direction inside a station, so the site draws each line from its ordered `stations` list and the stations' positions. The `LineString` coordinates are kept in step for other GIS tools.

### Coordinate provenance

Eight stations are placed from published coordinates: Memorial Stadium, Indiana Memorial Union, and, from City of Bloomington master address records, Eigenmann Hall, the Global and International Studies Building, the Von Lee Building, Forest Quadrangle and Luddy Hall. The School of Optometry sits on the centroid of its OpenStreetMap footprint, which agrees with its master address record. Wells Library and Ballantine Hall are positioned from the campus map and marked as such in `coordinate_source`; confirm them against a survey or GIS layer before using the distances for engineering.

### Open data

| Data | Source | How it gets here |
| --- | --- | --- |
| Ground elevation | [USGS 3DEP Elevation Point Query Service](https://apps.nationalmap.gov/epqs/) | Stored per station in the GeoJSON |
| Host building footprints | [OpenStreetMap](https://www.openstreetmap.org/copyright) via the Overpass API | `public/data/campus-buildings.geojson`, a committed snapshot; requested live by the browser only if that file is missing |
| Wind speed and gusts | [Open-Meteo](https://open-meteo.com/) | Requested live every 10 minutes |

Each station is highlighted with the building its pin stands on, so moving a pin onto another roof moves the highlight with it. `npm run fetch:data` refreshes the first two. It rewrites the footprint snapshot, moves the estimated stations onto the centroid of their real footprint, re-reads ground elevation at every station, and replaces a platform height with OpenStreetMap's `height` or `building:levels` tag where one is mapped. Commit the result so the site never depends on a live Overpass request.

Platform heights are currently **design estimates** of each roof's height above grade. The energy shown under the elevation profile is the potential energy of a full peak hour of 80 kg riders across the platform height difference, with 60% recovered on a descent and an 85% efficient drive on a climb. It is an order-of-magnitude figure, not a drive-system model.

The wind status uses planning-level gust limits (reduced speed from 15 m/s, hold from 20 m/s); a real installation's limits come from the manufacturer.

## How trip times are estimated

All assumptions live in `OPERATIONS` at the top of `src/js/network.js`.

Every figure is door to door, and distances are geodesic, measured with [Turf.js](https://turfjs.org/).

**SkyLink**

| Component | Value |
| --- | --- |
| Fare tap, elevator call and doors, each end | 45 s |
| Elevator ride, each end | platform height ÷ 2 m/s |
| Average wait | Half the interval: 15 s at class change, 30 s off-peak |
| Cruise | span distance ÷ 6.0 m/s |
| Passing through an intermediate station | 40 s |
| Changing lines | 75 s |

**Walking**

| Component | Value |
| --- | --- |
| Distance | straight line × 1.3 for real paths |
| Pace | 1.3 m/s |
| Climbing | 6 s for each metre of ground gained |

**Campus bus**

`public/data/transit-matrix.json` holds a precalculated time for all 90 station pairs, written by `npm run build:transit`. It is a **modelled estimate, not a timetable**: it assumes one service comparable to IU Campus Bus Route A, with the parameters stored in the file's `service` block.

| Component | Value |
| --- | --- |
| Average wait | 5 min (half a 10-minute headway) |
| Walk to and from stops | 2 min each end |
| Street distance | straight line × 1.4 |
| Running speed between stops | 7 m/s |
| Stops | 25 s every 400 m |
| Traffic delay | 20% of driving time |

Replacing this file with times derived from the Bloomington Transit GTFS feed is the intended next step; the page only needs the `pairs` to keep the same shape.

The route search is Dijkstra's algorithm over (station, line) pairs, so staying aboard through a station and transferring there are costed differently. These are planning-level estimates, not a simulation; short hops such as Wells Library to Hamilton Lugar correctly come out faster on foot.

## Class-change service

The **Class-change service** panel works out, for each line, how long one cabin takes to go round: the cable both ways at 6.0 m/s, plus 40 seconds each time it passes through a station (intermediate stations twice, each terminal loop once). Dividing that by the interval gives the cabins the line needs.

| | Class change | Off-peak |
| --- | --- | --- |
| Interval | 30 s | 60 s |
| Cabins in service | 100 | 51 |
| Riders an hour, each way, per line | 1,200 | 600 |
| Seats past each line's busiest span in a 15-minute break | 1,800 | 900 |

The fleet is sized for class change plus a 10% maintenance reserve: **110 cabins**. Switching the panel to off-peak doubles the interval, thins the cabins on the map and doubles the average wait in the trip comparison. The intervals and reserve are in `OPERATIONS` in `src/js/network.js`.

<img src="docs/images/service-panel.jpg" alt="Class-change service panel: 100 cabins in service, fleet of 110, 1,200 riders an hour each way, 1,800 seats per 15-minute break" width="320"> <img src="docs/images/energy-panel.jpg" alt="Network energy panel: 49% of yearly drive energy from rooftop solar and regenerative braking" width="320">

## Network energy

The **Network energy** panel compares a year of drive energy with what the network gives back. Every assumption is in `ENERGY` at the top of `src/js/energy.js`.

| Item | Assumption |
| --- | --- |
| Drive energy | 0.5 kWh per cabin-kilometre: Doppelmayr's figure of about 0.1 kWh per passenger-kilometre for urban gondolas, with cabins half full |
| Service | 16 hours a day; every 30 s from 8 AM to 6 PM on 160 class days, every 60 s otherwise |
| Off-peak power | 70% of peak, because the rope keeps running at full speed with fewer cabins on it |
| Rooftop solar | 1,139 kWh per installed kWp a year in Bloomington; 0.2 kWp per m² of panel; 150 kWp per roof by default |
| Regenerative braking | Platform height differences on the map, 80 kg riders, 60% recovered. Cabins going down pull cabins going up on a loop, so only a 30% surplus of downhill riders is braked into the batteries |

With the default 150 kWp on each of the ten host roofs, solar and braking cover about **49%** of the yearly drive energy (1,709 + 31 of 3,542 MWh), and the network breaks even at about 310 kWp per roof. The slider lets a visitor try other sizes. On grid power alone, cable cars are estimated at about 44 g CO₂ per passenger-kilometre against 75 g for buses and 144 g for cars (Monheim et al. 2010, cited by Kremer 2015). These are planning estimates, not a drive-system model.

## Layout sandbox and clearance corridor

**Edit network layout** makes every station pin draggable. While a pin moves, `network.js` re-derives each line's geometry and span lengths from the station positions, the map redraws the cables, and the open trip, the fleet and the energy balance are re-worked, so every panel updates as you drag. **Reset to default layout** puts every station back on its surveyed position. Nothing is saved; reloading the page also restores the default.

Only horizontal distance follows a moved station. Ground elevations, platform heights and the bus matrix stay as surveyed, and the page says so while a layout is modified.

**Show FAA / canopy clearance corridor** draws a 15 m buffer either side of each visible cable (`turf.buffer`). It is a planning aid for spotting conflicts with trees and roofs, not a regulatory surface.

## Station surveys

Each station popup opens a survey panel. Photos and notes come from `public/data/stations.json`:

```json
"stadium": {
  "station_type": "End terminal with drive machinery and cabin storage",
  "photos": [
    { "url": "images/stations/stadium-1.jpg", "caption": "North Terminal site inspection", "credit": "Harun" }
  ],
  "clearance_notes": ["..."]
}
```

`url` is relative to `public/`. A station with an empty `photos` list shows a schematic section drawn from its ground level and platform height instead. Clearance notes are design intent, not survey findings.

## The cabin model

`public/models/skylink-cabin.glb` is a **massing model**, not the final CAD export. It is generated from a parts list by `tools/build-cabin-model.mjs` and matches the specified overall dimensions (2.00 m × 2.20 m footprint, 2.16 m cabin height, 0.90 m clear door opening) and livery, without surface detail.

To swap in a detailed model, export it as `.glb` with metres as the unit and +Y up, replace the file, then adjust the hotspot `position` values in `src/js/viewer.js` to suit the new geometry.

## The map

The basemap is drawn in the browser by MapLibre GL JS from [OpenFreeMap](https://openfreemap.org/) vector tiles, which need no API key or account. The style is defined in `src/js/basemap.js`: a dark slate rendering with buildings extruded to their mapped height, so the network reads against the real massing of campus. The **3D view** button switches between the tilted view and a flat plan; right-drag (or two-finger drag on a trackpad with Ctrl) rotates and tilts freely.

If the tile service cannot be reached, the lines, stations and planner still work on a plain background.

## Accessibility and phones

<img src="docs/images/phone-map.jpg" alt="IU SkyLink on a phone: the header, then the 3D map with all ten station labels on screen" width="260"> <img src="docs/images/phone-trip.jpg" alt="The trip comparison on a phone: SkyLink 10 minutes, walking 29, campus bus 18, with the elevation profile below" width="260">

- **Keyboard.** Every control, station pin and dialog is reachable with Tab, in reading order. Enter on a pin opens its station card, Esc closes a dialog and returns focus to what opened it, and a skip link jumps to the trip planner.
- **Screen readers and voice control.** Panels are labelled regions, trip results are announced as they change, and the energy bar and elevation profile carry text descriptions. Each pin's spoken name starts with its visible label, so "IMU Hub" can be said as shown.
- **Contrast and motion.** Text meets WCAG AA contrast. With *Reduce motion* turned on, the cabins hold still, and map moves and panel transitions jump instead of gliding.
- **Phones.** Below 52rem wide, or under 30rem tall (a phone held sideways), the panels stack under a full-width map, and station labels shrink to fit.

The page, the About, survey and cabin dialogs, a station card and the layout sandbox pass an [axe-core](https://github.com/dequelabs/axe-core) 4.14 audit with no violations at desktop, phone and sideways-phone sizes.

## Running locally

ES modules and `fetch` need an HTTP origin, so open the site through a local server rather than from the file system.

```bash
git clone https://github.com/Harunoid/IU-SkyLink.git
cd IU-SkyLink
npm start            # python3 -m http.server 8080
```

Then visit <http://localhost:8080>. Any static server works; there are no dependencies to install.

To refresh footprints and elevations from open data (Node 18 or newer, needs internet):

```bash
npm run fetch:data
```

To regenerate the bus matrix after moving a station in the data or changing the bus assumptions:

```bash
npm run build:transit
```

To regenerate the cabin model after editing the parts list (Node 18 or newer):

```bash
npm run build:model
```

## Making changes

See [docs/updating-the-site.md](docs/updating-the-site.md) for a step-by-step guide to editing, previewing and publishing, and a table of which file controls what.

## Deployment

The repository root is the site. On GitHub: **Settings → Pages → Build and deployment → Deploy from a branch**, choose `main` and `/ (root)`. The empty `.nojekyll` file tells Pages to serve the files untouched.

## Credits

- Concept, design and research by **Harun Bilici**, Architecture, Indiana University Bloomington, for Design Practice (W200), Fall 2026
- Station coordinates from the [City of Bloomington master address records](https://bloomington.in.gov/master_address); ground elevations from the [USGS 3DEP Elevation Point Query Service](https://apps.nationalmap.gov/epqs/)
- Energy figures from Doppelmayr's published urban ropeway consumption and Monheim et al. (2010), cited by Kremer (2015); see [Network energy](#network-energy)
- Building footprints © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors (ODbL); elevation from the U.S. Geological Survey; weather data by [Open-Meteo](https://open-meteo.com/) (CC BY 4.0)
- Basemap tiles by [OpenFreeMap](https://openfreemap.org), © [OpenMapTiles](https://www.openmaptiles.org/), data from [OpenStreetMap](https://www.openstreetmap.org/copyright)
- [MapLibre GL JS](https://maplibre.org/), [Turf.js](https://turfjs.org/) and [`<model-viewer>`](https://modelviewer.dev/)
- IU Crimson `#990000` (with `#7A1705` as its dark shade) and Cream `#EEEDEB` follow Indiana University's brand palette. This is a student project and is not affiliated with or endorsed by the university.
