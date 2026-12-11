import type { StreetMap } from './streetMap';

const TREE_SPACING = 8; // Increased from 3.2 - fewer trees on sidewalks
const LAMP_SPACING = 6.4;
const PARK_TREE_SPACING = 4; // Increased from 1.6 - fewer trees in parks

const TREE_INSET = 0.15;
const LAMP_INSET = 0.12;
const CORNER_MARGIN = 0.9;
const PARK_INSET = 0.5;
const PARK_JITTER = 0.25;
const PLAZA_TREE_SPACING = 6;
const PLAZA_INSET = 0.6;

export interface Tree {
  x: number;
  z: number;
  size: number;
}

export interface Lamp {
  x: number;
  z: number;
  rotation: number;
}

export interface Bench {
  x: number;
  z: number;
  rotation: number;
}

export interface TrashCan {
  x: number;
  z: number;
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

export interface StreetProps {
  trees: Tree[];
  lamps: Lamp[];
  benches: Bench[];
  trashCans: TrashCan[];
  signs: RoadSign[];
  trafficLights: TrafficLight[];
}

/**
 * Places street furniture on a street map: trees and lamps on the sidewalks,
 * trees in the parks, benches near parks, trash cans along sidewalks, road
 * signs and traffic lights at intersections. Deterministic, no randomness.
 */
export function placeStreetProps(map: StreetMap): StreetProps {
  const trees: Tree[] = [];
  const lamps: Lamp[] = [];
  const benches: Bench[] = [];
  const trashCans: TrashCan[] = [];
  const signs: RoadSign[] = [...map.signs];
  const trafficLights: TrafficLight[] = [...map.trafficLights];

  for (const block of map.blocks) {
    const left = block.x - block.width / 2;
    const right = block.x + block.width / 2;
    const near = block.z - block.depth / 2;
    const far = block.z + block.depth / 2;

    for (const x of positions(left + CORNER_MARGIN, right - CORNER_MARGIN, TREE_SPACING)) {
      trees.push(treeAt(x, near + TREE_INSET, 1), treeAt(x, far - TREE_INSET, 2));
    }
    for (const z of positions(near + CORNER_MARGIN, far - CORNER_MARGIN, TREE_SPACING)) {
      trees.push(treeAt(left + TREE_INSET, z, 3), treeAt(right - TREE_INSET, z, 4));
    }

    const lampFrom = CORNER_MARGIN + LAMP_SPACING / 2;
    for (const x of positions(left + lampFrom, right - CORNER_MARGIN, LAMP_SPACING)) {
      lamps.push({ x, z: near + LAMP_INSET, rotation: Math.PI });
      lamps.push({ x, z: far - LAMP_INSET, rotation: 0 });
    }
    for (const z of positions(near + lampFrom, far - CORNER_MARGIN, LAMP_SPACING)) {
      lamps.push({ x: left + LAMP_INSET, z, rotation: -Math.PI / 2 });
      lamps.push({ x: right - LAMP_INSET, z, rotation: Math.PI / 2 });
    }
  }

  for (const park of map.parks) {
    const left = park.x - park.width / 2 + PARK_INSET;
    const right = park.x + park.width / 2 - PARK_INSET;
    const near = park.z - park.depth / 2 + PARK_INSET;
    const far = park.z + park.depth / 2 - PARK_INSET;
    for (const x of positions(left, right, PARK_TREE_SPACING)) {
      for (const z of positions(near, far, PARK_TREE_SPACING)) {
        if (hash01(x, z, 7) < 0.2) continue;
        trees.push({
          x: x + (hash01(x, z, 5) - 0.5) * 2 * PARK_JITTER,
          z: z + (hash01(x, z, 6) - 0.5) * 2 * PARK_JITTER,
          size: 1.1 + hash01(x, z, 8) * 0.6,
        });
      }
    }

    // Add benches around park edges
    const benchSpacing = 6;
    for (const x of positions(left, right, benchSpacing)) {
      if (hash01(x, park.z, 20) < 0.5) {
        benches.push({ x, z: near - 0.5, rotation: 0 });
        benches.push({ x, z: far + 0.5, rotation: Math.PI });
      }
    }
    for (const z of positions(near, far, benchSpacing)) {
      if (hash01(park.x, z, 21) < 0.5) {
        benches.push({ x: left - 0.5, z, rotation: Math.PI / 2 });
        benches.push({ x: right + 0.5, z, rotation: -Math.PI / 2 });
      }
    }

    // Add trash cans near park entrances
    const trashSpacing = 12;
    for (const x of positions(left, right, trashSpacing)) {
      trashCans.push({ x, z: near - 0.3 });
      trashCans.push({ x, z: far + 0.3 });
    }
  }

  for (const plaza of map.plazas) {
    const left = plaza.x - plaza.width / 2 + PLAZA_INSET;
    const right = plaza.x + plaza.width / 2 - PLAZA_INSET;
    const near = plaza.z - plaza.depth / 2 + PLAZA_INSET;
    const far = plaza.z + plaza.depth / 2 - PLAZA_INSET;
    for (const x of positions(left, right, PLAZA_TREE_SPACING)) {
      for (const z of positions(near, far, PLAZA_TREE_SPACING)) {
        if (hash01(x, z, 17) < 0.35) continue;
        trees.push({
          x: x + (hash01(x, z, 15) - 0.5) * 2 * PARK_JITTER,
          z: z + (hash01(x, z, 16) - 0.5) * 2 * PARK_JITTER,
          size: 1.0 + hash01(x, z, 18) * 0.5,
        });
      }
    }
  }

  // Add trash cans along sidewalks
  for (const block of map.blocks) {
    const left = block.x - block.width / 2;
    const right = block.x + block.width / 2;
    const near = block.z - block.depth / 2;
    const far = block.z + block.depth / 2;
    const trashSpacing = 15;
    for (const x of positions(left + 2, right - 2, trashSpacing)) {
      if (hash01(x, block.z, 30) < 0.6) {
        trashCans.push({ x, z: near - 0.4 });
        trashCans.push({ x, z: far + 0.4 });
      }
    }
    for (const z of positions(near + 2, far - 2, trashSpacing)) {
      if (hash01(block.x, z, 31) < 0.6) {
        trashCans.push({ x: left - 0.4, z });
        trashCans.push({ x: right + 0.4, z });
      }
    }
  }

  return { trees, lamps, benches, trashCans, signs, trafficLights };
}

function treeAt(x: number, z: number, salt: number): Tree {
  return { x, z, size: 0.8 + hash01(x, z, salt) * 0.5 };
}

function positions(from: number, to: number, spacing: number): number[] {
  if (to < from) return [];
  const count = Math.floor((to - from) / spacing) + 1;
  const margin = (to - from - (count - 1) * spacing) / 2;
  return Array.from({ length: count }, (_, index) => from + margin + index * spacing);
}

function hash01(a: number, b: number, salt: number): number {
  const ia = Math.round(a * 1000);
  const ib = Math.round(b * 1000);
  let value = Math.imul(ia, 73856093) ^ Math.imul(ib, 19349663) ^ Math.imul(salt, 83492791);
  value = Math.imul(value ^ (value >>> 13), 1274126177);
  value ^= value >>> 16;
  return (value >>> 0) / 4294967296;
}
