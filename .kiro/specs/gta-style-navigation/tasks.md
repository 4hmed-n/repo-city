# Implementation Plan: GTA-Style Navigation

## Overview

This implementation plan transforms the repo-city visualization from a top-down orbital camera view into an immersive street-level experience inspired by Grand Theft Auto navigation mechanics. The plan introduces character-based navigation with collision detection, billboard sprite rendering, and a dual-mode system that preserves the existing aerial view while adding the new street view.

## Tasks

- [x] 1. Set up core data structures and type definitions
  - Create TypeScript interfaces for Character, CameraState, CollisionBox, and BillboardSprite
  - Define ViewMode enum (Aerial, Street)
  - Add type definitions to `src/types.ts`
  - _Requirements: 5.1, 5.2, 5.4, 5.5_

- [x] 2. Implement Character component
  - [x] 2.1 Create Character class with position, velocity, and facing properties
    - Implement constructor accepting initial position
    - Initialize position (Vector3), facing (number), velocity (Vector3)
    - Set moveSpeed to 5 units/sec, sprintMultiplier to 2x, height to 1.7 units
    - _Requirements: 1.7, 1.8, 5.4_
  
  - [x] 2.2 Implement character movement logic
    - Implement `setMovement(forward, right, sprint)` method
    - Calculate velocity based on facing direction and input
    - Apply sprint multiplier when sprint is true
    - Implement `update(deltaTime)` to update position based on velocity
    - Constrain y-coordinate to 0 (ground level)
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 5.2_
  
  - [x] 2.3 Implement character mesh visualization
    - Create capsule mesh (1.7 units tall, 0.5 diameter) with color 0x4CAF50
    - Implement `getMesh()` method returning Mesh or null
    - Implement visibility toggle based on camera distance
    - Rotate mesh to face movement direction when velocity is non-zero
    - Implement `dispose()` method for cleanup
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5_

- [ ] 3. Implement GTAControls component
  - [ ] 3.1 Create GTAControls class with input tracking
    - Implement constructor accepting HTMLCanvasElement
    - Initialize keyboard event listeners for WASD and Shift keys
    - Initialize arrow key event listeners for camera rotation fallback
    - Track pressed keys in a Set or object
    - Set configuration: mouseSensitivity = 0.002, keyboardRotationSpeed = Math.PI / 2
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 10.1, 10.2_
  
  - [x] 3.2 Implement pointer lock and mouse input handling
    - Implement `enablePointerLock()` method using Pointer Lock API
    - Add mousemove listener to accumulate yaw and pitch deltas
    - Handle Escape key to release pointer lock
    - Implement graceful fallback when Pointer Lock is unavailable
    - Display message when pointer lock is unavailable: "Mouse camera control unavailable. Use arrow keys to look around."
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 10.5_
  
  - [x] 3.3 Implement camera rotation and zoom input methods
    - Implement `getCameraRotation()` returning { yaw, pitch }
    - Accumulate mouse X movement for yaw, mouse Y for pitch
    - Clamp pitch between -89 and 89 degrees
    - Implement `getZoomDelta()` using mouse wheel events
    - Implement `getMovementInput()` returning { forward, right, sprint }
    - Display on-screen keyboard instructions on first activation
    - _Requirements: 2.1, 2.2, 2.3, 2.7, 2.8, 10.6_
  
  - [x] 3.4 Implement update and disposal methods
    - Implement `update(deltaTime)` for keyboard-based rotation accumulation
    - Apply keyboardRotationSpeed (90 deg/sec) to arrow key rotation
    - Implement `dispose()` to remove all event listeners
    - _Requirements: 10.2_

- [x] 4. Implement CollisionSystem component
  - [x] 4.1 Create CollisionSystem class with spatial grid
    - Implement constructor accepting buildings array and cellSize (default 5)
    - Build spatial hash grid: Map<string, Building[]>
    - Populate grid by inserting buildings into cells they overlap
    - Use grid key format: `${Math.floor(x / cellSize)},${Math.floor(z / cellSize)}`
    - _Requirements: 4.2, 9.5, 9.6_
  
  - [x] 4.2 Implement collision detection logic
    - Implement `checkCollision(position, radius)` returning boolean
    - Query spatial grid for buildings in nearby cells (10-unit radius)
    - Check AABB collision: position within 0.5 units of building footprint
    - Treat each building as 1x1 rectangular collision box
    - _Requirements: 4.1, 4.2, 4.3, 9.6_
  
  - [x] 4.3 Implement collision resolution with sliding
    - Implement `resolveCollision(currentPos, desiredPos, radius)` returning Vector3
    - Perform up to 3 iterations to find valid position
    - If collision detected, test sliding along X and Z axes separately
    - Return current position if no valid position found after 3 iterations
    - Log warning when collision resolution fails with character and building positions
    - _Requirements: 4.5, 4.6_

- [ ] 5. Implement BillboardCityRenderer component
  - [x] 5.1 Create BillboardCityRenderer class structure
    - Implement constructor accepting CityLayout and optional diffStatuses
    - Initialize Three.js Group to hold all rendered objects
    - Store buildings array reference from layout
    - Initialize billboardMesh, groundPlane, characterMesh properties
    - _Requirements: 3.1_
  
  - [x] 5.2 Implement ground plane rendering
    - Create ground plane mesh at y=0 using PlaneGeometry
    - Set ground plane dimensions to cover city bounds with padding
    - Apply neutral gray color (0x808080) using MeshBasicMaterial
    - Rotate plane to horizontal orientation (rotateX(-Math.PI / 2))
    - Add ground plane to group
    - _Requirements: 5.1_
  
  - [x] 5.3 Implement billboard sprite creation with instanced rendering
    - Create PlaneGeometry (1 unit wide, unit height for scaling)
    - Create MeshBasicMaterial with side: DoubleSide and transparent: true
    - Create InstancedMesh for all buildings
    - Set matrix for each instance: position (x, z) and scale (1, height, 1)
    - Apply color from colorForExtension() or DIFF_COLORS
    - Update instanceMatrix and instanceColor
    - Add custom shader or use SpriteMaterial to make billboards face camera
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 9.1_
  
  - [x] 5.4 Implement billboard camera-facing rotation
    - In render loop or shader, calculate vector from billboard to camera
    - Rotate each billboard instance to face camera using LookAt or billboard shader
    - Ensure billboards always face camera regardless of camera position
    - _Requirements: 3.1, 3.2_
  
  - [x] 5.5 Implement color update and character mesh management
    - Implement `updateColors(diffStatuses)` to change billboard colors
    - Iterate through instances and update colors based on diff mode
    - Implement `setCharacterMesh(mesh)` to add/remove character mesh from group
    - Implement `getGroup()` returning the Three.js Group
    - Implement `dispose()` for cleanup
    - _Requirements: 3.7_

- [ ] 6. Implement StreetViewController orchestrator
  - [~] 6.1 Create StreetViewController class structure
    - Implement constructor accepting camera, canvas, cityLayout, collisionSystem
    - Initialize Character instance at city center (spawn position calculation)
    - Initialize GTAControls instance
    - Set camera distance to 3 units, camera height to 1.5 units above character
    - Calculate initial character facing direction toward largest building cluster
    - _Requirements: 11.1, 11.2, 11.3, 11.4_
  
  - [~] 6.2 Implement character position update logic
    - In `update(deltaTime)`, get movement input from GTAControls
    - Pass movement input to Character.setMovement()
    - Call Character.update(deltaTime) to compute new position
    - Use CollisionSystem to check and resolve collisions
    - Apply resolved position to Character
    - _Requirements: 1.6, 4.4, 4.5_
  
  - [~] 6.3 Implement camera following with damping
    - Calculate target camera position: 3 units behind and 1.5 units above character
    - Use camera rotation (yaw, pitch) from GTAControls to compute offset
    - Apply damping factor 0.1 to smoothly interpolate camera position
    - Clamp camera distance between 0.1 and 10 units based on zoom delta
    - Update camera orientation to look at character position
    - _Requirements: 2.5, 2.6, 2.9, 2.10_
  
  - [~] 6.4 Implement character mesh visibility and disposal
    - Toggle character mesh visibility based on camera distance (hide if < 0.5 units)
    - Implement `getCharacterPosition()` returning Vector3
    - Implement `getCameraPosition()` returning Vector3
    - Implement `dispose()` to clean up Character and GTAControls
    - _Requirements: 8.1, 8.4_

- [~] 7. Checkpoint - Verify core navigation components
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 8. Extend SceneManager for dual-mode support
  - [~] 8.1 Add view mode state management to SceneManager
    - Add viewMode property (ViewMode enum)
    - Add streetViewController, billboardRenderer properties
    - Add savedOrbitState, savedCharacterState properties
    - Initialize viewMode to ViewMode.Aerial
    - _Requirements: 7.1_
  
  - [~] 8.2 Implement switchToStreetView method
    - Save current orbit camera position and target
    - Create CollisionSystem with buildings from current city layout
    - Create StreetViewController with camera, canvas, layout, collision system
    - Create BillboardCityRenderer with layout and diff statuses
    - Add billboard group to scene, remove existing 3D city
    - Disable orbit controls, set viewMode to Street
    - _Requirements: 7.2, 7.3, 7.6_
  
  - [~] 8.3 Implement switchToAerialView method
    - Save current character position and facing
    - Dispose StreetViewController and BillboardCityRenderer
    - Restore 3D city to scene
    - Restore saved orbit camera position and target, or call frameAll()
    - Enable orbit controls, set viewMode to Aerial
    - _Requirements: 7.4, 7.5, 7.6_
  
  - [~] 8.4 Update animate loop to route to active controller
    - In animate loop, check current viewMode
    - If Street mode, call streetViewController.update(deltaTime)
    - If Aerial mode, update orbit controls as before
    - Ensure raycasting works in both modes (City vs BillboardCityRenderer)
    - _Requirements: 6.1, 6.2_
  
  - [~] 8.5 Implement getCurrentMode and handle two-city scenarios
    - Implement `getCurrentMode()` returning ViewMode
    - Handle character spawn for two cities: spawn at midpoint between centers
    - Handle street view for cities with < 10 buildings: spawn 10 units south facing north
    - _Requirements: 11.3, 11.5_

- [ ] 9. Add UI controls for mode toggle
  - [~] 9.1 Create mode toggle button in HTML/UI
    - Add "Street View" / "Aerial View" toggle button to controls panel
    - Position button near existing legend and stats controls
    - Apply consistent styling with existing UI controls
    - _Requirements: 7.1_
  
  - [~] 9.2 Connect toggle button to SceneManager mode switching
    - Add event listener to toggle button
    - Call sceneManager.switchToStreetView() when "Street View" clicked
    - Call sceneManager.switchToAerialView() when "Aerial View" clicked
    - Update button label based on current mode
    - _Requirements: 7.2, 7.4_
  
  - [~] 9.3 Implement keyboard accessibility for toggle button
    - Ensure toggle button is reachable via Tab key
    - Implement focus styles for button
    - Ensure button activates on Enter/Space key press
    - _Requirements: 10.3_

- [ ] 10. Implement raycasting for building information in street view
  - [~] 10.1 Extend BillboardCityRenderer with raycast method
    - Implement `raycastBuilding(raycaster)` method similar to City class
    - Raycast against billboardMesh (InstancedMesh)
    - Return Building object from buildings array based on instanceId
    - Return null if no intersection
    - _Requirements: 6.2_
  
  - [~] 10.2 Update SceneManager raycasting to work in both modes
    - Modify animate loop raycasting to check current view mode
    - If Street mode, raycast against BillboardCityRenderer
    - If Aerial mode, raycast against City as before
    - Update tooltip with file path and size
    - _Requirements: 6.1, 6.3, 6.4_
  
  - [~] 10.3 Implement click interaction for billboards
    - Extend Picker or add click handler in StreetViewController
    - On click, log file path to console if building is targeted
    - Ensure click detection works with Pointer Lock active
    - _Requirements: 6.5_

- [ ] 11. Implement performance optimizations
  - [~] 11.1 Add frustum culling for billboards
    - In BillboardCityRenderer, implement frustum culling logic
    - Only render billboard instances whose positions lie within camera frustum
    - Use Three.js Frustum class with camera projection matrix
    - _Requirements: 9.2_
  
  - [~] 11.2 Implement distance-based LOD for billboard textures
    - Calculate distance from camera to each billboard
    - Use low-resolution textures for billboards beyond 50 units
    - Use high-resolution textures for billboards within 50 units
    - _Requirements: 9.3_
  
  - [~] 11.3 Add FPS monitoring and performance warnings
    - Extend existing FPS counter to track frame times
    - Log warning to console when FPS < 30 for 2 consecutive seconds
    - Display warning message: "Performance warning: Street view FPS below 30"
    - _Requirements: 9.4_
  
  - [~] 11.4 Verify instanced rendering and spatial grid performance
    - Ensure billboardMesh uses InstancedMesh for > 100 buildings
    - Verify CollisionSystem only checks buildings within 10-unit radius
    - Measure and log collision check count per frame in debug mode
    - _Requirements: 9.1, 9.5, 9.6_

- [~] 12. Checkpoint - Test mode switching and UI integration
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 13. Handle edge cases and error scenarios
  - [~] 13.1 Handle empty or small city layouts
    - Check if cityLayout.buildings.length === 0
    - Spawn character at (0, 0, 0) facing north if no buildings
    - Spawn character 10 units south facing north if < 10 buildings
    - _Requirements: 11.5_
  
  - [~] 13.2 Handle Pointer Lock unavailability
    - Detect Pointer Lock support via document.pointerLockElement check
    - Display message when unavailable: "Mouse camera control unavailable. Use arrow keys to look around."
    - Ensure arrow keys work as exclusive camera control fallback
    - _Requirements: 10.5_
  
  - [~] 13.3 Handle collision system failures
    - Implement maximum 3 iterations in resolveCollision
    - Return current position if no valid position found
    - Log warning with character and building positions for debugging
    - _Requirements: 4.6_
  
  - [~] 13.4 Handle mode switching during animations
    - Cancel any ongoing camera animation when mode switch occurs
    - Store animationId and call cancelAnimationFrame before mode switch
    - Ensure no state corruption between isolated mode states
    - _Requirements: 7.6_

- [ ] 14. Write unit tests for core components (optional)
  - [~] 14.1 Write unit tests for Character class
    - Test character spawns at specified position
    - Test setMovement() updates velocity correctly
    - Test sprint multiplier applies when sprint=true
    - Test position updates based on velocity and deltaTime
    - Test mesh visibility toggles based on camera distance
  
  - [~] 14.2 Write unit tests for GTAControls class
    - Test WASD keys produce correct movement input
    - Test Shift key sets sprint flag
    - Test arrow keys produce rotation deltas
    - Test mouse movement accumulates rotation (with mock pointer lock)
    - Test pitch clamping between -89 and +89 degrees
    - Test mouse wheel produces zoom delta
  
  - [~] 14.3 Write unit tests for CollisionSystem class
    - Test spatial grid correctly partitions buildings
    - Test checkCollision() returns true when position overlaps building footprint
    - Test checkCollision() returns false when position is clear
    - Test resolveCollision() prevents movement into buildings
    - Test resolveCollision() allows sliding along building edges
  
  - [~] 14.4 Write unit tests for BillboardCityRenderer class
    - Test billboard instances created for each building in layout
    - Test billboard colors match extension colors
    - Test billboard colors update when diff mode changes
    - Test ground plane exists at y=0
    - Test character mesh added to group when provided
  
  - [~] 14.5 Write unit tests for StreetViewController class
    - Test camera follows character position with damping
    - Test camera respects min/max distance constraints
    - Test character mesh visibility based on camera distance
    - Test collision resolution prevents movement into buildings

- [ ] 15. Write integration tests for mode switching and interactions (optional)
  - [~] 15.1 Write integration test for mode switching flow
    - Load a city in aerial view
    - Switch to street view
    - Verify billboard renderer created and orbit controls disabled
    - Verify character spawns at city center
    - Simulate movement input and verify character position changes
    - Switch back to aerial view
    - Verify 3D city restored and orbit controls re-enabled
  
  - [~] 15.2 Write integration test for raycasting from street view
    - Enter street view
    - Position camera facing specific building
    - Verify raycast detects targeted building
    - Verify file information overlay displays correct path and size
  
  - [~] 15.3 Write integration test for collision detection end-to-end
    - Enter street view in a city with buildings
    - Move character toward a building
    - Verify character stops at collision threshold (0.5 units)
    - Verify character can slide along building edge
  
  - [~] 15.4 Write performance test under load
    - Load city with 5000 buildings
    - Enter street view
    - Verify frame rate remains above 30 FPS
    - Verify spatial grid limits collision checks to nearby buildings

- [~] 16. Final checkpoint and polish
  - Ensure all tests pass, ask the user if questions arise.
  - Verify reduced motion preference disables animations
  - Verify repository summary updates for screen readers
  - Confirm all acceptance criteria are met

## Notes

- Tasks 14 and 15 are optional testing tasks and can be skipped for faster MVP
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation at key milestones
- The implementation uses TypeScript with Three.js for 3D rendering
- Property-based testing is not applicable for this UI/rendering-focused feature
- Unit and integration tests use Vitest (existing project framework)
- Manual testing required for perceptual qualities (smooth animations, camera feel)

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1"] },
    { "id": 1, "tasks": ["2.1", "3.1", "4.1"] },
    { "id": 2, "tasks": ["2.2", "3.2", "4.2", "5.1"] },
    { "id": 3, "tasks": ["2.3", "3.3", "4.3", "5.2", "5.3"] },
    { "id": 4, "tasks": ["3.4", "5.4", "5.5", "6.1"] },
    { "id": 5, "tasks": ["6.2", "6.3", "6.4"] },
    { "id": 6, "tasks": ["7"] },
    { "id": 7, "tasks": ["8.1"] },
    { "id": 8, "tasks": ["8.2", "8.3"] },
    { "id": 9, "tasks": ["8.4", "8.5", "9.1"] },
    { "id": 10, "tasks": ["9.2", "9.3", "10.1"] },
    { "id": 11, "tasks": ["10.2", "10.3", "11.1", "11.2", "11.3"] },
    { "id": 12, "tasks": ["11.4"] },
    { "id": 13, "tasks": ["12"] },
    { "id": 14, "tasks": ["13.1", "13.2", "13.3", "13.4"] },
    { "id": 15, "tasks": ["14.1", "14.2", "14.3", "14.4", "14.5"] },
    { "id": 16, "tasks": ["15.1", "15.2", "15.3", "15.4"] },
    { "id": 17, "tasks": ["16"] }
  ]
}
```
