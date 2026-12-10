import * as THREE from 'three';

const FONT = '600 44px system-ui, -apple-system, "Segoe UI", sans-serif';
const PADDING = 28;
const HEIGHT = 72;

/** A camera-facing name plate drawn with fillText, so no markup is ever parsed. */
export function createLabel(text: string): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 2;
  canvas.height = 2;
  const context = canvas.getContext('2d');
  let aspect = 1;
  if (context) {
    context.font = FONT;
    const width = Math.ceil(context.measureText(text).width) + PADDING * 2;
    canvas.width = width;
    canvas.height = HEIGHT;
    aspect = width / HEIGHT;
    context.font = FONT;
    context.fillStyle = 'rgba(10, 14, 20, 0.85)';
    context.fillRect(0, 0, width, HEIGHT);
    context.fillStyle = '#ffffff';
    context.textBaseline = 'middle';
    context.fillText(text, PADDING, HEIGHT / 2 + 2);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: texture,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    }),
  );
  sprite.renderOrder = 10;
  sprite.userData.aspect = aspect;
  return sprite;
}
