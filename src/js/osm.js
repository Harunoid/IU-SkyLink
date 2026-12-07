/**
 * OpenStreetMap helpers: builds the Overpass query for the buildings that
 * carry stations and turns the response into footprint polygons.
 *
 * A station's host is the building its pin stands on. The name patterns
 * below are only a fallback for pins placed beside their building, because
 * a name can match a neighbour: the Forest Quad Chiller once took Forest
 * Quadrangle's highlight.
 *
 * Pure functions with no DOM or Node APIs, so the browser and
 * tools/fetch-campus-data.mjs share one implementation.
 */

export const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
];

/** South, west, north, east: the IU Bloomington campus plus the stadium. */
const CAMPUS_BBOX = [39.16, -86.532, 39.186, -86.503];

/** How each station's host building is named in OpenStreetMap. */
const HOST_BUILDING_PATTERNS = {
  stadium: /memorial stadium/i,
  wells: /wells library/i,
  imu: /indiana memorial union/i,
  ballantine: /ballantine/i,
  optometry: /optometry/i,
  gisb: /international studies|hamilton lugar/i,
  eigenmann: /eigenmann/i,
  vonlee: /von lee/i,
  forest: /forest quad/i,
  luddy: /^luddy hall$/i,
};

/** A match further than this from the station is treated as a different building. */
const MAX_MATCH_DISTANCE_M = 400;

/**
 * Every building with an edge this close to a pin is fetched as well, so the
 * one under the pin is found even if it is unnamed or named unexpectedly.
 */
const NEARBY_RADIUS_M = 100;

const round = (value, places) => Number(value.toFixed(places));

/**
 * @param {Iterable<{coordinates: [number, number]}>} stations
 */
export function hostBuildingQuery(stations = []) {
  const names = Object.values(HOST_BUILDING_PATTERNS)
    .map((pattern) => pattern.source)
    .join('|');
  const nearby = [...stations].map(
    ({ coordinates: [lng, lat] }) => `wr["building"](around:${NEARBY_RADIUS_M},${lat},${lng});`,
  );
  return [
    '[out:json][timeout:25];(',
    `wr["name"~"${names}",i](${CAMPUS_BBOX.join(',')});`,
    ...nearby,
    // "body", not "tags": relations only carry their member outlines in body output.
    ');out body geom;',
  ].join('');
}

/**
 * @param {string} endpoint
 * @param {Iterable<{coordinates: [number, number]}>} stations
 */
export function overpassRequest(endpoint, stations) {
  return [
    endpoint,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: `data=${encodeURIComponent(hostBuildingQuery(stations))}`,
    },
  ];
}

export function distanceMeters([lngA, latA], [lngB, latB]) {
  const metersPerDegree = 111320;
  const x = (lngB - lngA) * metersPerDegree * Math.cos(((latA + latB) / 2) * (Math.PI / 180));
  const y = (latB - latA) * metersPerDegree;
  return Math.hypot(x, y);
}

const toRing = (geometry) => geometry.map(({ lon, lat }) => [round(lon, 6), round(lat, 6)]);
const samePoint = (a, b) => a[0] === b[0] && a[1] === b[1];
const isClosed = (ring) => ring.length >= 4 && samePoint(ring[0], ring[ring.length - 1]);

/** Joins the outer member ways of a multipolygon relation into closed rings. */
function assembleRings(segments) {
  const open = segments.map((segment) => [...segment]);
  const rings = [];
  while (open.length > 0) {
    const ring = open.shift();
    let extended = true;
    while (!isClosed(ring) && extended) {
      extended = false;
      const tail = ring[ring.length - 1];
      for (let i = 0; i < open.length; i += 1) {
        const candidate = open[i];
        if (samePoint(candidate[0], tail)) {
          ring.push(...candidate.slice(1));
        } else if (samePoint(candidate[candidate.length - 1], tail)) {
          ring.push(...[...candidate].reverse().slice(1));
        } else {
          continue;
        }
        open.splice(i, 1);
        extended = true;
        break;
      }
    }
    if (isClosed(ring)) rings.push(ring);
  }
  return rings;
}

/**
 * Outer rings only: courtyards are not needed at map scale. A relation only
 * counts if it is a multipolygon; a 3D "type=building" relation lists its
 * parts, and its outline is the multipolygon fetched alongside it.
 */
function outerRings(element) {
  if (element.type === 'way') {
    const ring = toRing(element.geometry ?? []);
    return isClosed(ring) ? [ring] : [];
  }
  if (element.tags?.type !== 'multipolygon') return [];
  const outerWays = (element.members ?? [])
    .filter((member) => member.type === 'way' && member.role !== 'inner' && member.geometry)
    .map((member) => toRing(member.geometry));
  return assembleRings(outerWays);
}

function ringAreaAndCentroid(ring) {
  let twiceArea = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < ring.length - 1; i += 1) {
    const [x0, y0] = ring[i];
    const [x1, y1] = ring[i + 1];
    const cross = x0 * y1 - x1 * y0;
    twiceArea += cross;
    cx += (x0 + x1) * cross;
    cy += (y0 + y1) * cross;
  }
  if (twiceArea === 0) return { area: 0, centroid: ring[0] };
  return {
    area: Math.abs(twiceArea / 2),
    centroid: [cx / (3 * twiceArea), cy / (3 * twiceArea)],
  };
}

export function pointInRing([x, y], ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** Overpass elements with a usable outline, reduced to what the app needs. */
export function describeBuildings(elements) {
  const buildings = [];
  const seen = new Set();
  for (const element of elements) {
    const osmId = `${element.type}/${element.id}`;
    if (seen.has(osmId)) continue;
    seen.add(osmId);
    const rings = outerRings(element);
    if (rings.length === 0 || !(element.tags?.name || element.tags?.building)) continue;
    const largest = rings
      .map((ring) => ringAreaAndCentroid(ring))
      .reduce((a, b) => (b.area > a.area ? b : a));
    buildings.push({
      osmId,
      name: element.tags.name ?? '',
      tags: element.tags,
      rings,
      centroid: largest.centroid.map((value) => round(value, 6)),
    });
  }
  return buildings;
}

/**
 * Candidate host buildings for a station, best first. Only the first is
 * a match, and only if `isMatch` is true; the rest are returned for logging.
 *
 * The building under the pin wins, named as expected or not. Failing that,
 * the nearest outline named as expected within MAX_MATCH_DISTANCE_M (the
 * stadium, for one, is mapped as a named sports ground).
 *
 * @param {{id: string, coordinates: [number, number]}} station
 */
export function rankHostBuildings(station, buildings) {
  const pattern = HOST_BUILDING_PATTERNS[station.id];
  const preference = ({ underPin, named }) => (underPin ? 0 : 2) + (named ? 0 : 1);
  return buildings
    .map((building) => {
      const underPin =
        Boolean(building.tags.building) &&
        building.rings.some((ring) => pointInRing(station.coordinates, ring));
      const named = Boolean(pattern?.test(building.name));
      const meters = distanceMeters(station.coordinates, building.centroid);
      return {
        building,
        meters,
        underPin,
        named,
        isMatch: underPin || (named && meters <= MAX_MATCH_DISTANCE_M),
      };
    })
    .filter(({ underPin, named }) => underPin || named)
    .sort((a, b) => preference(a) - preference(b) || a.meters - b.meters);
}

export function footprintFeature(stationId, building) {
  return {
    type: 'Feature',
    id: stationId,
    geometry:
      building.rings.length === 1
        ? { type: 'Polygon', coordinates: building.rings }
        : { type: 'MultiPolygon', coordinates: building.rings.map((ring) => [ring]) },
    properties: {
      station: stationId,
      name: building.name,
      osm_id: building.osmId,
      levels: building.tags['building:levels'] ?? null,
      height: building.tags.height ?? null,
    },
  };
}

/** FeatureCollection of the matched footprint for each station that has one. */
export function hostBuildingCollection(stations, elements) {
  const buildings = describeBuildings(elements);
  const features = [];
  for (const station of stations) {
    const [best] = rankHostBuildings(station, buildings);
    if (best?.isMatch) features.push(footprintFeature(station.id, best.building));
  }
  return { type: 'FeatureCollection', features };
}
