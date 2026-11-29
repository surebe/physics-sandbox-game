// Joints: the connections that turn loose parts into contraptions. A rod holds two points at
// an exact distance, a rope only caps the distance (it can go slack), and a pin lets two
// bodies rotate around one shared point — the wheel axle. Rods and pins can be breakable:
// when the solver has to pull too hard to keep one, it snaps, which is how towers held by
// glue come down in a collapse.

import { localToWorld, worldToLocal } from './geometry.js';

let nextJointId = 1;

/** Reset the id counter (used when a staged scene rebuilds the world). */
export function resetJointIds() {
  nextJointId = 1;
}

function anchorOn(body, wx, wy) {
  if (!body) return { x: wx, y: wy };
  const p = worldToLocal(body, wx, wy);
  return { x: p.x, y: p.y };
}

/** The world position of a joint's anchor on one side (side 0 = a, 1 = b). */
export function jointAnchorWorld(joint, side) {
  const body = side === 0 ? joint.a : joint.b;
  const local = side === 0 ? joint.localA : joint.localB;
  if (!body) return { x: local.x, y: local.y };
  return localToWorld(body, local.x, local.y);
}

/** A rigid rod between a point on body a and a point on body b (b may be null: the world). */
export function makeRod(a, b, wax, way, wbx, wby, opts = {}) {
  return {
    id: nextJointId++,
    type: 'rod',
    a,
    b,
    localA: anchorOn(a, wax, way),
    localB: anchorOn(b, wbx, wby),
    rest: Math.hypot(wbx - wax, wby - way),
    breakForce: opts.breakForce ?? Infinity,
    strain: 0,
    dead: false,
  };
}

/** A rope: the two points may come closer than its length, never farther apart. */
export function makeRope(a, b, wax, way, wbx, wby, opts = {}) {
  const joint = makeRod(a, b, wax, way, wbx, wby, opts);
  joint.type = 'rope';
  return joint;
}

/** A pin (revolute joint): both bodies share the anchor point but may rotate around it. */
export function makePin(a, b, wx, wy, opts = {}) {
  return {
    id: nextJointId++,
    type: 'pin',
    a,
    b,
    localA: anchorOn(a, wx, wy),
    localB: anchorOn(b, wx, wy),
    breakForce: opts.breakForce ?? Infinity,
    strain: 0,
    dead: false,
  };
}

/** Every joint that touches a body (used when the body is erased or bursts). */
export function jointsTouching(joints, body) {
  return joints.filter((j) => j.a === body || j.b === body);
}
