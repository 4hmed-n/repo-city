import * as THREE from 'three';
import type { CollisionGrid } from './collision';

const HEAD_HEIGHT = 0.42;
export const MIN_PITCH = -0.5;
export const MAX_PITCH = 1.2;
const MIN_DISTANCE = 0.5;
const MAX_DISTANCE = 10;
const MIN_HEIGHT = 0.35;
const SAMPLE_STEP = 0.1;
const FOLLOW_RATE = 14;
/** Only buildings are big enough to pull the camera in; trees are ignored. */
const BLOCKER_SIZE = 1;

/** Chase camera: orbits the walker, eases after it and stops short of walls. */
export class ThirdPersonCamera {
  yaw = 0;
  pitch = -0.1; // Look slightly downward (was 0.28 which looked up)
  distance = 1.3;

  constructor(private readonly camera: THREE.PerspectiveCamera) {}

  rotate(dx: number, dy: number): void {
    this.yaw -= dx * 0.005;
    this.pitch = THREE.MathUtils.clamp(this.pitch - dy * 0.005, MIN_PITCH, MAX_PITCH);
  }

  zoom(delta: number): void {
    this.distance = THREE.MathUtils.clamp(
      this.distance * (1 + delta * 0.001),
      MIN_DISTANCE,
      MAX_DISTANCE,
    );
  }

  update(target: THREE.Vector3, delta: number, collision: CollisionGrid): void {
    const focus = new THREE.Vector3(target.x, target.y + HEAD_HEIGHT, target.z);
    const horizontal = Math.cos(this.pitch);
    const direction = new THREE.Vector3(
      Math.sin(this.yaw) * horizontal,
      Math.sin(this.pitch),
      Math.cos(this.yaw) * horizontal,
    );
    const reach = this.clearDistance(focus, direction, collision);
    const desired = focus.clone().addScaledVector(direction, -reach);
    desired.y = Math.max(desired.y, MIN_HEIGHT);
    this.camera.position.lerp(desired, 1 - Math.exp(-FOLLOW_RATE * delta));
    this.camera.lookAt(focus);
  }

  private clearDistance(
    focus: THREE.Vector3,
    direction: THREE.Vector3,
    collision: CollisionGrid,
  ): number {
    for (let reach = SAMPLE_STEP; reach <= this.distance; reach += SAMPLE_STEP) {
      const x = focus.x - direction.x * reach;
      const z = focus.z - direction.z * reach;
      if (collision.blocked(x, z, BLOCKER_SIZE)) return Math.max(SAMPLE_STEP, reach - SAMPLE_STEP);
    }
    return this.distance;
  }
}
