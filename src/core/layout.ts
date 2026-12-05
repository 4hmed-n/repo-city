import type { FileEntry, CityLayout, Building, District } from '../types';
import { extensionOf } from './colors';

const CELL = 1.4;
const DISTRICT_GAP = 2;

/**
 * Compute building height from file size.
 */
function computeHeight(size: number): number {
  return 1 + 2 * Math.log2(1 + size / 1024);
}

/**
 * Layout a city from a list of files.
 * Uses shelf packing algorithm for districts.
 */
export function layoutCity(files: FileEntry[], maxBuildings = 5000): CityLayout {
  const totalFiles = files.length;
  
  // Cap the number of buildings
  let keptFiles = files;
  if (files.length > maxBuildings) {
    // Keep the largest files (size desc, then path asc)
    keptFiles = [...files].sort((a, b) => {
      if (b.size !== a.size) return b.size - a.size;
      return a.path < b.path ? -1 : a.path > b.path ? 1 : 0;
    }).slice(0, maxBuildings);
  }
  
  // Group files by directory
  const dirMap = new Map<string, FileEntry[]>();
  for (const file of keptFiles) {
    const lastSlash = file.path.lastIndexOf('/');
    const dir = lastSlash >= 0 ? file.path.slice(0, lastSlash) : '';
    
    if (!dirMap.has(dir)) {
      dirMap.set(dir, []);
    }
    dirMap.get(dir)!.push(file);
  }
  
  // Sort files within each directory by path
  for (const fileList of dirMap.values()) {
    fileList.sort((a, b) => a.path < b.path ? -1 : a.path > b.path ? 1 : 0);
  }
  
  // Create districts with dimensions
  const districtInfos: Array<{
    dir: string;
    files: FileEntry[];
    width: number;
    depth: number;
  }> = [];
  
  for (const [dir, fileList] of dirMap.entries()) {
    const n = fileList.length;
    const cols = Math.ceil(Math.sqrt(n));
    const rows = Math.ceil(n / cols);
    const width = cols * CELL;
    const depth = rows * CELL;
    
    districtInfos.push({ dir, files: fileList, width, depth });
  }
  
  // Sort districts by depth desc, then dir asc
  districtInfos.sort((a, b) => {
    if (b.depth !== a.depth) return b.depth - a.depth;
    return a.dir < b.dir ? -1 : a.dir > b.dir ? 1 : 0;
  });
  
  // Shelf packing
  const widestWidth = Math.max(...districtInfos.map(d => d.width));
  const totalArea = districtInfos.reduce((sum, d) => sum + (d.width + DISTRICT_GAP) * (d.depth + DISTRICT_GAP), 0);
  const targetWidth = Math.max(widestWidth, Math.sqrt(totalArea));
  
  const districts: District[] = [];
  const buildings: Building[] = [];
  
  let currentRowX = 0;
  let currentRowZ = 0;
  let currentRowHeight = 0;
  
  for (const districtInfo of districtInfos) {
    const { dir, files, width, depth } = districtInfo;
    
    // Check if this district fits in the current row
    if (currentRowX > 0 && currentRowX + width > targetWidth) {
      // Start a new row
      currentRowZ += currentRowHeight + DISTRICT_GAP;
      currentRowX = 0;
      currentRowHeight = 0;
    }
    
    // Place district at currentRowX, currentRowZ (top-left corner)
    const districtX = currentRowX + width / 2;
    const districtZ = currentRowZ + depth / 2;
    
    districts.push({
      dir,
      x: districtX,
      z: districtZ,
      width,
      depth,
    });
    
    // Place buildings within the district
    const cols = Math.ceil(Math.sqrt(files.length));
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const col = i % cols;
      const row = Math.floor(i / cols);
      
      // Building position relative to district top-left
      const buildingX = currentRowX + col * CELL + CELL / 2;
      const buildingZ = currentRowZ + row * CELL + CELL / 2;
      
      buildings.push({
        path: file.path,
        sha: file.sha,
        size: file.size,
        ext: extensionOf(file.path),
        x: buildingX,
        z: buildingZ,
        height: computeHeight(file.size),
      });
    }
    
    // Update row tracking
    currentRowX += width + DISTRICT_GAP;
    currentRowHeight = Math.max(currentRowHeight, depth);
  }
  
  // Calculate total dimensions
  const totalDepth = currentRowZ + currentRowHeight;
  const totalWidth = Math.max(...districts.map(d => d.x + d.width / 2));
  
  // Center everything on (0, 0)
  const offsetX = totalWidth / 2;
  const offsetZ = totalDepth / 2;
  
  for (const district of districts) {
    district.x -= offsetX;
    district.z -= offsetZ;
  }
  
  for (const building of buildings) {
    building.x -= offsetX;
    building.z -= offsetZ;
  }
  
  return {
    buildings,
    districts,
    width: totalWidth,
    depth: totalDepth,
    totalFiles,
  };
}
