import { Character } from './character';
import { moveOnLand } from './collision';
import type { CityScene, ViewMode } from './scene';
import { StreetView } from './streetView';
import { ThirdPersonCamera, MAX_PITCH, MIN_PITCH } from './thirdPersonCamera';

const TURN_SPEED = 1.8;
const PITCH_SPEED = 1.2;
const FOLLOW_DISTANCE = 1.3;

function isTyping(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement
  );
}

/** Keyboard and pointer input for the two walking modes, plus the camera work. */
export class Explorer {
  onError: ((message: string) => void) | null = null;
  onStatus: ((message: string) => void) | null = null;
  /** Called with where the walker stands when the interact key is pressed. */
  onInteract: ((x: number, z: number) => void) | null = null;

  private mode: ViewMode = 'orbit';
  private readonly keys = new Set<string>();
  private readonly character = new Character();
  private readonly follow: ThirdPersonCamera;
  private readonly street: StreetView;
  private readonly stopFrame: () => void;
  private readonly walkable = (x: number, z: number): boolean => this.scene.isWalkable(x, z);
  private dragging = false;
  private lastX = 0;
  private lastY = 0;
  private loadingStarted = false;
  private locked = false;

  constructor(
    private readonly scene: CityScene,
    private readonly canvas: HTMLCanvasElement,
  ) {
    this.follow = new ThirdPersonCamera(scene.camera);
    this.street = new StreetView(scene.camera);
    this.character.object.visible = false;
    scene.extras.add(this.character.object);
    this.stopFrame = scene.onFrame(this.update);

    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    canvas.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    canvas.addEventListener('wheel', this.onWheel, { passive: true });
    document.addEventListener('pointerlockchange', this.onLockChange);
    document.addEventListener('mousemove', this.onLockMove);
  }

  get viewMode(): ViewMode {
    return this.mode;
  }

  /** Where the walker stands and which way the view faces, for the minimap. */
  get walker(): { x: number; z: number; yaw: number } {
    if (this.mode === 'character') {
      const position = this.character.object.position;
      return { x: position.x, z: position.z, yaw: this.follow.yaw };
    }
    return { x: this.street.position.x, z: this.street.position.z, yaw: this.street.yaw };
  }

  /** True while the mouse is captured for full look control. */
  get mouseLocked(): boolean {
    return this.locked;
  }

  /** Captures the mouse so it turns the view directly, or releases it again. */
  toggleMouse(): void {
    if (this.mode === 'orbit') return;
    if (document.pointerLockElement === this.canvas) {
      document.exitPointerLock();
      return;
    }
    // Browsers refuse the request without a user gesture, so the failure is expected.
    void Promise.resolve(this.canvas.requestPointerLock()).catch(() => undefined);
  }

  setMode(mode: ViewMode): void {
    if (mode === this.mode) return;
    const previous = this.mode;
    this.mode = mode;
    this.keys.clear();
    this.dragging = false;

    if (mode === 'orbit') {
      this.character.object.visible = false;
      this.scene.setOrbitEnabled(true);
      this.scene.frameAll(true);
      return;
    }

    if (previous === 'orbit') {
      this.reset();
    } else if (previous === 'street') {
      // Carry on from where the first-person camera stood.
      this.character.place(this.street.position.x, this.street.position.z, this.street.yaw);
      this.follow.yaw = this.street.yaw;
      this.follow.pitch = -0.1;
      this.follow.distance = FOLLOW_DISTANCE;
    } else {
      // Drop the first-person camera where the walker stands.
      const position = this.character.object.position;
      this.street.position.set(position.x, 0, position.z);
      this.street.yaw = this.follow.yaw;
      this.street.pitch = 0;
    }

    this.scene.setOrbitEnabled(false);
    this.character.object.visible = mode === 'character';
    if (mode === 'character') void this.ensureCharacter();
  }

  /** Drops the walker on the road nearest the city centre. */
  reset(): void {
    const spawn = this.scene.spawnPoint();
    const heading = spawn.axis === 'z' ? 0 : Math.PI / 2;

    this.character.place(spawn.x, spawn.z, heading);
    this.street.position.set(spawn.x, 0, spawn.z);
    this.street.yaw = heading;
    this.street.pitch = 0;
    this.follow.yaw = heading;
    this.follow.pitch = -0.1; // Look slightly downward
    this.follow.distance = FOLLOW_DISTANCE;
    if (this.mode === 'street') this.street.apply();
  }

  dispose(): void {
    this.stopFrame();
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    this.canvas.removeEventListener('wheel', this.onWheel);
    document.removeEventListener('pointerlockchange', this.onLockChange);
    document.removeEventListener('mousemove', this.onLockMove);
    this.character.dispose();
  }

  private async ensureCharacter(): Promise<void> {
    if (this.loadingStarted) return;
    this.loadingStarted = true;
    this.onStatus?.('Loading the character…');
    try {
      await this.character.load();
      this.onStatus?.('');
    } catch {
      this.onError?.('The character model could not be loaded, so walking is unavailable.');
    }
  }

  private readonly update = (delta: number): void => {
    if (this.mode === 'orbit') return;

    const forward = this.pressed('KeyW', 'ArrowUp') - this.pressed('KeyS', 'ArrowDown');
    const strafe = this.pressed('KeyD', 'ArrowRight') - this.pressed('KeyA', 'ArrowLeft');
    const turn = this.axis('KeyQ') - this.axis('KeyE');
    const tilt = this.axis('PageUp') - this.axis('PageDown');
    const sprint = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    const crouch = this.keys.has('KeyC');

    // Sub-step movement to prevent tunneling at high speeds
    const maxStepSize = 0.5; // Maximum distance per sub-step
    const speed = sprint ? 4.0 : 2.0; // Approximate max speed
    const distance = speed * delta;
    const steps = Math.max(1, Math.ceil(distance / maxStepSize));
    const subDelta = delta / steps;

    if (this.mode === 'character') {
      this.follow.yaw += turn * TURN_SPEED * delta;
      const position = this.character.object.position;

      // Sub-step the character movement
      for (let i = 0; i < steps; i++) {
        const beforeX = position.x;
        const beforeZ = position.z;
        this.character.update(
          subDelta,
          {
            forward,
            strafe,
            sprint,
            crouch,
            jump: this.keys.has('Space'),
            viewYaw: this.follow.yaw,
          },
          this.scene.collision,
        );
        const moved = moveOnLand(beforeX, beforeZ, position.x, position.z, this.walkable);
        position.x = moved.x;
        position.z = moved.z;
      }

      this.follow.update(position, delta, this.scene.collision);
      return;
    }

    this.street.turn(turn * TURN_SPEED * delta, tilt * PITCH_SPEED * delta);

    // Sub-step the street view movement
    for (let i = 0; i < steps; i++) {
      const beforeX = this.street.position.x;
      const beforeZ = this.street.position.z;
      this.street.update(subDelta, { forward, strafe, run: sprint }, this.scene.collision);
      const moved = moveOnLand(
        beforeX,
        beforeZ,
        this.street.position.x,
        this.street.position.z,
        this.walkable,
      );
      this.street.position.set(moved.x, 0, moved.z);
    }
    this.street.apply();
  };

  private axis(code: string): number {
    return this.keys.has(code) ? 1 : 0;
  }

  private pressed(...codes: string[]): number {
    return codes.some((code) => this.keys.has(code)) ? 1 : 0;
  }

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    if (this.mode === 'orbit' || isTyping(event.target)) return;
    if (event.code === 'ControlLeft' || event.code === 'ControlRight') {
      if (!event.repeat) this.toggleMouse();
      return;
    }
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.code === 'KeyF') {
      if (!event.repeat) {
        const walker = this.walker;
        this.onInteract?.(walker.x, walker.z);
      }
      return;
    }
    this.keys.add(event.code);
    const onButton = event.target instanceof HTMLButtonElement;
    if (!onButton && (event.code === 'Space' || event.code.startsWith('Arrow'))) {
      event.preventDefault();
    }
  };

  private readonly onKeyUp = (event: KeyboardEvent): void => {
    this.keys.delete(event.code);
  };

  private readonly onBlur = (): void => {
    this.keys.clear();
    this.dragging = false;
  };

  private readonly onLockChange = (): void => {
    this.locked = document.pointerLockElement === this.canvas;
    if (!this.locked) this.dragging = false;
  };

  private readonly onLockMove = (event: MouseEvent): void => {
    if (!this.locked || this.mode === 'orbit') return;
    if (this.mode === 'character') this.follow.rotate(event.movementX, event.movementY);
    else this.street.rotate(event.movementX, event.movementY);
  };

  private readonly onPointerDown = (event: PointerEvent): void => {
    if (this.mode === 'orbit' || this.locked || event.button !== 0) return;
    this.dragging = true;
    this.lastX = event.clientX;
    this.lastY = event.clientY;
  };

  private readonly onPointerMove = (event: PointerEvent): void => {
    if (!this.dragging) return;
    const dx = event.clientX - this.lastX;
    const dy = event.clientY - this.lastY;
    this.lastX = event.clientX;
    this.lastY = event.clientY;
    if (this.mode === 'character') this.follow.rotate(dx, dy);
    else this.street.rotate(dx, dy);
  };

  private readonly onPointerUp = (): void => {
    this.dragging = false;
  };

  private readonly onWheel = (event: WheelEvent): void => {
    // Orbit mode zooms through the orbit controls, so only walking modes act here.
    const pitchDelta = event.deltaY * 0.001;
    if (this.mode === 'character') {
      this.follow.pitch = Math.max(MIN_PITCH, Math.min(MAX_PITCH, this.follow.pitch + pitchDelta));
    } else if (this.mode === 'street') {
      this.street.turn(0, -pitchDelta);
    }
  };
}
