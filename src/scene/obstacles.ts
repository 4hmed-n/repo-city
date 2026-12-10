import { BUILDING_VISUAL, type CityMesh } from './city';
import type { Obstacle } from './collision';

const TREE_HALF = 0.05;
const LAMP_HALF = 0.03;

function square(x: number, z: number, offsetX: number, half: number): Obstacle {
  return {
    minX: x - half + offsetX,
    maxX: x + half + offsetX,
    minZ: z - half,
    maxZ: z + half,
  };
}

/** Everything a walker can bump into: buildings, tree trunks and lamp posts. */
export function buildObstacles(cities: CityMesh[]): Obstacle[] {
  const obstacles: Obstacle[] = [];
  const buildingHalf = BUILDING_VISUAL / 2;
  for (const city of cities) {
    const offsetX = city.offsetX;
    for (const building of city.layout.buildings) {
      obstacles.push(square(building.x, building.z, offsetX, buildingHalf));
    }
    for (const tree of city.props.trees) obstacles.push(square(tree.x, tree.z, offsetX, TREE_HALF));
    for (const lamp of city.props.lamps) obstacles.push(square(lamp.x, lamp.z, offsetX, LAMP_HALF));
  }
  return obstacles;
}
