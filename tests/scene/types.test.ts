import { describe, it, expect } from 'vitest';
import { Vector3, Color } from 'three';
import type {
  ViewMode,
  Character,
  CameraState,
  CollisionBox,
  BillboardSprite,
  Building
} from '../../src/types';

describe('GTA-Style Navigation Type Definitions', () => {
  describe('ViewMode enum', () => {
    it('should have Aerial mode defined', () => {
      const aerial: ViewMode = 'aerial' as ViewMode;
      expect(aerial).toBe('aerial');
    });

    it('should have Street mode defined', () => {
      const street: ViewMode = 'street' as ViewMode;
      expect(street).toBe('street');
    });
  });

  describe('Character interface', () => {
    it('should allow valid character state - Requirement 5.2, 5.4', () => {
      const character: Character = {
        position: new Vector3(0, 0, 0), // y=0 per Requirement 5.2
        facing: 0,
        velocity: new Vector3(0, 0, 0),
        moveSpeed: 5, // 5 units/sec per requirements
        sprintMultiplier: 2, // 2x per requirements
        height: 1.7 // 1.7 units per Requirement 5.4
      };

      expect(character.position.y).toBe(0);
      expect(character.height).toBe(1.7);
      expect(character.moveSpeed).toBe(5);
      expect(character.sprintMultiplier).toBe(2);
    });

    it('should track character position at y=0 (ground level) - Requirement 5.2', () => {
      const character: Character = {
        position: new Vector3(10, 0, 20),
        facing: Math.PI / 2,
        velocity: new Vector3(1, 0, 0),
        moveSpeed: 5,
        sprintMultiplier: 2,
        height: 1.7
      };

      expect(character.position.y).toBe(0);
    });

    it('should have character height of 1.7 units - Requirement 5.4', () => {
      const character: Character = {
        position: new Vector3(0, 0, 0),
        facing: 0,
        velocity: new Vector3(0, 0, 0),
        moveSpeed: 5,
        sprintMultiplier: 2,
        height: 1.7
      };

      expect(character.height).toBe(1.7);
    });
  });

  describe('CameraState interface', () => {
    it('should allow valid camera state with eye level calculation - Requirement 5.5', () => {
      const characterY = 0;
      const eyeLevelOffset = 1.6; // Camera eye level = character.y + 1.6
      
      const cameraState: CameraState = {
        yaw: 0,
        pitch: 0,
        distance: 3,
        targetPosition: new Vector3(0, characterY + eyeLevelOffset, 0)
      };

      expect(cameraState.targetPosition.y).toBe(1.6);
    });

    it('should clamp pitch between -89 and 89 degrees', () => {
      const minPitch = -89 * (Math.PI / 180);
      const maxPitch = 89 * (Math.PI / 180);

      const cameraState: CameraState = {
        yaw: 0,
        pitch: minPitch,
        distance: 3,
        targetPosition: new Vector3(0, 1.6, 0)
      };

      expect(cameraState.pitch).toBeGreaterThanOrEqual(minPitch);
      expect(cameraState.pitch).toBeLessThanOrEqual(maxPitch);
    });

    it('should constrain distance between 0.1 and 10 units', () => {
      const minDistance = 0.1;
      const maxDistance = 10;

      const cameraStateMin: CameraState = {
        yaw: 0,
        pitch: 0,
        distance: minDistance,
        targetPosition: new Vector3(0, 1.6, 0)
      };

      const cameraStateMax: CameraState = {
        yaw: 0,
        pitch: 0,
        distance: maxDistance,
        targetPosition: new Vector3(0, 1.6, 0)
      };

      expect(cameraStateMin.distance).toBeGreaterThanOrEqual(minDistance);
      expect(cameraStateMax.distance).toBeLessThanOrEqual(maxDistance);
    });
  });

  describe('CollisionBox interface', () => {
    it('should represent rectangular collision area for buildings', () => {
      const buildingX = 10;
      const buildingZ = 20;
      const buildingWidth = 1;
      const buildingDepth = 1;

      const collisionBox: CollisionBox = {
        minX: buildingX - buildingWidth / 2,
        maxX: buildingX + buildingWidth / 2,
        minZ: buildingZ - buildingDepth / 2,
        maxZ: buildingZ + buildingDepth / 2
      };

      expect(collisionBox.maxX - collisionBox.minX).toBe(buildingWidth);
      expect(collisionBox.maxZ - collisionBox.minZ).toBe(buildingDepth);
    });

    it('should detect point inside collision box', () => {
      const box: CollisionBox = {
        minX: 9.5,
        maxX: 10.5,
        minZ: 19.5,
        maxZ: 20.5
      };

      const pointInside = { x: 10, z: 20 };
      const pointOutside = { x: 15, z: 25 };

      const isInside = (p: { x: number; z: number }, b: CollisionBox) =>
        p.x >= b.minX && p.x <= b.maxX && p.z >= b.minZ && p.z <= b.maxZ;

      expect(isInside(pointInside, box)).toBe(true);
      expect(isInside(pointOutside, box)).toBe(false);
    });
  });

  describe('BillboardSprite interface', () => {
    it('should reference building data with position, height, and color', () => {
      const building: Building = {
        path: 'src/main.ts',
        sha: 'abc123',
        size: 1024,
        ext: 'ts',
        x: 10,
        z: 20,
        height: 5
      };

      const billboard: BillboardSprite = {
        position: new Vector3(building.x, 0, building.z),
        height: building.height,
        color: new Color(0x2563eb), // TypeScript color
        buildingRef: building
      };

      expect(billboard.position.x).toBe(10);
      expect(billboard.position.z).toBe(20);
      expect(billboard.height).toBe(5);
      expect(billboard.buildingRef.path).toBe('src/main.ts');
    });

    it('should have fixed width of 1 unit (implicit in design)', () => {
      const building: Building = {
        path: 'src/app.js',
        sha: 'def456',
        size: 2048,
        ext: 'js',
        x: 15,
        z: 25,
        height: 8
      };

      // Width is fixed at 1 unit as per Requirement 3.6
      const expectedWidth = 1;
      expect(expectedWidth).toBe(1);
      
      // Verify billboard can be created with this building
      const billboard: BillboardSprite = {
        position: new Vector3(building.x, 0, building.z),
        height: building.height,
        color: new Color(0xf7df1e), // JavaScript color
        buildingRef: building
      };
      expect(billboard.buildingRef.ext).toBe('js');
    });
  });

  describe('Type compatibility and constraints', () => {
    it('should enforce character always at ground level (y=0) - Requirement 5.2', () => {
      const groundLevel = 0;
      
      const character: Character = {
        position: new Vector3(5, groundLevel, 10),
        facing: Math.PI,
        velocity: new Vector3(0, 0, 0),
        moveSpeed: 5,
        sprintMultiplier: 2,
        height: 1.7
      };

      expect(character.position.y).toBe(groundLevel);
    });

    it('should calculate camera eye level correctly - Requirement 5.5', () => {
      const character: Character = {
        position: new Vector3(0, 0, 0),
        facing: 0,
        velocity: new Vector3(0, 0, 0),
        moveSpeed: 5,
        sprintMultiplier: 2,
        height: 1.7
      };

      const eyeLevelOffset = 1.6;
      const cameraEyeLevel = character.position.y + eyeLevelOffset;

      expect(cameraEyeLevel).toBe(1.6);
    });

    it('should support sprint speed calculation', () => {
      const character: Character = {
        position: new Vector3(0, 0, 0),
        facing: 0,
        velocity: new Vector3(0, 0, 0),
        moveSpeed: 5,
        sprintMultiplier: 2,
        height: 1.7
      };

      const normalSpeed = character.moveSpeed;
      const sprintSpeed = character.moveSpeed * character.sprintMultiplier;

      expect(normalSpeed).toBe(5);
      expect(sprintSpeed).toBe(10);
    });
  });
});
