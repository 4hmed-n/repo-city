import * as THREE from 'three';
import { CURB_HEIGHT, type Rect, type StreetMap } from '../core/streetMap';
import { noiseTexture } from './textures';

export interface Ground {
  group: THREE.Group;
  dispose(): void;
}

type Vec3 = readonly [number, number, number];
type Vec2 = readonly [number, number];

interface QuadBuffer {
  positions: number[];
  normals: number[];
  uvs: number[];
  indices: number[];
}

const UV_SCALE = 1.6;
const MARKING_Y = 0.012;
const DASH_LENGTH = 0.5;
const DASH_GAP = 0.5;
const DASH_WIDTH = 0.07;
const STRIPE_PITCH = 0.26;

/** Raised sidewalk blocks, parks and painted road markings for one city. */
export function buildGround(map: StreetMap): Ground {
  const group = new THREE.Group();
  const owned: Array<{ dispose(): void }> = [];
  const keep = <T extends { dispose(): void }>(item: T): T => {
    owned.push(item);
    return item;
  };

  const blockBuffer = newQuadBuffer();
  for (const block of map.blocks) addSlab(blockBuffer, block, CURB_HEIGHT);
  const blocks = new THREE.Mesh(
    keep(toGeometry(blockBuffer)),
    keep(
      new THREE.MeshLambertMaterial({
        map: keep(noiseTexture(0x9b9ea4, 7, 23, 32)),
      }),
    ),
  );
  blocks.receiveShadow = true;
  blocks.castShadow = true;
  group.add(blocks);

  if (map.parks.length > 0) {
    const parkBuffer = newQuadBuffer();
    for (const park of map.parks) addSlab(parkBuffer, park, CURB_HEIGHT);
    const parks = new THREE.Mesh(
      keep(toGeometry(parkBuffer)),
      keep(new THREE.MeshLambertMaterial({ map: keep(noiseTexture(0x3d6b35, 16, 37)) })),
    );
    parks.receiveShadow = true;
    group.add(parks);
  }

  if (map.plazas.length > 0) {
    const plazaBuffer = newQuadBuffer();
    for (const plaza of map.plazas) addSlab(plazaBuffer, plaza, CURB_HEIGHT);
    const plazas = new THREE.Mesh(
      keep(toGeometry(plazaBuffer)),
      keep(new THREE.MeshLambertMaterial({ map: keep(noiseTexture(0x8a8f96, 9, 51, 16)) })),
    );
    plazas.receiveShadow = true;
    group.add(plazas);
  }

  const matrices = markingMatrices(map);
  if (matrices.length > 0) {
    const markings = new THREE.InstancedMesh(
      keep(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)),
      keep(
        new THREE.MeshLambertMaterial({
          color: 0xe4e4da,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
        }),
      ),
      matrices.length,
    );
    matrices.forEach((matrix, index) => markings.setMatrixAt(index, matrix));
    markings.instanceMatrix.needsUpdate = true;
    markings.computeBoundingSphere();
    markings.receiveShadow = true;
    group.add(markings);
  }

  return {
    group,
    dispose: () => {
      for (const item of owned) item.dispose();
      group.removeFromParent();
    },
  };
}

function markingMatrices(map: StreetMap): THREE.Matrix4[] {
  const matrices: THREE.Matrix4[] = [];
  const matrix = new THREE.Matrix4();
  const push = (x: number, z: number, sizeX: number, sizeZ: number): void => {
    matrices.push(matrix.makeScale(sizeX, 1, sizeZ).setPosition(x, MARKING_Y, z).clone());
  };

  const period = DASH_LENGTH + DASH_GAP;
  for (const line of map.centerLines) {
    const count = Math.floor((line.length + DASH_GAP) / period);
    if (count < 1) continue;
    const total = count * DASH_LENGTH + (count - 1) * DASH_GAP;
    const start = -total / 2 + DASH_LENGTH / 2;
    for (let index = 0; index < count; index += 1) {
      const offset = start + index * period;
      if (line.axis === 'x') push(line.x + offset, line.z, DASH_LENGTH, DASH_WIDTH);
      else push(line.x, line.z + offset, DASH_WIDTH, DASH_LENGTH);
    }
  }

  for (const crosswalk of map.crosswalks) {
    const across = crosswalk.axis === 'z' ? crosswalk.width : crosswalk.depth;
    const count = Math.max(1, Math.floor(across / STRIPE_PITCH));
    const pitch = across / count;
    for (let index = 0; index < count; index += 1) {
      const offset = -across / 2 + (index + 0.5) * pitch;
      if (crosswalk.axis === 'z') {
        push(crosswalk.x + offset, crosswalk.z, pitch * 0.5, crosswalk.depth);
      } else {
        push(crosswalk.x, crosswalk.z + offset, crosswalk.width, pitch * 0.5);
      }
    }
  }

  return matrices;
}

function newQuadBuffer(): QuadBuffer {
  return { positions: [], normals: [], uvs: [], indices: [] };
}

function addFace(
  buffer: QuadBuffer,
  a: Vec3,
  b: Vec3,
  c: Vec3,
  d: Vec3,
  normal: Vec3,
  ua: Vec2,
  ub: Vec2,
  uc: Vec2,
  ud: Vec2,
): void {
  const base = buffer.positions.length / 3;
  buffer.positions.push(...a, ...b, ...c, ...d);
  for (let index = 0; index < 4; index += 1) buffer.normals.push(...normal);
  buffer.uvs.push(...ua, ...ub, ...uc, ...ud);
  buffer.indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
}

/** A raised rectangle with world-scaled UVs, so paving tiles evenly on every block. */
function addSlab(buffer: QuadBuffer, rect: Rect, height: number): void {
  const x0 = rect.x - rect.width / 2;
  const x1 = rect.x + rect.width / 2;
  const z0 = rect.z - rect.depth / 2;
  const z1 = rect.z + rect.depth / 2;
  const s = UV_SCALE;
  const top = height / s;
  addFace(
    buffer,
    [x0, height, z0],
    [x0, height, z1],
    [x1, height, z1],
    [x1, height, z0],
    [0, 1, 0],
    [x0 / s, z0 / s],
    [x0 / s, z1 / s],
    [x1 / s, z1 / s],
    [x1 / s, z0 / s],
  );
  addFace(
    buffer,
    [x0, 0, z1],
    [x1, 0, z1],
    [x1, height, z1],
    [x0, height, z1],
    [0, 0, 1],
    [x0 / s, 0],
    [x1 / s, 0],
    [x1 / s, top],
    [x0 / s, top],
  );
  addFace(
    buffer,
    [x1, 0, z0],
    [x0, 0, z0],
    [x0, height, z0],
    [x1, height, z0],
    [0, 0, -1],
    [x1 / s, 0],
    [x0 / s, 0],
    [x0 / s, top],
    [x1 / s, top],
  );
  addFace(
    buffer,
    [x1, 0, z1],
    [x1, 0, z0],
    [x1, height, z0],
    [x1, height, z1],
    [1, 0, 0],
    [z1 / s, 0],
    [z0 / s, 0],
    [z0 / s, top],
    [z1 / s, top],
  );
  addFace(
    buffer,
    [x0, 0, z0],
    [x0, 0, z1],
    [x0, height, z1],
    [x0, height, z0],
    [-1, 0, 0],
    [z0 / s, 0],
    [z1 / s, 0],
    [z1 / s, top],
    [z0 / s, top],
  );
}

function toGeometry(buffer: QuadBuffer): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(buffer.positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(buffer.normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(buffer.uvs, 2));
  geometry.setIndex(buffer.indices);
  return geometry;
}
