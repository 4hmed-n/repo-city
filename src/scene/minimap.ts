import type { CityMesh } from './city';

const SCALE = 0.8;
const BUILDING = 1.15;

/** Rotating radar minimap: the city is drawn once, then blitted around the walker. */
export class Minimap {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private visible = false;
  private layer: HTMLCanvasElement | null = null;
  private layerCities: CityMesh[] | null = null;
  private originX = 0;
  private originZ = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.canvas.hidden = true;
  }

  setVisible(visible: boolean): void {
    this.visible = visible;
    this.canvas.hidden = !visible;
  }

  /**
   * Draws the city around the walker, turned so the view direction points up.
   * `yaw` is the heading the camera looks along, measured as atan2(x, z).
   */
  render(cities: CityMesh[], playerX: number, playerZ: number, yaw: number): void {
    if (!this.visible || cities.length === 0) return;

    const layer = this.layerFor(cities);
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const cx = w / 2;
    const cy = h / 2;
    const turn = yaw - Math.PI;

    ctx.clearRect(0, 0, w, h);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(turn);
    ctx.drawImage(layer, (this.originX - playerX) * SCALE, (this.originZ - playerZ) * SCALE);

    // Compass mark, pinned to the north of the map rather than the screen.
    ctx.fillStyle = '#ff6b6b';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('N', 0, -cy + 15);
    ctx.restore();

    // Walker arrow, always centred and pointing up.
    ctx.fillStyle = '#4da3ff';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 8);
    ctx.lineTo(cx - 5, cy + 6);
    ctx.lineTo(cx, cy + 3);
    ctx.lineTo(cx + 5, cy + 6);
    ctx.closePath();
    ctx.fill();
  }

  dispose(): void {
    this.canvas.hidden = true;
    this.layer = null;
    this.layerCities = null;
  }

  /** Redraws the city layer only when the cities change, so a frame costs one blit. */
  private layerFor(cities: CityMesh[]): HTMLCanvasElement {
    if (this.layer && this.layerCities === cities) return this.layer;

    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const city of cities) {
      for (const building of city.layout.buildings) {
        const x = building.x + city.offsetX;
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, x);
        minZ = Math.min(minZ, building.z);
        maxZ = Math.max(maxZ, building.z);
      }
    }

    const empty = minX > maxX;
    this.originX = empty ? 0 : minX - BUILDING;
    this.originZ = empty ? 0 : minZ - BUILDING;
    const width = empty ? 1 : Math.ceil((maxX - minX + 2 * BUILDING) * SCALE);
    const height = empty ? 1 : Math.ceil((maxZ - minZ + 2 * BUILDING) * SCALE);

    const layer = document.createElement('canvas');
    layer.width = width;
    layer.height = height;
    const ctx = layer.getContext('2d')!;
    const size = BUILDING * SCALE;
    for (const city of cities) {
      for (const building of city.layout.buildings) {
        const x = (building.x + city.offsetX - this.originX) * SCALE;
        const z = (building.z - this.originZ) * SCALE;
        const brightness = Math.min(1, building.height / 10);
        ctx.fillStyle = `rgb(${100 + brightness * 155}, ${100 + brightness * 100}, 100)`;
        ctx.fillRect(x - size / 2, z - size / 2, size, size);
      }
    }

    this.layer = layer;
    this.layerCities = cities;
    return layer;
  }
}
