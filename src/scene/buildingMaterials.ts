import * as THREE from 'three';
import {
  FACADE_BAYS,
  FACADE_FLOORS,
  FACADE_STYLES,
  facadeLightsTexture,
  facadeTexture,
  roofTextureGravel,
  roofTextureGreen,
  roofTextureSolar,
  roofTextureHelipad,
  roofTextureMechanical,
} from './art';

const BAY_WIDTH = 0.42;
const FLOOR_HEIGHT = 0.78;
const NIGHT_WALL = 0x8a95a8; // Brighter night wall color
const NIGHT_ROOF = 0x565d6c;

/**
 * Tiles the facade image across a building: one bay per 0.42 units and one
 * floor per 0.78 units, taken from the instance scale. Nothing else is
 * computed per pixel, so a building costs one texture lookup.
 */
const VERTEX_UV = /* glsl */ `
#include <uv_vertex>
#ifdef USE_INSTANCING
  vec3 instanceScale = vec3(
    length(instanceMatrix[0].xyz),
    length(instanceMatrix[1].xyz),
    length(instanceMatrix[2].xyz)
  );
  float faceWidth = abs(normal.x) > 0.5 ? instanceScale.z : instanceScale.x;
  float bays = max(1.0, floor(faceWidth / ${BAY_WIDTH.toFixed(3)} + 0.5));
  float floors = max(1.0, floor(instanceScale.y / ${FLOOR_HEIGHT.toFixed(3)} + 0.5));
  vec2 facadeUv = uv * vec2(bays, floors) / vec2(${FACADE_BAYS.toFixed(1)}, ${FACADE_FLOORS.toFixed(1)});
  #ifdef USE_MAP
    vMapUv = facadeUv;
  #endif
  #ifdef USE_EMISSIVEMAP
    vEmissiveMapUv = facadeUv;
  #endif
#endif
`;

export interface BuildingMaterials {
  walls: THREE.MeshLambertMaterial[];
  roofs: THREE.MeshLambertMaterial[];
  setNight(night: boolean): void;
  dispose(): void;
}

/** One wall material per facade style plus the shared roof material. */
export function createBuildingMaterials(): BuildingMaterials {
  const owned: Array<{ dispose(): void }> = [];
  const keep = <T extends { dispose(): void }>(item: T): T => {
    owned.push(item);
    return item;
  };

  const walls = Array.from({ length: FACADE_STYLES }, (_, style) => {
    const material = new THREE.MeshLambertMaterial({
      map: keep(facadeTexture(style)),
      emissiveMap: keep(facadeLightsTexture(style)),
      emissive: 0xffffff,
      emissiveIntensity: 0,
      vertexColors: true,
    });
    material.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader.replace('#include <uv_vertex>', VERTEX_UV);
    };
    material.customProgramCacheKey = () => 'repo-city-wall';
    return keep(material);
  });

  // Create 5 different roof types
  const roofs = [
    keep(new THREE.MeshLambertMaterial({ map: keep(roofTextureGravel()) })),
    keep(new THREE.MeshLambertMaterial({ map: keep(roofTextureGreen()) })),
    keep(new THREE.MeshLambertMaterial({ map: keep(roofTextureSolar()) })),
    keep(new THREE.MeshLambertMaterial({ map: keep(roofTextureHelipad()) })),
    keep(new THREE.MeshLambertMaterial({ map: keep(roofTextureMechanical()) })),
  ];

  return {
    walls,
    roofs,
    setNight: (night) => {
      for (const material of walls) {
        material.color.setHex(night ? NIGHT_WALL : 0xffffff);
        material.emissiveIntensity = night ? 1.5 : 0; // Increased from 1.0 for brighter windows
      }
      for (const roof of roofs) {
        roof.color.setHex(night ? NIGHT_ROOF : 0xffffff);
      }
    },
    dispose: () => {
      for (const item of owned) item.dispose();
    },
  };
}

/** Four side faces of a unit box: x and z in [-0.5, 0.5], y in [0, 1]. */
export function wallGeometry(): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const faces: Array<{
    normal: [number, number, number];
    corners: Array<[number, number, number]>;
  }> = [
    {
      normal: [1, 0, 0],
      corners: [
        [0.5, 0, 0.5],
        [0.5, 0, -0.5],
        [0.5, 1, -0.5],
        [0.5, 1, 0.5],
      ],
    },
    {
      normal: [-1, 0, 0],
      corners: [
        [-0.5, 0, -0.5],
        [-0.5, 0, 0.5],
        [-0.5, 1, 0.5],
        [-0.5, 1, -0.5],
      ],
    },
    {
      normal: [0, 0, 1],
      corners: [
        [-0.5, 0, 0.5],
        [0.5, 0, 0.5],
        [0.5, 1, 0.5],
        [-0.5, 1, 0.5],
      ],
    },
    {
      normal: [0, 0, -1],
      corners: [
        [0.5, 0, -0.5],
        [-0.5, 0, -0.5],
        [-0.5, 1, -0.5],
        [0.5, 1, -0.5],
      ],
    },
  ];
  faces.forEach((face, index) => {
    const base = index * 4;
    for (const corner of face.corners) {
      positions.push(...corner);
      normals.push(...face.normal);
      // Baked AO: darken bottom vertices (y=0) and brighten top (y=1)
      const ao = 0.55 + corner[1] * 0.45;
      colors.push(ao, ao, ao);
    }
    uvs.push(0, 0, 1, 0, 1, 1, 0, 1);
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  });
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  return geometry;
}

/** The top face of the same unit box. */
export function roofGeometry(): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute([-0.5, 1, -0.5, -0.5, 1, 0.5, 0.5, 1, 0.5, 0.5, 1, -0.5], 3),
  );
  geometry.setAttribute(
    'normal',
    new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3),
  );
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 0, 1, 1, 1, 1, 0], 2));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  return geometry;
}
