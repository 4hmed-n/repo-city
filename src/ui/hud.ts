import type { ColorMode } from '../core/cityView';
import type { ViewMode } from '../scene/scene';

export type { ColorMode };

export interface HudElements {
  modeButtons: HTMLButtonElement[];
  colorButtons: HTMLButtonElement[];
  colorGroup: HTMLElement;
  timeButton: HTMLButtonElement;
  resetButton: HTMLButtonElement;
  helpList: HTMLElement;
}

export interface HudHandlers {
  onMode: (mode: ViewMode) => void;
  onReset: () => void;
  onTime: (night: boolean) => void;
  onColorMode: (mode: ColorMode) => void;
}

const HELP: Record<ViewMode, string[][]> = {
  orbit: [
    ['Drag', 'orbit'],
    ['Right-drag', 'pan'],
    ['Scroll', 'zoom'],
    ['Click', 'focus a building'],
  ],
  street: [
    ['W A S D or arrows', 'walk'],
    ['Shift', 'run'],
    ['Scroll', 'look up/down'],
    ['Drag or Ctrl', 'look around'],
    ['Q E', 'turn'],
    ['F', 'read the nearest building'],
  ],
  character: [
    ['W A S D or arrows', 'move'],
    ['Shift', 'sprint'],
    ['C', 'crouch'],
    ['Space', 'jump'],
    ['Scroll', 'look up/down'],
    ['Drag or Ctrl', 'turn camera'],
    ['Q E', 'turn'],
    ['F', 'read the nearest building'],
  ],
};

const MODES: ViewMode[] = ['orbit', 'street', 'character'];
const COLOR_MODES: ColorMode[] = ['type', 'diff'];

function isViewMode(value: string | undefined): value is ViewMode {
  return value !== undefined && MODES.includes(value as ViewMode);
}

function isColorMode(value: string | undefined): value is ColorMode {
  return value !== undefined && COLOR_MODES.includes(value as ColorMode);
}

/** Mode buttons, the day/night switch, the colour toggle and the controls hint. */
export class Hud {
  private night = false;

  constructor(
    private readonly elements: HudElements,
    handlers: HudHandlers,
  ) {
    for (const button of elements.modeButtons) {
      button.addEventListener('click', (event) => {
        if (event.detail > 0) button.blur();
        const mode = button.dataset.mode;
        if (isViewMode(mode)) handlers.onMode(mode);
      });
    }
    for (const button of elements.colorButtons) {
      button.addEventListener('click', (event) => {
        if (event.detail > 0) button.blur();
        const mode = button.dataset.color;
        if (isColorMode(mode)) handlers.onColorMode(mode);
      });
    }
    elements.resetButton.addEventListener('click', (event) => {
      if (event.detail > 0) elements.resetButton.blur();
      handlers.onReset();
    });
    elements.timeButton.addEventListener('click', (event) => {
      if (event.detail > 0) elements.timeButton.blur();
      this.setNight(!this.night);
      handlers.onTime(this.night);
    });
    this.setMode('orbit');
  }

  setMode(mode: ViewMode): void {
    for (const button of this.elements.modeButtons) {
      button.setAttribute('aria-pressed', String(button.dataset.mode === mode));
    }
    this.elements.helpList.replaceChildren(
      ...HELP[mode].map(([keys, description]) => {
        const item = document.createElement('li');
        const key = document.createElement('kbd');
        key.textContent = keys;
        item.append(key, ` ${description}`);
        return item;
      }),
    );
  }

  setColorMode(mode: ColorMode): void {
    for (const button of this.elements.colorButtons) {
      button.setAttribute('aria-pressed', String(button.dataset.color === mode));
    }
  }

  /** The walking modes need a city to stand on, so they stay off until one is loaded. */
  setWalkEnabled(enabled: boolean): void {
    for (const button of this.elements.modeButtons) {
      if (button.dataset.mode !== 'orbit') button.disabled = !enabled;
    }
  }

  showColorMode(visible: boolean): void {
    this.elements.colorGroup.hidden = !visible;
  }

  setNight(night: boolean): void {
    this.night = night;
    this.elements.timeButton.textContent = night ? 'Day' : 'Night';
    this.elements.timeButton.setAttribute('aria-pressed', String(night));
  }
}
