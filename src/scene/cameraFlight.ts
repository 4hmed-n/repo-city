import * as THREE from 'three';
import type { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const DURATION = 600;

interface Leg {
  fromPosition: THREE.Vector3;
  toPosition: THREE.Vector3;
  fromTarget: THREE.Vector3;
  toTarget: THREE.Vector3;
  startedAt: number;
}

/** Eases the orbit camera and its target to a new place; jumps when motion is reduced. */
export class CameraFlight {
  private leg: Leg | null = null;

  constructor(
    private readonly camera: THREE.PerspectiveCamera,
    private readonly controls: OrbitControls,
  ) {}

  get active(): boolean {
    return this.leg !== null;
  }

  move(position: THREE.Vector3, target: THREE.Vector3, animate: boolean): void {
    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!animate || reducedMotion) {
      this.leg = null;
      this.camera.position.copy(position);
      this.controls.target.copy(target);
      this.controls.update();
      return;
    }
    this.leg = {
      fromPosition: this.camera.position.clone(),
      toPosition: position,
      fromTarget: this.controls.target.clone(),
      toTarget: target,
      startedAt: performance.now(),
    };
  }

  step(): void {
    const leg = this.leg;
    if (!leg) return;
    const progress = Math.min(1, (performance.now() - leg.startedAt) / DURATION);
    const eased = progress * progress * (3 - 2 * progress);
    this.camera.position.lerpVectors(leg.fromPosition, leg.toPosition, eased);
    this.controls.target.lerpVectors(leg.fromTarget, leg.toTarget, eased);
    if (progress >= 1) this.leg = null;
  }

  cancel(): void {
    this.leg = null;
  }
}
