import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { Building, CityLayout, FileEntry } from '../types';
import { buildStreetMap, CURB_HEIGHT, type StreetMap } from '../core/streetMap';
import { placeStreetProps, type StreetProps } from '../core/streetProps';
import { roofGeometry, wallGeometry, type BuildingMaterials } from './buildingMaterials';
import { buildGround, type Ground } from './ground';
import { createLabel } from './label';
import { buildProps, type Props } from './props';

/** Footprint used for drawing and collision; the layout leaves 1.4 between centres. */
export const BUILDING_VISUAL = 1.15;

const ROOF_GREY = new THREE.Color(0x8a8f98);

/** Building type based on file characteristics */
type BuildingType = 'skyscraper' | 'apartment' | 'office' | 'house' | 'standard';

function getBuildingType(file: FileEntry | undefined): BuildingType {
  if (!file) return 'standard';

  const sizeKB = file.size / 1024;
  const ext = file.path.split('.').pop()?.toLowerCase() || '';

  // README or very large files get skyscrapers
  if (file.path.toLowerCase().includes('readme') || sizeKB > 500) return 'skyscraper';

  // Large files get apartments
  if (sizeKB > 100) return 'apartment';

  // Code files get office towers
  if (['ts', 'js', 'py', 'go', 'rs', 'java', 'c', 'cpp'].includes(ext)) return 'office';

  // Small files get houses
  if (sizeKB < 10) return 'house';

  // Default
  return 'standard';
}

function styleOf(index: number, styles: number): number {
  const seed = Math.abs(Math.sin((index + 1) * 12.9898) * 43758.5453) % 1;
  return Math.min(styles - 1, Math.floor(seed * styles));
}

/** Everything drawn for one repository: buildings, ground, furniture and name plate. */
export class CityMesh {
  readonly group = new THREE.Group();
  /** One instanced mesh per facade style. */
  readonly walls: THREE.InstancedMesh[] = [];
  /** Building index of every instance, per facade style. */
  readonly wallBuildings: number[][] = [];
  /** One instanced mesh per roof type. */
  readonly roofs: THREE.InstancedMesh[] = [];
  /** Building index of every instance, per roof type. */
  readonly roofBuildings: number[][] = [];
  readonly map: StreetMap;
  readonly props: StreetProps;
  readonly maxHeight: number;
  /** GLB landmark buildings for special files */
  readonly landmarks: THREE.Group;
  /** Building index of every landmark, so the picker can hit them without the models. */
  readonly landmarkBuildings: number[] = [];

  private readonly wallShape = wallGeometry();
  private readonly roofShape = roofGeometry();
  private readonly ground: Ground;
  private readonly furniture: Props;
  private readonly label: THREE.Sprite;
  private readonly loader = new GLTFLoader();
  private readonly landmarkParts: ModelPart[] = [];
  private readonly landmarkMeshes: Array<{ mesh: THREE.InstancedMesh; indices: number[] }> = [];
  private colors: number[] = [];
  private windTime = 0;
  private disposed = false;

  constructor(
    readonly name: string,
    readonly layout: CityLayout,
    colors: number[],
    readonly offsetX: number,
    materials: BuildingMaterials,
    shadow: { x: number; z: number; reach: number },
  ) {
    try {
      this.maxHeight = layout.buildings.reduce((max, building) => Math.max(max, building.height), 0);
      this.landmarks = new THREE.Group();

      // Separate buildings into standard (instanced) and landmarks (GLB models)
      const standardBuildings: number[] = [];
      const landmarkBuildings: { index: number; type: BuildingType }[] = [];

      layout.buildings.forEach((building, index) => {
        const file = layout.files[building.fileIndex];
        const type = getBuildingType(file);

        // Only use GLB models for special cases (skyscrapers and apartments)
        if (type === 'skyscraper' || type === 'apartment') {
          landmarkBuildings.push({ index, type });
          this.landmarkBuildings.push(index);
        } else {
          standardBuildings.push(index);
        }
      });

      // Create instanced meshes for standard buildings
      const byStyle: number[][] = materials.walls.map(() => []);
      standardBuildings.forEach((index) => {
        byStyle[styleOf(index, materials.walls.length)].push(index);
      });

      byStyle.forEach((indices, style) => {
        if (indices.length === 0) return;
        const mesh = new THREE.InstancedMesh(this.wallShape, materials.walls[style], indices.length);
        mesh.position.y = CURB_HEIGHT;
        this.walls.push(mesh);
        this.wallBuildings.push(indices);
        this.group.add(mesh);
      });

      // Create multiple roof meshes (one per roof type)
      const byRoofType: number[][] = materials.roofs.map(() => []);
      standardBuildings.forEach((index) => {
        byRoofType[styleOf(index, materials.roofs.length)].push(index);
      });

      byRoofType.forEach((indices, roofType) => {
        if (indices.length === 0) return;
        const mesh = new THREE.InstancedMesh(this.roofShape, materials.roofs[roofType], indices.length);
        mesh.position.y = CURB_HEIGHT;
        this.roofs.push(mesh);
        this.roofBuildings.push(indices);
        this.group.add(mesh);
      });

      this.setColors(colors);

      // Load and place landmark buildings
      this.loadLandmarks(landmarkBuildings).catch((err) => {
        console.warn('Failed to load landmark buildings:', err);
      });

      this.map = buildStreetMap(layout);
      this.props = placeStreetProps(this.map);
      this.ground = buildGround(this.map);
      this.furniture = buildProps(
        this.props,
        layout.buildings,
        BUILDING_VISUAL,
        shadow,
        this.map.asphalt,
        this.map.parks,
      );

      this.label = createLabel(name);
      const labelWidth = Math.min(16, Math.max(5, this.map.asphalt.width * 0.3));
      const aspect = Number(this.label.userData.aspect) || 1;
      this.label.scale.set(labelWidth, labelWidth / aspect, 1);
      this.label.position.set(0, this.maxHeight + 1, 0);

      this.group.add(this.ground.group, this.furniture.group, this.landmarks, this.label);
      this.group.position.x = offsetX;
    } catch (error) {
      console.error('Error creating city mesh:', error);
      throw error;
    }
  }

  private async loadLandmarks(landmarks: { index: number; type: BuildingType }[]): Promise<void> {
    const modelPaths: Record<BuildingType, string> = {
      skyscraper: '/models/buildings/skyscraper.glb',
      apartment: '/models/buildings/brick-apartment.glb',
      office: '/models/buildings/concrete-office.glb',
      house: '/models/buildings/small-house.glb',
      standard: '',
    };

    const byType = new Map<BuildingType, number[]>();
    for (const landmark of landmarks) {
      byType.set(landmark.type, [...(byType.get(landmark.type) ?? []), landmark.index]);
    }

    for (const [type, indices] of byType) {
      const modelPath = modelPaths[type];
      if (!modelPath) continue;

      try {
        const gltf = await this.loader.loadAsync(modelPath);
        if (this.disposed) return;

        // One instanced mesh per part of the model, so a whole class of landmark
        // costs a handful of draw calls instead of one per building.
        for (const part of modelParts(gltf.scene)) {
          const mesh = new THREE.InstancedMesh(part.geometry, part.material, indices.length);
          indices.forEach((buildingIndex, instance) => {
            const building = this.layout.buildings[buildingIndex];
            mesh.setMatrixAt(instance, landmarkMatrix(building, part.matrix));
          });
          mesh.instanceMatrix.needsUpdate = true;
          mesh.computeBoundingSphere();
          this.landmarks.add(mesh);
          this.landmarkParts.push(part);
          this.landmarkMeshes.push({ mesh, indices });
        }
        this.paintLandmarks();
      } catch (error) {
        console.warn(`Failed to load landmark model ${modelPath}:`, error);
      }
    }
  }

  setColors(colors: number[]): void {
    const matrix = new THREE.Matrix4();
    const color = new THREE.Color();
    this.colors = colors;

    this.walls.forEach((mesh, style) => {
      const styleIndices = this.wallBuildings[style];
      styleIndices.forEach((buildingIndex, instance) => {
        const building = this.layout.buildings[buildingIndex];
        mesh.setMatrixAt(
          instance,
          matrix.makeScale(BUILDING_VISUAL, building.height, BUILDING_VISUAL).setPosition(
            building.x,
            0,
            building.z,
          ),
        );
        mesh.setColorAt(instance, color.setHex(colors[buildingIndex] ?? 0x8a8f98));
      });
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
    });

    // Set roof colors for each roof type
    const roofMatrix = new THREE.Matrix4();
    const roofColor = new THREE.Color();
    this.roofs.forEach((mesh, roofType) => {
      const roofIndices = this.roofBuildings[roofType];
      roofIndices.forEach((buildingIndex, instance) => {
        const building = this.layout.buildings[buildingIndex];
        roofMatrix.makeScale(BUILDING_VISUAL, 0.2, BUILDING_VISUAL).setPosition(
          building.x,
          building.height - 0.05,
          building.z,
        );
        mesh.setMatrixAt(instance, roofMatrix);
        roofColor.setHex(colors[buildingIndex] ?? 0x8a8f98).lerp(ROOF_GREY, 0.55);
        mesh.setColorAt(instance, roofColor);
      });
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
    });

    this.paintLandmarks();
  }

  /** Tints every landmark with the colour of its file, so it reads as one of the city. */
  private paintLandmarks(): void {
    const color = new THREE.Color();
    for (const { mesh, indices } of this.landmarkMeshes) {
      indices.forEach((buildingIndex, instance) => {
        mesh.setColorAt(instance, color.setHex(this.colors[buildingIndex] ?? 0x8a8f98));
      });
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  setNight(night: boolean): void {
    this.furniture.setNight(night);
  }

  /** Advance the wind and aim the lamp lights (call each frame) */
  update(deltaTime: number, focusX: number, focusZ: number): void {
    this.windTime += deltaTime;
    this.furniture.setWind(this.windTime);
    this.furniture.setFocus(focusX - this.offsetX, focusZ);
  }

  dispose(): void {
    this.disposed = true;
    this.group.removeFromParent();
    this.wallShape.dispose();
    this.roofShape.dispose();
    this.ground.dispose();
    this.furniture.dispose();
    for (const part of this.landmarkParts) {
      part.geometry.dispose();
      part.material.dispose();
    }
    this.landmarkParts.length = 0;
    const material = this.label.material;
    material.map?.dispose();
    material.dispose();
  }
}

interface ModelPart {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  /** Where the part sits inside the model. */
  matrix: THREE.Matrix4;
}

function modelParts(model: THREE.Object3D): ModelPart[] {
  model.updateMatrixWorld(true);
  const parts: ModelPart[] = [];
  model.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    const material = Array.isArray(child.material) ? child.material[0] : child.material;
    if (!material) return;
    parts.push({ geometry: child.geometry, material, matrix: child.matrixWorld.clone() });
  });
  return parts;
}

function landmarkMatrix(building: Building, local: THREE.Matrix4): THREE.Matrix4 {
  // The models are 15 units wide and 80 units tall before they are fitted to a building.
  return new THREE.Matrix4()
    .makeScale(BUILDING_VISUAL / 15, building.height / 80, BUILDING_VISUAL / 15)
    .setPosition(building.x, CURB_HEIGHT, building.z)
    .multiply(local);
}
