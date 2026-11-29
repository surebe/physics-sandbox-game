// The physics world: every body and joint, stepped with a fixed timestep split into substeps.
// Contacts are solved the way stacking games have solved them for years — as velocity
// constraints with accumulated impulses (a light Box2D-style pass): each contact remembers
// how hard it has already pushed this substep, so a crate at the bottom of a pile feels the
// whole pile's weight instead of one neighbour at a time, and stacks rest without jitter.
// Positions are then integrated, and a shallow positional pass plus the joint solver tidy up
// whatever penetration is left. Explosions, fuses and chain-reacting barrels live here too.
// The world reports impacts and blasts through `events` so sound and particles can react
// without the engine knowing about them.

import { bodyAABB, collideBodies } from './collide.js';
import { jointAnchorWorld } from './joints.js';

const SUBSTEPS = 4;
const VELOCITY_ITERATIONS = 8;
const POSITION_PASSES = 3;
const REST_SLOP = 0.4;
const MAX_PUSH = 12;
const IMPACT_SOUND_MIN = 240;
const RESTITUTION_MIN_SPEED = 80;

function cross(rx, ry, wx, wy) {
  return rx * wy - ry * wx;
}

/** Apply an impulse at a world point to a body (linear + angular). */
function applyImpulse(body, jx, jy, px, py) {
  if (body.invMass === 0) return;
  body.vx += jx * body.invMass;
  body.vy += jy * body.invMass;
  const rx = px - body.x;
  const ry = py - body.y;
  body.va += cross(rx, ry, jx, jy) * body.invInertia;
}

/** The velocity of a point on a body, rotation included. */
function pointVelocity(body, px, py) {
  const rx = px - body.x;
  const ry = py - body.y;
  return { x: body.vx - body.va * ry, y: body.vy + body.va * rx };
}

/** The effective inverse mass of a body pair along a direction at a point. */
function effectiveInvMass(a, b, nx, ny, px, py) {
  let sum = a.invMass + b.invMass;
  if (a.invInertia > 0) {
    const c = cross(px - a.x, py - a.y, nx, ny);
    sum += c * c * a.invInertia;
  }
  if (b.invInertia > 0) {
    const c = cross(px - b.x, py - b.y, nx, ny);
    sum += c * c * b.invInertia;
  }
  return sum;
}

export class World {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.bodies = [];
    this.joints = [];
    this.gravity = { x: 0, y: 1500 };
    this.gravityStrength = 1500;
    this.wind = 0;
    this.time = 0;
    this.events = [];
    this.pendingBlasts = [];
    this.impactLog = new Map();
  }

  addBody(body) {
    this.bodies.push(body);
    return body;
  }

  addJoint(joint) {
    this.joints.push(joint);
    return joint;
  }

  /** Remove a body and every joint that touches it. */
  removeBody(body) {
    body.dead = true;
    for (const joint of this.joints) {
      if (joint.a === body || joint.b === body) joint.dead = true;
    }
  }

  /** The topmost body containing the point, or null. */
  queryPoint(x, y) {
    for (let i = this.bodies.length - 1; i >= 0; i--) {
      const body = this.bodies[i];
      if (body.dead || body.sensor) continue;
      const dx = x - body.x;
      const dy = y - body.y;
      if (body.kind === 'circle') {
        if (dx * dx + dy * dy <= body.r * body.r) return body;
      } else {
        const c = Math.cos(-body.angle);
        const s = Math.sin(-body.angle);
        const lx = dx * c - dy * s;
        const ly = dx * s + dy * c;
        if (Math.abs(lx) <= body.w / 2 && Math.abs(ly) <= body.h / 2) return body;
      }
    }
    return null;
  }

  /** Queue an explosion to go off at the start of the next step. */
  queueBlast(x, y, radius, power) {
    this.pendingBlasts.push({ x, y, radius, power });
  }

  /** Detonate now: a radial shove with falloff, joint snapping, barrel chain-priming. */
  detonate(x, y, radius, power) {
    this.events.push({ type: 'blast', x, y, radius, power });
    for (const body of this.bodies) {
      if (body.dead || body.isStatic || body.sensor) continue;
      const dx = body.x - x;
      const dy = body.y - y;
      const size = body.kind === 'circle' ? body.r : Math.max(body.w, body.h) / 2;
      const dist = Math.max(1, Math.hypot(dx, dy) - size * 0.5);
      if (dist > radius) continue;
      const falloff = 1 - dist / radius;
      let nx = dx / (Math.hypot(dx, dy) || 1);
      let ny = dy / (Math.hypot(dx, dy) || 1);
      ny -= 0.3; // blasts lift: debris arcs up instead of only spreading flat
      const nl = Math.hypot(nx, ny) || 1;
      const massFactor = Math.min(1.15, Math.max(0.45, Math.pow(body.invMass, 0.22) * 1.35));
      const dv = power * falloff * massFactor;
      body.vx += (nx / nl) * dv;
      body.vy += (ny / nl) * dv;
      const spin = (((body.id * 2654435761) % 100) / 100 - 0.5) * 9 * falloff;
      body.va += spin;
      body.settleTime = 0;
      if (body.part === 'barrel' && !body.primed) {
        body.primed = true;
        body.fuse = 0.09;
      }
    }
    for (const joint of this.joints) {
      if (joint.dead) continue;
      const p = jointAnchorWorld(joint, 0);
      if (Math.hypot(p.x - x, p.y - y) < radius * 0.95) joint.dead = true;
    }
  }

  /** Advance the whole world by dt seconds (split into fixed substeps). */
  step(dt) {
    this.time += dt;
    for (const blast of this.pendingBlasts) this.detonate(blast.x, blast.y, blast.radius, blast.power);
    this.pendingBlasts.length = 0;
    this.updateFuses(dt);
    const h = dt / SUBSTEPS;
    for (let s = 0; s < SUBSTEPS; s++) this.substep(h);
    this.bodies = this.bodies.filter((b) => !b.dead && b.y < this.height + 600);
    this.joints = this.joints.filter((j) => !j.dead);
  }

  /** Bomb fuses burn down; primed barrels cook off. Both end in a queued blast. */
  updateFuses(dt) {
    for (const body of this.bodies) {
      if (body.dead || body.fuse < 0) continue;
      body.fuse -= dt;
      if (body.fuse <= 0) {
        body.dead = true;
        if (body.part === 'bomb') this.queueBlast(body.x, body.y, 240, 1050);
        else if (body.part === 'barrel') this.queueBlast(body.x, body.y, 165, 800);
      }
    }
  }

  substep(h) {
    // 1. Forces into velocities.
    for (const body of this.bodies) {
      body.px = body.x;
      body.py = body.y;
      body.pa = body.angle;
      if (body.isStatic || body.dead) continue;
      const windAccel = this.wind * (body.part === 'balloon' ? 1 : 0.22);
      body.vx += (this.gravity.x * body.gravityScale + windAccel) * h;
      body.vy += this.gravity.y * body.gravityScale * h;
      const drag = Math.exp(-(0.06 + body.dragK) * h);
      body.vx *= drag;
      body.vy *= drag;
      body.va *= Math.exp(-0.12 * h);
    }
    // 2. Detect contacts and prepare their constraints: effective masses, the approach
    // speed (for bounce and impact reporting) and zeroed accumulated impulses.
    const contacts = this.findContacts();
    for (const c of contacts) this.prepareContact(c);
    // 3. Solve the velocity constraints until the contacts and joints agree with each
    // other. Joints are solved here as well as positionally: a pin that only fixes
    // positions lets gravity pour velocity into the held body all substep long, and the
    // stored speed fires the moment the pin gives way.
    for (let i = 0; i < VELOCITY_ITERATIONS; i++) {
      for (const c of contacts) this.solveVelocity(c);
      for (const joint of this.joints) {
        if (!joint.dead) this.solveJointVelocity(joint);
      }
    }
    // 4. Move.
    for (const body of this.bodies) {
      if (body.isStatic || body.dead) continue;
      body.x += body.vx * h;
      body.y += body.vy * h;
      body.angle += body.va * h;
    }
    // 5. Tidy positions: joints to their lengths, contacts out of penetration. This pass
    // never touches velocities, so tidying cannot feed energy back into the sim.
    for (let pass = 0; pass < POSITION_PASSES; pass++) {
      this.solveJoints(h);
      this.correctPositions(contacts);
    }
    this.updateSettling(h);
  }

  /** Broadphase (uniform grid) + narrowphase: every touching pair's contacts. */
  findContacts() {
    const contacts = [];
    const cell = 96;
    const grid = new Map();
    for (const body of this.bodies) {
      if (body.dead) continue;
      const box = bodyAABB(body, 2);
      const x0 = Math.floor(box.minX / cell);
      const x1 = Math.floor(box.maxX / cell);
      const y0 = Math.floor(box.minY / cell);
      const y1 = Math.floor(box.maxY / cell);
      for (let gx = x0; gx <= x1; gx++) {
        for (let gy = y0; gy <= y1; gy++) {
          const key = gx * 100000 + gy;
          if (!grid.has(key)) grid.set(key, []);
          grid.get(key).push(body);
        }
      }
    }
    const seen = new Set();
    const pair = [];
    // A pin bolts two parts into one assembly (a wheel on its axle, a deck on its posts):
    // the pair no longer collides with itself, or the contact solver and the pin would
    // fight forever over the overlap the bolt was driven through.
    const pinned = new Set();
    for (const joint of this.joints) {
      if (joint.dead || joint.type !== 'pin' || !joint.a || !joint.b) continue;
      pinned.add(joint.a.id * 1000000 + joint.b.id);
      pinned.add(joint.b.id * 1000000 + joint.a.id);
    }
    for (const list of grid.values()) {
      for (let i = 0; i < list.length; i++) {
        for (let j = i + 1; j < list.length; j++) {
          const a = list[i];
          const b = list[j];
          if (a === b || (a.isStatic && b.isStatic) || a.sensor || b.sensor) continue;
          const key = a.id < b.id ? a.id * 1000000 + b.id : b.id * 1000000 + a.id;
          if (seen.has(key) || pinned.has(key)) continue;
          seen.add(key);
          pair.length = 0;
          collideBodies(a, b, pair);
          for (const c of pair) contacts.push({ a, b, ...c });
        }
      }
    }
    return contacts;
  }

  /** Precompute one contact's constraint data and report a hard impact, if it is one. */
  prepareContact(c) {
    c.tx = -c.ny;
    c.ty = c.nx;
    c.invN = effectiveInvMass(c.a, c.b, c.nx, c.ny, c.x, c.y);
    c.invT = effectiveInvMass(c.a, c.b, c.tx, c.ty, c.x, c.y);
    c.mu = Math.sqrt(c.a.friction * c.b.friction);
    const va = pointVelocity(c.a, c.x, c.y);
    const vb = pointVelocity(c.b, c.x, c.y);
    c.vnBefore = (vb.x - va.x) * c.nx + (vb.y - va.y) * c.ny;
    const e = Math.max(c.a.restitution, c.b.restitution);
    c.targetVn = c.vnBefore < -RESTITUTION_MIN_SPEED ? -e * c.vnBefore : 0;
    c.accN = 0;
    c.accT = 0;
    if (c.vnBefore < -IMPACT_SOUND_MIN) {
      const key = c.a.id * 1000000 + c.b.id;
      const last = this.impactLog.get(key) ?? -1;
      if (this.time - last > 0.07) {
        this.impactLog.set(key, this.time);
        this.events.push({ type: 'impact', x: c.x, y: c.y, mag: -c.vnBefore, a: c.a, b: c.b });
      }
      if (c.vnBefore < -640) {
        for (const body of [c.a, c.b]) {
          if (body.part === 'barrel' && !body.primed) {
            body.primed = true;
            body.fuse = 0.12;
          }
        }
      }
    }
  }

  /** One velocity-constraint iteration for one contact: normal impulse, then friction. */
  solveVelocity(c) {
    if (c.invN === 0) return;
    // Normal: drive the relative normal velocity to the target (0, or the bounce speed),
    // never pulling the pair together — the accumulated impulse only grows.
    let va = pointVelocity(c.a, c.x, c.y);
    let vb = pointVelocity(c.b, c.x, c.y);
    const vn = (vb.x - va.x) * c.nx + (vb.y - va.y) * c.ny;
    let lambda = -(vn - c.targetVn) / c.invN;
    const accBefore = c.accN;
    c.accN = Math.max(0, c.accN + lambda);
    lambda = c.accN - accBefore;
    if (lambda !== 0) {
      applyImpulse(c.a, -c.nx * lambda, -c.ny * lambda, c.x, c.y);
      applyImpulse(c.b, c.nx * lambda, c.ny * lambda, c.x, c.y);
    }
    // Friction: bleed off tangential relative velocity, capped by mu times the normal
    // impulse this contact has actually delivered (Coulomb's rule).
    if (c.invT === 0) return;
    va = pointVelocity(c.a, c.x, c.y);
    vb = pointVelocity(c.b, c.x, c.y);
    const vt = (vb.x - va.x) * c.tx + (vb.y - va.y) * c.ty;
    let lambdaT = -vt / c.invT;
    const maxFriction = c.mu * c.accN;
    const accTBefore = c.accT;
    c.accT = Math.max(-maxFriction, Math.min(maxFriction, c.accT + lambdaT));
    lambdaT = c.accT - accTBefore;
    if (lambdaT !== 0) {
      applyImpulse(c.a, -c.tx * lambdaT, -c.ty * lambdaT, c.x, c.y);
      applyImpulse(c.b, c.tx * lambdaT, c.ty * lambdaT, c.x, c.y);
    }
  }

  /**
   * One velocity-constraint iteration for one joint. A pin forbids relative velocity at
   * the shared point in both axes; a rod forbids it along its length; a rope forbids it
   * along its length only while taut and only against separating.
   */
  solveJointVelocity(joint) {
    const still = { invMass: 0, invInertia: 0, x: 0, y: 0, vx: 0, vy: 0, va: 0 };
    const a = joint.a ?? still;
    const b = joint.b ?? still;
    const pa = jointAnchorWorld(joint, 0);
    const pb = jointAnchorWorld(joint, 1);
    const solveAxis = (nx, ny) => {
      const inv = effectiveInvMass(a === still ? { ...still, x: pa.x, y: pa.y } : a, b === still ? { ...still, x: pb.x, y: pb.y } : b, nx, ny, pa.x, pa.y);
      if (inv === 0) return;
      const va = pointVelocity(a, pa.x, pa.y);
      const vb = pointVelocity(b, pb.x, pb.y);
      const rv = (vb.x - va.x) * nx + (vb.y - va.y) * ny;
      const lambda = -rv / inv;
      if (joint.a) applyImpulse(joint.a, -nx * lambda, -ny * lambda, pa.x, pa.y);
      if (joint.b) applyImpulse(joint.b, nx * lambda, ny * lambda, pb.x, pb.y);
    };
    if (joint.type === 'pin') {
      solveAxis(1, 0);
      solveAxis(0, 1);
      return;
    }
    const dx = pb.x - pa.x;
    const dy = pb.y - pa.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 0.0001) return;
    const nx = dx / dist;
    const ny = dy / dist;
    if (joint.type === 'rod') {
      solveAxis(nx, ny);
    } else if (joint.type === 'rope' && dist >= joint.rest - 0.5) {
      // Only stop the anchors moving APART along the rope; slack rope constrains nothing.
      const va = pointVelocity(a, pa.x, pa.y);
      const vb = pointVelocity(b, pb.x, pb.y);
      const rv = (vb.x - va.x) * nx + (vb.y - va.y) * ny;
      if (rv > 0) solveAxis(nx, ny);
    }
  }

  /** Positional tidy for contacts: ease the pair out of penetration along the normal. */
  correctPositions(contacts) {
    for (const c of contacts) {
      // Recompute the overlap from where the bodies actually are now.
      const pair = [];
      collideBodies(c.a, c.b, pair);
      if (pair.length === 0) continue;
      const depth = Math.max(...pair.map((p) => p.depth));
      const push = Math.min(MAX_PUSH, Math.max(0, depth - REST_SLOP) * 0.5);
      if (push <= 0) continue;
      const raX = c.x - c.a.x;
      const raY = c.y - c.a.y;
      const rbX = c.x - c.b.x;
      const rbY = c.y - c.b.y;
      const crossA = cross(raX, raY, c.nx, c.ny);
      const crossB = cross(rbX, rbY, c.nx, c.ny);
      const wA = c.a.invMass + crossA * crossA * c.a.invInertia;
      const wB = c.b.invMass + crossB * crossB * c.b.invInertia;
      if (wA + wB === 0) continue;
      const lambda = push / (wA + wB);
      c.a.x -= c.nx * lambda * c.a.invMass;
      c.a.y -= c.ny * lambda * c.a.invMass;
      c.a.angle -= lambda * c.a.invInertia * crossA;
      c.b.x += c.nx * lambda * c.b.invMass;
      c.b.y += c.ny * lambda * c.b.invMass;
      c.b.angle += lambda * c.b.invInertia * crossB;
    }
  }

  /** Position pass for joints: rods keep their length, ropes cap it, pins share a point. */
  solveJoints(h) {
    for (const joint of this.joints) {
      if (joint.dead) continue;
      const pa = jointAnchorWorld(joint, 0);
      const pb = jointAnchorWorld(joint, 1);
      const dx = pb.x - pa.x;
      const dy = pb.y - pa.y;
      const dist = Math.hypot(dx, dy) || 0.0001;
      let err = 0;
      let nx = dx / dist;
      let ny = dy / dist;
      if (joint.type === 'rod') err = dist - joint.rest;
      else if (joint.type === 'rope') err = Math.max(0, dist - joint.rest);
      else if (joint.type === 'pin') {
        err = dist;
        if (dist < 0.0001) {
          nx = 1;
          ny = 0;
        }
      }
      if (Math.abs(err) < 0.001) {
        joint.strain = 0;
        continue;
      }
      const invA = joint.a ? joint.a.invMass : 0;
      const invB = joint.b ? joint.b.invMass : 0;
      const total = invA + invB;
      if (total === 0) continue;
      const corr = err * 0.9;
      if (joint.a) {
        joint.a.x += nx * corr * (invA / total);
        joint.a.y += ny * corr * (invA / total);
      }
      if (joint.b) {
        joint.b.x -= nx * corr * (invB / total);
        joint.b.y -= ny * corr * (invB / total);
      }
      // Strain estimate: the force this correction implies, for breakable joints.
      const reducedMass = total > 0 ? 1 / total : 0;
      joint.strain = (Math.abs(corr) / (h * h)) * reducedMass;
      if (joint.strain > joint.breakForce) {
        joint.dead = true;
        this.events.push({ type: 'snap', x: pa.x, y: pa.y });
      }
    }
  }

  /** Bodies that barely move for a while have their leftover velocity bled away (calm stacks). */
  updateSettling(h) {
    for (const body of this.bodies) {
      if (body.isStatic || body.dead) continue;
      const speed2 = body.vx * body.vx + body.vy * body.vy;
      if (speed2 < 90 && Math.abs(body.va) < 0.22) {
        body.settleTime += h;
        if (body.settleTime > 0.45) {
          body.vx *= 0.82;
          body.vy *= 0.82;
          body.va *= 0.7;
        }
      } else {
        body.settleTime = 0;
      }
    }
  }

  /** Clear the per-frame event list (the game loop reads it after each step). */
  drainEvents() {
    const out = this.events;
    this.events = [];
    return out;
  }
}
