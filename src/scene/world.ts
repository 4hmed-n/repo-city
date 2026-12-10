import * as THREE from 'three';
import { CURB_HEIGHT, ROAD_WIDTH, SIDEWALK_WIDTH } from '../core/streetMap';
import { BRIDGE_DEPTH, type Bridge, type WorldMap } from '../core/worldMap';
import { asphaltTexture, noiseTexture } from './textures';

export interface World {
  group: THREE.Group;
  dispose(): void;
}

const WATER_SIZE = 6000;
const WATER_LEVEL = -0.6;
const ISLAND_HEIGHT = 0.8;
const DECK_THICKNESS = 0.3;
const RAILING_HEIGHT = 0.26;
const RAILING_THICKNESS = 0.05;
const PILLAR_WIDTH = 0.5;
const DASH_LENGTH = 0.5;
const DASH_GAP = 0.5;

/** The lake, the islands under each city and the bridges between them. */
export function buildWorld(map: WorldMap): World {
  const group = new THREE.Group();
  const owned: Array<{ dispose(): void }> = [];
  const keep = <T extends { dispose(): void }>(item: T): T => {
    owned.push(item);
    return item;
  };

  const waterMap = keep(noiseTexture(0x2f7fa6, 12, 51));
  waterMap.repeat.set(WATER_SIZE / 6, WATER_SIZE / 6);
  const water = new THREE.Mesh(
    keep(new THREE.PlaneGeometry(WATER_SIZE, WATER_SIZE).rotateX(-Math.PI / 2)),
    keep(new THREE.MeshLambertMaterial({ map: waterMap })),
  );
  water.position.set(map.water.x, WATER_LEVEL, map.water.z);
  water.receiveShadow = true;
  group.add(water);

  const stone = keep(new THREE.MeshLambertMaterial({ map: keep(noiseTexture(0x8d8f93, 10, 61)) }));
  const paving = keep(
    new THREE.MeshLambertMaterial({
      map: keep(noiseTexture(0x9b9ea4, 7, 23, 32)),
    }),
  );
  const paint = keep(new THREE.MeshLambertMaterial({ color: 0xe4e4da }));

  for (const island of map.islands) {
    const top = keep(
      new THREE.MeshLambertMaterial({
        map: keep(asphaltTexture(island.width, island.depth)),
      }),
    );
    const mesh = new THREE.Mesh(
      keep(new THREE.BoxGeometry(island.width, ISLAND_HEIGHT, island.depth)),
      [stone, stone, top, stone, stone, stone],
    );
    mesh.position.set(island.x, -ISLAND_HEIGHT / 2, island.z);
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  for (const bridge of map.bridges) {
    addBridge(group, bridge, stone, paving, paint, keep);
  }

  return {
    group,
    dispose: () => {
      for (const item of owned) item.dispose();
      group.removeFromParent();
    },
  };
}

function addBridge(
  group: THREE.Group,
  bridge: Bridge,
  stone: THREE.Material,
  paving: THREE.Material,
  paint: THREE.Material,
  keep: <T extends { dispose(): void }>(item: T) => T,
): void {
  const top = keep(
    new THREE.MeshLambertMaterial({
      map: keep(asphaltTexture(bridge.width, BRIDGE_DEPTH)),
    }),
  );
  const deck = new THREE.Mesh(
    keep(new THREE.BoxGeometry(bridge.width, DECK_THICKNESS, BRIDGE_DEPTH)),
    [stone, stone, top, stone, stone, stone],
  );
  deck.position.set(bridge.x, -DECK_THICKNESS / 2, bridge.z);
  deck.castShadow = true;
  deck.receiveShadow = true;
  group.add(deck);

  const side = ROAD_WIDTH / 2 + SIDEWALK_WIDTH / 2;
  const edge = BRIDGE_DEPTH / 2 - RAILING_THICKNESS / 2;
  for (const direction of [-1, 1]) {
    const walk = new THREE.Mesh(
      keep(new THREE.BoxGeometry(bridge.width, CURB_HEIGHT, SIDEWALK_WIDTH)),
      paving,
    );
    walk.position.set(bridge.x, CURB_HEIGHT / 2, bridge.z + direction * side);
    walk.receiveShadow = true;
    group.add(walk);

    const rail = new THREE.Mesh(
      keep(new THREE.BoxGeometry(bridge.width, RAILING_HEIGHT, RAILING_THICKNESS)),
      stone,
    );
    rail.position.set(bridge.x, CURB_HEIGHT + RAILING_HEIGHT / 2, bridge.z + direction * edge);
    rail.castShadow = true;
    group.add(rail);
  }

  const pillarHeight = ISLAND_HEIGHT - DECK_THICKNESS;
  for (const part of [0.3, 0.7]) {
    const pillar = new THREE.Mesh(
      keep(new THREE.BoxGeometry(PILLAR_WIDTH, pillarHeight, BRIDGE_DEPTH * 0.7)),
      stone,
    );
    pillar.position.set(
      bridge.x - bridge.width / 2 + bridge.width * part,
      -DECK_THICKNESS - pillarHeight / 2,
      bridge.z,
    );
    group.add(pillar);
  }

  const period = DASH_LENGTH + DASH_GAP;
  const dashes = Math.floor((bridge.width + DASH_GAP) / period);
  const total = dashes * DASH_LENGTH + (dashes - 1) * DASH_GAP;
  const dashGeometry = keep(new THREE.PlaneGeometry(DASH_LENGTH, 0.07).rotateX(-Math.PI / 2));
  for (let index = 0; index < dashes; index += 1) {
    const dash = new THREE.Mesh(dashGeometry, paint);
    dash.position.set(bridge.x - total / 2 + DASH_LENGTH / 2 + index * period, 0.012, bridge.z);
    group.add(dash);
  }
}
