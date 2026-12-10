import { ROAD_WIDTH, SIDEWALK_WIDTH, type Rect } from './streetMap';

/** Road plus a sidewalk on each side. */
export const BRIDGE_DEPTH = ROAD_WIDTH + 2 * SIDEWALK_WIDTH;

const WATER_MARGIN = 80;

export interface Bridge extends Rect {
  /** Index of the island the bridge leaves from and the one it reaches. */
  from: number;
  to: number;
}

export interface WorldMap {
  islands: Rect[];
  bridges: Bridge[];
  water: Rect;
}

function contains(rect: Rect, x: number, z: number): boolean {
  return Math.abs(x - rect.x) <= rect.width / 2 && Math.abs(z - rect.z) <= rect.depth / 2;
}

/**
 * Turns the placed cities into islands on a lake and joins each neighbouring
 * pair with one road bridge, so a walker can cross from one repository to the
 * next. Pure and deterministic.
 */
export function buildWorldMap(islands: Rect[]): WorldMap {
  const bridges: Bridge[] = [];
  for (let index = 0; index + 1 < islands.length; index += 1) {
    const left = islands[index];
    const right = islands[index + 1];
    const fromX = left.x + left.width / 2;
    const toX = right.x - right.width / 2;
    const top = Math.max(left.z - left.depth / 2, right.z - right.depth / 2);
    const bottom = Math.min(left.z + left.depth / 2, right.z + right.depth / 2);
    const z = bottom > top ? (top + bottom) / 2 : left.z;
    bridges.push({
      from: index,
      to: index + 1,
      x: (fromX + toX) / 2,
      z,
      width: toX - fromX,
      depth: BRIDGE_DEPTH,
    });
  }

  const water = waterRect(islands);
  return { islands, bridges, water };
}

/** True when the point is on an island or a bridge, false when it is over water. */
export function isOnLand(map: WorldMap, x: number, z: number): boolean {
  return (
    map.islands.some((island) => contains(island, x, z)) ||
    map.bridges.some((bridge) => contains(bridge, x, z))
  );
}

function waterRect(islands: Rect[]): Rect {
  if (islands.length === 0) return { x: 0, z: 0, width: WATER_MARGIN * 2, depth: WATER_MARGIN * 2 };
  const left = Math.min(...islands.map((island) => island.x - island.width / 2));
  const right = Math.max(...islands.map((island) => island.x + island.width / 2));
  const top = Math.min(...islands.map((island) => island.z - island.depth / 2));
  const bottom = Math.max(...islands.map((island) => island.z + island.depth / 2));
  return {
    x: (left + right) / 2,
    z: (top + bottom) / 2,
    width: right - left + WATER_MARGIN * 2,
    depth: bottom - top + WATER_MARGIN * 2,
  };
}
