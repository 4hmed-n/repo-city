import * as THREE from 'three';
import { skyTexture } from './art';

export type TimeOfDay = 'day' | 'night';

export interface ShadowDirection {
  x: number;
  z: number;
  /** Shadow length per unit of building height. */
  reach: number;
}

interface Preset {
  elevation: number;
  azimuth: number;
  lightColor: number;
  lightIntensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  fogColor: number;
  fogNear: number;
  fogFar: number;
  exposure: number;
}

const DAY: Preset = {
  elevation: 38,
  azimuth: 140,
  lightColor: 0xfff4e0,
  lightIntensity: 1.8,
  hemiSky: 0xdbe9ff,
  hemiGround: 0x8a8478,
  hemiIntensity: 2.6,
  fogColor: 0xc4d3e2,
  fogNear: 140,
  fogFar: 900,
  exposure: 0.92,
};

const NIGHT: Preset = {
  elevation: 55,
  azimuth: 310,
  lightColor: 0x9db8ff,
  lightIntensity: 3.0, // Much brighter moonlight
  hemiSky: 0x6a7faa, // Much brighter night sky
  hemiGround: 0x4a4e55, // Much brighter ground reflection
  hemiIntensity: 4.0, // Much brighter ambient
  fogColor: 0x353d4e, // Lighter fog
  fogNear: 100,
  fogFar: 700,
  exposure: 2.2, // Much brighter exposure
};

const LIGHT_DISTANCE = 200;

/**
 * Light, fog and sky for both times of day. The sky is a pre-rendered image
 * and there is no shadow pass, so nothing here costs more than a background
 * draw and two lights per pixel.
 */
export class Environment {
  private readonly light = new THREE.DirectionalLight(0xffffff, 1);
  private readonly hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1);
  private readonly backgrounds = new Map<TimeOfDay, THREE.Texture>();
  private time: TimeOfDay = 'day';
  private preset: Preset = DAY;

  constructor(
    private readonly scene: THREE.Scene,
    private readonly renderer: THREE.WebGLRenderer,
  ) {
    scene.add(this.light, this.light.target, this.hemi);
    scene.fog = new THREE.Fog(DAY.fogColor, DAY.fogNear, DAY.fogFar);
    this.setTime('day');
  }

  get isNight(): boolean {
    return this.time === 'night';
  }

  /** Where a shadow falls and how long it is, for the baked ground shadows. */
  get shadow(): ShadowDirection {
    const direction = toLight(this.preset);
    const horizontal = Math.hypot(direction.x, direction.z) || 1;
    return {
      x: -direction.x / horizontal,
      z: -direction.z / horizontal,
      reach: 1 / Math.tan(THREE.MathUtils.degToRad(this.preset.elevation)),
    };
  }

  setTime(time: TimeOfDay): void {
    this.time = time;
    const preset = time === 'day' ? DAY : NIGHT;
    this.preset = preset;

    const direction = toLight(preset);
    this.light.color.setHex(preset.lightColor);
    this.light.intensity = preset.lightIntensity;
    this.light.position.copy(direction).multiplyScalar(LIGHT_DISTANCE);
    this.light.target.position.set(0, 0, 0);

    this.hemi.color.setHex(preset.hemiSky);
    this.hemi.groundColor.setHex(preset.hemiGround);
    this.hemi.intensity = preset.hemiIntensity;

    const fog = this.scene.fog;
    if (fog instanceof THREE.Fog) {
      fog.color.setHex(preset.fogColor);
      fog.near = preset.fogNear;
      fog.far = preset.fogFar;
    }
    this.renderer.toneMappingExposure = preset.exposure;

    let background = this.backgrounds.get(time);
    if (!background) {
      const u = Math.atan2(direction.z, direction.x) / (Math.PI * 2) + 0.5;
      const v = Math.asin(direction.y) / Math.PI + 0.5;
      background = skyTexture(time === 'night', u, v);
      this.backgrounds.set(time, background);
    }
    this.scene.background = background;
  }

  dispose(): void {
    for (const background of this.backgrounds.values()) background.dispose();
    this.backgrounds.clear();
    this.scene.background = null;
    this.scene.remove(this.light, this.light.target, this.hemi);
  }
}

function toLight(preset: Preset): THREE.Vector3 {
  const phi = THREE.MathUtils.degToRad(90 - preset.elevation);
  const theta = THREE.MathUtils.degToRad(preset.azimuth);
  return new THREE.Vector3().setFromSphericalCoords(1, phi, theta);
}
