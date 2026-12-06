export class GTAControls {
  private canvas: HTMLCanvasElement;
  private pressedKeys: Set<string> = new Set();
  
  // Camera rotation state
  private yaw: number = 0;
  private pitch: number = 0;
  private zoomDelta: number = 0;
  
  // Configuration
  mouseSensitivity: number = 0.002;
  keyboardRotationSpeed: number = Math.PI / 2; // 90 deg/sec
  minPitch: number = -89 * (Math.PI / 180); // -89 degrees
  maxPitch: number = 89 * (Math.PI / 180); // 89 degrees
  
  private pointerLocked: boolean = false;
  private instructionsShown: boolean = false;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    
    // Keyboard event listeners
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    
    // Mouse wheel for zoom
    canvas.addEventListener('wheel', this.handleWheel, { passive: false });
    
    // Pointer lock events
    document.addEventListener('pointerlockchange', this.handlePointerLockChange);
    document.addEventListener('pointerlockerror', this.handlePointerLockError);
  }

  private handleKeyDown = (event: KeyboardEvent): void => {
    this.pressedKeys.add(event.code);
    
    // Handle Escape to release pointer lock
    if (event.code === 'Escape' && this.pointerLocked) {
      document.exitPointerLock();
    }
  };

  private handleKeyUp = (event: KeyboardEvent): void => {
    this.pressedKeys.delete(event.code);
  };

  private handleWheel = (event: WheelEvent): void => {
    event.preventDefault();
    this.zoomDelta = event.deltaY > 0 ? 0.5 : -0.5;
  };

  private handlePointerLockChange = (): void => {
    this.pointerLocked = document.pointerLockElement === this.canvas;
    
    if (this.pointerLocked) {
      this.canvas.addEventListener('mousemove', this.handleMouseMove);
    } else {
      this.canvas.removeEventListener('mousemove', this.handleMouseMove);
    }
  };

  private handlePointerLockError = (): void => {
    console.warn('Pointer lock error. Mouse camera control unavailable. Use arrow keys to look around.');
  };

  private handleMouseMove = (event: MouseEvent): void => {
    if (!this.pointerLocked) return;
    
    // Accumulate rotation from mouse movement
    this.yaw -= event.movementX * this.mouseSensitivity;
    this.pitch -= event.movementY * this.mouseSensitivity;
    
    // Clamp pitch
    this.pitch = Math.max(this.minPitch, Math.min(this.maxPitch, this.pitch));
  };

  enablePointerLock(): void {
    if (!this.instructionsShown) {
      console.log('Street View Controls: WASD to move, Shift to sprint, Mouse to look, Scroll to zoom, Arrow keys as fallback, Escape to release mouse');
      this.instructionsShown = true;
    }
    
    this.canvas.requestPointerLock?.();
  }

  getMovementInput(): { forward: number; right: number; sprint: boolean } {
    let forward = 0;
    let right = 0;
    
    // WASD movement
    if (this.pressedKeys.has('KeyW')) forward += 1;
    if (this.pressedKeys.has('KeyS')) forward -= 1;
    if (this.pressedKeys.has('KeyA')) right -= 1;
    if (this.pressedKeys.has('KeyD')) right += 1;
    
    // Sprint
    const sprint = this.pressedKeys.has('ShiftLeft') || this.pressedKeys.has('ShiftRight');
    
    return { forward, right, sprint };
  }

  getCameraRotation(): { yaw: number; pitch: number } {
    return { yaw: this.yaw, pitch: this.pitch };
  }

  getZoomDelta(): number {
    const delta = this.zoomDelta;
    this.zoomDelta = 0; // Reset after reading
    return delta;
  }

  update(deltaTime: number): void {
    // Arrow key rotation fallback
    if (this.pressedKeys.has('ArrowLeft')) {
      this.yaw += this.keyboardRotationSpeed * deltaTime;
    }
    if (this.pressedKeys.has('ArrowRight')) {
      this.yaw -= this.keyboardRotationSpeed * deltaTime;
    }
    if (this.pressedKeys.has('ArrowUp')) {
      this.pitch -= this.keyboardRotationSpeed * deltaTime;
    }
    if (this.pressedKeys.has('ArrowDown')) {
      this.pitch += this.keyboardRotationSpeed * deltaTime;
    }
    
    // Clamp pitch
    this.pitch = Math.max(this.minPitch, Math.min(this.maxPitch, this.pitch));
  }

  dispose(): void {
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    this.canvas.removeEventListener('wheel', this.handleWheel);
    this.canvas.removeEventListener('mousemove', this.handleMouseMove);
    document.removeEventListener('pointerlockchange', this.handlePointerLockChange);
    document.removeEventListener('pointerlockerror', this.handlePointerLockError);
    
    if (this.pointerLocked) {
      document.exitPointerLock();
    }
  }
}
