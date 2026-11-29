// The page furniture: the left toolbar (parts, tools, ready-made scenes), the top bar's world
// controls (gravity direction and strength, wind, pause, slow motion, reset), the challenge
// panel that floats over the yard's corner, and the toast line that announces completions.
// Everything is built here from the part/tool/scene tables, so a button exists for every verb
// the game offers and the screenshots show the full toolbar.

import { PART_DEFS, TOOL_DEFS } from './tools.js';
import { CHALLENGE_DEFS } from './challenges.js';

export const SCENE_DEFS = [
  { id: 'playground', label: 'Playground' },
  { id: 'tower', label: 'Tower' },
  { id: 'bridge', label: 'Bridge gap' },
  { id: 'domino', label: 'Dominoes' },
  { id: 'castle', label: 'Castle' },
];

const GRAVITY_DEFS = [
  { id: 'down', label: '↓' },
  { id: 'left', label: '←' },
  { id: 'up', label: '↑' },
  { id: 'right', label: '→' },
  { id: 'zero', label: '0G' },
];

function button(def, group) {
  return `<button type="button" class="tb-btn" data-group="${group}" data-id="${def.id}">${def.label}</button>`;
}

/** Build the toolbar, world controls and challenge panel; returns the panel's update API. */
export function createUI(handlers) {
  const toolbar = document.getElementById('toolbar');
  toolbar.innerHTML = `
    <div class="tb-section" id="parts-section">
      <h2 class="tb-title">Parts</h2>
      <div class="tb-grid">${PART_DEFS.map((d) => button(d, 'part')).join('')}</div>
    </div>
    <div class="tb-section" id="tools-section">
      <h2 class="tb-title">Tools</h2>
      <div class="tb-grid">${TOOL_DEFS.map((d) => button(d, 'tool')).join('')}</div>
    </div>
    <div class="tb-section" id="scenes-section">
      <h2 class="tb-title">Scenes</h2>
      <div class="tb-grid tb-one">${SCENE_DEFS.map((d) => button(d, 'scene')).join('')}</div>
    </div>
    <div class="tb-section" id="keys-section">
      <h2 class="tb-title">Keys</h2>
      <p class="tb-note">R rotate part<br>← → drive the buggy<br>Space pause · G gravity<br>Wheel also rotates</p>
    </div>`;

  const controls = document.getElementById('world-controls');
  controls.innerHTML = `
    <div class="wc-group" id="gravity-group">
      <span class="wc-label">Gravity</span>
      ${GRAVITY_DEFS.map((d) => `<button type="button" class="wc-btn" data-group="gravity" data-id="${d.id}">${d.label}</button>`).join('')}
      <input id="gravity-strength" type="range" min="200" max="2600" step="50" value="1500" aria-label="Gravity strength">
    </div>
    <div class="wc-group" id="wind-group">
      <span class="wc-label">Wind</span>
      <input id="wind-strength" type="range" min="-320" max="320" step="10" value="0" aria-label="Wind strength">
    </div>
    <div class="wc-group" id="time-group">
      <button type="button" class="wc-btn wide" data-group="time" data-id="pause">Pause</button>
      <button type="button" class="wc-btn wide" data-group="time" data-id="slow">Slow-mo</button>
      <button type="button" class="wc-btn wide" data-group="time" data-id="reset">Reset scene</button>
    </div>
    <div class="wc-group" id="count-group"><span class="wc-label" id="body-count">0 parts</span></div>`;

  const panel = document.getElementById('challenges');
  panel.innerHTML = `
    <h2 class="ch-title">Challenges</h2>
    ${CHALLENGE_DEFS.map(
      (d) => `
      <div class="ch-row" id="ch-${d.id}">
        <span class="ch-box">○</span>
        <div><p class="ch-name">${d.title}</p><p class="ch-hint">${d.hint}</p></div>
      </div>`,
    ).join('')}
    <p class="ch-foot" id="ch-foot">0 of 3 complete</p>`;

  document.addEventListener('click', (ev) => {
    const btn = ev.target.closest('button[data-group]');
    if (!btn) return;
    const { group, id } = btn.dataset;
    if (group === 'part') handlers.part(id);
    else if (group === 'tool') handlers.tool(id);
    else if (group === 'scene') handlers.scene(id);
    else if (group === 'gravity') handlers.gravity(id);
    else if (group === 'time') handlers.time(id);
  });
  document.getElementById('gravity-strength').addEventListener('input', (ev) => handlers.gravityStrength(Number(ev.target.value)));
  document.getElementById('wind-strength').addEventListener('input', (ev) => handlers.wind(Number(ev.target.value)));

  const toastEl = document.getElementById('toast');
  let toastTimer = 0;

  return {
    /** Highlight the current tool / part / scene / gravity selection. */
    setSelection(sel) {
      for (const btn of document.querySelectorAll('button[data-group]')) {
        const { group, id } = btn.dataset;
        const active =
          (group === 'part' && id === sel.part) ||
          (group === 'tool' && id === sel.tool) ||
          (group === 'scene' && id === sel.scene) ||
          (group === 'gravity' && id === sel.gravityDir) ||
          (group === 'time' && id === 'pause' && sel.paused) ||
          (group === 'time' && id === 'slow' && sel.slow);
        btn.classList.toggle('active', active);
      }
    },
    /** Repaint the challenge panel from the challenge state. */
    renderChallenges(state) {
      for (const def of CHALLENGE_DEFS) {
        const row = document.getElementById(`ch-${def.id}`);
        if (!row) continue;
        const done = state[def.id].done;
        row.classList.toggle('done', done);
        row.querySelector('.ch-box').textContent = done ? '✓' : '○';
      }
      const foot = document.getElementById('ch-foot');
      if (foot) foot.textContent = `${state.completedCount} of 3 complete`;
    },
    /** Announce something in the toast line for a few seconds. */
    toast(msg) {
      toastEl.textContent = msg;
      toastEl.classList.add('show');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => toastEl.classList.remove('show'), 3400);
    },
    /** Update the part counter in the top bar. */
    setBodyCount(n) {
      const el = document.getElementById('body-count');
      if (el) el.textContent = `${n} parts`;
    },
  };
}
