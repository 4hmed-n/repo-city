import type { CityLayout, District } from '../types';
import { DISTRICT_GAP } from './layout';

/** World scale: one layout unit is four metres, so a gap between districts is a street. */
export const SIDEWALK_WIDTH = 0.3;
export const CURB_HEIGHT = 0.04;
export const ROAD_WIDTH = DISTRICT_GAP - 2 * SIDEWALK_WIDTH;
const CROSSWALK_DEPTH = 0.5;

const EPS = 1e-6;
const MIN_LINE = 0.5;
const LINE_MARGIN = 0.15;
/** Smallest free strip worth turning into a park. */
const MIN_REGION = 4;
/** A park is never cut smaller than this, unless its free strip is smaller still. */
const MIN_PARK = 3;
/** Paving narrower than this is not worth a slab of its own. */
const MIN_PLAZA = 0.2;
/** Gap kept between a park and the paving around it, so the two never share an edge. */
const PLAZA_SEAM = 0.001;
/** Parks closer than this, edge to edge, read as one cluster rather than separate places. */
export const MIN_PARK_GAP = 4;

export interface Rect {
  x: number;
  z: number;
  width: number;
  depth: number;
}

export interface CenterLine {
  x: number;
  z: number;
  length: number;
  axis: 'x' | 'z';
}

export interface Crosswalk extends Rect {
  /** Direction the stripes run along. */
  axis: 'x' | 'z';
}

export interface RoadSign {
  x: number;
  z: number;
  type: 'stop' | 'yield' | 'speed30' | 'speed50' | 'speed70';
  rotation: number;
}

export interface TrafficLight {
  x: number;
  z: number;
  rotation: number;
}

export interface StreetMap {
  asphalt: Rect;
  blocks: Rect[];
  parks: Rect[];
  /** Free space that no park covers, paved so the city has no bare lots. */
  plazas: Rect[];
  centerLines: CenterLine[];
  crosswalks: Crosswalk[];
  signs: RoadSign[];
  trafficLights: TrafficLight[];
}

interface Row {
  top: number;
  bottom: number;
  districts: District[];
}

/**
 * Derives a street grid from a city layout: every district becomes a raised
 * block with a sidewalk, the gaps between them become roads, unused space
 * becomes parks and plazas. Pure and deterministic.
 */
export function buildStreetMap(layout: CityLayout): StreetMap {
  const rows = groupRows(layout.districts);
  const blocks = layout.districts.map((district) => ({
    x: district.x,
    z: district.z,
    width: district.width + 2 * SIDEWALK_WIDTH,
    depth: district.depth + 2 * SIDEWALK_WIDTH,
  }));
  if (rows.length === 0) {
    return {
      asphalt: { x: 0, z: 0, width: 0, depth: 0 },
      blocks,
      parks: [],
      plazas: [],
      centerLines: [],
      crosswalks: [],
      signs: [],
      trafficLights: [],
    };
  }

  const left = Math.min(...layout.districts.map((d) => d.x - d.width / 2));
  const right = Math.max(...layout.districts.map((d) => d.x + d.width / 2));
  const top = rows[0].top;
  const bottom = rows[rows.length - 1].bottom;
  const edge = SIDEWALK_WIDTH + ROAD_WIDTH;
  const asphalt: Rect = {
    x: (left + right) / 2,
    z: (top + bottom) / 2,
    width: right - left + 2 * edge,
    depth: bottom - top + 2 * edge,
  };

  const verticalXs = rows.map((row) => verticalXsOf(row, left));
  const horizontalZs = [
    top - SIDEWALK_WIDTH - ROAD_WIDTH / 2,
    ...rows.slice(1).map((row, index) => (rows[index].bottom + row.top) / 2),
    bottom + SIDEWALK_WIDTH + ROAD_WIDTH / 2,
  ];

  const centerLines: CenterLine[] = [];
  const crosswalks: Crosswalk[] = [];

  horizontalZs.forEach((z, index) => {
    const crossings = [...(verticalXs[index - 1] ?? []), ...(verticalXs[index] ?? [])];
    const breaks = crossings.map(
      (x) => [x - ROAD_WIDTH / 2 - LINE_MARGIN, x + ROAD_WIDTH / 2 + LINE_MARGIN] as const,
    );
    const from = asphalt.x - asphalt.width / 2 + LINE_MARGIN;
    const to = asphalt.x + asphalt.width / 2 - LINE_MARGIN;
    for (const [start, end] of spansBetween(from, to, breaks)) {
      centerLines.push({ x: (start + end) / 2, z, length: end - start, axis: 'x' });
    }
  });

  rows.forEach((row, index) => {
    const from = row.top + CROSSWALK_DEPTH / 2 + LINE_MARGIN;
    const to = row.bottom - CROSSWALK_DEPTH / 2 - LINE_MARGIN;
    for (const x of verticalXs[index]) {
      if (to - from >= MIN_LINE) {
        centerLines.push({ x, z: (from + to) / 2, length: to - from, axis: 'z' });
      }
      crosswalks.push({ x, z: row.top, width: ROAD_WIDTH, depth: CROSSWALK_DEPTH, axis: 'z' });
      crosswalks.push({ x, z: row.bottom, width: ROAD_WIDTH, depth: CROSSWALK_DEPTH, axis: 'z' });
    }
  });

  const { parks, plazas } = distributeParks(rows, asphalt);

  return {
    asphalt,
    blocks,
    parks,
    plazas,
    centerLines,
    crosswalks,
    signs: [],
    trafficLights: [],
  };
}

function groupRows(districts: District[]): Row[] {
  const byTop = new Map<number, District[]>();
  for (const district of districts) {
    const key = Math.round((district.z - district.depth / 2) / EPS);
    const list = byTop.get(key);
    if (list) list.push(district);
    else byTop.set(key, [district]);
  }

  const rows: Row[] = [];
  for (const list of byTop.values()) {
    list.sort((a, b) => a.x - a.width / 2 - (b.x - b.width / 2));
    rows.push({
      top: list[0].z - list[0].depth / 2,
      bottom: Math.max(...list.map((d) => d.z + d.depth / 2)),
      districts: list,
    });
  }
  rows.sort((a, b) => a.top - b.top);
  return rows;
}

function verticalXsOf(row: Row, left: number): number[] {
  const xs = [left - SIDEWALK_WIDTH - ROAD_WIDTH / 2];
  for (let index = 1; index < row.districts.length; index += 1) {
    const previous = row.districts[index - 1];
    const current = row.districts[index];
    xs.push((previous.x + previous.width / 2 + current.x - current.width / 2) / 2);
  }
  const last = row.districts[row.districts.length - 1];
  xs.push(last.x + last.width / 2 + SIDEWALK_WIDTH + ROAD_WIDTH / 2);
  return xs;
}

function spansBetween(
  start: number,
  end: number,
  breaks: ReadonlyArray<readonly [number, number]>,
): Array<[number, number]> {
  const sorted = [...breaks].sort((a, b) => a[0] - b[0]);
  const spans: Array<[number, number]> = [];
  let cursor = start;
  for (const [from, to] of sorted) {
    if (from > cursor) spans.push([cursor, Math.min(from, end)]);
    cursor = Math.max(cursor, to);
    if (cursor >= end) break;
  }
  if (cursor < end) spans.push([cursor, end]);
  return spans.filter(([from, to]) => to - from >= MIN_LINE);
}

/**
 * Scatters parks over the free space of the city. Every free strip offers one
 * park of varied size and offset, and an offer is refused when it would line up
 * with a park that is already placed, so parks end up in different areas.
 * Whatever no park covers is returned as plaza, so no lot stays bare.
 */
function distributeParks(rows: Row[], asphalt: Rect): { parks: Rect[]; plazas: Rect[] } {
  const parks: Rect[] = [];
  const plazas: Rect[] = [];
  for (const region of freeRegions(rows, asphalt)) {
    const park = carvePark(region);
    if (parks.every((other) => apartFrom(park, other))) {
      parks.push(park);
      plazas.push(...around(region, park));
    } else {
      plazas.push(region);
    }
  }
  return { parks, plazas };
}

/** The strips of a free region that the park in it does not cover. */
function around(region: Rect, park: Rect): Rect[] {
  const left = region.x - region.width / 2;
  const right = region.x + region.width / 2;
  const top = region.z - region.depth / 2;
  const bottom = region.z + region.depth / 2;
  // Held just off the park so the paving and the grass never share an edge.
  const parkLeft = park.x - park.width / 2 - PLAZA_SEAM;
  const parkRight = park.x + park.width / 2 + PLAZA_SEAM;
  const parkTop = park.z - park.depth / 2 - PLAZA_SEAM;
  const parkBottom = park.z + park.depth / 2 + PLAZA_SEAM;

  const strips: Rect[] = [];
  if (parkTop - top >= MIN_PLAZA) {
    strips.push({ x: region.x, z: (top + parkTop) / 2, width: region.width, depth: parkTop - top });
  }
  if (bottom - parkBottom >= MIN_PLAZA) {
    strips.push({
      x: region.x,
      z: (parkBottom + bottom) / 2,
      width: region.width,
      depth: bottom - parkBottom,
    });
  }
  if (parkLeft - left >= MIN_PLAZA) {
    strips.push({ x: (left + parkLeft) / 2, z: park.z, width: parkLeft - left, depth: park.depth });
  }
  if (right - parkRight >= MIN_PLAZA) {
    strips.push({
      x: (parkRight + right) / 2,
      z: park.z,
      width: right - parkRight,
      depth: park.depth,
    });
  }
  return strips;
}

/** Strips of unused space: beside a row that stops short, and under a district that is shorter than its row. */
function freeRegions(rows: Row[], asphalt: Rect): Rect[] {
  const regions: Rect[] = [];
  const asphaltRight = asphalt.x + asphalt.width / 2;

  for (const row of rows) {
    const last = row.districts[row.districts.length - 1];
    const left = last.x + last.width / 2 + SIDEWALK_WIDTH + ROAD_WIDTH;
    if (asphaltRight - left >= MIN_REGION) {
      regions.push({
        x: (left + asphaltRight) / 2,
        z: (row.top + row.bottom) / 2,
        width: asphaltRight - left,
        depth: row.bottom - row.top + 2 * SIDEWALK_WIDTH,
      });
    }

    for (const district of row.districts) {
      const top = district.z + district.depth / 2 + SIDEWALK_WIDTH;
      const bottom = row.bottom + SIDEWALK_WIDTH;
      if (bottom - top >= MIN_REGION) {
        regions.push({
          x: district.x,
          z: (top + bottom) / 2,
          width: district.width,
          depth: bottom - top,
        });
      }
    }
  }

  // Largest first, so the widest free space always keeps its park.
  return regions.sort((a, b) => b.width * b.depth - a.width * a.depth || a.z - b.z || a.x - b.x);
}

/** A park that covers part of a free strip, at a size and offset that vary from strip to strip. */
function carvePark(region: Rect): Rect {
  const width = parkSize(region.width, hash01(region.x, region.z, 11));
  const depth = parkSize(region.depth, hash01(region.x, region.z, 12));
  const slackX = region.width - width;
  const slackZ = region.depth - depth;
  return {
    x: region.x - slackX / 2 + slackX * hash01(region.x, region.z, 13),
    z: region.z - slackZ / 2 + slackZ * hash01(region.x, region.z, 14),
    width,
    depth,
  };
}

function parkSize(available: number, roll: number): number {
  return Math.max(available * (0.6 + 0.3 * roll), Math.min(available, MIN_PARK));
}

/**
 * Parks must not read as a row, so an offer is refused when it shares a row
 * band with a park that is already placed, or when it sits closer than
 * MIN_PARK_GAP to one.
 */
function apartFrom(park: Rect, other: Rect): boolean {
  const dx = Math.max(0, Math.abs(park.x - other.x) - (park.width + other.width) / 2);
  const dz = Math.max(0, Math.abs(park.z - other.z) - (park.depth + other.depth) / 2);
  return dz > 0 && Math.hypot(dx, dz) >= MIN_PARK_GAP;
}

function hash01(a: number, b: number, salt: number): number {
  const ia = Math.round(a * 1000);
  const ib = Math.round(b * 1000);
  let value = Math.imul(ia, 73856093) ^ Math.imul(ib, 19349663) ^ Math.imul(salt, 83492791);
  value = Math.imul(value ^ (value >>> 13), 1274126177);
  value ^= value >>> 16;
  return (value >>> 0) / 4294967296;
}
