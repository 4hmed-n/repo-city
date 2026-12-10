import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { CollisionGrid } from './collision';

/** Quaternius Universal Animation Library (CC0), bundled as public/models/character.glb. */
const MODEL_URL = './models/character.glb';
/** The model is 1.83 m tall and one world unit is four metres. */
const MODEL_SCALE = 0.25;
export const CHARACTER_RADIUS = 0.1;

const JOG_SPEED = 1.4;
const SPRINT_SPEED = 2.4;
const CROUCH_SPEED = 0.4;
const JUMP_SPEED = 1.6;
const GRAVITY = 4.2;
const ACCELERATION = 7;
const TURN_RATE = 12;
const LAND_TIME = 0.3;
const BLEND_RATE = 10;

const SKIN = 0xd9a37c;
const JACKET = 0xc9452c;
const PANTS = 0x26303d;
const SHOES = 0xf0f0f0;

const CLIPS = {
  idle: 'Idle_Loop',
  walk: 'Walk_Loop',
  jog: 'Jog_Fwd_Loop',
  sprint: 'Sprint_Loop',
  crouchIdle: 'Crouch_Idle_Loop',
  crouchWalk: 'Crouch_Fwd_Loop',
  jumpStart: 'Jump_Start',
  jumpLoop: 'Jump_Loop',
  jumpLand: 'Jump_Land',
} as const;

type ClipName = keyof typeof CLIPS;

export interface CharacterInput {
  forward: number;
  strafe: number;
  sprint: boolean;
  crouch: boolean;
  jump: boolean;
  /** Heading the camera looks along, so movement is relative to the view. */
  viewYaw: number;
}

/** A third-person walker with blended idle, walk, jog, sprint, crouch and jump motion. */
export class Character {
  readonly object = new THREE.Group();

  private readonly loader = new GLTFLoader();
  private readonly material = new THREE.MeshLambertMaterial({
    vertexColors: true,
  });
  private readonly actions = new Map<ClipName, THREE.AnimationAction>();
  private readonly weights = new Map<ClipName, number>();
  private mixer: THREE.AnimationMixer | null = null;
  private loading: Promise<void> | null = null;
  private heading = 0;
  private speed = 0;
  private directionX = 0;
  private directionZ = 1;
  private vertical = 0;
  private lift = 0;
  private grounded = true;
  private landTimer = 0;

  load(): Promise<void> {
    this.loading ??= this.loader.loadAsync(MODEL_URL).then((gltf) => {
      this.adopt(gltf.scene, gltf.animations);
    });
    return this.loading;
  }

  place(x: number, z: number, heading: number): void {
    this.object.position.set(x, 0, z);
    this.heading = heading;
    this.object.rotation.y = heading;
    this.speed = 0;
    this.vertical = 0;
    this.lift = 0;
    this.grounded = true;
  }

  update(delta: number, input: CharacterInput, collision: CollisionGrid): void {
    const moving = input.forward !== 0 || input.strafe !== 0;
    if (moving) {
      const sin = Math.sin(input.viewYaw);
      const cos = Math.cos(input.viewYaw);
      const x = sin * input.forward - cos * input.strafe;
      const z = cos * input.forward + sin * input.strafe;
      const length = Math.hypot(x, z) || 1;
      this.directionX = x / length;
      this.directionZ = z / length;
      const target = input.crouch ? CROUCH_SPEED : input.sprint ? SPRINT_SPEED : JOG_SPEED;
      this.speed += (target - this.speed) * Math.min(1, ACCELERATION * delta);
      this.turnToward(Math.atan2(this.directionX, this.directionZ), delta);
    } else {
      this.speed += (0 - this.speed) * Math.min(1, ACCELERATION * 1.5 * delta);
      if (this.speed < 0.01) this.speed = 0;
    }

    const position = this.object.position;
    if (this.speed > 0) {
      const step = this.speed * delta;
      const resolved = collision.resolve(
        position.x + this.directionX * step,
        position.z + this.directionZ * step,
        CHARACTER_RADIUS,
      );
      position.x = resolved.x;
      position.z = resolved.z;
    }

    if (input.jump && this.grounded && !input.crouch) {
      this.vertical = JUMP_SPEED;
      this.grounded = false;
      this.actions.get('jumpStart')?.reset();
    }
    if (!this.grounded) {
      this.vertical -= GRAVITY * delta;
      this.lift += this.vertical * delta;
      if (this.lift <= 0) {
        this.lift = 0;
        this.vertical = 0;
        this.grounded = true;
        this.landTimer = LAND_TIME;
        this.actions.get('jumpLand')?.reset();
      }
    }
    position.y = this.lift;
    this.object.rotation.y = this.heading;

    this.blend(delta, input.crouch);
    this.mixer?.update(delta);
  }

  dispose(): void {
    this.mixer?.stopAllAction();
    this.object.traverse((child) => {
      if (child instanceof THREE.Mesh) child.geometry.dispose();
    });
    this.material.dispose();
    this.object.removeFromParent();
  }

  private adopt(model: THREE.Object3D, animations: THREE.AnimationClip[]): void {
    model.scale.setScalar(MODEL_SCALE);
    model.traverse((child) => {
      if (!(child instanceof THREE.SkinnedMesh)) return;
      child.castShadow = true;
      child.frustumCulled = false;
      dress(child);
      child.material = this.material;
    });
    this.object.add(model);

    this.mixer = new THREE.AnimationMixer(model);
    for (const name of Object.keys(CLIPS) as ClipName[]) {
      const clip = animations.find((candidate) => candidate.name === CLIPS[name]);
      if (!clip) continue;
      const action = this.mixer.clipAction(clip);
      action.enabled = true;
      action.setEffectiveWeight(0);
      action.play();
      this.actions.set(name, action);
      this.weights.set(name, 0);
    }
    for (const name of ['jumpStart', 'jumpLand'] as ClipName[]) {
      const action = this.actions.get(name);
      if (!action) continue;
      action.setLoop(THREE.LoopOnce, 1);
      action.clampWhenFinished = true;
    }
  }

  private blend(delta: number, crouching: boolean): void {
    const toWalk = smoothstep(0.05, 0.45, this.speed);
    const toJog = smoothstep(0.6, 1.1, this.speed);
    const toSprint = smoothstep(1.7, 2.2, this.speed);
    const targets = new Map<ClipName, number>();
    if (crouching) {
      targets.set('crouchIdle', 1 - toWalk);
      targets.set('crouchWalk', toWalk);
    } else {
      targets.set('idle', 1 - toWalk);
      targets.set('walk', toWalk * (1 - toJog));
      targets.set('jog', toJog * (1 - toSprint));
      targets.set('sprint', toSprint);
    }
    const start = this.actions.get('jumpStart');
    const starting = start !== undefined && start.time < start.getClip().duration;
    targets.set('jumpStart', !this.grounded && starting ? 1 : 0);
    targets.set('jumpLoop', !this.grounded && !starting ? 1 : 0);
    targets.set('jumpLand', this.grounded && this.landTimer > 0 ? 1 : 0);
    if (this.landTimer > 0) this.landTimer -= delta;

    let total = 0;
    const next = new Map<ClipName, number>();
    for (const name of this.actions.keys()) {
      const current = this.weights.get(name) ?? 0;
      const value =
        current + ((targets.get(name) ?? 0) - current) * Math.min(1, BLEND_RATE * delta);
      next.set(name, value);
      total += value;
    }
    for (const [name, action] of this.actions) {
      const weight = total > 1e-6 ? (next.get(name) ?? 0) / total : 0;
      this.weights.set(name, weight);
      action.setEffectiveWeight(weight);
    }
  }

  private turnToward(target: number, delta: number): void {
    const difference = Math.atan2(Math.sin(target - this.heading), Math.cos(target - this.heading));
    this.heading += difference * Math.min(1, TURN_RATE * delta);
  }
}

/**
 * The bundled model is a bare mannequin, so each vertex takes the colour of the
 * body part its strongest bone drives: skin, jacket, trousers or shoes.
 */
function dress(mesh: THREE.SkinnedMesh): void {
  const geometry = mesh.geometry;
  const skinIndex = geometry.getAttribute('skinIndex');
  const skinWeight = geometry.getAttribute('skinWeight');
  if (!skinIndex || !skinWeight) return;

  const colors = new Float32Array(skinIndex.count * 3);
  const color = new THREE.Color();
  for (let vertex = 0; vertex < skinIndex.count; vertex += 1) {
    let bone = 0;
    let strongest = -1;
    for (let slot = 0; slot < 4; slot += 1) {
      const weight = skinWeight.getComponent(vertex, slot);
      if (weight > strongest) {
        strongest = weight;
        bone = skinIndex.getComponent(vertex, slot);
      }
    }
    color.setHex(partColor(mesh.skeleton.bones[bone]?.name ?? ''));
    colors[vertex * 3] = color.r;
    colors[vertex * 3 + 1] = color.g;
    colors[vertex * 3 + 2] = color.b;
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}

function partColor(bone: string): number {
  const name = bone.toLowerCase();
  if (name.startsWith('head') || name.startsWith('neck')) return SKIN;
  if (name.startsWith('hand') || /^(index|middle|ring|pinky|thumb)/.test(name)) return SKIN;
  if (name.startsWith('foot') || name.startsWith('ball')) return SHOES;
  if (name.startsWith('thigh') || name.startsWith('calf') || name.startsWith('pelvis'))
    return PANTS;
  return JACKET;
}

function smoothstep(edge0: number, edge1: number, value: number): number {
  const t = Math.max(0, Math.min(1, (value - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}
