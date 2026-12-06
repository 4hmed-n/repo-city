import { PerspectiveCamera, Vector3 } from 'three';
import { Character } from './Character';
import { GTAControls } from './GTAControls';
import { CollisionSystem } from './CollisionSystem';
import type { CityLayout } from '../types';

export class StreetViewController {
  private character: Character;
  private controls: GTAControls;
  private camera: PerspectiveCamera;
  private collisionSystem: CollisionSystem;
  private cameraDistance: number = 3; // 3 units behind
  private cameraHeight: number = 1.5; // 1.5 units above character eye level
  private minCameraDistance: number = 0.1;
  private maxCameraDistance: number = 10;
  private dampingFactor: number = 0.1;

  constructor(
    camera: PerspectiveCamera,
    canvas: HTMLCanvasElement,
    cityLayout: CityLayout,
    collisionSystem: CollisionSystem
  ) {
    this.camera = camera;
    this.collisionSystem = collisionSystem;
    
    // Calculate character spawn position
    const spawnPos = this.calculateSpawnPosition(cityLayout);
    
    // Initialize character
    this.character = new Character(spawnPos);
    
    // Calculate initial facing direction toward largest building cluster
    this.character.facing = this.calculateInitialFacing(cityLayout, spawnPos);
    
    // Initialize controls
    this.controls = new GTAControls(canvas);
    this.controls.enablePointerLock();
    
    // Set initial camera position
    this.updateCameraPosition(0);
  }

  private calculateSpawnPosition(layout: CityLayout): Vector3 {
    if (layout.buildings.length === 0) {
      return new Vector3(0, 0, 0);
    }
    
    // Calculate geometric center
    let sumX = 0;
    let sumZ = 0;
    
    for (const building of layout.buildings) {
      sumX += building.x;
      sumZ += building.z;
    }
    
    const centerX = sumX / layout.buildings.length;
    const centerZ = sumZ / layout.buildings.length;
    
    // For cities with < 10 buildings, spawn 10 units south
    if (layout.buildings.length < 10) {
      return new Vector3(centerX, 0, centerZ + 10);
    }
    
    return new Vector3(centerX, 0, centerZ);
  }

  private calculateInitialFacing(layout: CityLayout, spawnPos: Vector3): number {
    if (layout.buildings.length < 10) {
      return 0; // Face north
    }
    
    // Find direction to largest building cluster (highest density region)
    const gridSize = 10;
    const densityMap = new Map<string, number>();
    
    for (const building of layout.buildings) {
      const gridX = Math.floor(building.x / gridSize);
      const gridZ = Math.floor(building.z / gridSize);
      const key = `${gridX},${gridZ}`;
      densityMap.set(key, (densityMap.get(key) || 0) + 1);
    }
    
    // Find highest density cell
    let maxDensity = 0;
    let maxDensityX = 0;
    let maxDensityZ = 0;
    
    for (const [key, density] of densityMap.entries()) {
      if (density > maxDensity) {
        maxDensity = density;
        const [x, z] = key.split(',').map(Number);
        maxDensityX = x * gridSize + gridSize / 2;
        maxDensityZ = z * gridSize + gridSize / 2;
      }
    }
    
    // Calculate angle to face that direction
    const dx = maxDensityX - spawnPos.x;
    const dz = maxDensityZ - spawnPos.z;
    return Math.atan2(dx, dz);
  }

  update(deltaTime: number): void {
    // Update controls
    this.controls.update(deltaTime);
    
    // Get movement input
    const movement = this.controls.getMovementInput();
    
    // Update character facing based on camera yaw
    const rotation = this.controls.getCameraRotation();
    this.character.facing = rotation.yaw;
    
    // Set character movement
    this.character.setMovement(movement.forward, movement.right, movement.sprint);
    
    // Store current position
    const currentPos = this.character.position.clone();
    
    // Update character position
    this.character.update(deltaTime);
    
    // Resolve collisions
    const desiredPos = this.character.position.clone();
    const resolvedPos = this.collisionSystem.resolveCollision(currentPos, desiredPos, 0.25);
    this.character.position.copy(resolvedPos);
    
    // Handle camera zoom
    const zoomDelta = this.controls.getZoomDelta();
    if (zoomDelta !== 0) {
      this.cameraDistance += zoomDelta;
      this.cameraDistance = Math.max(
        this.minCameraDistance,
        Math.min(this.maxCameraDistance, this.cameraDistance)
      );
    }
    
    // Update camera position with damping
    this.updateCameraPosition(deltaTime);
    
    // Toggle character mesh visibility based on camera distance
    const mesh = this.character.getMesh();
    if (mesh) {
      mesh.visible = this.cameraDistance > 0.5;
    }
  }

  private updateCameraPosition(deltaTime: number): void {
    const rotation = this.controls.getCameraRotation();
    
    // Calculate target camera position
    const targetPos = new Vector3(
      this.character.position.x - Math.sin(rotation.yaw) * this.cameraDistance * Math.cos(rotation.pitch),
      this.character.position.y + 1.6 + this.cameraHeight + this.cameraDistance * Math.sin(rotation.pitch),
      this.character.position.z - Math.cos(rotation.yaw) * this.cameraDistance * Math.cos(rotation.pitch)
    );
    
    // Apply damping
    if (deltaTime > 0) {
      this.camera.position.lerp(targetPos, this.dampingFactor);
    } else {
      this.camera.position.copy(targetPos);
    }
    
    // Look at character eye level
    const lookAtPos = new Vector3(
      this.character.position.x,
      this.character.position.y + 1.6,
      this.character.position.z
    );
    this.camera.lookAt(lookAtPos);
  }

  getCharacterPosition(): Vector3 {
    return this.character.position.clone();
  }

  getCameraPosition(): Vector3 {
    return this.camera.position.clone();
  }

  getCharacterMesh() {
    return this.character.getMesh();
  }

  dispose(): void {
    this.character.dispose();
    this.controls.dispose();
  }
}
