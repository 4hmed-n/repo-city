import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { CityLayout, Result } from '../types';
import { buildWorldMap, isOnLand, type WorldMap } from '../core/worldMap';
import { CameraFlight } from './cameraFlight';
import { createBuildingMaterials, type BuildingMaterials } from './buildingMaterials';
import { CityMesh } from './city';
import { CollisionGrid } from './collision';
import { Environment, type TimeOfDay } from './environment';
import { buildObstacles } from './obstacles';
import { pickBuilding } from './picking';
import { buildWorld, type World } from './world';

export interface CityInput {
  name: string;
  layout: CityLayout;
  colors: number[];
}

export interface PickResult {
  city: number;
  building: number;
}

export interface SpawnPoint {
  x: number;
  z: number;
  axis: 'x' | 'z';
}

export interface CitySceneOptions {
  debug: boolean;
}

export type Updater = (delta: number, elapsed: number) => void;

export type ViewMode = 'orbit' | 'street' | 'character';

const CITY_GAP = 25;
const VIEW_DIRECTION = new THREE.Vector3(0.45, 0.62, 0.75).normalize();

/** Renderer, camera, orbit controls and the frame loop. */
export class CityScene {
  readonly camera = new THREE.PerspectiveCamera(52, 1, 0.1, 2600);
  readonly controls: OrbitControls;
  /** Extra objects such as the character; kept apart from the per-city meshes. */
  readonly extras = new THREE.Group();
  collision = new CollisionGrid([]);
  onFps: ((fps: number) => void) | null = null;
  /** Set to false to pin the render resolution, for example when capturing screenshots. */
  adaptive = true;

  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly environment: Environment;
  private readonly materials: BuildingMaterials = createBuildingMaterials();
  private readonly world = new THREE.Group();
  private readonly clock = new THREE.Timer();
  private readonly updaters = new Set<Updater>();
  private readonly resizeObserver: ResizeObserver;
  private readonly flight: CameraFlight;
  private cities: CityMesh[] = [];
  private worldMap: WorldMap = buildWorldMap([]);
  private scenery: World | null = null;
  private frame = 0;
  private fpsTime = 0;
  private fpsFrames = 0;
  private readonly maxPixelRatio = Math.min(window.devicePixelRatio, 2);
  private pixelRatio = this.maxPixelRatio;
  private frameMs = 1000 / 60;
  private sinceAdjust = 0;
  private sinceRaise = 0;
  private framesSinceAdjust = 0;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly options: CitySceneOptions,
  ) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.toneMapping = THREE.NeutralToneMapping;

    this.scene.add(this.world, this.extras);
    this.environment = new Environment(this.scene, this.renderer);

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.03;
    this.controls.minDistance = 1;
    this.controls.maxDistance = 900;
    this.camera.position.set(30, 26, 44);
    this.flight = new CameraFlight(this.camera, this.controls);

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(canvas);
    document.addEventListener('visibilitychange', this.onVisibility);
    this.resize();
  }

  setCities(inputs: CityInput[]): void {
    for (const city of this.cities) city.dispose();
    this.cities = [];

    const widths = inputs.map((input) => input.layout.width);
    const total = widths.reduce((sum, width) => sum + width, 0) + CITY_GAP * (inputs.length - 1);
    let cursor = -total / 2;
    inputs.forEach((input, index) => {
      const offsetX = cursor + widths[index] / 2;
      cursor += widths[index] + CITY_GAP;
      const city = new CityMesh(
        input.name,
        input.layout,
        input.colors,
        offsetX,
        this.materials,
        this.environment.shadow,
      );
      city.setNight(this.environment.isNight);
      this.cities.push(city);
      this.world.add(city.group);
    });

    this.collision = new CollisionGrid(buildObstacles(this.cities));
    this.scenery?.dispose();
    this.worldMap = buildWorldMap(
      this.cities.map((city) => ({
        x: city.map.asphalt.x + city.offsetX,
        z: city.map.asphalt.z,
        width: city.map.asphalt.width,
        depth: city.map.asphalt.depth,
      })),
    );
    this.scenery = buildWorld(this.worldMap);
    this.scene.add(this.scenery.group);
    this.frameAll(false);
  }

  setColors(colors: number[][]): void {
    this.cities.forEach((city, index) => city.setColors(colors[index] ?? []));
  }

  getCities(): CityMesh[] {
    return this.cities;
  }

  setTime(time: TimeOfDay): void {
    this.environment.setTime(time);
    this.materials.setNight(this.environment.isNight);
    for (const city of this.cities) city.setNight(this.environment.isNight);
  }

  setOrbitEnabled(enabled: boolean): void {
    this.controls.enabled = enabled;
    this.flight.cancel();
  }

  /** Hands the camera back to the orbit controls, looking at the given point. */
  resumeOrbit(target: THREE.Vector3): void {
    this.controls.target.copy(target);
    this.controls.enabled = true;
    this.controls.update();
  }

  frameAll(animate = true): void {
    const box = this.worldBox();
    if (box.isEmpty()) {
      this.flight.move(new THREE.Vector3(30, 26, 44), new THREE.Vector3(0, 0, 0), animate);
      return;
    }
    const center = box.getCenter(new THREE.Vector3());
    const sphere = box.getBoundingSphere(new THREE.Sphere());
    const vertical = THREE.MathUtils.degToRad(this.camera.fov);
    const horizontal = 2 * Math.atan(Math.tan(vertical / 2) * this.camera.aspect);
    const distance = sphere.radius / Math.sin(Math.min(vertical, horizontal) / 2);
    this.flight.move(center.clone().addScaledVector(VIEW_DIRECTION, distance), center, animate);
  }

  focus(cityIndex: number, buildingIndex: number): void {
    const city = this.cities[cityIndex];
    const building = city?.layout.buildings[buildingIndex];
    if (!city || !building) return;
    const target = new THREE.Vector3(building.x + city.offsetX, building.height / 2, building.z);
    const direction = this.camera.position.clone().sub(this.controls.target);
    if (direction.lengthSq() < 1e-6) direction.copy(VIEW_DIRECTION);
    direction.normalize();
    if (direction.y < 0.25) {
      direction.y = 0.25;
      direction.normalize();
    }
    const distance = Math.max(4, building.height * 2.4 + 2);
    this.flight.move(target.clone().addScaledVector(direction, distance), target, true);
  }

  /** Raycasts the building under a client point. Call at most once per frame. */
  pick(clientX: number, clientY: number): PickResult | null {
    return pickBuilding(this.cities, this.camera, this.canvas, clientX, clientY);
  }

  /** A point on a road near the origin, used to drop the walker into the city. */
  spawnPoint(): SpawnPoint {
    let best: SpawnPoint = { x: 0, z: 0, axis: 'z' };
    let bestDistance = Infinity;
    for (const city of this.cities) {
      for (const line of city.map.centerLines) {
        const x = line.x + city.offsetX;
        const distance = x * x + line.z * line.z;
        if (distance < bestDistance) {
          bestDistance = distance;
          best = { x, z: line.z, axis: line.axis };
        }
      }
    }
    return best;
  }

  /** True on an island or a bridge, false over water. */
  isWalkable(x: number, z: number): boolean {
    return isOnLand(this.worldMap, x, z);
  }

  /** The area the cities cover, so walkers can be kept near them. */
  bounds(): THREE.Box3 {
    const box = this.worldBox();
    return box.isEmpty()
      ? new THREE.Box3(new THREE.Vector3(-50, 0, -50), new THREE.Vector3(50, 1, 50))
      : box;
  }

  onFrame(updater: Updater): () => void {
    this.updaters.add(updater);
    return () => this.updaters.delete(updater);
  }

  start(): void {
    if (this.frame !== 0) return;
    this.frame = requestAnimationFrame(this.loop);
  }

  stop(): void {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
  }

  dispose(): void {
    this.stop();
    this.resizeObserver.disconnect();
    document.removeEventListener('visibilitychange', this.onVisibility);
    for (const city of this.cities) city.dispose();
    this.cities = [];
    this.controls.dispose();
    this.environment.dispose();
    this.materials.dispose();
    this.scenery?.dispose();
    this.renderer.dispose();
  }

  private readonly loop = (): void => {
    this.frame = requestAnimationFrame(this.loop);
    this.clock.update();
    const elapsed = this.clock.getDelta();
    const delta = Math.min(elapsed, 0.1);
    for (const updater of this.updaters) updater(delta, this.clock.getElapsed());
    if (this.flight.active) this.flight.step();
    else if (this.controls.enabled) this.controls.update();

    // Advance per-city animation, aiming the lamp lights at what the view looks at
    const focus = this.controls.enabled ? this.controls.target : this.camera.position;
    for (const city of this.cities) {
      city.update(delta, focus.x, focus.z);
    }

    this.renderer.render(this.scene, this.camera);
    this.adaptQuality(elapsed);
    if (this.options.debug) this.trackFps(elapsed);
  };

  /**
   * Trades resolution for frame rate: when a frame takes too long the render
   * scale drops, and it climbs back after ten steady seconds.
   */
  private adaptQuality(delta: number): void {
    if (!this.adaptive) return;
    this.frameMs = this.frameMs * 0.9 + Math.min(delta, 1) * 100;
    this.sinceAdjust += delta;
    this.sinceRaise += delta;
    this.framesSinceAdjust += 1;
    // Resizing the canvas is not free, so wait for several frames, not just time.
    if (this.sinceAdjust < 1.5 || this.framesSinceAdjust < 4) return;
    this.sinceAdjust = 0;
    this.framesSinceAdjust = 0;

    const budget = 1000 / 60;
    let next = this.pixelRatio;
    if (this.frameMs > budget * 1.2) {
      next = Math.max(0.6, this.pixelRatio * 0.85);
      this.sinceRaise = 0;
    } else if (this.sinceRaise > 10 && this.frameMs < budget * 1.05) {
      next = Math.min(this.maxPixelRatio, this.pixelRatio * 1.1);
      this.sinceRaise = 0;
    }
    if (Math.abs(next - this.pixelRatio) < 0.02) return;
    this.pixelRatio = next;
    this.renderer.setPixelRatio(next);
    this.resize();
  }

  /** A hidden tab stops drawing, so its long gap must not count as a slow frame. */
  private readonly onVisibility = (): void => {
    if (document.hidden) return;
    this.frameMs = 1000 / 60;
    this.sinceAdjust = 0;
    this.sinceRaise = 0;
    this.framesSinceAdjust = 0;
  };

  private readonly resize = (): void => {
    const width = Math.max(1, this.canvas.clientWidth);
    const height = Math.max(1, this.canvas.clientHeight);
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  };

  private worldBox(): THREE.Box3 {
    const box = new THREE.Box3();
    for (const city of this.cities) {
      const asphalt = city.map.asphalt;
      box.expandByPoint(
        new THREE.Vector3(
          asphalt.x + city.offsetX - asphalt.width / 2,
          0,
          asphalt.z - asphalt.depth / 2,
        ),
      );
      box.expandByPoint(
        new THREE.Vector3(
          asphalt.x + city.offsetX + asphalt.width / 2,
          city.maxHeight,
          asphalt.z + asphalt.depth / 2,
        ),
      );
    }
    return box;
  }

  private trackFps(delta: number): void {
    this.fpsTime += delta;
    this.fpsFrames += 1;
    if (this.fpsTime < 0.5) return;
    this.onFps?.(this.fpsFrames / this.fpsTime);
    this.fpsTime = 0;
    this.fpsFrames = 0;
  }
}

/** WebGL can be missing or blocked; the caller shows a message instead of a blank page. */
export function createCityScene(
  canvas: HTMLCanvasElement,
  options: CitySceneOptions,
): Result<CityScene, 'webgl'> {
  try {
    return { ok: true, value: new CityScene(canvas, options) };
  } catch {
    return { ok: false, error: 'webgl' };
  }
}
