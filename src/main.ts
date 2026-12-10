import './style.css';
import {
  colorsFor,
  describeLoad,
  legendEntries,
  summaries,
  type ColorMode,
  type LoadedRepo,
} from './core/cityView';
import { parseRepoInput } from './core/parseRepo';
import { formatBytes } from './core/stats';
import { loadRepo } from './data/loadRepo';
import { Explorer } from './scene/explorer';
import { Picking } from './scene/picking';
import { createCityScene, type ViewMode } from './scene/scene';
import type { RepoRef } from './types';
import { RepoForm, type RepoFormValues } from './ui/form';
import { Hud } from './ui/hud';
import { renderLegend } from './ui/legend';
import { renderStats } from './ui/stats';
import { messageFor, showStatus, type StatusKind } from './ui/status';
import { Tooltip } from './ui/tooltip';
import { readRepoParams, writeRepoParams } from './ui/urlState';
import { Minimap } from './scene/minimap';

function element<T extends HTMLElement>(selector: string): T {
  const found = document.querySelector<T>(selector);
  if (!found) throw new Error(`Missing element: ${selector}`);
  return found;
}

function refName(ref: RepoRef): string {
  return `${ref.owner}/${ref.repo}`;
}

function start(): void {
  const canvas = element<HTMLCanvasElement>('#view');
  const fallback = element<HTMLElement>('#fallback');
  const debug = new URLSearchParams(window.location.search).get('debug') === '1';

  const created = createCityScene(canvas, { debug });
  if (!created.ok) {
    canvas.hidden = true;
    fallback.hidden = false;
    fallback.textContent =
      'This page needs WebGL 2 to draw the city, and this browser could not start it.';
    return;
  }

  const scene = created.value;
  const status = element<HTMLElement>('#status');
  const legendList = element<HTMLUListElement>('#legend');
  const legendTitle = element<HTMLElement>('#legend-title');
  const statsPanel = element<HTMLElement>('#stats');
  const fps = element<HTMLElement>('#fps');
  const tooltip = new Tooltip(element<HTMLElement>('#tooltip'));
  const minimap = new Minimap(element<HTMLCanvasElement>('#minimap'));

  let loaded: LoadedRepo[] = [];
  let colorMode: ColorMode = 'type';
  let mode: ViewMode = 'orbit';
  let busy = false;
  let lastStatus: { text: string; kind: StatusKind } = { text: '', kind: 'info' };
  let toastTimer = 0;

  const toast = element<HTMLElement>('#toast');

  /** Mirrors a status message where it stays readable while the input panel is collapsed. */
  function showToast(text: string, kind: StatusKind): void {
    window.clearTimeout(toastTimer);
    // The panel carries its own status line, so the toast only steps in once
    // the panel is out of the way.
    if (text === '' || !inputPanel.classList.contains('collapsed')) {
      toast.hidden = true;
      return;
    }
    toast.textContent = text;
    toast.dataset.kind = kind;
    toast.hidden = false;
    // Errors stay until the next message; everything else clears itself.
    if (kind !== 'error') {
      toastTimer = window.setTimeout(() => {
        toast.hidden = true;
      }, 7000);
    }
  }

  function setStatus(text: string, kind: StatusKind = 'info'): void {
    lastStatus = { text, kind };
    showStatus(status, text, kind);
    showToast(text, kind);
  }

  const explorer = new Explorer(scene, canvas);
  explorer.onError = (message) => setStatus(message, 'error');
  explorer.onStatus = (message) => {
    if (message === '') setStatus(lastStatus.text, lastStatus.kind);
    else showStatus(status, message);
  };

  // Panel collapse/expand handlers
  const inputPanel = element<HTMLElement>('#panel-input');
  const sidePanel = element<HTMLElement>('#panel-side');
  const collapseInput = element<HTMLButtonElement>('#collapse-input');
  const expandInput = element<HTMLButtonElement>('#expand-input');
  const collapseSide = element<HTMLButtonElement>('#collapse-side');
  const expandSide = element<HTMLButtonElement>('#expand-side');

  collapseInput.addEventListener('click', () => {
    inputPanel.classList.add('collapsed');
    collapseInput.hidden = true;
    expandInput.hidden = false;
  });

  expandInput.addEventListener('click', () => {
    inputPanel.classList.remove('collapsed');
    collapseInput.hidden = false;
    expandInput.hidden = true;
  });

  collapseSide.addEventListener('click', () => {
    sidePanel.classList.add('collapsed');
    collapseSide.hidden = true;
    expandSide.hidden = false;
  });

  expandSide.addEventListener('click', () => {
    sidePanel.classList.remove('collapsed');
    collapseSide.hidden = false;
    expandSide.hidden = true;
  });

  // HUD toggle
  const hudPanel = element<HTMLElement>('#hud');
  const hudToggle = element<HTMLButtonElement>('#hud-toggle');
  let hudVisible = true;

  hudToggle.addEventListener('click', () => {
    hudVisible = !hudVisible;
    if (hudVisible) {
      hudPanel.classList.remove('collapsed');
      hudToggle.classList.remove('collapsed');
    } else {
      hudPanel.classList.add('collapsed');
      hudToggle.classList.add('collapsed');
    }
  });

  const picking = new Picking(scene, canvas, {
    onHover: (pick, clientX, clientY) => {
      const building = pick ? loaded[pick.city]?.layout.buildings[pick.building] : undefined;
      if (!building || mode !== 'orbit') {
        tooltip.hide();
        return;
      }
      tooltip.show(`${building.path} · ${formatBytes(building.size)}`, clientX, clientY);
    },
    onClick: (pick) => {
      if (mode === 'orbit') scene.focus(pick.city, pick.building);
    },
  });

  const hud = new Hud(
    {
      modeButtons: [...document.querySelectorAll<HTMLButtonElement>('[data-mode]')],
      colorButtons: [...document.querySelectorAll<HTMLButtonElement>('[data-color]')],
      colorGroup: element<HTMLElement>('#color-mode'),
      timeButton: element<HTMLButtonElement>('#time'),
      resetButton: element<HTMLButtonElement>('#reset'),
      helpList: element<HTMLElement>('#help-list'),
    },
    {
      onMode: (next) => {
        if (next !== 'orbit' && loaded.length === 0) return;
        mode = next;
        explorer.setMode(next);
        picking.setEnabled(next === 'orbit');
        hud.setMode(next);
        minimap.setVisible(next !== 'orbit' && loaded.length > 0);
        tooltip.hide();
      },
      onReset: () => {
        if (mode === 'orbit') scene.frameAll();
        else explorer.reset();
      },
      onTime: (night) => scene.setTime(night ? 'night' : 'day'),
      onColorMode: (next) => {
        colorMode = next;
        recolor();
      },
    },
  );

  const form = new RepoForm(
    element<HTMLFormElement>('#repo-form'),
    element<HTMLInputElement>('#repo-a'),
    element<HTMLInputElement>('#repo-b'),
    element<HTMLButtonElement>('#load'),
    (values) => submit(values),
  );

  function recolor(): void {
    scene.setColors(loaded.map((_, index) => colorsFor(loaded, index, colorMode)));
    renderLegend(legendList, legendEntries(loaded, colorMode));
    legendTitle.textContent = colorMode === 'diff' ? 'Difference' : 'File types';
    hud.setColorMode(colorMode);
  }

  async function show(): Promise<void> {
    if (loaded.length < 2) colorMode = 'type';
    scene.setCities(
      loaded.map((repo, index) => ({
        name: repo.snapshot.fullName,
        layout: repo.layout,
        colors: colorsFor(loaded, index, colorMode),
      })),
    );
    explorer.reset();
    hud.showColorMode(loaded.length === 2);
    hud.setWalkEnabled(true);
    recolor();
    renderStats(statsPanel, summaries(loaded));
    minimap.setVisible(mode !== 'orbit');

    // Auto-collapse input panel when city is loaded
    if (!inputPanel.classList.contains('collapsed')) {
      inputPanel.classList.add('collapsed');
      collapseInput.hidden = true;
      expandInput.hidden = false;
    }
  }

  async function load(refs: RepoRef[]): Promise<void> {
    if (busy) return;
    busy = true;
    form.setBusy(true);
    setStatus(`Loading ${refs.map(refName).join(' and ')}…`);

    const results = await Promise.all(refs.map(loadRepo));
    busy = false;
    form.setBusy(false);

    const successes = results.flatMap((result) => (result.ok ? [result.value] : []));
    const failures = results.flatMap((result) => (result.ok ? [] : [result.error]));
    if (successes.length === 0) {
      setStatus(messageFor(failures[0]), 'error');
      return;
    }

    loaded = successes;
    await show();
    writeRepoParams(loaded[0].snapshot.fullName, loaded[1]?.snapshot.fullName ?? '');
    const report = describeLoad(loaded);
    const failureText = failures.map(messageFor).join(' ');
    const text = [report.text, failureText].filter((part) => part !== '').join(' ');
    setStatus(text, failures.length > 0 ? 'warning' : report.kind);
  }

  function submit(values: RepoFormValues): void {
    const first = parseRepoInput(values.a);
    if (!first) {
      setStatus('Enter a repository as owner/repo, for example octocat/Hello-World.', 'error');
      return;
    }
    const refs = [first];
    if (values.b.trim() !== '') {
      const second = parseRepoInput(values.b);
      if (!second) {
        setStatus('The second entry is not a repository. Use owner/repo or a GitHub URL.', 'error');
        return;
      }
      refs.push(second);
    }
    void load(refs);
  }

  fps.hidden = !debug;
  scene.onFps = (value) => {
    fps.textContent = `${value.toFixed(0)} fps`;
  };

  hud.setWalkEnabled(false);

  // Update minimap each frame
  scene.onFrame(() => {
    if (mode === 'orbit' || loaded.length === 0) return;
    const walker = explorer.walker;
    minimap.render(scene.getCities(), walker.x, walker.z, walker.yaw);
  });

  if (debug) (window as unknown as { repoCity?: typeof scene }).repoCity = scene;
  scene.start();

  const params = readRepoParams(window.location.search);
  if (params.a !== '' || params.b !== '') {
    form.setValues(params.a, params.b);
    submit(form.values);
  }
}

start();
