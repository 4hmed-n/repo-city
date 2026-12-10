import * as THREE from 'three';
import { CURB_HEIGHT, type Rect } from '../core/streetMap';
import { type StreetProps } from '../core/streetProps';
import type { Building } from '../types';
import { treeTexture } from './art';
import { createWaterMaterial } from './waterShader';

export interface Props {
  group: THREE.Group;
  setNight(night: boolean): void;
  setWind(time: number): void;
  /** Moves the pool of street-lamp lights to the lamps nearest this point. */
  setFocus(x: number, z: number): void;
  dispose(): void;
}

export interface ShadowDirection {
  x: number;
  z: number;
  reach: number;
}

const TREE_VARIANTS = 2;
const TREE_WIDTH = 0.95;
const TREE_HEIGHT = 1.4;
const SHADOW_LIMIT = 5;
const SHADOW_OPACITY = 0.35;
const SHADOW_TEXELS = 1024;
const SHADOW_Y = 0.05;

export function buildProps(
  props: StreetProps,
  buildings: Building[],
  footprint: number,
  shadow: ShadowDirection,
  bounds: Rect,
  parks: Rect[],
): Props {
  const group = new THREE.Group();
  const owned: Array<{ dispose(): void }> = [];
  const keep = <T extends { dispose(): void }>(item: T): T => {
    owned.push(item);
    return item;
  };
  const matrix = new THREE.Matrix4();
  const color = new THREE.Color();

  // Trees
  const treeGeometry = keep(treeShape(TREE_WIDTH, TREE_HEIGHT));
  const treeMaterials: THREE.MeshLambertMaterial[] = [];

  for (let variant = 0; variant < TREE_VARIANTS; variant += 1) {
    const subset = props.trees.filter((_, index) => index % TREE_VARIANTS === variant);
    const material = keep(
      new THREE.MeshLambertMaterial({
        map: keep(treeTexture(variant)),
        alphaTest: 0.4,
        side: THREE.DoubleSide,
      }),
    );
    treeMaterials.push(material);

    const trees = new THREE.InstancedMesh(treeGeometry, material, subset.length);
    subset.forEach((tree, instance) => {
      trees.setMatrixAt(
        instance,
        matrix.makeScale(tree.size, tree.size, tree.size).setPosition(tree.x, CURB_HEIGHT, tree.z),
      );
      trees.setColorAt(instance, color.setScalar(0.8 + (instance % 5) * 0.06));
    });
    group.add(trees);
  }

  // Street lamps. The fixtures are three instanced meshes, and the light itself
  // comes from a small pool that follows the camera: one light per lamp would
  // make every lit material loop over hundreds of lights and stops rendering.
  const LAMP_HEIGHT = 5.0;
  const LAMP_COLOR = 0xffeaa7;
  const LAMP_INTENSITY = 50;
  const LAMP_DISTANCE = 40;
  const LAMP_LIGHTS = 6;

  const lampCount = props.lamps.length;
  const poles = new THREE.InstancedMesh(
    keep(new THREE.CylinderGeometry(0.04, 0.06, LAMP_HEIGHT, 6)),
    keep(new THREE.MeshLambertMaterial({ color: 0x2a2a2a })),
    Math.max(1, lampCount),
  );
  const heads = new THREE.InstancedMesh(
    keep(new THREE.BoxGeometry(0.3, 0.15, 0.3)),
    keep(new THREE.MeshLambertMaterial({ color: 0x404040 })),
    Math.max(1, lampCount),
  );
  const bulbs = new THREE.InstancedMesh(
    keep(new THREE.SphereGeometry(0.1, 6, 4)),
    keep(new THREE.MeshBasicMaterial({ color: LAMP_COLOR })),
    Math.max(1, lampCount),
  );
  props.lamps.forEach((lamp, index) => {
    poles.setMatrixAt(index, matrix.makeTranslation(lamp.x, LAMP_HEIGHT / 2, lamp.z));
    heads.setMatrixAt(index, matrix.makeTranslation(lamp.x, LAMP_HEIGHT, lamp.z));
    bulbs.setMatrixAt(index, matrix.makeTranslation(lamp.x, LAMP_HEIGHT - 0.1, lamp.z));
  });
  for (const mesh of [poles, heads, bulbs]) {
    mesh.count = lampCount;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }
  bulbs.visible = false;
  if (lampCount > 0) group.add(poles, heads, bulbs);

  const lampLights: THREE.PointLight[] = [];
  for (let index = 0; index < LAMP_LIGHTS; index += 1) {
    const light = new THREE.PointLight(LAMP_COLOR, 0, LAMP_DISTANCE, 1);
    light.visible = false;
    group.add(light);
    lampLights.push(light);
  }

  let night = false;
  let focusX = Number.NaN;
  let focusZ = Number.NaN;

  const aimLamps = (x: number, z: number, force: boolean): void => {
    if (!force && Math.hypot(x - focusX, z - focusZ) < 1) return;
    focusX = x;
    focusZ = z;
    const nearest = props.lamps
      .map((lamp) => ({
        x: lamp.x,
        z: lamp.z,
        distance: (lamp.x - x) ** 2 + (lamp.z - z) ** 2,
      }))
      .sort((a, b) => a.distance - b.distance);
    lampLights.forEach((light, index) => {
      const lamp = nearest[index];
      light.visible = night && lamp !== undefined;
      if (lamp) light.position.set(lamp.x, LAMP_HEIGHT - 0.2, lamp.z);
    });
  };

  // Water planes for parks (ponds) - realistic water shader
  const waterGroup = new THREE.Group();
  const waterShader = createWaterMaterial();
  const waterMaterial = waterShader.material;
  keep(waterMaterial);
  for (const park of parks) {
    if (park.width < 3 || park.depth < 3) continue;
    const waterSize = Math.min(park.width, park.depth) * 0.3;
    const water = new THREE.Mesh(
      keep(new THREE.PlaneGeometry(waterSize, waterSize).rotateX(-Math.PI / 2)),
      waterMaterial,
    );
    water.position.set(park.x, 0.02, park.z);
    waterGroup.add(water);
  }
  if (waterGroup.children.length > 0) group.add(waterGroup);

  // Shadows
  const shadows = new THREE.Mesh(
    keep(new THREE.PlaneGeometry(bounds.width, bounds.depth).rotateX(-Math.PI / 2)),
    keep(
      new THREE.MeshBasicMaterial({
        map: keep(bakeShadows(buildings, footprint, shadow, bounds)),
        transparent: true,
        opacity: SHADOW_OPACITY,
        depthWrite: false,
      }),
    ),
  );
  shadows.position.set(bounds.x, SHADOW_Y, bounds.z);

  for (const mesh of group.children) {
    if (!(mesh instanceof THREE.InstancedMesh)) continue;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }
  group.add(shadows);

  return {
    group,
    setNight: (value) => {
      night = value;
      shadows.visible = !night;
      waterGroup.visible = !night; // Hide water at night for performance
      waterShader.setNight(night);
      bulbs.visible = night;
      for (const light of lampLights) light.intensity = night ? LAMP_INTENSITY : 0;
      aimLamps(focusX, focusZ, true);
    },
    setWind: (time) => {
      waterShader.setTime(time);
    },
    setFocus: (x, z) => aimLamps(x, z, false),
    dispose: () => {
      for (const item of owned) item.dispose();
      waterShader.dispose();
      group.removeFromParent();
    },
  };
}

function bakeShadows(
  buildings: Building[],
  footprint: number,
  shadow: ShadowDirection,
  bounds: Rect,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = SHADOW_TEXELS;
  canvas.height = SHADOW_TEXELS;
  const context = canvas.getContext('2d');
  if (context) {
    const scaleX = SHADOW_TEXELS / bounds.width;
    const scaleZ = SHADOW_TEXELS / bounds.depth;
    const left = bounds.x - bounds.width / 2;
    const top = bounds.z - bounds.depth / 2;
    const angle = Math.atan2(shadow.x, shadow.z);
    context.fillStyle = '#000000';
    for (const building of buildings) {
      const reach = Math.min(SHADOW_LIMIT, building.height * shadow.reach);
      const wide = footprint * 1.15 * scaleX;
      const long = (reach + footprint) * scaleZ;
      context.save();
      context.translate(
        (building.x + (shadow.x * reach) / 2 - left) * scaleX,
        (building.z + (shadow.z * reach) / 2 - top) * scaleZ,
      );
      context.rotate(-angle);
      context.fillRect(-wide / 2, -long / 2, wide, long);
      context.restore();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function treeShape(width: number, height: number): THREE.BufferGeometry {
  const half = width / 2;
  const cap = width * 0.45;
  const top = height * 0.62;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(
      [
        -half, 0, 0, half, 0, 0, half, height, 0, -half, height, 0,
        0, 0, -half, 0, 0, half, 0, height, half, 0, height, -half,
        -cap, top, -cap, -cap, top, cap, cap, top, cap, cap, top, -cap,
      ],
      3,
    ),
  );
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(12).fill([0, 1, 0]).flat(), 3));
  geometry.setAttribute(
    'uv',
    new THREE.Float32BufferAttribute(
      [0, 0.25, 1, 0.25, 1, 1, 0, 1, 0, 0.25, 1, 0.25, 1, 1, 0, 1, 0, 0, 0, 0.25, 0.5, 0.25, 0.5, 0],
      2,
    ),
  );
  geometry.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7, 8, 9, 10, 8, 10, 11]);
  return geometry;
}
