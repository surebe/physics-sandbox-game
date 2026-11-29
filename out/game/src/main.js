// Tumbleworks — a physics construction sandbox. This module wires everything together: the
// world and its fixed-step loop, the tools on the canvas, the toolbar and world controls,
// challenge tracking, sound and effects fed by the world's impact events, and the staged
// screenshot scenes behind ?shot=. Playing is simple: pick a part, click to place it, grab
// and throw things, tie them with ropes and pins, and knock it all down.

import { World } from './engine.js';
import { Effects } from './effects.js';
import { GameAudio } from './audio.js';
import { drawScene } from './render.js';
import { buildBridgeScene, buildCastleScene, buildDominoScene, buildPlayground, buildTowerScene, applyBuggyDrive } from './scenes.js';
import { createChallengeState, updateChallenges, CHALLENGE_DEFS } from './challenges.js';
import { applyDrag, cancelToolAction, createToolState, ghostFor, rotateGhost, toolPointerDown, toolPointerMove, toolPointerUp } from './tools.js';
import { createInput, driveDirection } from './input.js';
import { createUI } from './ui.js';
import { stageShot } from './shots.js';

const STEP = 1 / 60;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const world = new World(canvas.width, canvas.height);
const effects = new Effects();
const audio = new GameAudio();
const challenges = createChallengeState();
const tools = createToolState();

const SCENE_BUILDERS = {
  playground: buildPlayground,
  tower: buildTowerScene,
  bridge: buildBridgeScene,
  domino: buildDominoScene,
  castle: buildCastleScene,
};

const selection = {
  scene: 'playground',
  gravityDir: 'down',
  gravityStrength: 1500,
  paused: false,
  slow: false,
};

function applyGravity() {
  const s = selection.gravityStrength;
  const dirs = {
    down: { x: 0, y: s },
    up: { x: 0, y: -s },
    left: { x: -s, y: 0 },
    right: { x: s, y: 0 },
    zero: { x: 0, y: 0 },
  };
  world.gravity = dirs[selection.gravityDir] ?? dirs.down;
  world.gravityStrength = s;
}

function loadScene(id) {
  selection.scene = id;
  (SCENE_BUILDERS[id] ?? buildPlayground)(world);
  applyGravity();
  const fresh = createChallengeState();
  challenges.tower = fresh.tower;
  challenges.delivery = fresh.delivery;
  challenges.bridge = fresh.bridge;
  challenges.completedCount = 0;
  ui.renderChallenges(challenges);
  ui.setSelection({ ...tools, ...selection });
}

const ui = createUI({
  part: (id) => {
    tools.part = id;
    tools.tool = 'spawn';
    cancelToolAction(tools);
    audio.click();
    ui.setSelection({ ...tools, ...selection });
  },
  tool: (id) => {
    tools.tool = id;
    cancelToolAction(tools);
    audio.click();
    ui.setSelection({ ...tools, ...selection });
  },
  scene: (id) => {
    audio.click();
    loadScene(id);
    ui.toast(`${id[0].toUpperCase() + id.slice(1)} scene loaded — make it yours.`);
  },
  gravity: (id) => {
    selection.gravityDir = id;
    applyGravity();
    audio.click();
    ui.setSelection({ ...tools, ...selection });
  },
  gravityStrength: (v) => {
    selection.gravityStrength = v;
    applyGravity();
  },
  wind: (v) => {
    world.wind = v;
  },
  time: (id) => {
    if (id === 'pause') selection.paused = !selection.paused;
    else if (id === 'slow') selection.slow = !selection.slow;
    else if (id === 'reset') loadScene(selection.scene);
    audio.click();
    ui.setSelection({ ...tools, ...selection });
  },
});

const input = createInput(canvas, {
  down: (x, y, button) => {
    audio.unlock();
    if (button === 2) {
      cancelToolAction(tools);
      return;
    }
    const result = toolPointerDown(world, tools, x, y);
    if (result === 'spawned') audio.click();
    if (result === 'erased') audio.snap();
  },
  move: (x, y) => toolPointerMove(world, tools, x, y),
  up: (x, y) => {
    toolPointerUp(world, tools, x, y);
  },
  leave: () => {
    tools.mouseIn = false;
  },
  key: (code, pressed) => {
    if (!pressed) return;
    if (code === 'Space') {
      selection.paused = !selection.paused;
      ui.setSelection({ ...tools, ...selection });
    } else if (code === 'KeyR') {
      rotateGhost(tools, 1);
    } else if (code === 'KeyG') {
      const order = ['down', 'right', 'up', 'left', 'zero'];
      const next = order[(order.indexOf(selection.gravityDir) + 1) % order.length];
      selection.gravityDir = next;
      applyGravity();
      ui.setSelection({ ...tools, ...selection });
    } else if (code === 'KeyV') {
      tools.tool = 'grab';
      ui.setSelection({ ...tools, ...selection });
    } else if (code === 'KeyB') {
      tools.tool = 'spawn';
      ui.setSelection({ ...tools, ...selection });
    } else if (code === 'KeyX') {
      tools.tool = 'erase';
      ui.setSelection({ ...tools, ...selection });
    }
  },
});

canvas.addEventListener('wheel', (ev) => {
  ev.preventDefault();
  rotateGhost(tools, ev.deltaY > 0 ? 1 : -1);
}, { passive: false });

/** Feed the world's events into sound and particles. */
function consumeEvents() {
  for (const ev of world.drainEvents()) {
    if (ev.type === 'impact') {
      effects.spawnDust(ev.x, ev.y, ev.mag);
      audio.thud(ev.mag);
      for (const body of [ev.a, ev.b]) {
        if (body && body.part === 'barrel' && ev.mag > 640) {
          // (the engine already primed it; the dust is the visible warning)
        }
      }
    } else if (ev.type === 'blast') {
      effects.spawnBlast(ev.x, ev.y, ev.radius);
      audio.blast();
    } else if (ev.type === 'snap') {
      effects.spawnSplinters(ev.x, ev.y);
      audio.snap();
    }
  }
}

/** One fixed simulation step plus everything that reacts to it. */
function stepOnce() {
  applyBuggyDrive(world, driveDirection(input));
  applyDrag(world, tools);
  world.step(STEP);
  consumeEvents();
  const newly = updateChallenges(world, challenges, STEP);
  if (newly.length > 0) {
    ui.renderChallenges(challenges);
    const def = CHALLENGE_DEFS.find((d) => d.id === newly[0]);
    ui.toast(`Challenge complete: ${def ? def.title : newly[0]}!`);
    audio.win();
  }
}

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');

buildPlayground(world);
applyGravity();
ui.setSelection({ ...tools, ...selection });
ui.renderChallenges(challenges);

if (shotName !== null) {
  // Staged screenshot: play the scene to its moment and hold the frame.
  const seed = Number(params.get('seed') ?? 7) || 7;
  stageShot(shotName, world, effects, challenges, seed);
  ui.renderChallenges(challenges);
  ui.setBodyCount(world.bodies.filter((b) => !b.isStatic).length);
  drawScene(ctx, world, effects, {}, 1.25);
  document.body.dataset.shotReady = '1';
} else {
  let last = performance.now();
  let accumulator = 0;
  let countTimer = 0;
  const frame = (now) => {
    const elapsed = Math.min(0.12, (now - last) / 1000);
    last = now;
    if (!selection.paused) {
      accumulator += elapsed * (selection.slow ? 0.35 : 1);
      let steps = 0;
      while (accumulator >= STEP && steps < 4) {
        stepOnce();
        accumulator -= STEP;
        steps++;
      }
      if (steps === 4) accumulator = 0;
      effects.update(elapsed);
    }
    countTimer += elapsed;
    if (countTimer > 0.5) {
      countTimer = 0;
      ui.setBodyCount(world.bodies.filter((b) => !b.isStatic).length);
    }
    const view = {
      ghost: tools.mouseIn && !selection.paused ? ghostFor(world, tools, tools.mouseX, tools.mouseY) : null,
      drag:
        tools.dragBody && tools.dragTarget
          ? { fromX: tools.dragBody.x, fromY: tools.dragBody.y, toX: tools.dragTarget.x, toY: tools.dragTarget.y }
          : null,
      ropeFrom: tools.ropeFirst ? { x: tools.ropeFirst.x, y: tools.ropeFirst.y } : null,
    };
    drawScene(ctx, world, effects, view, now / 1000);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

// A handle for automated play-testing and screenshot staging.
window.__tumble = { world, challenges, tools, selection, stageShot, loadScene };
