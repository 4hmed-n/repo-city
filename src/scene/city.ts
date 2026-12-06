import {
  Group,
  InstancedMesh,
  BoxGeometry,
  MeshStandardMaterial,
  Matrix4,
  Color,
  Raycaster,
} from 'three';
import type { CityLayout, Building } from '../types';
import { colorForExtension } from '../core/colors';

export class City {
  private group: Group;
  private buildingMesh: InstancedMesh | null = null;
  private districtMesh: InstancedMesh | null = null;
  private buildings: Building[];
  private buildingGeometry: BoxGeometry | null = null;
  private districtGeometry: BoxGeometry | null = null;
  private buildingMaterial: MeshStandardMaterial | null = null;
  private districtMaterial: MeshStandardMaterial | null = null;

  constructor(layout: CityLayout) {
    this.group = new Group();
    this.buildings = layout.buildings;

    this.renderBuildings(layout);
    this.renderDistricts(layout);
  }

  private renderBuildings(layout: CityLayout): void {
    const { buildings } = layout;
    if (buildings.length === 0) return;

    // Create geometry - box translated up by 0.5 so base is at y=0
    this.buildingGeometry = new BoxGeometry(1, 1, 1);
    this.buildingGeometry.translate(0, 0.5, 0);

    // Create material with vertex colors
    this.buildingMaterial = new MeshStandardMaterial({
      vertexColors: true,
    });

    // Create instanced mesh
    this.buildingMesh = new InstancedMesh(
      this.buildingGeometry,
      this.buildingMaterial,
      buildings.length
    );

    const matrix = new Matrix4();
    const color = new Color();

    // Set each instance
    for (let i = 0; i < buildings.length; i++) {
      const building = buildings[i];
      
      // Set transform matrix (position and scale)
      matrix.makeScale(1, building.height, 1);
      matrix.setPosition(building.x, 0, building.z);
      this.buildingMesh.setMatrixAt(i, matrix);

      // Set color
      color.setHex(colorForExtension(building.ext));
      this.buildingMesh.setColorAt(i, color);
    }

    // Mark as needing update
    this.buildingMesh.instanceMatrix.needsUpdate = true;
    if (this.buildingMesh.instanceColor) {
      this.buildingMesh.instanceColor.needsUpdate = true;
    }

    // Compute bounding sphere for frustum culling
    this.buildingMesh.computeBoundingSphere();

    this.group.add(this.buildingMesh);
  }

  private renderDistricts(layout: CityLayout): void {
    const { districts } = layout;
    if (districts.length === 0) return;

    // Create geometry - thin flat slab
    this.districtGeometry = new BoxGeometry(1, 0.05, 1);

    // Create material
    this.districtMaterial = new MeshStandardMaterial({
      color: 0xe0e0e0,
    });

    // Create instanced mesh
    this.districtMesh = new InstancedMesh(
      this.districtGeometry,
      this.districtMaterial,
      districts.length
    );

    const matrix = new Matrix4();

    // Set each instance
    for (let i = 0; i < districts.length; i++) {
      const district = districts[i];
      
      // Set transform matrix (position and scale)
      matrix.makeScale(district.width, 1, district.depth);
      matrix.setPosition(district.x, 0, district.z);
      this.districtMesh.setMatrixAt(i, matrix);
    }

    // Mark as needing update
    this.districtMesh.instanceMatrix.needsUpdate = true;

    // Compute bounding sphere
    this.districtMesh.computeBoundingSphere();

    this.group.add(this.districtMesh);
  }

  raycastBuilding(raycaster: Raycaster): Building | null {
    if (!this.buildingMesh) return null;

    const intersects = raycaster.intersectObject(this.buildingMesh, false);
    if (intersects.length > 0) {
      const instanceId = intersects[0].instanceId;
      if (instanceId !== undefined && instanceId >= 0 && instanceId < this.buildings.length) {
        return this.buildings[instanceId];
      }
    }

    return null;
  }

  getGroup(): Group {
    return this.group;
  }

  dispose(): void {
    if (this.buildingGeometry) {
      this.buildingGeometry.dispose();
    }
    if (this.districtGeometry) {
      this.districtGeometry.dispose();
    }
    if (this.buildingMaterial) {
      this.buildingMaterial.dispose();
    }
    if (this.districtMaterial) {
      this.districtMaterial.dispose();
    }
  }
}
