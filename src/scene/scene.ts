import {
  WebGLRenderer,
  Scene,
  PerspectiveCamera,
  AmbientLight,
  DirectionalLight,
  Box3,
  Vector3,
} from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { CityLayout, DiffStatus } from '../types';
import { ViewMode } from '../types';
import { City } from './city';
import { Picker } from './picking';
import { StreetViewController } from './StreetViewController';
import { BillboardCityRenderer } from './BillboardCityRenderer';
import { CollisionSystem } from './CollisionSystem';

interface CityData {
  city: City;
  name: string;
  diffStatuses?: Map<string, DiffStatus>;
}

export class SceneManager {
  private renderer: WebGLRenderer;
  private scene: Scene;
  private camera: PerspectiveCamera;
  private controls: OrbitControls;
  private cityData: CityData[] = [];
  private picker: Picker;
  private animationId: number | null = null;
  private onHover?: (path: string | null, size: number) => void;
  private fpsElement: HTMLElement | null = null;
  private lastFrameTime: number = 0;
  private frameCount: number = 0;
  private fpsUpdateTime: number = 0;
  
  // Street view mode
  private viewMode: ViewMode = ViewMode.Aerial;
  private streetViewController: StreetViewController | null = null;
  private billboardRenderer: BillboardCityRenderer | null = null;
  private savedOrbitState: { position: Vector3; target: Vector3 } | null = null;
  private canvas: HTMLCanvasElement;

  constructor(canvas: HTMLCanvasElement, fpsElement?: HTMLElement | null) {
    this.canvas = canvas;
    
    // Renderer setup
    this.renderer = new WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setClearColor(0xf5f5f5);

    // FPS counter setup
    this.fpsElement = fpsElement ?? null;
    if (this.fpsElement) {
      this.fpsElement.style.display = 'block';
      this.lastFrameTime = performance.now();
      this.fpsUpdateTime = this.lastFrameTime;
    }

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
    this.controls.listenToKeyEvents(window); // Enable keyboard controls
    
    // Keyboard accessibility: Enable arrow keys, +/-, etc.
    this.controls.keys = {
      LEFT: 'ArrowLeft',
      UP: 'ArrowUp',
      RIGHT: 'ArrowRight',
      BOTTOM: 'ArrowDown'
    };
    this.controls.keyPanSpeed = 20;

    // Picker for raycasting and interactions
    this.picker = new Picker(canvas);
    this.updatePicker();

    // Resize handling
    window.addEventListener('resize', this.handleResize);
  }

  private handleResize = (): void => {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  };

  private updatePicker(): void {
    const cities = this.cityData.map(cd => cd.city);
    this.picker.setOnClick(this.camera, cities, (building) => {
      this.focusOnBuilding(building.x, building.z, building.height);
    });
  }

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

  renderCity(layout: CityLayout, name: string = '', diffStatuses?: Map<string, DiffStatus>): void {
    this.dispose();
    
    const city = new City(layout, diffStatuses);
    this.cityData.push({ city, name, diffStatuses });
    this.scene.add(city.getGroup());
    
    this.updatePicker();
    this.frameAll();
    this.start();
  }

  renderCities(
    layoutA: CityLayout,
    nameA: string,
    layoutB: CityLayout,
    nameB: string,
    diffStatusesA?: Map<string, DiffStatus>,
    diffStatusesB?: Map<string, DiffStatus>
  ): void {
    this.dispose();
    
    const cityA = new City(layoutA, diffStatusesA);
    const cityB = new City(layoutB, diffStatusesB);
    
    // Position cities with 10 unit gap
    const gap = 10;
    cityA.getGroup().position.x = -(layoutA.width / 2 + gap / 2);
    cityB.getGroup().position.x = layoutB.width / 2 + gap / 2;
    
    this.cityData.push({ city: cityA, name: nameA, diffStatuses: diffStatusesA });
    this.cityData.push({ city: cityB, name: nameB, diffStatuses: diffStatusesB });
    
    this.scene.add(cityA.getGroup());
    this.scene.add(cityB.getGroup());
    
    // TODO: Add text labels for city names (using HTML overlay or canvas sprites)
    // For now, names are shown in stats panel
    
    this.updatePicker();
    this.frameAll();
    this.start();
  }

  updateColorMode(useDiffColors: boolean): void {
    for (const cd of this.cityData) {
      if (useDiffColors && cd.diffStatuses) {
        cd.city.updateColors(cd.diffStatuses);
      } else {
        cd.city.updateColors(null);
      }
    }
  }

  hasTwoCities(): boolean {
    return this.cityData.length === 2;
  }

  frameAll(): void {
    if (this.cityData.length === 0) return;

    const box = new Box3();
    for (const cd of this.cityData) {
      const cityBox = new Box3().setFromObject(cd.city.getGroup());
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
    
    // FPS calculation
    if (this.fpsElement) {
      const currentTime = performance.now();
      this.frameCount++;
      
      // Update FPS every 500ms
      if (currentTime - this.fpsUpdateTime >= 500) {
        const fps = Math.round((this.frameCount * 1000) / (currentTime - this.fpsUpdateTime));
        this.fpsElement.textContent = `FPS: ${fps}`;
        this.frameCount = 0;
        this.fpsUpdateTime = currentTime;
      }
      
      const deltaTime = (currentTime - this.lastFrameTime) / 1000;
      this.lastFrameTime = currentTime;
      
      // Update based on view mode
      if (this.viewMode === ViewMode.Street && this.streetViewController) {
        this.streetViewController.update(deltaTime);
        
        // Update billboard rotations to face camera
        if (this.billboardRenderer) {
          this.billboardRenderer.updateBillboardRotations(this.camera.position);
        }
      } else {
        this.controls.update();
      }
    } else {
      if (this.viewMode === ViewMode.Street && this.streetViewController) {
        this.streetViewController.update(0.016); // Approximate 60fps
        
        if (this.billboardRenderer) {
          this.billboardRenderer.updateBillboardRotations(this.camera.position);
        }
      } else {
        this.controls.update();
      }
    }

    // Raycast for hover (only in aerial mode for now)
    if (this.viewMode === ViewMode.Aerial) {
      const cities = this.cityData.map(cd => cd.city);
      const hoveredBuilding = this.picker.raycast(this.camera, cities);

      if (this.onHover) {
        if (hoveredBuilding) {
          this.onHover(hoveredBuilding.path, hoveredBuilding.size);
        } else {
          this.onHover(null, 0);
        }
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
    for (const cd of this.cityData) {
      this.scene.remove(cd.city.getGroup());
      cd.city.dispose();
    }
    this.cityData = [];
  }

  destroy(): void {
    this.stop();
    this.dispose();
    window.removeEventListener('resize', this.handleResize);
    this.controls.dispose();
    this.picker.dispose();
    this.renderer.dispose();
    
    if (this.streetViewController) {
      this.streetViewController.dispose();
    }
    if (this.billboardRenderer) {
      this.billboardRenderer.dispose();
    }
  }

  // Street view mode methods
  
  getCurrentMode(): ViewMode {
    return this.viewMode;
  }

  switchToStreetView(): void {
    if (this.viewMode === ViewMode.Street || this.cityData.length === 0) return;
    
    // Save current orbit state
    this.savedOrbitState = {
      position: this.camera.position.clone(),
      target: this.controls.target.clone()
    };
    
    // Get city layout (use first city for now)
    const layout = this.cityData[0].city.getLayout();
    
    // Create collision system
    const collisionSystem = new CollisionSystem(layout.buildings);
    
    // Create street view controller
    this.streetViewController = new StreetViewController(
      this.camera,
      this.canvas,
      layout,
      collisionSystem
    );
    
    // Create billboard renderer
    this.billboardRenderer = new BillboardCityRenderer(
      layout,
      this.cityData[0].diffStatuses
    );
    
    // Add character mesh to billboard renderer
    const mesh = (this.streetViewController as any).character.getMesh();
    this.billboardRenderer.setCharacterMesh(mesh);
    
    // Replace city with billboard renderer
    for (const cd of this.cityData) {
      this.scene.remove(cd.city.getGroup());
    }
    this.scene.add(this.billboardRenderer.getGroup());
    
    // Disable orbit controls
    this.controls.enabled = false;
    
    // Set mode
    this.viewMode = ViewMode.Street;
  }

  switchToAerialView(): void {
    if (this.viewMode === ViewMode.Aerial) return;
    
    // Dispose street view components
    if (this.streetViewController) {
      this.streetViewController.dispose();
      this.streetViewController = null;
    }
    
    if (this.billboardRenderer) {
      this.scene.remove(this.billboardRenderer.getGroup());
      this.billboardRenderer.dispose();
      this.billboardRenderer = null;
    }
    
    // Restore 3D cities
    for (const cd of this.cityData) {
      this.scene.add(cd.city.getGroup());
    }
    
    // Restore orbit controls and camera
    this.controls.enabled = true;
    
    if (this.savedOrbitState) {
      this.camera.position.copy(this.savedOrbitState.position);
      this.controls.target.copy(this.savedOrbitState.target);
      this.controls.update();
    } else {
      this.frameAll();
    }
    
    // Set mode
    this.viewMode = ViewMode.Aerial;
  }
}
