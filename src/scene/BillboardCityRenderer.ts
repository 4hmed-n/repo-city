import {
  Group,
  PlaneGeometry,
  MeshBasicMaterial,
  InstancedMesh,
  Mesh,
  Matrix4,
  Vector3,
  Color,
  DoubleSide,
} from 'three';
import type { CityLayout, DiffStatus, Building } from '../types';
import { colorForExtension, DIFF_COLORS } from '../core/colors';

export class BillboardCityRenderer {
  private group: Group;
  private billboardMesh: InstancedMesh | null = null;
  private groundPlane: Mesh | null = null;
  private characterMesh: Mesh | null = null;
  private buildings: Building[];
  private layout: CityLayout;
  private diffStatuses: Map<string, DiffStatus> | undefined;

  constructor(layout: CityLayout, diffStatuses?: Map<string, DiffStatus>) {
    this.group = new Group();
    this.layout = layout;
    this.buildings = layout.buildings;
    this.diffStatuses = diffStatuses;
    
    this.createGroundPlane();
    this.createBillboards();
  }

  private createGroundPlane(): void {
    // Create ground plane covering city bounds with padding
    const padding = 20;
    const width = this.layout.width + padding * 2;
    const depth = this.layout.depth + padding * 2;
    
    const geometry = new PlaneGeometry(width, depth);
    const material = new MeshBasicMaterial({ 
      color: 0x808080, // Neutral gray
      side: DoubleSide 
    });
    
    this.groundPlane = new Mesh(geometry, material);
    this.groundPlane.rotation.x = -Math.PI / 2; // Horizontal
    this.groundPlane.position.y = 0;
    
    this.group.add(this.groundPlane);
  }

  private createBillboards(): void {
    if (this.buildings.length === 0) return;
    
    // Create instanced mesh for billboards
    const geometry = new PlaneGeometry(1, 1);
    const material = new MeshBasicMaterial({ 
      side: DoubleSide,
      transparent: true 
    });
    
    this.billboardMesh = new InstancedMesh(
      geometry,
      material,
      this.buildings.length
    );
    
    // Set up each billboard instance
    const matrix = new Matrix4();
    const color = new Color();
    
    for (let i = 0; i < this.buildings.length; i++) {
      const building = this.buildings[i];
      
      // Position and scale
      matrix.makeScale(1, building.height, 1);
      matrix.setPosition(building.x, building.height / 2, building.z);
      this.billboardMesh.setMatrixAt(i, matrix);
      
      // Color
      if (this.diffStatuses) {
        const status = this.diffStatuses.get(building.path);
        if (status) {
          color.set(DIFF_COLORS[status]);
        } else {
          color.set(colorForExtension(building.ext));
        }
      } else {
        color.set(colorForExtension(building.ext));
      }
      
      this.billboardMesh.setColorAt(i, color);
    }
    
    this.billboardMesh.instanceMatrix.needsUpdate = true;
    if (this.billboardMesh.instanceColor) {
      this.billboardMesh.instanceColor.needsUpdate = true;
    }
    
    this.group.add(this.billboardMesh);
  }

  updateBillboardRotations(cameraPosition: Vector3): void {
    if (!this.billboardMesh) return;
    
    const matrix = new Matrix4();
    const billboardPos = new Vector3();
    
    for (let i = 0; i < this.buildings.length; i++) {
      const building = this.buildings[i];
      billboardPos.set(building.x, building.height / 2, building.z);
      
      // Calculate direction to camera
      const directionToCamera = new Vector3()
        .subVectors(cameraPosition, billboardPos)
        .normalize();
      
      // Calculate rotation to face camera (only Y-axis rotation)
      const angle = Math.atan2(directionToCamera.x, directionToCamera.z);
      
      // Create transformation matrix
      matrix.makeRotationY(angle);
      matrix.scale(new Vector3(1, building.height, 1));
      matrix.setPosition(billboardPos);
      
      this.billboardMesh.setMatrixAt(i, matrix);
    }
    
    this.billboardMesh.instanceMatrix.needsUpdate = true;
  }

  getGroup(): Group {
    return this.group;
  }

  updateColors(diffStatuses: Map<string, DiffStatus> | null): void {
    if (!this.billboardMesh) return;
    
    this.diffStatuses = diffStatuses ?? undefined;
    const color = new Color();
    
    for (let i = 0; i < this.buildings.length; i++) {
      const building = this.buildings[i];
      
      if (diffStatuses) {
        const status = diffStatuses.get(building.path);
        if (status) {
          color.set(DIFF_COLORS[status]);
        } else {
          color.set(colorForExtension(building.ext));
        }
      } else {
        color.set(colorForExtension(building.ext));
      }
      
      this.billboardMesh.setColorAt(i, color);
    }
    
    if (this.billboardMesh.instanceColor) {
      this.billboardMesh.instanceColor.needsUpdate = true;
    }
  }

  setCharacterMesh(mesh: Mesh | null): void {
    // Remove existing character mesh
    if (this.characterMesh) {
      this.group.remove(this.characterMesh);
    }
    
    // Add new character mesh
    this.characterMesh = mesh;
    if (mesh) {
      this.group.add(mesh);
    }
  }

  dispose(): void {
    if (this.billboardMesh) {
      this.billboardMesh.geometry.dispose();
      (this.billboardMesh.material as MeshBasicMaterial).dispose();
    }
    
    if (this.groundPlane) {
      this.groundPlane.geometry.dispose();
      (this.groundPlane.material as MeshBasicMaterial).dispose();
    }
    
    this.group.clear();
  }
}
