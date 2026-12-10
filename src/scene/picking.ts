import * as THREE from 'three';
import { BUILDING_VISUAL, type CityMesh } from './city';
import type { CityScene, PickResult } from './scene';

export interface PickingHandlers {
  onHover: (pick: PickResult | null, clientX: number, clientY: number) => void;
  onClick: (pick: PickResult) => void;
}

const CLICK_SLOP = 5;
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const box = new THREE.Box3();
const boxHit = new THREE.Vector3();

/** Finds the building under a client point. Call at most once per frame. */
export function pickBuilding(
  cities: CityMesh[],
  camera: THREE.Camera,
  canvas: HTMLCanvasElement,
  clientX: number,
  clientY: number,
): PickResult | null {
  if (cities.length === 0) return null;
  const rect = canvas.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return null;
  pointer.set(
    ((clientX - rect.left) / rect.width) * 2 - 1,
    -((clientY - rect.top) / rect.height) * 2 + 1,
  );
  raycaster.setFromCamera(pointer, camera);

  const meshes: THREE.InstancedMesh[] = [];
  const owners: Array<{ city: number; buildings: number[] }> = [];
  cities.forEach((city, index) => {
    city.walls.forEach((mesh, style) => {
      meshes.push(mesh);
      owners.push({ city: index, buildings: city.wallBuildings[style] });
    });
  });

  let nearest: { distance: number; result: PickResult } | null = null;

  const hit = raycaster.intersectObjects(meshes, false)[0];
  if (hit && hit.instanceId !== undefined) {
    const owner = owners[meshes.indexOf(hit.object as THREE.InstancedMesh)];
    const building = owner?.buildings[hit.instanceId];
    if (owner && building !== undefined) {
      nearest = { distance: hit.distance, result: { city: owner.city, building } };
    }
  }

  // Landmark models are loaded asynchronously and are expensive to raycast, so
  // they are matched against the box each one occupies instead.
  const half = BUILDING_VISUAL / 2;
  cities.forEach((city, index) => {
    for (const buildingIndex of city.landmarkBuildings) {
      const building = city.layout.buildings[buildingIndex];
      if (!building) continue;
      const x = building.x + city.offsetX;
      box.min.set(x - half, 0, building.z - half);
      box.max.set(x + half, building.height, building.z + half);
      if (!raycaster.ray.intersectBox(box, boxHit)) continue;
      const distance = boxHit.distanceTo(raycaster.ray.origin);
      if (!nearest || distance < nearest.distance) {
        nearest = { distance, result: { city: index, building: buildingIndex } };
      }
    }
  });

  return nearest ? nearest.result : null;
}

/** Turns pointer events on the canvas into at most one raycast per frame. */
export class Picking {
  private enabled = true;
  private pending: { x: number; y: number } | null = null;
  private frame = 0;
  private downAt: { x: number; y: number } | null = null;

  constructor(
    private readonly scene: CityScene,
    private readonly canvas: HTMLCanvasElement,
    private readonly handlers: PickingHandlers,
  ) {
    canvas.addEventListener('pointermove', this.onMove);
    canvas.addEventListener('pointerdown', this.onDown);
    canvas.addEventListener('pointerup', this.onUp);
    canvas.addEventListener('pointerleave', this.onLeave);
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.pending = null;
      this.handlers.onHover(null, 0, 0);
    }
  }

  dispose(): void {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.canvas.removeEventListener('pointermove', this.onMove);
    this.canvas.removeEventListener('pointerdown', this.onDown);
    this.canvas.removeEventListener('pointerup', this.onUp);
    this.canvas.removeEventListener('pointerleave', this.onLeave);
  }

  private readonly onMove = (event: PointerEvent): void => {
    if (!this.enabled) return;
    this.pending = { x: event.clientX, y: event.clientY };
    if (this.frame === 0) this.frame = requestAnimationFrame(this.flush);
  };

  private readonly flush = (): void => {
    this.frame = 0;
    const point = this.pending;
    if (!point || !this.enabled) return;
    this.handlers.onHover(this.scene.pick(point.x, point.y), point.x, point.y);
  };

  private readonly onDown = (event: PointerEvent): void => {
    this.downAt = { x: event.clientX, y: event.clientY };
  };

  private readonly onUp = (event: PointerEvent): void => {
    const down = this.downAt;
    this.downAt = null;
    if (!this.enabled || !down) return;
    if (Math.hypot(event.clientX - down.x, event.clientY - down.y) >= CLICK_SLOP) return;
    const pick = this.scene.pick(event.clientX, event.clientY);
    if (pick) this.handlers.onClick(pick);
  };

  private readonly onLeave = (): void => {
    this.pending = null;
    this.handlers.onHover(null, 0, 0);
  };
}
