# Design Document: GTA-Style Navigation

## Overview

This design transforms the repo-city visualization from a top-down orbital camera view into an immersive street-level experience inspired by Grand Theft Auto navigation mechanics. Users will control a character that walks through the repository city at ground level, with buildings represented as 2D billboard sprites that always face the camera.

The feature introduces a dual-mode system: users can toggle between the existing "Aerial View" (orbit controls with 3D boxes) and the new "Street View" (character-based navigation with 2D billboards). This preserves existing functionality while adding a novel exploration paradigm.

### Key Design Decisions

1. **Billboard Rendering**: Buildings are rendered as 2D textured sprites (billboards) that always face the camera rather than 3D boxes, improving performance and providing a distinct visual style
2. **Mode Toggle**: Both visualization modes coexist, selectable via UI toggle, to preserve existing workflows
3. **Spatial Partitioning**: Collision detection uses a grid-based spatial hash to avoid O(n) checks against all buildings
4. **Pointer Lock**: Mouse capture uses the Pointer Lock API with graceful fallback to arrow keys for camera control
5. **Instanced Rendering**: Billboard sprites use Three.js InstancedMesh for efficient rendering of thousands of buildings

## Architecture

### Component Hierarchy

```
SceneManager (modified)
├── StreetViewController (new)
│   ├── Character (new)
│   ├── GTAControls (new)
│   └── CollisionSystem (new)
├── BillboardCityRenderer (new)
│   ├── Billboard sprite instances
│   ├── Ground plane
│   └── Character mesh (capsule)
└── Existing components (City, Picker, OrbitControls)
```

### Mode State Management

The `SceneManager` will track the current view mode:

```typescript
enum ViewMode {
  Aerial = 'aerial',
  Street = 'street'
}
```

When switching modes:
- **Aerial → Street**: Store current orbit camera position, spawn character at city center, initialize street controls
- **Street → Aerial**: Store character position, restore orbit camera, re-enable orbit controls

### Data Flow

```mermaid
graph TD
    A[User Input] --> B{Current Mode?}
    B -->|Aerial| C[OrbitControls]
    B -->|Street| D[GTAControls]
    D --> E[Character Position Update]
    E --> F[CollisionSystem Check]
    F -->|Valid| G[Apply Movement]
    F -->|Collision| H[Cancel Movement]
    G --> I[Update Camera to Follow]
    I --> J[Render Billboard City]
    C --> K[Render 3D Box City]
```

## Components and Interfaces

### 1. StreetViewController

**Purpose**: Orchestrates street-level navigation, managing character state, input handling, and camera following.

**Interface**:
```typescript
class StreetViewController {
  constructor(
    camera: PerspectiveCamera,
    canvas: HTMLCanvasElement,
    cityLayout: CityLayout,
    collisionSystem: CollisionSystem
  );
  
  update(deltaTime: number): void;
  getCharacterPosition(): Vector3;
  getCameraPosition(): Vector3;
  dispose(): void;
  
  // Internal components
  private character: Character;
  private controls: GTAControls;
  private camera: PerspectiveCamera;
  private cameraDistance: number;
  private cameraHeight: number;
}
```

**Responsibilities**:
- Create and manage Character instance
- Create and manage GTAControls instance
- Update character position based on input (via controls)
- Check collisions and constrain movement
- Update camera to follow character with smooth damping
- Handle camera zoom via mouse wheel
- Toggle character mesh visibility based on camera distance

### 2. Character

**Purpose**: Represents the user-controlled avatar with position, facing direction, and movement state.

**Interface**:
```typescript
class Character {
  position: Vector3;
  facing: number; // yaw rotation in radians
  velocity: Vector3;
  moveSpeed: number; // 5 units/sec
  sprintMultiplier: number; // 2x
  height: number; // 1.7 units
  
  update(deltaTime: number): void;
  setMovement(forward: number, right: number, sprint: boolean): void;
  getMesh(): Mesh | null;
  dispose(): void;
}
```

**Responsibilities**:
- Store character position, facing direction, velocity
- Update position based on velocity and delta time
- Provide capsule mesh for third-person rendering (1.7 units tall, 0.5 diameter)
- Hide mesh when in first-person mode (camera distance < 0.5)
- Rotate mesh to face movement direction

### 3. GTAControls

**Purpose**: Handle keyboard and mouse input for character movement and camera rotation.

**Interface**:
```typescript
class GTAControls {
  constructor(canvas: HTMLCanvasElement);
  
  getMovementInput(): { forward: number; right: number; sprint: boolean };
  getCameraRotation(): { yaw: number; pitch: number };
  getZoomDelta(): number;
  
  update(deltaTime: number): void;
  enablePointerLock(): void;
  dispose(): void;
  
  // Configuration
  mouseSensitivity: number; // 0.002
  keyboardRotationSpeed: number; // Math.PI / 2 (90 deg/sec)
  minPitch: number; // -89 degrees
  maxPitch: number; // 89 degrees
}
```

**Responsibilities**:
- Listen to keyboard events (WASD, Shift, Arrow keys)
- Listen to mouse movement (with Pointer Lock API if available)
- Listen to mouse wheel for zoom
- Track pressed keys and accumulate rotation
- Provide current movement vector and camera angles
- Handle Escape key to release pointer lock
- Display on-screen keyboard instructions on first activation

**Input Mapping**:
- W/S: forward/backward movement (-1 to 1)
- A/D: strafe left/right (-1 to 1)
- Shift: sprint flag
- Mouse X: horizontal rotation (yaw)
- Mouse Y: vertical rotation (pitch)
- Arrow Left/Right: horizontal rotation fallback
- Arrow Up/Down: vertical rotation fallback
- Mouse Wheel: zoom delta

### 4. CollisionSystem

**Purpose**: Spatial partitioning and collision detection to prevent character from walking through buildings.

**Interface**:
```typescript
class CollisionSystem {
  constructor(buildings: Building[], cellSize: number = 5);
  
  checkCollision(position: Vector3, radius: number): boolean;
  resolveCollision(
    currentPos: Vector3,
    desiredPos: Vector3,
    radius: number
  ): Vector3;
  
  private spatialGrid: Map<string, Building[]>;
  private cellSize: number;
}
```

**Responsibilities**:
- Build spatial hash grid from building positions
- Check if a position collides with any building (within 0.5 unit threshold)
- Resolve collisions by constraining movement (sliding along edges)
- Use AABB (axis-aligned bounding box) collision for rectangular building footprints
- Only check buildings in nearby grid cells (10-unit radius)

**Spatial Grid Structure**:
- Cell size: 5 units
- Grid key: `${Math.floor(x / cellSize)},${Math.floor(z / cellSize)}`
- Each cell contains array of buildings whose footprints overlap that cell

### 5. BillboardCityRenderer

**Purpose**: Render buildings as 2D billboards, ground plane, and character mesh.

**Interface**:
```typescript
class BillboardCityRenderer {
  constructor(layout: CityLayout, diffStatuses?: Map<string, DiffStatus>);
  
  getGroup(): Group;
  updateColors(diffStatuses: Map<string, DiffStatus> | null): void;
  setCharacterMesh(mesh: Mesh | null): void;
  dispose(): void;
  
  private billboardMesh: InstancedMesh;
  private groundPlane: Mesh;
  private characterMesh: Mesh | null;
  private buildings: Building[];
}
```

**Responsibilities**:
- Create billboard sprite instances for each building
- Create ground plane mesh (y=0, neutral gray 0x808080)
- Add character mesh to scene when provided
- Update billboard colors based on diff mode
- Implement billboard rotation to always face camera (using Three.js `SpriteMaterial` or custom shader)
- Use instanced rendering for performance

**Billboard Implementation**:
- Geometry: PlaneGeometry (1 unit wide, height from building data)
- Material: MeshBasicMaterial with texture and transparency
- Texture: Generated programmatically (colored rectangle PNG)
- Rotation: Updated in shader or via LookAt to face camera
- Color: From `colorForExtension()` or `DIFF_COLORS`

### 6. SceneManager (Modifications)

**Purpose**: Extended to support dual-mode toggling and street view orchestration.

**New Methods**:
```typescript
class SceneManager {
  // ... existing methods ...
  
  switchToStreetView(): void;
  switchToAerialView(): void;
  getCurrentMode(): ViewMode;
  
  private viewMode: ViewMode;
  private streetViewController: StreetViewController | null;
  private billboardRenderer: BillboardCityRenderer | null;
  private savedOrbitState: { position: Vector3; target: Vector3 } | null;
  private savedCharacterState: { position: Vector3; facing: number } | null;
}
```

**Responsibilities**:
- Manage view mode state
- Create/destroy StreetViewController when switching modes
- Create/destroy BillboardCityRenderer when switching modes
- Save/restore camera state between mode switches
- Route update calls to appropriate controller based on mode

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system—essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Movement Direction Consistency

*For any* character facing direction and movement input (W/A/S/D), the resulting velocity vector SHALL align with the specified direction relative to the facing angle: forward (W) produces movement in facing direction, backward (S) produces movement opposite to facing, left strafe (A) produces movement 90° left of facing, and right strafe (D) produces movement 90° right of facing.

**Validates: Requirements 1.1, 1.2, 1.3, 1.4**

### Property 2: Sprint Speed Multiplier

*For any* movement input, when the Shift key is held, the character velocity magnitude SHALL be exactly 2x the base movement speed, maintaining 10 units/sec during sprint and 5 units/sec during normal walking.

**Validates: Requirements 1.5, 1.7, 1.8**

### Property 3: Mouse-to-Camera Rotation Mapping

*For any* horizontal mouse movement delta, the camera yaw SHALL change proportionally in the same direction, and for any vertical mouse movement delta, the camera pitch SHALL change proportionally with clamping between -89° and 89°.

**Validates: Requirements 2.1, 2.2, 2.3**

### Property 4: Camera Orientation Stability

*For any* camera orientation, when no input is received, the camera yaw and pitch SHALL remain unchanged over time (no drift).

**Validates: Requirements 2.4**

### Property 5: Camera Following Behavior

*For any* character position and facing direction, the camera SHALL converge toward a position 3 units behind and 1.5 units above the character's eye level using a damping factor of 0.1.

**Validates: Requirements 2.5, 2.6**

### Property 6: Camera Distance Constraints

*For any* zoom operation (mouse wheel scroll), the camera distance from character SHALL remain clamped within [0.1, 10] units, with each scroll increment changing distance by exactly 0.5 units (before clamping).

**Validates: Requirements 2.7, 2.8, 2.9, 2.10**

### Property 7: Billboard Color Mapping

*For any* building with a file extension, the billboard color SHALL match the value returned by `colorForExtension()` for that extension, or SHALL match the diff status color when diff mode is active.

**Validates: Requirements 3.4, 3.7**

### Property 8: Billboard Dimensions Consistency

*For any* building in the layout, the corresponding billboard height SHALL equal the building's height value from layout data, and the billboard width SHALL be fixed at exactly 1 unit.

**Validates: Requirements 3.5, 3.6**

### Property 9: Collision Detection and Prevention

*For any* character movement that would result in a position within 0.5 units of a building's rectangular collision box (1x1 footprint), the navigation system SHALL prevent the movement and maintain the character's previous valid position, or produce a sliding vector when moving at an angle to building edges.

**Validates: Requirements 4.1, 4.2, 4.3, 4.5, 4.6**

### Property 10: Character Ground Constraint

*For any* character movement or position update, the character's y-coordinate SHALL always equal 0 (ground level).

**Validates: Requirements 5.2**

### Property 11: Character Height Invariant

*For any* character instance, the character height property SHALL equal 1.7 units, and the camera eye level SHALL be positioned at character.y + 1.6 units.

**Validates: Requirements 5.4, 5.5**

### Property 12: Raycasting Accuracy

*For any* camera orientation and scene with buildings, raycasting from the camera center SHALL correctly detect the intersected billboard (if any) within the camera frustum.

**Validates: Requirements 6.2**

### Property 13: Mode-Specific Control State

*For any* view mode state, when in street-level mode, orbit controls SHALL be disabled and GTA controls SHALL be enabled; when in aerial mode, orbit controls SHALL be enabled and GTA controls SHALL be disabled.

**Validates: Requirements 7.3**

### Property 14: Camera State Preservation Across Mode Switches

*For any* camera state, switching from aerial to street mode and then back to aerial mode SHALL restore the original camera position and orientation (round-trip preservation).

**Validates: Requirements 7.6**

### Property 15: Character Mesh Visibility Based on Camera Distance

*For any* camera distance greater than 0.5 units from the character, the character mesh SHALL be visible; for any camera distance less than or equal to 0.5 units, the character mesh SHALL be hidden.

**Validates: Requirements 8.1, 8.4**

### Property 16: Character Mesh Properties

*For any* character mesh instance, the mesh SHALL have dimensions of 1.7 units tall and 0.5 units diameter, and SHALL be colored 0x4CAF50 (green).

**Validates: Requirements 8.2, 8.3**

### Property 17: Character Mesh Rotation Alignment

*For any* character with non-zero velocity, the character mesh SHALL rotate to face the direction of the velocity vector (movement direction).

**Validates: Requirements 8.5**

### Property 18: Frustum Culling Correctness

*For any* camera frustum and set of building positions, only buildings whose positions lie within the frustum volume SHALL be included in the render list.

**Validates: Requirements 9.2**

### Property 19: Distance-Based LOD Switching

*For any* building, if its distance from the camera exceeds 50 units, it SHALL use low-resolution textures; otherwise, it SHALL use high-resolution textures.

**Validates: Requirements 9.3**

### Property 20: Collision Query Radius Constraint

*For any* character position, the collision system SHALL only check collisions with buildings whose centers lie within a 10-unit radius of the character.

**Validates: Requirements 9.6**

### Property 21: Keyboard Camera Rotation Speed

*For any* arrow key press duration, the camera rotation change SHALL equal 90 degrees per second of key press (π/2 radians per second).

**Validates: Requirements 10.1, 10.2**

### Property 22: Character Spawn Position Calculation

*For any* city layout, when street-level mode is activated, the character SHALL spawn at the geometric center of the city with y=0, or at the midpoint between two city centers when two cities are loaded.

**Validates: Requirements 11.1, 11.3**

### Property 23: Character Initial Facing Direction

*For any* city layout with varying building density, the character SHALL face toward the direction of the largest building cluster (highest density region).

**Validates: Requirements 11.2**

### Property 24: Initial Camera Position in Street Mode

*For any* character spawn position and facing direction, when street-level mode starts, the camera SHALL be positioned exactly 3 units behind and 1.5 units above the character.

**Validates: Requirements 11.4**

## Data Models

### Character State

```typescript
interface CharacterState {
  position: Vector3;      // Current world position (y always 0)
  facing: number;         // Yaw rotation in radians
  velocity: Vector3;      // Current velocity vector
  isMoving: boolean;      // Whether character is currently moving
  isSprinting: boolean;   // Whether sprint is active
}
```

### Camera State

```typescript
interface CameraState {
  yaw: number;           // Horizontal rotation in radians
  pitch: number;         // Vertical rotation in radians (clamped -89 to 89 deg)
  distance: number;      // Distance from character (0.1 to 10 units)
  targetPosition: Vector3; // Character position (target)
}
```

### Collision Shape

```typescript
interface CollisionBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}
```

Buildings are treated as rectangular collision boxes with:
- Width: 1 unit
- Depth: 1 unit
- Center: `(building.x, building.z)`

### Billboard Sprite Data

```typescript
interface BillboardSprite {
  position: Vector3;      // Building position
  height: number;         // Visual height
  color: Color;           // Material color
  buildingRef: Building;  // Reference to source building data
}
```

## Error Handling

### Pointer Lock Unavailability

**Scenario**: Browser doesn't support Pointer Lock API or user denies permission.

**Handling**:
1. `GTAControls` detects unavailability via `document.pointerLockElement === undefined`
2. Falls back to arrow key camera control exclusively
3. Displays message: "Mouse camera control unavailable. Use arrow keys to look around."

### Performance Degradation

**Scenario**: Frame rate drops below 30 FPS in street view.

**Handling**:
1. Performance monitor in `SceneManager` tracks frame times
2. When FPS < 30 for 2 consecutive seconds, log warning: "Performance warning: Street view FPS below 30"
3. Consider reducing render distance or billboard count in future optimization

### Collision System Failures

**Scenario**: Character gets stuck or clips through buildings.

**Handling**:
1. `CollisionSystem.resolveCollision()` performs maximum 3 iterations to find valid position
2. If no valid position found, return current position (no movement)
3. Log warning with character and building positions for debugging

### No Buildings in Layout

**Scenario**: City layout contains fewer than 1 building.

**Handling**:
1. `StreetViewController` checks `cityLayout.buildings.length`
2. If zero, spawn character at (0, 0, 0) facing north (0 radians)
3. If 1-9, spawn 10 units south of center facing north (per requirement 11.5)

### Mode Switch During Animation

**Scenario**: User toggles mode while camera animation is in progress.

**Handling**:
1. Cancel any ongoing animation by calling `cancelAnimationFrame()` on animation ID
2. Immediately apply mode switch logic
3. No state corruption—each mode has isolated state

## Testing Strategy

This feature is primarily UI/rendering-focused with interactive controls and visual effects. Property-based testing is not applicable here because the feature involves:
- UI rendering and layout (billboards, camera, ground plane)
- Interactive input handling (keyboard, mouse, pointer lock)
- Visual behaviors (camera following, sprite rotation, character visibility)
- Animation and smooth transitions

**Property-based testing is NOT suitable** for this feature. Instead, the testing strategy will use:

### Unit Tests

Unit tests verify individual components in isolation using mocked dependencies:

**Character Tests**:
- Verify character spawns at specified position
- Verify `setMovement()` updates velocity correctly
- Verify sprint multiplier applies when sprint=true
- Verify position updates based on velocity and deltaTime
- Verify mesh visibility toggles based on camera distance

**GTAControls Tests**:
- Verify WASD keys produce correct movement input
- Verify Shift key sets sprint flag
- Verify arrow keys produce rotation deltas
- Verify mouse movement accumulates rotation (with mock pointer lock)
- Verify pitch clamping between -89 and +89 degrees
- Verify mouse wheel produces zoom delta

**CollisionSystem Tests**:
- Verify spatial grid correctly partitions buildings
- Verify `checkCollision()` returns true when position overlaps building footprint
- Verify `checkCollision()` returns false when position is clear
- Verify `resolveCollision()` prevents movement into buildings
- Verify `resolveCollision()` allows sliding along building edges

**BillboardCityRenderer Tests**:
- Verify billboard instances created for each building in layout
- Verify billboard colors match extension colors
- Verify billboard colors update when diff mode changes
- Verify ground plane exists at y=0
- Verify character mesh added to group when provided

**StreetViewController Tests**:
- Verify camera follows character position with damping
- Verify camera respects min/max distance constraints
- Verify character mesh visibility based on camera distance
- Verify collision resolution prevents movement into buildings

### Integration Tests

Integration tests verify the interaction between components and the full mode switching flow:

**Mode Switching**:
- Load a city in aerial view
- Switch to street view
- Verify billboard renderer created and orbit controls disabled
- Verify character spawns at city center
- Simulate movement input and verify character position changes
- Switch back to aerial view
- Verify 3D city restored and orbit controls re-enabled

**Raycasting from Street View**:
- Enter street view
- Position camera facing specific building
- Verify raycast detects targeted building
- Verify file information overlay displays correct path and size

**Collision Detection End-to-End**:
- Enter street view in a city with buildings
- Move character toward a building
- Verify character stops at collision threshold (0.5 units)
- Verify character can slide along building edge

**Performance Under Load**:
- Load city with 5000 buildings
- Enter street view
- Verify frame rate remains above 30 FPS
- Verify spatial grid limits collision checks to nearby buildings

### Visual Regression Tests

Visual tests capture screenshots and compare against baseline images:

- Aerial view rendering (baseline preservation)
- Street view with billboards and ground plane
- Character mesh rendering in third-person view
- Character mesh hidden in first-person view
- Billboard color transitions when toggling diff mode

### Accessibility Tests

- Verify keyboard-only navigation works without mouse
- Verify arrow keys rotate camera at specified speed
- Verify Tab key allows focus on mode toggle button
- Verify Escape key releases pointer lock
- Verify on-screen keyboard instructions display on first street view activation
- Verify repository summary updates for screen readers

### Manual Testing Checklist

Manual tests for perceptual qualities that are difficult to automate:

- Camera follows character smoothly without jitter
- Billboards always face camera from any angle
- Character rotation aligns with movement direction
- Sprint feels noticeably faster than walk
- Camera zoom feels smooth and responsive
- Pointer lock activates/deactivates correctly
- Reduced motion preference disables animations
- Performance remains smooth with 5000 buildings

### Test Configuration

**Unit Test Framework**: Vitest (existing project framework)

**Test File Structure**:
```
tests/
  scene/
    streetViewController.test.ts
    character.test.ts
    gtaControls.test.ts
    collisionSystem.test.ts
    billboardCityRenderer.test.ts
  integration/
    streetViewMode.test.ts
```

**Mock Strategy**:
- Mock Three.js objects (PerspectiveCamera, Mesh, InstancedMesh) using Vitest mocks
- Mock Pointer Lock API in GTAControls tests
- Mock requestAnimationFrame for deterministic timing in character movement tests

**Coverage Targets**:
- Minimum 80% line coverage for new components
- 100% coverage for collision detection logic (critical for UX)
- Integration tests cover all mode switching paths

