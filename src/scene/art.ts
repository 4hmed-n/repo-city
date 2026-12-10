import * as THREE from 'three';
import { mulberry32 } from './random';

/** Every facade image covers this many bays and floors, so tiling stays varied. */
export const FACADE_BAYS = 4;
export const FACADE_FLOORS = 4;
export const FACADE_STYLES = 4;

const BAY_PX = 96;
const FLOOR_PX = 128;
const FRAME = '#f4f2ec';

/** Window opening per style as fractions of a bay and a floor: left, right, bottom, top. */
const WINDOWS: ReadonlyArray<readonly [number, number, number, number]> = [
  [0.2, 0.8, 0.22, 0.8],
  [0.03, 0.97, 0.3, 0.76],
  [0.04, 0.96, 0.06, 0.94],
  [0.3, 0.7, 0.1, 0.9],
];

const WALLS = ['#e9e4dc', '#e6e6e2', '#dfe6ea', '#e8e0d2'];

type Painter = (context: CanvasRenderingContext2D) => void;

function paint(width: number, height: number, painter: Painter): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (context) painter(context);
  return canvas;
}

function repeatTexture(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 2;
  return map;
}

function cutoutTexture(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

function speckle(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  random: () => number,
  amount: number,
): void {
  const image = context.getImageData(0, 0, width, height);
  for (let index = 0; index < width * height; index += 1) {
    const delta = (random() - 0.5) * 2 * amount;
    image.data[index * 4] = Math.max(0, Math.min(255, image.data[index * 4] + delta));
    image.data[index * 4 + 1] = Math.max(0, Math.min(255, image.data[index * 4 + 1] + delta));
    image.data[index * 4 + 2] = Math.max(0, Math.min(255, image.data[index * 4 + 2] + delta));
  }
  context.putImageData(image, 0, 0);
}

interface Opening {
  left: number;
  top: number;
  width: number;
  height: number;
}

function openings(style: number): Opening[] {
  const [x0, x1, y0, y1] = WINDOWS[style];
  const list: Opening[] = [];
  for (let floor = 0; floor < FACADE_FLOORS; floor += 1) {
    const floorTop = (FACADE_FLOORS - floor - 1) * FLOOR_PX;
    for (let bay = 0; bay < FACADE_BAYS; bay += 1) {
      list.push({
        left: bay * BAY_PX + x0 * BAY_PX,
        top: floorTop + (1 - y1) * FLOOR_PX,
        width: (x1 - x0) * BAY_PX,
        height: (y1 - y0) * FLOOR_PX,
      });
    }
  }
  return list;
}

/** Day facade: light walls so the building colour tints them, with framed glass. */
export function facadeTexture(style: number): THREE.CanvasTexture {
  const width = FACADE_BAYS * BAY_PX;
  const height = FACADE_FLOORS * FLOOR_PX;
  const canvas = paint(width, height, (context) => {
    const random = mulberry32(101 + style * 17);
    context.fillStyle = WALLS[style];
    context.fillRect(0, 0, width, height);
    speckle(context, width, height, random, 9);

    for (let floor = 0; floor < FACADE_FLOORS; floor += 1) {
      const floorTop = (FACADE_FLOORS - floor - 1) * FLOOR_PX;
      context.fillStyle = 'rgba(0, 0, 0, 0.16)';
      context.fillRect(0, floorTop, width, 3);
      context.fillStyle = 'rgba(255, 255, 255, 0.35)';
      context.fillRect(0, floorTop + 3, width, 2);
    }

    for (const opening of openings(style)) {
      const { left, top, width: w, height: h } = opening;
      context.fillStyle = FRAME;
      context.fillRect(left - 3, top - 3, w + 6, h + 6);

      const glass = context.createLinearGradient(0, top, 0, top + h);
      glass.addColorStop(0, '#9dbcd8');
      glass.addColorStop(0.45, '#58789a');
      glass.addColorStop(1, '#2c4058');
      context.fillStyle = glass;
      context.fillRect(left, top, w, h);

      const blind = random();
      if (blind < 0.3) {
        context.fillStyle = 'rgba(244, 240, 228, 0.78)';
        context.fillRect(left, top, w, h * (0.25 + random() * 0.5));
      } else if (blind < 0.45) {
        context.fillStyle = 'rgba(210, 220, 232, 0.4)';
        context.fillRect(left, top, w * 0.5, h);
      }

      context.fillStyle = FRAME;
      context.fillRect(left + w / 2 - 1.5, top, 3, h);
      context.fillRect(left, top + h * 0.36, w, 2);
      context.fillStyle = 'rgba(255, 255, 255, 0.6)';
      context.fillRect(left - 5, top + h + 3, w + 10, 4);
      context.fillStyle = 'rgba(0, 0, 0, 0.18)';
      context.fillRect(left - 5, top + h + 7, w + 10, 3);
    }
  });
  return repeatTexture(canvas);
}

/** Night facade: only the lit windows, on black, added as light on top of the walls. */
export function facadeLightsTexture(style: number): THREE.CanvasTexture {
  const width = FACADE_BAYS * BAY_PX;
  const height = FACADE_FLOORS * FLOOR_PX;
  const canvas = paint(width, height, (context) => {
    const random = mulberry32(211 + style * 29);
    context.fillStyle = '#000000';
    context.fillRect(0, 0, width, height);
    for (const { left, top, width: w, height: h } of openings(style)) {
      if (random() > 0.45) continue; // Increased from 0.36 - more lit windows
      const warm = random() < 0.85;
      const bright = random() < 0.15; // 15% chance of very bright window
      const level = bright ? 220 + Math.floor(random() * 35) : 150 + Math.floor(random() * 105);
      context.fillStyle = warm
        ? `rgb(${level}, ${Math.floor(level * 0.82)}, ${Math.floor(level * 0.52)})`
        : `rgb(${Math.floor(level * 0.82)}, ${Math.floor(level * 0.9)}, ${level})`;
      context.fillRect(left, top, w, h);
      // Window frame
      context.fillStyle = 'rgba(0, 0, 0, 0.35)';
      context.fillRect(left + w / 2 - 1.5, top, 3, h);
      // Some windows have blinds/curtains
      if (random() < 0.4) context.fillRect(left, top, w, h * 0.4);
    }
  });
  return repeatTexture(canvas);
}

/** Flat roof with gravel and parapet. */
export function roofTextureGravel(): THREE.CanvasTexture {
  const size = 128;
  const canvas = paint(size, size, (context) => {
    const random = mulberry32(307);
    context.fillStyle = '#c9cbcd';
    context.fillRect(0, 0, size, size);
    speckle(context, size, size, random, 16);
    context.strokeStyle = 'rgba(0, 0, 0, 0.3)';
    context.lineWidth = 8;
    context.strokeRect(4, 4, size - 8, size - 8);
  });
  return repeatTexture(canvas);
}

/** Green roof with vegetation patches. */
export function roofTextureGreen(): THREE.CanvasTexture {
  const size = 128;
  const canvas = paint(size, size, (context) => {
    const random = mulberry32(401);
    // Base gravel
    context.fillStyle = '#b8babd';
    context.fillRect(0, 0, size, size);
    speckle(context, size, size, random, 12);
    // Green patches
    for (let i = 0; i < 8; i++) {
      const x = random() * size;
      const y = random() * size;
      const r = 8 + random() * 12;
      context.fillStyle = `rgba(${60 + random() * 40}, ${100 + random() * 60}, ${50 + random() * 30}, 0.7)`;
      context.beginPath();
      context.arc(x, y, r, 0, Math.PI * 2);
      context.fill();
    }
    // Parapet
    context.strokeStyle = 'rgba(0, 0, 0, 0.3)';
    context.lineWidth = 8;
    context.strokeRect(4, 4, size - 8, size - 8);
  });
  return repeatTexture(canvas);
}

/** Solar panel roof. */
export function roofTextureSolar(): THREE.CanvasTexture {
  const size = 128;
  const canvas = paint(size, size, (context) => {
    // Base
    context.fillStyle = '#a8aaad';
    context.fillRect(0, 0, size, size);
    // Solar panels (dark blue grid)
    context.fillStyle = '#1a3a52';
    const panelSize = 20;
    const gap = 4;
    for (let x = 8; x < size - panelSize; x += panelSize + gap) {
      for (let y = 8; y < size - panelSize; y += panelSize + gap) {
        context.fillRect(x, y, panelSize, panelSize);
        // Panel grid lines
        context.strokeStyle = '#2a4a62';
        context.lineWidth = 1;
        context.strokeRect(x, y, panelSize, panelSize);
      }
    }
    // Parapet
    context.strokeStyle = 'rgba(0, 0, 0, 0.3)';
    context.lineWidth = 8;
    context.strokeRect(4, 4, size - 8, size - 8);
  });
  return repeatTexture(canvas);
}

/** Helipad roof. */
export function roofTextureHelipad(): THREE.CanvasTexture {
  const size = 128;
  const canvas = paint(size, size, (context) => {
    // Base concrete
    context.fillStyle = '#9a9da0';
    context.fillRect(0, 0, size, size);
    // Helipad circle
    context.strokeStyle = '#ffffff';
    context.lineWidth = 4;
    context.beginPath();
    context.arc(64, 64, 40, 0, Math.PI * 2);
    context.stroke();
    // H marking
    context.fillStyle = '#ffffff';
    context.font = 'bold 48px Arial';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText('H', 64, 64);
    // Parapet
    context.strokeStyle = 'rgba(0, 0, 0, 0.3)';
    context.lineWidth = 8;
    context.strokeRect(4, 4, size - 8, size - 8);
  });
  return repeatTexture(canvas);
}

/** Mechanical roof with HVAC units. */
export function roofTextureMechanical(): THREE.CanvasTexture {
  const size = 128;
  const canvas = paint(size, size, (context) => {
    const random = mulberry32(503);
    // Base
    context.fillStyle = '#b0b2b5';
    context.fillRect(0, 0, size, size);
    speckle(context, size, size, random, 10);
    // HVAC units
    for (let i = 0; i < 4; i++) {
      const x = 20 + random() * 80;
      const y = 20 + random() * 80;
      const w = 15 + random() * 10;
      const h = 12 + random() * 8;
      context.fillStyle = '#8a8d90';
      context.fillRect(x, y, w, h);
      context.strokeStyle = '#6a6d70';
      context.lineWidth = 2;
      context.strokeRect(x, y, w, h);
    }
    // Parapet
    context.strokeStyle = 'rgba(0, 0, 0, 0.3)';
    context.lineWidth = 8;
    context.strokeRect(4, 4, size - 8, size - 8);
  });
  return repeatTexture(canvas);
}

/**
 * A leafy tree on a transparent background: the side view fills the top 192
 * rows and a round canopy seen from above sits in the bottom-left square, so
 * one image serves the upright quads and the flat top.
 */
export function treeTexture(variant: number): THREE.CanvasTexture {
  const width = 128;
  const sideHeight = 192;
  const height = 256;
  const canvas = paint(width, height, (context) => {
    const random = mulberry32(401 + variant * 53);
    context.clearRect(0, 0, width, height);

    context.fillStyle = '#5b4331';
    context.beginPath();
    context.moveTo(57, sideHeight);
    context.lineTo(71, sideHeight);
    context.lineTo(67, 96);
    context.lineTo(61, 96);
    context.closePath();
    context.fill();

    const blobs: Array<{ x: number; y: number; r: number; shade: number }> = [];
    for (let index = 0; index < 34; index += 1) {
      const angle = random() * Math.PI * 2;
      const reach = Math.sqrt(random()) * 44;
      blobs.push({
        x: 64 + Math.cos(angle) * reach,
        y: 74 + Math.sin(angle) * reach * 0.95,
        r: 12 + random() * 14,
        shade: random(),
      });
    }
    blobs.sort((a, b) => b.shade - a.shade);
    const leaf = (x: number, y: number, r: number, shade: number): void => {
      const light = Math.floor(shade * 46);
      context.fillStyle = `rgb(${52 + light}, ${104 + light}, ${54 + light})`;
      context.beginPath();
      context.arc(x, y, r, 0, Math.PI * 2);
      context.fill();
    };
    for (const blob of blobs) leaf(blob.x, blob.y, blob.r, blob.shade);
    for (let index = 0; index < 40; index += 1) {
      const x = 26 + random() * 76;
      const y = 30 + random() * 88;
      context.fillStyle = `rgba(${150 + Math.floor(random() * 60)}, ${205 + Math.floor(random() * 40)}, 130, 0.5)`;
      context.beginPath();
      context.arc(x, y, 2 + random() * 3, 0, Math.PI * 2);
      context.fill();
    }

    const top: Array<{ x: number; y: number; r: number; shade: number }> = [];
    for (let index = 0; index < 26; index += 1) {
      const angle = random() * Math.PI * 2;
      const reach = Math.sqrt(random()) * 20;
      top.push({
        x: 32 + Math.cos(angle) * reach,
        y: 224 + Math.sin(angle) * reach,
        r: 7 + random() * 7,
        shade: random(),
      });
    }
    top.sort((a, b) => b.shade - a.shade);
    for (const blob of top) leaf(blob.x, blob.y, blob.r, blob.shade);
  });
  return cutoutTexture(canvas);
}

/** A street lamp on a transparent background; the night version has a lit head. */
export function lampTexture(night: boolean): THREE.CanvasTexture {
  const width = 64;
  const height = 192;
  const canvas = paint(width, height, (context) => {
    context.clearRect(0, 0, width, height);
    context.fillStyle = '#2c3036';
    context.fillRect(29, 22, 5, height - 22);
    context.fillRect(29, 22, 24, 4);
    if (night) {
      const glow = context.createRadialGradient(50, 30, 2, 50, 30, 26);
      glow.addColorStop(0, 'rgba(255, 226, 170, 0.95)');
      glow.addColorStop(1, 'rgba(255, 210, 140, 0)');
      context.fillStyle = glow;
      context.fillRect(20, 4, 60, 56);
    }
    context.fillStyle = night ? '#fff3d6' : '#d9d4c8';
    context.fillRect(44, 26, 16, 7);
  });
  return cutoutTexture(canvas);
}

/** A park bench on a transparent background. */
export function benchTexture(): THREE.CanvasTexture {
  const width = 128;
  const height = 64;
  const canvas = paint(width, height, (context) => {
    context.clearRect(0, 0, width, height);
    // Seat
    context.fillStyle = '#8b6f47';
    context.fillRect(10, 20, 108, 12);
    // Backrest
    context.fillRect(10, 8, 108, 10);
    // Legs
    context.fillStyle = '#2c3036';
    context.fillRect(20, 32, 6, 28);
    context.fillRect(102, 32, 6, 28);
    // Armrests
    context.fillStyle = '#8b6f47';
    context.fillRect(15, 18, 8, 16);
    context.fillRect(105, 18, 8, 16);
  });
  return cutoutTexture(canvas);
}

/** A trash can on a transparent background. */
export function trashCanTexture(): THREE.CanvasTexture {
  const width = 64;
  const height = 96;
  const canvas = paint(width, height, (context) => {
    context.clearRect(0, 0, width, height);
    // Body
    context.fillStyle = '#4a5568';
    context.fillRect(16, 20, 32, 72);
    // Lid
    context.fillStyle = '#2d3748';
    context.fillRect(12, 12, 40, 12);
    // Handle
    context.fillRect(28, 6, 8, 8);
    // Bands
    context.fillStyle = '#718096';
    context.fillRect(16, 35, 32, 3);
    context.fillRect(16, 60, 32, 3);
  });
  return cutoutTexture(canvas);
}

/** A stop sign on a transparent background. */
export function stopSignTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = paint(size, size, (context) => {
    context.clearRect(0, 0, size, size);
    // Octagon shape (approximated with rectangle for simplicity)
    context.fillStyle = '#dc2626';
    context.fillRect(8, 8, 48, 48);
    // White border
    context.strokeStyle = '#ffffff';
    context.lineWidth = 3;
    context.strokeRect(10, 10, 44, 44);
    // STOP text
    context.fillStyle = '#ffffff';
    context.font = 'bold 16px Arial';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText('STOP', 32, 32);
  });
  return cutoutTexture(canvas);
}

/** A speed limit sign on a transparent background. */
export function speedLimitTexture(limit: number): THREE.CanvasTexture {
  const size = 64;
  const canvas = paint(size, size, (context) => {
    context.clearRect(0, 0, size, size);
    // White rectangle with black border
    context.fillStyle = '#ffffff';
    context.fillRect(8, 8, 48, 48);
    context.strokeStyle = '#000000';
    context.lineWidth = 2;
    context.strokeRect(8, 8, 48, 48);
    // Speed limit text
    context.fillStyle = '#000000';
    context.font = 'bold 20px Arial';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(String(limit), 32, 28);
    context.font = '10px Arial';
    context.fillText('km/h', 32, 44);
  });
  return cutoutTexture(canvas);
}

/** A traffic light on a transparent background. */
export function trafficLightTexture(state: 'red' | 'yellow' | 'green'): THREE.CanvasTexture {
  const width = 32;
  const height = 96;
  const canvas = paint(width, height, (context) => {
    context.clearRect(0, 0, width, height);
    // Housing
    context.fillStyle = '#1a1a1a';
    context.fillRect(4, 4, 24, 88);
    // Lights
    const lightColors = {
      red: state === 'red' ? '#ff0000' : '#330000',
      yellow: state === 'yellow' ? '#ffff00' : '#333300',
      green: state === 'green' ? '#00ff00' : '#003300',
    };
    // Red light
    context.fillStyle = lightColors.red;
    context.beginPath();
    context.arc(16, 20, 8, 0, Math.PI * 2);
    context.fill();
    // Yellow light
    context.fillStyle = lightColors.yellow;
    context.beginPath();
    context.arc(16, 48, 8, 0, Math.PI * 2);
    context.fill();
    // Green light
    context.fillStyle = lightColors.green;
    context.beginPath();
    context.arc(16, 76, 8, 0, Math.PI * 2);
    context.fill();
  });
  return cutoutTexture(canvas);
}

/** Sky as an equirectangular image, so it turns with the camera at no per-frame cost. */
export function skyTexture(night: boolean, sunU: number, sunV: number): THREE.CanvasTexture {
  const width = 1024;
  const height = 512;
  const canvas = paint(width, height, (context) => {
    const random = mulberry32(night ? 613 : 617);
    const sky = context.createLinearGradient(0, 0, 0, height);
    if (night) {
      sky.addColorStop(0, '#04060d');
      sky.addColorStop(0.42, '#0c1424');
      sky.addColorStop(0.5, '#1a2740');
      sky.addColorStop(1, '#101a2c');
    } else {
      sky.addColorStop(0, '#2f6fc4');
      sky.addColorStop(0.4, '#7fb0e6');
      sky.addColorStop(0.5, '#d9e9f7');
      sky.addColorStop(1, '#a9c4dc');
    }
    context.fillStyle = sky;
    context.fillRect(0, 0, width, height);

    const sunX = sunU * width;
    const sunY = (1 - sunV) * height;
    const glow = context.createRadialGradient(sunX, sunY, 0, sunX, sunY, night ? 90 : 220);
    if (night) {
      glow.addColorStop(0, 'rgba(235, 240, 255, 0.95)');
      glow.addColorStop(0.12, 'rgba(200, 215, 255, 0.5)');
      glow.addColorStop(1, 'rgba(200, 215, 255, 0)');
    } else {
      glow.addColorStop(0, 'rgba(255, 252, 235, 1)');
      glow.addColorStop(0.08, 'rgba(255, 244, 205, 0.75)');
      glow.addColorStop(1, 'rgba(255, 240, 200, 0)');
    }
    context.fillStyle = glow;
    context.fillRect(0, 0, width, height);

    if (night) {
      for (let index = 0; index < 420; index += 1) {
        const x = random() * width;
        const y = random() * height * 0.48;
        const alpha = 0.25 + random() * 0.7;
        context.fillStyle = `rgba(255, 255, 255, ${alpha.toFixed(2)})`;
        context.fillRect(x, y, random() < 0.15 ? 2 : 1, random() < 0.15 ? 2 : 1);
      }
      return;
    }

    for (let index = 0; index < 16; index += 1) {
      const x = random() * width;
      const y = height * (0.3 + random() * 0.16);
      const w = 60 + random() * 140;
      const h = 12 + random() * 20;
      const cloud = context.createRadialGradient(x, y, 0, x, y, w);
      cloud.addColorStop(0, 'rgba(255, 255, 255, 0.75)');
      cloud.addColorStop(1, 'rgba(255, 255, 255, 0)');
      context.fillStyle = cloud;
      context.save();
      context.translate(x, y);
      context.scale(1, h / w);
      context.translate(-x, -y);
      context.beginPath();
      context.arc(x, y, w, 0, Math.PI * 2);
      context.fill();
      context.restore();
    }
  });
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.mapping = THREE.EquirectangularReflectionMapping;
  return map;
}

/** A soft glow sprite for street lamps at night. */
export function lampGlowTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = paint(size, size, (context) => {
    context.clearRect(0, 0, size, size);
    const gradient = context.createRadialGradient(
      size / 2,
      size / 2,
      0,
      size / 2,
      size / 2,
      size / 2,
    );
    gradient.addColorStop(0, 'rgba(255, 220, 150, 0.8)');
    gradient.addColorStop(0.3, 'rgba(255, 200, 100, 0.4)');
    gradient.addColorStop(1, 'rgba(255, 180, 80, 0)');
    context.fillStyle = gradient;
    context.fillRect(0, 0, size, size);
  });
  return cutoutTexture(canvas);
}
