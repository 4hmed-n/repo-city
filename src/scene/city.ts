import {
  Group,
  InstancedMesh,
  BoxGeometry,
  MeshLambertMaterial,
  MeshBasicMaterial,
  Matrix4,
  Color,
  Raycaster,
} from 'three';
import type { CityLayout, Building, DiffStatus } from '../types';
import { colorForExtension, DIFF_COLORS } from '../core/colors';

export class City {
  private group: Group;
  private buildingMesh: InstancedMesh | null = null;
  private districtMesh: InstancedMesh | null = null;
  private buildings: Building[];
  private layout: CityLayout;
  private buildingGeometry: BoxGeometry | null = null;
  private districtGeometry: BoxGeometry | null = null;
  private buildingMaterial: MeshLambertMaterial | null = null;
  private districtMaterial: MeshBasicMaterial | null = null;
  private diffStatuses: Map<string, DiffStatus> | null = null;

  constructor(layout: CityLayout, diffStatuses?: Map<string, DiffStatus>) {
    this.group = new Group();
    this.layout = layout;
    this.buildings = layout.buildings;
    this.diffStatuses = diffStatuses || null;

    this.renderBuildings(layout);
    this.renderDistricts(layout);
  }

  private renderBuildings(layout: CityLayout): void {
    const { buildings } = layout;
    if (buildings.length === 0) return;

    // Create geometry - box translated up by 0.5 so base is at y=0
    this.buildingGeometry = new BoxGeometry(1, 1, 1);
    this.buildingGeometry.translate(0, 0.5, 0);

    // Create material - colors will be set per-instance via setColorAt
    this.buildingMaterial = new MeshLambertMaterial();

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

      // Set color based on mode
      let hexColor: number;
      if (this.diffStatuses) {
        // Use diff colors
        const status = this.diffStatuses.get(building.path);
        hexColor = status ? DIFF_COLORS[status] : colorForExtension(building.ext);
      } else {
        // Use extension colors
        hexColor = colorForExtension(building.ext);
      }
      
      color.setHex(hexColor);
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
    this.districtMaterial = new MeshBasicMaterial({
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

  /**
   * Update building colors based on new diff statuses.
   */
  updateColors(diffStatuses: Map<string, DiffStatus> | null): void {
    if (!this.buildingMesh) return;
    
    this.diffStatuses = diffStatuses;
    const color = new Color();
    
    for (let i = 0; i < this.buildings.length; i++) {
      const building = this.buildings[i];
      
      let hexColor: number;
      if (this.diffStatuses) {
        const status = this.diffStatuses.get(building.path);
        hexColor = status ? DIFF_COLORS[status] : colorForExtension(building.ext);
      } else {
        hexColor = colorForExtension(building.ext);
      }
      
      color.setHex(hexColor);
      this.buildingMesh.setColorAt(i, color);
    }
    
    if (this.buildingMesh.instanceColor) {
      this.buildingMesh.instanceColor.needsUpdate = true;
    }
  }

  getGroup(): Group {
    return this.group;
  }

  getLayout(): CityLayout {
    return this.layout;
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
