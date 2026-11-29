// Body factories. A body is one rigid part: a box or a circle with a position, an angle,
// velocities, and mass properties derived from its material and size. Static bodies (the
// ground, walls, the goal bin) carry infinite mass. Special parts — bombs, barrels, balloons,
// wheels — are ordinary bodies with extra fields the engine and renderer read.

import { materialOf } from './materials.js';

let nextId = 1;

/** Reset the id counter (used when a staged scene rebuilds the world). */
export function resetBodyIds() {
  nextId = 1;
}

function baseBody(kind, opts) {
  const material = materialOf(opts.material ?? 'wood');
  const body = {
    id: nextId++,
    kind,
    part: opts.part ?? kind,
    material: opts.material ?? 'wood',
    x: opts.x,
    y: opts.y,
    vx: 0,
    vy: 0,
    angle: opts.angle ?? 0,
    va: 0,
    friction: material.friction,
    restitution: material.restitution,
    gravityScale: opts.gravityScale ?? 1,
    dragK: opts.dragK ?? 0,
    isStatic: opts.isStatic ?? false,
    isProp: opts.isProp ?? false,
    sensor: opts.sensor ?? false,
    dead: false,
    settleTime: 0,
    // Special-part state, unused by plain parts.
    fuse: -1,
    primed: false,
    drive: 0,
    label: opts.label ?? '',
  };
  return body;
}

/** Fill in a body's inverse mass and inverse inertia from its shape and material density. */
function finishMass(body) {
  if (body.isStatic) {
    body.invMass = 0;
    body.invInertia = 0;
    return body;
  }
  const density = materialOf(body.material).density;
  let mass;
  let inertia;
  if (body.kind === 'circle') {
    mass = density * Math.PI * body.r * body.r;
    inertia = 0.5 * mass * body.r * body.r;
  } else {
    mass = density * body.w * body.h;
    inertia = (mass * (body.w * body.w + body.h * body.h)) / 12;
  }
  body.mass = mass;
  body.invMass = 1 / mass;
  body.invInertia = 1 / inertia;
  return body;
}

/** A box-shaped part: crates, planks, stone blocks, the buggy chassis. */
export function makeBox(opts) {
  const body = baseBody('box', opts);
  body.w = opts.w;
  body.h = opts.h;
  return finishMass(body);
}

/** A round part: balls, wheels, bombs, balloons. */
export function makeCircle(opts) {
  const body = baseBody('circle', opts);
  body.r = opts.r;
  return finishMass(body);
}

/** A wooden crate, the workhorse building block. */
export function makeCrate(x, y, size = 44, angle = 0) {
  return makeBox({ x, y, w: size, h: size, material: 'wood', part: 'crate', angle });
}

/** A long wooden plank; dragged out by the player to any length. */
export function makePlank(x, y, w, angle = 0) {
  return makeBox({ x, y, w, h: 16, material: 'wood', part: 'plank', angle });
}

/** A heavy stone block that anchors a structure. */
export function makeStone(x, y, w = 56, h = 40, angle = 0) {
  return makeBox({ x, y, w, h, material: 'stone', part: 'stone', angle });
}

/** A slick ice block that slides and slides. */
export function makeIce(x, y, size = 44, angle = 0) {
  return makeBox({ x, y, w: size, h: size, material: 'ice', part: 'ice', angle });
}

/** A bouncy rubber ball. */
export function makeBall(x, y, r = 20) {
  return makeCircle({ x, y, r, material: 'rubber', part: 'ball' });
}

/** A metal wheel; pinned to a chassis it can be driven. */
export function makeWheel(x, y, r = 24) {
  return makeCircle({ x, y, r, material: 'metal', part: 'wheel' });
}

/** A rusty barrel: rolls, stacks, and bursts when a blast or a hard knock reaches it. */
export function makeBarrel(x, y) {
  const body = makeBox({ x, y, w: 36, h: 48, material: 'metal', part: 'barrel' });
  body.primed = false;
  return body;
}

/** A bomb: a heavy iron ball whose fuse lights on spawn and bursts in a wide radius. */
export function makeBomb(x, y) {
  const body = makeCircle({ x, y, r: 17, material: 'metal', part: 'bomb' });
  body.fuse = 2.6;
  return body;
}

/** A balloon: pulls up against gravity and can lift light parts on a rope. */
export function makeBalloon(x, y) {
  const body = makeCircle({ x, y, r: 24, material: 'balloon', part: 'balloon', gravityScale: -0.62, dragK: 1.6 });
  return body;
}

/** The buggy: a wooden chassis on two driven wheels, held together by pins. */
export function buggyParts(x, y) {
  const chassis = makeBox({ x, y, w: 118, h: 20, material: 'wood', part: 'chassis' });
  const wheelA = makeWheel(x - 38, y + 22, 23);
  const wheelB = makeWheel(x + 38, y + 22, 23);
  return { chassis, wheelA, wheelB };
}
