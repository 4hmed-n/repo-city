import * as THREE from 'three';
import { CHARACTER_RADIUS } from './character';
import type { CollisionGrid } from './collision';

const EYE_HEIGHT = 0.42;

const WALK_SPEED = 0.9;
const RUN_SPEED = 2.2;
const MAX_PITCH = 1.2;

export interface StreetInput {
  forward: number;
  strafe: number;
  run: boolean;
}

/** First-person street-level camera: walk the roads and look around. */
export class StreetView {
  readonly position = new THREE.Vector3();
  yaw = 0;
  pitch = 0;

  constructor(private readonly camera: THREE.PerspectiveCamera) {}

  rotate(dx: number, dy: number): void {
    this.turn(dx * 0.004, -dy * 0.004);
  }

  turn(yaw: number, pitch: number): void {
    this.yaw += yaw;
    this.pitch = THREE.MathUtils.clamp(this.pitch + pitch, -MAX_PITCH, MAX_PITCH);
  }

  update(delta: number, input: StreetInput, collision: CollisionGrid): void {
    const length = Math.hypot(input.forward, input.strafe);
    if (length === 0) return;
    const speed = input.run ? RUN_SPEED : WALK_SPEED;
    const sin = Math.sin(this.yaw);
    const cos = Math.cos(this.yaw);
    const stepX = ((sin * input.forward - cos * input.strafe) / length) * speed * delta;
    const stepZ = ((cos * input.forward + sin * input.strafe) / length) * speed * delta;
    const resolved = collision.resolve(
      this.position.x + stepX,
      this.position.z + stepZ,
      CHARACTER_RADIUS,
    );
    this.position.set(resolved.x, 0, resolved.z);
  }

  apply(): void {
    this.camera.position.set(this.position.x, EYE_HEIGHT, this.position.z);
    this.camera.rotation.set(this.pitch, this.yaw + Math.PI, 0, 'YXZ');
  }
}
