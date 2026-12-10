export interface Obstacle {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

/**
 * Uniform grid of axis-aligned obstacles. A walker asks for its position to be
 * pushed out of anything it overlaps, which is enough for a circle on a street.
 */
export class CollisionGrid {
  private readonly cells = new Map<string, Obstacle[]>();

  constructor(
    obstacles: Obstacle[],
    private readonly cellSize = 2,
  ) {
    for (const obstacle of obstacles) {
      for (let cx = this.cell(obstacle.minX); cx <= this.cell(obstacle.maxX); cx += 1) {
        for (let cz = this.cell(obstacle.minZ); cz <= this.cell(obstacle.maxZ); cz += 1) {
          const key = `${cx},${cz}`;
          const bucket = this.cells.get(key);
          if (bucket) bucket.push(obstacle);
          else this.cells.set(key, [obstacle]);
        }
      }
    }
  }

  /** True when the point is inside an obstacle at least `minSize` wide and deep. */
  blocked(x: number, z: number, minSize = 0): boolean {
    const bucket = this.cells.get(`${this.cell(x)},${this.cell(z)}`);
    if (!bucket) return false;
    return bucket.some(
      (obstacle) =>
        obstacle.maxX - obstacle.minX >= minSize &&
        obstacle.maxZ - obstacle.minZ >= minSize &&
        x >= obstacle.minX &&
        x <= obstacle.maxX &&
        z >= obstacle.minZ &&
        z <= obstacle.maxZ,
    );
  }

  resolve(x: number, z: number, radius: number): { x: number; z: number } {
    let px = x;
    let pz = z;
    for (let pass = 0; pass < 2; pass += 1) {
      for (let cx = this.cell(px - radius); cx <= this.cell(px + radius); cx += 1) {
        for (let cz = this.cell(pz - radius); cz <= this.cell(pz + radius); cz += 1) {
          const bucket = this.cells.get(`${cx},${cz}`);
          if (!bucket) continue;
          for (const obstacle of bucket) {
            const pushed = pushOut(px, pz, radius, obstacle);
            px = pushed.x;
            pz = pushed.z;
          }
        }
      }
    }
    return { x: px, z: pz };
  }

  private cell(value: number): number {
    return Math.floor(value / this.cellSize);
  }
}

/**
 * Keeps a walker on land. The full step is tried first, then each axis on its
 * own, so the walker slides along a shore instead of stopping dead.
 */
export function moveOnLand(
  x: number,
  z: number,
  nextX: number,
  nextZ: number,
  walkable: (x: number, z: number) => boolean,
): { x: number; z: number } {
  if (walkable(nextX, nextZ)) return { x: nextX, z: nextZ };
  if (walkable(nextX, z)) return { x: nextX, z };
  if (walkable(x, nextZ)) return { x, z: nextZ };
  return { x, z };
}

function pushOut(
  x: number,
  z: number,
  radius: number,
  obstacle: Obstacle,
): { x: number; z: number } {
  const closestX = Math.max(obstacle.minX, Math.min(obstacle.maxX, x));
  const closestZ = Math.max(obstacle.minZ, Math.min(obstacle.maxZ, z));
  const dx = x - closestX;
  const dz = z - closestZ;
  const distanceSq = dx * dx + dz * dz;
  if (distanceSq >= radius * radius) return { x, z };

  if (distanceSq > 1e-12) {
    const distance = Math.sqrt(distanceSq);
    const push = radius - distance;
    return { x: x + (dx / distance) * push, z: z + (dz / distance) * push };
  }

  const toLeft = x - obstacle.minX;
  const toRight = obstacle.maxX - x;
  const toNear = z - obstacle.minZ;
  const toFar = obstacle.maxZ - z;
  const shallowest = Math.min(toLeft, toRight, toNear, toFar);
  if (shallowest === toLeft) return { x: obstacle.minX - radius, z };
  if (shallowest === toRight) return { x: obstacle.maxX + radius, z };
  if (shallowest === toNear) return { x, z: obstacle.minZ - radius };
  return { x, z: obstacle.maxZ + radius };
}
