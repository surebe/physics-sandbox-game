// The player's tools. Spawn places parts (planks are dragged out to length), Grab picks a
// body up on an invisible spring so it can be carried and thrown, Rope ties two points
// together, Pin bolts two bodies around one point, and Erase removes a part and its joints.
// Placement is precise: the ghost snaps to a 4 px grid (angle to 15 degrees with R), and a
// red ghost warns when the spot is already occupied.

import { makeBall, makeBalloon, makeBarrel, makeBomb, makeCrate, makeIce, makePlank, makeStone, makeWheel } from './bodies.js';
import { pointInBody } from './geometry.js';
import { makePin, makeRope } from './joints.js';

/** Every spawnable part, in toolbar order. */
export const PART_DEFS = [
  { id: 'crate', label: 'Crate' },
  { id: 'ball', label: 'Ball' },
  { id: 'plank', label: 'Plank' },
  { id: 'stone', label: 'Stone' },
  { id: 'ice', label: 'Ice' },
  { id: 'wheel', label: 'Wheel' },
  { id: 'barrel', label: 'Barrel' },
  { id: 'bomb', label: 'Bomb' },
  { id: 'balloon', label: 'Balloon' },
];

/** Every tool, in toolbar order. */
export const TOOL_DEFS = [
  { id: 'spawn', label: 'Spawn' },
  { id: 'grab', label: 'Grab' },
  { id: 'rope', label: 'Rope' },
  { id: 'pin', label: 'Pin' },
  { id: 'erase', label: 'Erase' },
];

const PART_MAKERS = {
  crate: (x, y, angle) => makeCrate(x, y, 44, angle),
  ball: (x, y) => makeBall(x, y, 20),
  stone: (x, y, angle) => makeStone(x, y, 56, 40, angle),
  ice: (x, y, angle) => makeIce(x, y, 44, angle),
  wheel: (x, y) => makeWheel(x, y, 24),
  barrel: (x, y, angle) => {
    const b = makeBarrel(x, y);
    b.angle = angle;
    return b;
  },
  bomb: (x, y) => makeBomb(x, y),
  balloon: (x, y) => makeBalloon(x, y),
};

/** Fresh tool state: spawn a crate, nothing held, no rope started. */
export function createToolState() {
  return {
    tool: 'spawn',
    part: 'crate',
    angle: 0,
    mouseX: 0,
    mouseY: 0,
    mouseIn: false,
    plankStart: null,
    dragBody: null,
    dragTarget: null,
    ropeFirst: null,
    pinFirst: null,
  };
}

function snap(v, grid = 4) {
  return Math.round(v / grid) * grid;
}

/** The shape a spawn would create at (x, y), for the ghost preview. */
export function ghostFor(world, state, x, y) {
  if (state.tool !== 'spawn') return null;
  const gx = snap(x);
  const gy = snap(y);
  if (state.part === 'plank' && state.plankStart) {
    const dx = gx - state.plankStart.x;
    const dy = gy - state.plankStart.y;
    const len = Math.max(30, Math.min(340, Math.hypot(dx, dy)));
    const ang = Math.atan2(dy, dx);
    return {
      kind: 'box',
      x: state.plankStart.x + (Math.cos(ang) * len) / 2,
      y: state.plankStart.y + (Math.sin(ang) * len) / 2,
      w: len,
      h: 16,
      angle: ang,
      ok: true,
    };
  }
  const dims = {
    crate: { kind: 'box', w: 44, h: 44 },
    ball: { kind: 'circle', r: 20 },
    plank: { kind: 'box', w: 120, h: 16 },
    stone: { kind: 'box', w: 56, h: 40 },
    ice: { kind: 'box', w: 44, h: 44 },
    wheel: { kind: 'circle', r: 24 },
    barrel: { kind: 'box', w: 36, h: 48 },
    bomb: { kind: 'circle', r: 17 },
    balloon: { kind: 'circle', r: 24 },
  }[state.part];
  let ok = true;
  for (const body of world.bodies) {
    if (body.sensor) continue;
    if (pointInBody(body, gx, gy)) {
      ok = false;
      break;
    }
  }
  return { ...dims, x: gx, y: gy, angle: state.angle, ok };
}

/** Pointer pressed: the main verb of the current tool. */
export function toolPointerDown(world, state, x, y) {
  const gx = snap(x);
  const gy = snap(y);
  if (state.tool === 'spawn') {
    if (state.part === 'plank') {
      state.plankStart = { x: gx, y: gy };
      return 'plank-start';
    }
    const maker = PART_MAKERS[state.part];
    if (maker) world.addBody(maker(gx, gy, state.angle));
    return 'spawned';
  }
  if (state.tool === 'grab') {
    const body = world.queryPoint(x, y);
    if (body && !body.isStatic) {
      state.dragBody = body;
      state.dragTarget = { x, y };
      body.settleTime = 0;
      return 'grabbed';
    }
    return null;
  }
  if (state.tool === 'erase') {
    const body = world.queryPoint(x, y);
    if (body && !body.isStatic) {
      world.removeBody(body);
      return 'erased';
    }
    return null;
  }
  if (state.tool === 'rope') {
    const body = world.queryPoint(x, y);
    if (!state.ropeFirst) {
      state.ropeFirst = { body, x, y };
      return 'rope-start';
    }
    const first = state.ropeFirst;
    state.ropeFirst = null;
    if (first.body === body && first.body) return 'rope-cancel';
    world.addJoint(makeRope(first.body, body, first.x, first.y, x, y));
    return 'roped';
  }
  if (state.tool === 'pin') {
    const body = world.queryPoint(x, y);
    if (!state.pinFirst) {
      if (!body) return null;
      state.pinFirst = { body, x, y };
      return 'pin-start';
    }
    const first = state.pinFirst;
    state.pinFirst = null;
    if (!body || body === first.body) return 'pin-cancel';
    const mx = (first.x + x) / 2;
    const my = (first.y + y) / 2;
    world.addJoint(makePin(first.body, body, mx, my, { breakForce: 3400000 }));
    return 'pinned';
  }
  return null;
}

/** Pointer moved: track the mouse, stretch a plank being dragged out, move the grab target. */
export function toolPointerMove(world, state, x, y) {
  void world;
  state.mouseX = x;
  state.mouseY = y;
  state.mouseIn = true;
  if (state.dragBody) state.dragTarget = { x, y };
}

/** Pointer released: finish a dragged plank, let go of a grabbed body (it keeps its speed). */
export function toolPointerUp(world, state, x, y) {
  if (state.tool === 'spawn' && state.part === 'plank' && state.plankStart) {
    const ghost = ghostFor(world, state, x, y);
    state.plankStart = null;
    if (ghost) {
      world.addBody(makePlank(ghost.x, ghost.y, ghost.w, ghost.angle));
      return 'spawned';
    }
  }
  if (state.dragBody) {
    state.dragBody = null;
    state.dragTarget = null;
    return 'released';
  }
  return null;
}

/**
 * The grab spring, applied once per frame before the world steps: the held body is pulled
 * toward the cursor with a firm but finite force, so heavy parts lag and light parts follow,
 * and letting go mid-swing throws.
 */
export function applyDrag(world, state) {
  const body = state.dragBody;
  if (!body || body.dead || !state.dragTarget) return;
  const dx = state.dragTarget.x - body.x;
  const dy = state.dragTarget.y - body.y;
  body.vx += (dx * 14 - body.vx) * 0.35;
  body.vy += (dy * 14 - body.vy) * 0.35;
  body.va *= 0.86;
  body.settleTime = 0;
  void world;
}

/** Rotate the spawn ghost by one 15-degree notch. */
export function rotateGhost(state, dir) {
  state.angle += (dir * Math.PI) / 12;
}

/** Cancel any half-finished tool action (right-click or switching tools). */
export function cancelToolAction(state) {
  state.plankStart = null;
  state.ropeFirst = null;
  state.pinFirst = null;
  state.dragBody = null;
  state.dragTarget = null;
}
