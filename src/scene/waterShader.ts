import * as THREE from 'three';

/**
 * Realistic water shader with:
 * - Two scrolling samples of procedural ripple normal map
 * - Fresnel effect (transparent when looking down, reflective at grazing angles)
 * - Live sky color as reflection
 * - Tight sun glint (specular highlight)
 * - Wide sheen (broader soft highlight)
 */

// Day/night presets for sky color and sun direction
const DAY_SKY_COLOR = new THREE.Color(0xdbe9ff);
const NIGHT_SKY_COLOR = new THREE.Color(0x3a4f7a);
const DAY_SUN_DIRECTION = new THREE.Vector3(-0.604, 0.616, 0.507).normalize();
const NIGHT_SUN_DIRECTION = new THREE.Vector3(0.369, 0.819, -0.440).normalize();

/**
 * Generate a procedural ripple normal map using canvas.
 * Uses multiple overlapping sine waves at integer frequencies for seamless tiling.
 */
function generateRippleNormalMap(size: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const imageData = ctx.createImageData(size, size);
  const data = imageData.data;

  // Height buffer for finite differences
  const heights = new Float32Array(size * size);
  const tau = Math.PI * 2;

  // Generate height field using overlapping sine waves
  // Integer frequencies ensure seamless tiling
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;

      let h = 0;
      h += Math.sin(u * tau * 4 + v * tau * 3) * 0.4;
      h += Math.sin(u * tau * 7 - v * tau * 5 + 1.3) * 0.25;
      h += Math.sin((u * 11 + v * 8) * tau + 2.1) * 0.15;
      h += Math.sin((u * 13 - v * 17) * tau + 0.7) * 0.1;
      h += Math.sin((u * 23 + v * 19) * tau + 3.5) * 0.06;
      h += Math.sin((u * 31 - v * 29) * tau + 5.2) * 0.04;

      heights[y * size + x] = h;
    }
  }

  // Compute normals from height field using finite differences
  const strength = 2.5; // Normal map strength

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // Wrap-around for seamless tiling
      const xl = (x - 1 + size) % size;
      const xr = (x + 1) % size;
      const yu = (y - 1 + size) % size;
      const yd = (y + 1) % size;

      const hL = heights[y * size + xl];
      const hR = heights[y * size + xr];
      const hU = heights[yu * size + x];
      const hD = heights[yd * size + x];

      // Gradient
      const dx = (hR - hL) * strength;
      const dy = (hD - hU) * strength;

      // Normal
      const len = Math.sqrt(dx * dx + dy * dy + 1.0);
      const nx = -dx / len;
      const ny = -dy / len;
      const nz = 1.0 / len;

      const idx = (y * size + x) * 4;
      data[idx] = Math.floor((nx * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.floor((ny * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.floor((nz * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(imageData, 0, 0);

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  return texture;
}

/**
 * Vertex shader: pass UVs, compute world position and view direction.
 */
const vertexShader = /* glsl */ `
varying vec2 vUv;
varying vec3 vWorldPosition;
varying vec3 vViewDir;

void main() {
  vUv = uv;
  vec4 worldPos = modelMatrix * vec4(position, 1.0);
  vWorldPosition = worldPos.xyz;
  vViewDir = normalize(cameraPosition - worldPos.xyz);
  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`;

/**
 * Fragment shader:
 * - Sample normal map twice with different scrolling UVs
 * - Compute Fresnel term
 * - Sample sky color (uniform)
 * - Compute sun glint (tight specular)
 * - Compute wide sheen (broad highlight)
 * - Combine: base water color + fresnel * skyColor + sunGlint + sheen
 */
const fragmentShader = /* glsl */ `
uniform float uTime;
uniform sampler2D uNormalMap;
uniform vec3 uSkyColor;
uniform vec3 uSunDirection;
uniform vec3 uBaseColor;
uniform float uOpacity;

varying vec2 vUv;
varying vec3 vWorldPosition;
varying vec3 vViewDir;

void main() {
  // Two scrolling samples of the normal map at different speeds/directions
  float speed1 = 0.03;
  float speed2 = 0.02;
  vec2 dir1 = vec2(0.7, 0.3);
  vec2 dir2 = vec2(-0.4, 0.8);

  vec2 uv1 = vUv * 2.0 + uTime * speed1 * dir1;
  vec2 uv2 = vUv * 3.0 + uTime * speed2 * dir2;

  vec3 normal1 = texture2D(uNormalMap, uv1).xyz * 2.0 - 1.0;
  vec3 normal2 = texture2D(uNormalMap, uv2).xyz * 2.0 - 1.0;

  // Blend the two normal samples
  vec3 blendedNormal = normalize(normal1 + normal2);

  // Perturb the surface normal (water is mostly flat, subtle ripples)
  // Normal map R/G channels become world X/Z perturbations, B is up
  vec3 N = normalize(vec3(blendedNormal.x * 0.12, 1.0, blendedNormal.y * 0.12));

  // View direction
  vec3 V = normalize(vViewDir);

  // Fresnel effect: transparent when looking straight down, reflective at grazing angles
  float cosTheta = max(dot(V, N), 0.0);
  float fresnel = pow(1.0 - cosTheta, 5.0);
  fresnel = mix(0.02, 1.0, fresnel); // Clamp minimum to 0.02

  // Sun direction
  vec3 sunDir = normalize(uSunDirection);

  // Reflect view direction around normal
  vec3 R = reflect(-V, N);

  // Sun glint - tight specular highlight where sun reflects off water
  float sunDot = max(dot(R, sunDir), 0.0);
  float sunGlint = pow(sunDot, 256.0) * 3.0;

  // Wide sheen - broader, softer highlight across the surface
  vec3 halfDir = normalize(sunDir + V);
  float sheenDot = max(dot(N, halfDir), 0.0);
  float sheen = pow(sheenDot, 16.0) * 0.2;

  // Combine: base water color + fresnel * skyColor + sunGlint + sheen
  vec3 reflection = uSkyColor;
  vec3 color = mix(uBaseColor, reflection, fresnel);
  color += vec3(1.0, 0.95, 0.85) * sunGlint; // Warm sun glint
  color += vec3(0.85, 0.9, 0.95) * sheen; // Cool wide sheen

  // Transparency: more transparent when looking straight down, more opaque at grazing angles
  float alpha = mix(0.45, 0.88, fresnel);

  gl_FragColor = vec4(color, alpha * uOpacity);
}
`;

/**
 * Create the water ShaderMaterial with all effects.
 * Returns the material and a cleanup function.
 */
export function createWaterMaterial(): {
  material: THREE.ShaderMaterial;
  setTime(time: number): void;
  setNight(night: boolean): void;
  dispose(): void;
} {
  const normalMap = generateRippleNormalMap(256);

  const uniforms = {
    uTime: { value: 0.0 },
    uNormalMap: { value: normalMap },
    uSkyColor: { value: DAY_SKY_COLOR.clone() },
    uSunDirection: { value: DAY_SUN_DIRECTION.clone() },
    uBaseColor: { value: new THREE.Color(0x1a6b8a) },
    uOpacity: { value: 1.0 },
  };

  const material = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  return {
    material,
    setTime: (time: number) => {
      uniforms.uTime.value = time;
    },
    setNight: (night: boolean) => {
      uniforms.uSkyColor.value.copy(night ? NIGHT_SKY_COLOR : DAY_SKY_COLOR);
      uniforms.uSunDirection.value.copy(night ? NIGHT_SUN_DIRECTION : DAY_SUN_DIRECTION);
      // Reduce opacity slightly at night
      uniforms.uOpacity.value = night ? 0.85 : 1.0;
    },
    dispose: () => {
      normalMap.dispose();
      material.dispose();
    },
  };
}
