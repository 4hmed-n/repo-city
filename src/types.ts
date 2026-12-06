import type { Vector3, Color } from 'three';

export interface RepoRef { owner: string; repo: string }
export interface FileEntry { path: string; size: number; sha: string }
export interface RepoSnapshot {
  fullName: string;
  files: FileEntry[];          // ALL files, uncapped
  truncated: boolean;
  fetchedAt: number;           // epoch ms
}
export type LoadError =
  | { kind: 'not_found' }
  | { kind: 'rate_limit'; resetAt: number | null }  // epoch ms
  | { kind: 'empty' }
  | { kind: 'network' }
  | { kind: 'http'; status: number };
export type Result<T, E> = { ok: true; value: T } | { ok: false; error: E };
export interface Building { path: string; sha: string; size: number; ext: string; x: number; z: number; height: number }
export interface District { dir: string; x: number; z: number; width: number; depth: number }
export interface CityLayout { buildings: Building[]; districts: District[]; width: number; depth: number; totalFiles: number }
export type DiffStatus = 'identical' | 'changed' | 'unique';
export interface RepoStats { fileCount: number; totalBytes: number; topExtensions: { ext: string; count: number }[] }

// GTA-Style Navigation Types

/** View mode for the scene */
export enum ViewMode {
  Aerial = 'aerial',
  Street = 'street'
}

/** Character state for street-level navigation */
export interface Character {
  position: Vector3;      // Current world position (y always 0)
  facing: number;         // Yaw rotation in radians
  velocity: Vector3;      // Current velocity vector
  moveSpeed: number;      // Base movement speed (5 units/sec)
  sprintMultiplier: number; // Sprint speed multiplier (2x)
  height: number;         // Character height (1.7 units)
}

/** Camera state for street-level view */
export interface CameraState {
  yaw: number;           // Horizontal rotation in radians
  pitch: number;         // Vertical rotation in radians (clamped -89 to 89 deg)
  distance: number;      // Distance from character (0.1 to 10 units)
  targetPosition: Vector3; // Character position (target)
}

/** Collision box for buildings */
export interface CollisionBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

/** Billboard sprite data for 2D building representation */
export interface BillboardSprite {
  position: Vector3;      // Building position
  height: number;         // Visual height
  color: Color;           // Material color
  buildingRef: Building;  // Reference to source building data
}
