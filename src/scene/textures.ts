import * as THREE from 'three';
import { mulberry32 } from './random';

function clampByte(value: number): number {
  return Math.max(0, Math.min(255, Math.round(value)));
}

/** A small tiling noise image drawn once on a canvas, optionally with a paving grid. */
export function noiseTexture(
  base: number,
  spread: number,
  seed: number,
  grid = 0,
): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d');
  if (context) {
    const image = context.createImageData(size, size);
    const random = mulberry32(seed);
    const red = (base >> 16) & 255;
    const green = (base >> 8) & 255;
    const blue = base & 255;
    for (let index = 0; index < size * size; index += 1) {
      const delta = (random() - 0.5) * 2 * spread;
      image.data[index * 4] = clampByte(red + delta);
      image.data[index * 4 + 1] = clampByte(green + delta);
      image.data[index * 4 + 2] = clampByte(blue + delta);
      image.data[index * 4 + 3] = 255;
    }
    context.putImageData(image, 0, 0);
    if (grid > 0) {
      context.strokeStyle = 'rgba(0, 0, 0, 0.22)';
      context.lineWidth = 1;
      for (let offset = 0; offset <= size; offset += grid) {
        context.beginPath();
        context.moveTo(offset + 0.5, 0);
        context.lineTo(offset + 0.5, size);
        context.moveTo(0, offset + 0.5);
        context.lineTo(size, offset + 0.5);
        context.stroke();
      }
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 2;
  return texture;
}

/** Road surface tiled so one repeat covers two world units. */
export function asphaltTexture(width: number, depth: number): THREE.CanvasTexture {
  const texture = noiseTexture(0x2b2d31, 15, 11);
  texture.repeat.set(width / 2, depth / 2);
  return texture;
}
