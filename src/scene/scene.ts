import {
  WebGLRenderer,
  Scene,
  PerspectiveCamera,
  AmbientLight,
  DirectionalLight,
  Box3,
  Vector3,
  Raycaster,
  Vector2,
} from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { CityLayout } from '../types';
import { City } from './city';

export class SceneManager {
  private renderer: WebGLRenderer;
  private scene: Scene;
  private camera: PerspectiveCamera;
  private controls: OrbitControls;
  private cities: City[] = [];
  private raycaster = new Raycaster();
  private pointer = new Vector2();
  private animationId: number | null = null;
  private onHover?: (path: string | null, size: number) => void;
  private pointerDownPos = new Vector2();
  private isDragging = false;

  constructor(canvas: HTMLCanvasElement) {
    // Renderer setup
    this.renderer = new WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setClearColor(0xf5f5f5);

    // Scene
    this.scene = new Scene();

    // Camera
    this.camera = new PerspectiveCamera(
      50,
      window.innerWidth / window.innerHeight,
      0.1,
      1000
    );
    this.camera.position.set(10, 10, 10);

    // Lights
    const ambientLight = new AmbientLight(0xffffff, 0.6);
    this.scene.add(ambientLight);

    const directionalLight = new DirectionalLight(0xffffff, 0.8);
    directionalLight.position.set(5, 10, 7);
    this.scene.add(directionalLight);

    // Controls
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.05;

    // Resize handling
    window.addEventListener('resize', this.handleResize);

    // Pointer events
    canvas.addEventListener('pointermove', this.handlePointerMove);
    canvas.addEventListener('pointerdown', this.handlePointerDown);
    canvas.addEventListener('pointerup', this.handlePointerUp);
  }

  private handleResize = (): void => {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  };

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
    if (!this.isDragging) {
      // This was a click, not a drag
      this.handleClick(event);
    }
    this.pointerDownPos.set(0, 0);
    this.isDragging = false;
  };

  private handleClick = (event: PointerEvent): void => {
    this.pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
    this.pointer.y = -(event.clientY / window.innerHeight) * 2 + 1;

    this.raycaster.setFromCamera(this.pointer, this.camera);

    for (const city of this.cities) {
      const building = city.raycastBuilding(this.raycaster);
      if (building) {
        this.focusOnBuilding(building.x, building.z, building.height);
        return;
      }
    }
  };

  private focusOnBuilding(x: number, z: number, height: number): void {
    const targetPos = new Vector3(x, height / 2, z);
    const distance = 8;
    const angle = Math.PI / 4;
    
    const newCameraPos = new Vector3(
      targetPos.x + distance * Math.cos(angle),
      targetPos.y + distance * Math.sin(angle),
      targetPos.z + distance * Math.sin(angle)
    );

    // Check for prefers-reduced-motion
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    
    if (prefersReducedMotion) {
      // No animation
      this.camera.position.copy(newCameraPos);
      this.controls.target.copy(targetPos);
      this.controls.update();
    } else {
      // Animate over 600ms
      const startPos = this.camera.position.clone();
      const startTarget = this.controls.target.clone();
      const duration = 600;
      const startTime = performance.now();

      const animate = (currentTime: number) => {
        const elapsed = currentTime - startTime;
        const t = Math.min(elapsed / duration, 1);
        
        // Smooth easing
        const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

        this.camera.position.lerpVectors(startPos, newCameraPos, eased);
        this.controls.target.lerpVectors(startTarget, targetPos, eased);
        this.controls.update();

        if (t < 1) {
          requestAnimationFrame(animate);
        }
      };

      requestAnimationFrame(animate);
    }
  }

  setOnHover(callback: (path: string | null, size: number) => void): void {
    this.onHover = callback;
  }

  renderCity(layout: CityLayout): void {
    this.dispose();
    
    const city = new City(layout);
    this.cities.push(city);
    this.scene.add(city.getGroup());
    
    this.frameAll();
    this.start();
  }

  frameAll(): void {
    if (this.cities.length === 0) return;

    const box = new Box3();
    for (const city of this.cities) {
      const cityBox = new Box3().setFromObject(city.getGroup());
      box.union(cityBox);
    }

    const center = box.getCenter(new Vector3());
    const size = box.getSize(new Vector3());
    const maxDim = Math.max(size.x, size.y, size.z);
    const distance = maxDim / (2 * Math.tan((this.camera.fov * Math.PI) / 360));

    this.camera.position.set(
      center.x + distance * 0.7,
      center.y + distance * 0.7,
      center.z + distance * 0.7
    );
    this.controls.target.copy(center);
    this.controls.update();
  }

  private animate = (): void => {
    this.animationId = requestAnimationFrame(this.animate);
    
    this.controls.update();

    // Raycast for hover
    this.raycaster.setFromCamera(this.pointer, this.camera);
    let hoveredBuilding = null;

    for (const city of this.cities) {
      const building = city.raycastBuilding(this.raycaster);
      if (building) {
        hoveredBuilding = building;
        break;
      }
    }

    if (this.onHover) {
      if (hoveredBuilding) {
        this.onHover(hoveredBuilding.path, hoveredBuilding.size);
      } else {
        this.onHover(null, 0);
      }
    }

    this.renderer.render(this.scene, this.camera);
  };

  start(): void {
    if (this.animationId === null) {
      this.animate();
    }
  }

  stop(): void {
    if (this.animationId !== null) {
      cancelAnimationFrame(this.animationId);
      this.animationId = null;
    }
  }

  dispose(): void {
    for (const city of this.cities) {
      this.scene.remove(city.getGroup());
      city.dispose();
    }
    this.cities = [];
  }

  destroy(): void {
    this.stop();
    this.dispose();
    window.removeEventListener('resize', this.handleResize);
    this.renderer.dispose();
  }
}
