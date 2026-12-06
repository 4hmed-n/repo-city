import { Vector3 } from 'three';
import type { Building } from '../types';

export class CollisionSystem {
  private spatialGrid: Map<string, Building[]> = new Map();
  private cellSize: number;

  constructor(buildings: Building[], cellSize: number = 5) {
    this.cellSize = cellSize;
    this.buildSpatialGrid(buildings);
  }

  private buildSpatialGrid(buildings: Building[]): void {
    for (const building of buildings) {
      // Each building is 1x1 unit, calculate which cells it overlaps
      const minCellX = Math.floor((building.x - 0.5) / this.cellSize);
      const maxCellX = Math.floor((building.x + 0.5) / this.cellSize);
      const minCellZ = Math.floor((building.z - 0.5) / this.cellSize);
      const maxCellZ = Math.floor((building.z + 0.5) / this.cellSize);
      
      // Insert building into all overlapping cells
      for (let cx = minCellX; cx <= maxCellX; cx++) {
        for (let cz = minCellZ; cz <= maxCellZ; cz++) {
          const key = `${cx},${cz}`;
          if (!this.spatialGrid.has(key)) {
            this.spatialGrid.set(key, []);
          }
          this.spatialGrid.get(key)!.push(building);
        }
      }
    }
  }

  private getNearbyCells(position: Vector3, radius: number): Building[] {
    const buildings: Building[] = [];
    const minCellX = Math.floor((position.x - radius) / this.cellSize);
    const maxCellX = Math.floor((position.x + radius) / this.cellSize);
    const minCellZ = Math.floor((position.z - radius) / this.cellSize);
    const maxCellZ = Math.floor((position.z + radius) / this.cellSize);
    
    for (let cx = minCellX; cx <= maxCellX; cx++) {
      for (let cz = minCellZ; cz <= maxCellZ; cz++) {
        const key = `${cx},${cz}`;
        const cellBuildings = this.spatialGrid.get(key);
        if (cellBuildings) {
          buildings.push(...cellBuildings);
        }
      }
    }
    
    return buildings;
  }

  checkCollision(position: Vector3, radius: number): boolean {
    const nearbyBuildings = this.getNearbyCells(position, 10); // 10-unit radius
    
    for (const building of nearbyBuildings) {
      // AABB collision check: building is 1x1 box centered at (building.x, building.z)
      const minX = building.x - 0.5;
      const maxX = building.x + 0.5;
      const minZ = building.z - 0.5;
      const maxZ = building.z + 0.5;
      
      // Check if position is within radius + 0.5 units of building
      const closestX = Math.max(minX, Math.min(position.x, maxX));
      const closestZ = Math.max(minZ, Math.min(position.z, maxZ));
      
      const distX = position.x - closestX;
      const distZ = position.z - closestZ;
      const distSquared = distX * distX + distZ * distZ;
      
      if (distSquared < (radius + 0.5) * (radius + 0.5)) {
        return true;
      }
    }
    
    return false;
  }

  resolveCollision(currentPos: Vector3, desiredPos: Vector3, radius: number): Vector3 {
    // Try desired position first
    if (!this.checkCollision(desiredPos, radius)) {
      return desiredPos;
    }
    
    // Try sliding along X axis
    const slideX = new Vector3(desiredPos.x, currentPos.y, currentPos.z);
    if (!this.checkCollision(slideX, radius)) {
      return slideX;
    }
    
    // Try sliding along Z axis
    const slideZ = new Vector3(currentPos.x, currentPos.y, desiredPos.z);
    if (!this.checkCollision(slideZ, radius)) {
      return slideZ;
    }
    
    // No valid position found, stay at current position
    console.warn('Collision resolution failed:', { currentPos, desiredPos });
    return currentPos;
  }
}
