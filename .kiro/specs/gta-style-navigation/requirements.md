# Requirements Document

## Introduction

This feature transforms the repo-city visualization from a top-down 3D perspective into an immersive GTA-style experience where users control a character navigating through a city at street level. Buildings will be represented as 2D PNG sprites (billboards) of different colors corresponding to file types in the codebase. The user will be able to walk, run, and explore the repository city from a third-person or first-person perspective, similar to Grand Theft Auto gameplay mechanics.

## Glossary

- **Character**: The user-controlled avatar that navigates through the city
- **GTA_Controls**: Movement and camera control scheme inspired by Grand Theft Auto games (WASD for movement, mouse for camera, Shift for sprint)
- **Billboard_Sprite**: A 2D PNG image that always faces the camera, used to represent buildings
- **Street_Level**: Ground-based perspective where the camera is positioned at or near the character's eye level
- **Navigation_System**: The component that handles character movement, collision detection, and camera positioning
- **City_Renderer**: The component responsible for rendering 2D building sprites and the ground plane
- **Input_Handler**: The component that processes keyboard and mouse inputs for character control

## Requirements

### Requirement 1: Character Movement Controls

**User Story:** As a user, I want to control a character using GTA-style keyboard controls, so that I can navigate through the repository city intuitively.

#### Acceptance Criteria

1. WHEN the user presses the W key, THE Character SHALL move forward in the direction it is facing
2. WHEN the user presses the S key, THE Character SHALL move backward in the direction opposite to where it is facing
3. WHEN the user presses the A key, THE Character SHALL strafe left relative to its facing direction
4. WHEN the user presses the D key, THE Character SHALL strafe right relative to its facing direction
5. WHEN the user holds the Shift key WHILE pressing movement keys, THE Character SHALL move at double speed (sprint)
6. WHEN the user releases all movement keys, THE Character SHALL stop moving within 100 milliseconds
7. THE Character SHALL maintain a consistent movement speed of 5 units per second during normal walking
8. THE Character SHALL maintain a consistent movement speed of 10 units per second during sprinting

### Requirement 2: Camera Control

**User Story:** As a user, I want to control the camera view using my mouse, so that I can look around the city while navigating.

#### Acceptance Criteria

1. WHEN the user moves the mouse horizontally, THE Camera SHALL rotate around the Character on the horizontal axis
2. WHEN the user moves the mouse vertically, THE Camera SHALL tilt up or down relative to the Character
3. THE Camera SHALL clamp vertical rotation between -89 degrees and 89 degrees to prevent flipping
4. WHEN the mouse is not moving, THE Camera SHALL maintain its current orientation
5. THE Camera SHALL follow the Character position smoothly with a damping factor of 0.1
6. THE Camera SHALL be positioned 3 units behind and 1.5 units above the Character eye level for third-person view
7. WHEN the user scrolls the mouse wheel forward, THE Camera SHALL move closer to the Character by 0.5 units per scroll increment
8. WHEN the user scrolls the mouse wheel backward, THE Camera SHALL move farther from the Character by 0.5 units per scroll increment
9. THE Camera SHALL maintain a minimum distance of 0.1 units from the Character (first-person view)
10. THE Camera SHALL maintain a maximum distance of 10 units from the Character

### Requirement 3: 2D Building Representation

**User Story:** As a user, I want buildings to be rendered as 2D colored sprites, so that the visualization is performant and visually distinct.

#### Acceptance Criteria

1. THE City_Renderer SHALL represent each building as a Billboard_Sprite that always faces the camera
2. WHEN the camera position changes, THE Billboard_Sprite SHALL rotate to face the camera
3. THE Billboard_Sprite SHALL use a rectangular PNG texture with transparency
4. THE Billboard_Sprite SHALL be colored according to the file extension using the existing color mapping from colorForExtension function
5. THE Billboard_Sprite height SHALL correspond to the building height value from the layout data
6. THE Billboard_Sprite width SHALL be fixed at 1 unit to maintain consistent visual appearance
7. WHEN two repositories are compared, THE Billboard_Sprite SHALL use diff colors when difference mode is active
8. THE City_Renderer SHALL render at least 30 frames per second with 5000 buildings visible

### Requirement 4: Collision Detection

**User Story:** As a user, I want the character to collide with buildings, so that navigation feels realistic and I cannot walk through structures.

#### Acceptance Criteria

1. WHEN the Character attempts to move into a space occupied by a Billboard_Sprite, THE Navigation_System SHALL prevent the movement
2. THE Navigation_System SHALL treat each Billboard_Sprite as a rectangular collision box with dimensions matching the sprite width and depth of 1 unit
3. WHEN the Character is within 0.5 units of a Billboard_Sprite, THE Navigation_System SHALL prevent further movement toward that sprite
4. THE Navigation_System SHALL check for collisions at 60 times per second
5. WHEN a collision is detected, THE Character SHALL maintain its previous valid position
6. THE Navigation_System SHALL allow the Character to slide along building edges when moving at an angle

### Requirement 5: Ground Plane and Positioning

**User Story:** As a user, I want the character to stay on the ground, so that movement is constrained to street level.

#### Acceptance Criteria

1. THE City_Renderer SHALL render a ground plane at y = 0 with a neutral gray color (0x808080)
2. THE Character SHALL be positioned at y = 0 at all times during navigation
3. WHEN the city is first loaded, THE Character SHALL be spawned at the center of the city layout
4. THE Character SHALL have a height of 1.7 units to represent average human height
5. THE Camera eye level SHALL be positioned at the Character y-position plus 1.6 units

### Requirement 6: Interactive Building Information

**User Story:** As a user, I want to see information about buildings I'm looking at, so that I can identify files in the repository.

#### Acceptance Criteria

1. WHEN the camera crosshair points at a Billboard_Sprite within 10 units, THE System SHALL display the file path and size in a UI overlay
2. THE System SHALL perform raycasting from the camera center to detect which Billboard_Sprite is being targeted
3. WHEN no Billboard_Sprite is within range or targeted, THE System SHALL hide the file information overlay
4. THE System SHALL update the targeted building information at 30 times per second
5. WHEN the user clicks on a targeted Billboard_Sprite, THE System SHALL log the file path to the browser console

### Requirement 7: Mode Toggle Between Views

**User Story:** As a user, I want to switch between the classic top-down view and the new street-level view, so that I can use both visualization modes.

#### Acceptance Criteria

1. THE System SHALL provide a toggle button labeled "Street View" in the UI controls
2. WHEN the user clicks the "Street View" button, THE System SHALL switch from top-down 3D view to street-level character navigation
3. WHEN street-level mode is active, THE System SHALL hide the orbit controls and enable GTA_Controls
4. WHEN the user clicks the "Aerial View" button, THE System SHALL switch from street-level back to the original top-down 3D view with orbit controls
5. WHEN switching to aerial view, THE System SHALL restore the camera to frame all cities as in the original implementation
6. THE System SHALL remember the camera position when switching between modes

### Requirement 8: Character Visual Representation

**User Story:** As a user, I want to see my character represented in third-person view, so that I have a sense of presence in the city.

#### Acceptance Criteria

1. WHEN the camera is more than 0.5 units from the Character, THE City_Renderer SHALL render a simple capsule-shaped mesh representing the Character
2. THE Character mesh SHALL be 1.7 units tall and 0.5 units in diameter
3. THE Character mesh SHALL be colored with a distinct color (0x4CAF50 green) to differentiate from buildings
4. WHEN the camera distance is less than 0.5 units (first-person mode), THE City_Renderer SHALL hide the Character mesh
5. THE Character mesh SHALL rotate to face the movement direction when moving

### Requirement 9: Performance Optimization for Street-Level View

**User Story:** As a developer, I want the street-level view to maintain good performance, so that users have a smooth experience.

#### Acceptance Criteria

1. THE City_Renderer SHALL use instanced rendering for Billboard_Sprites when more than 100 buildings are visible
2. THE City_Renderer SHALL implement frustum culling to avoid rendering Billboard_Sprites outside the camera view
3. THE City_Renderer SHALL implement distance-based level-of-detail where Billboard_Sprites beyond 50 units use lower resolution textures
4. WHEN the frame rate drops below 30 FPS, THE System SHALL log a performance warning to the console
5. THE Navigation_System SHALL use a spatial grid for collision detection to avoid checking all buildings every frame
6. THE System SHALL check collision only with buildings within a 10-unit radius of the Character

### Requirement 10: Keyboard Accessibility for Navigation Mode

**User Story:** As a user who relies on keyboard navigation, I want to control the street-level view without a mouse, so that the feature is accessible.

#### Acceptance Criteria

1. WHEN the user presses the arrow keys, THE Camera SHALL rotate horizontally (left/right arrows) and vertically (up/down arrows)
2. THE Camera SHALL rotate at 90 degrees per second when arrow keys are pressed
3. WHEN the user presses the Tab key, THE System SHALL allow cycling focus to the mode toggle button
4. WHEN the user presses Escape, THE System SHALL release pointer lock if active
5. WHERE pointer lock is not supported, THE System SHALL allow camera control via arrow keys exclusively
6. THE System SHALL display on-screen instructions showing keyboard controls when street-level mode is first activated

### Requirement 11: Initial Camera Spawn and Orientation

**User Story:** As a user, I want the character to start in a sensible location and orientation, so that I can immediately begin exploring.

#### Acceptance Criteria

1. WHEN street-level mode is activated, THE Character SHALL spawn at the geometric center of the city at y = 0
2. THE Character SHALL face toward the largest building cluster (determined by building density)
3. WHEN two cities are loaded, THE Character SHALL spawn at the midpoint between the two city centers
4. THE Camera SHALL be positioned in third-person view (3 units behind, 1.5 units above) when street-level mode starts
5. WHEN the city contains fewer than 10 buildings, THE Character SHALL spawn 10 units south of the center facing north

## Special Notes

This feature introduces a fundamentally different interaction paradigm compared to the existing orbit-camera approach. The 2D billboard sprites will replace the existing 3D box geometries only in street-level mode. The original 3D visualization will remain available via the mode toggle to preserve existing functionality.

**Performance Considerations:** With 5000 buildings rendered as billboards, instanced rendering and frustum culling are essential. The collision detection spatial grid should use a cell size of 5 units to balance lookup performance with memory usage.

**Browser Compatibility:** Pointer lock API for mouse capture may not be available on all browsers. The implementation should gracefully fall back to arrow key camera control when pointer lock is unavailable.
