import { Raycaster, Vector2, Camera } from 'three';
import type { Building } from '../types';
import type { City } from './city';

export class Picker {
  private raycaster = new Raycaster();
  private pointer = new Vector2();
  private pointerDownPos = new Vector2();
  private isDragging = false;

  constructor(private canvas: HTMLCanvasElement) {
    this.canvas.addEventListener('pointermove', this.handlePointerMove);
    this.canvas.addEventListener('pointerdown', this.handlePointerDown);
    this.canvas.addEventListener('pointerup', this.handlePointerUp);
  }

  private handlePointerMove = (event: PointerEvent): void => {
    // Update pointer position for raycasting
    this.pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
    this.pointer.y = -(event.clientY / window.innerHeight) * 2 + 1;

    // Check if dragging
    if (this.pointerDownPos.x !== 0 || this.pointerDownPos.y !== 0) {
      const dx = event.clientX - this.pointerDownPos.x;
      const dy = event.clientY - this.pointerDownPos.y;
      if (Math.sqrt(dx * dx + dy * dy) > 5) {
        this.isDragging = true;
      }
    }
  };

  private handlePointerDown = (event: PointerEvent): void => {
    this.pointerDownPos.set(event.clientX, event.clientY);
    this.isDragging = false;
  };

  private handlePointerUp = (event: PointerEvent): void => {
    if (!this.isDragging && this.onClickCallback) {
      // This was a click, not a drag
      this.pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
      this.pointer.y = -(event.clientY / window.innerHeight) * 2 + 1;
      
      const building = this.raycast(this.onClickCallback.camera, this.onClickCallback.cities);
      if (building) {
        this.onClickCallback.callback(building);
      }
    }
    this.pointerDownPos.set(0, 0);
    this.isDragging = false;
  };

  private onClickCallback?: { camera: Camera; cities: City[]; callback: (building: Building) => void };

  setOnClick(camera: Camera, cities: City[], callback: (building: Building) => void): void {
    this.onClickCallback = { camera, cities, callback };
  }

  raycast(camera: Camera, cities: City[]): Building | null {
    this.raycaster.setFromCamera(this.pointer, camera);

    for (const city of cities) {
      const building = city.raycastBuilding(this.raycaster);
      if (building) {
        return building;
      }
    }

    return null;
  }

  getPointer(): Vector2 {
    return this.pointer;
  }

  dispose(): void {
    this.canvas.removeEventListener('pointermove', this.handlePointerMove);
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
    this.canvas.removeEventListener('pointerup', this.handlePointerUp);
  }
}
