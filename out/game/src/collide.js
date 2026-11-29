// Narrowphase collision: given two bodies, produce the contact points between them. A contact
// carries a normal (pointing from body a toward body b), a penetration depth, and the world
// point where the push should be applied. Shapes are circles and boxes; box-box uses the
// separating-axis test for the push direction and the corners sunk inside the other box as
// contact points, which is what makes stacked crates rest on two points instead of rocking.

import { boxAxes, boxCorners, closestPointOnBox, localToWorld, worldToLocal } from './geometry.js';

/** Collide two circles. */
function collideCircleCircle(a, b, out) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const rr = a.r + b.r;
  const d2 = dx * dx + dy * dy;
  if (d2 >= rr * rr) return;
  let dist = Math.sqrt(d2);
  let nx;
  let ny;
  if (dist < 0.0001) {
    nx = 1;
    ny = 0;
    dist = 0;
  } else {
    nx = dx / dist;
    ny = dy / dist;
  }
  const depth = rr - dist;
  out.push({
    nx,
    ny,
    depth,
    x: a.x + nx * (a.r - depth / 2),
    y: a.y + ny * (a.r - depth / 2),
  });
}

/** Collide a circle against a box; the normal points from the box toward the circle. */
function collideBoxCircle(box, circle, out) {
  const local = worldToLocal(box, circle.x, circle.y);
  const hw = box.w / 2;
  const hh = box.h / 2;
  const cx = Math.max(-hw, Math.min(hw, local.x));
  const cy = Math.max(-hh, Math.min(hh, local.y));
  if (cx === local.x && cy === local.y) {
    // The circle's centre is inside the box: push it out along the shallowest face.
    const dx = hw - Math.abs(local.x);
    const dy = hh - Math.abs(local.y);
    let nl;
    let depth;
    if (dx < dy) {
      nl = { x: local.x >= 0 ? 1 : -1, y: 0 };
      depth = dx + circle.r;
    } else {
      nl = { x: 0, y: local.y >= 0 ? 1 : -1 };
      depth = dy + circle.r;
    }
    const n = localToWorld(box, nl.x, nl.y);
    const origin = localToWorld(box, 0, 0);
    out.push({ nx: n.x - origin.x, ny: n.y - origin.y, depth, x: circle.x, y: circle.y });
    return;
  }
  const closest = localToWorld(box, cx, cy);
  const dx = circle.x - closest.x;
  const dy = circle.y - closest.y;
  const d2 = dx * dx + dy * dy;
  if (d2 >= circle.r * circle.r) return;
  const dist = Math.sqrt(d2) || 0.0001;
  out.push({
    nx: dx / dist,
    ny: dy / dist,
    depth: circle.r - dist,
    x: closest.x,
    y: closest.y,
  });
}

/** Project a box's corners onto an axis; returns [min, max]. */
function projectBox(corners, ax, ay) {
  let min = Infinity;
  let max = -Infinity;
  for (const c of corners) {
    const p = c.x * ax + c.y * ay;
    if (p < min) min = p;
    if (p > max) max = p;
  }
  return [min, max];
}

/** How deep a corner sits inside a box, and the local axis it is shallowest along. */
function cornerDepthInBox(box, wx, wy) {
  const p = worldToLocal(box, wx, wy);
  const hw = box.w / 2;
  const hh = box.h / 2;
  if (Math.abs(p.x) > hw || Math.abs(p.y) > hh) return -1;
  return Math.min(hw - Math.abs(p.x), hh - Math.abs(p.y));
}

/** Collide two boxes with the separating-axis test. */
function collideBoxBox(a, b, out) {
  const cornersA = boxCorners(a);
  const cornersB = boxCorners(b);
  const axes = [...boxAxes(a), ...boxAxes(b)];
  let bestDepth = Infinity;
  let bestAxis = null;
  for (const axis of axes) {
    const [minA, maxA] = projectBox(cornersA, axis.x, axis.y);
    const [minB, maxB] = projectBox(cornersB, axis.x, axis.y);
    const overlap = Math.min(maxA, maxB) - Math.max(minA, minB);
    if (overlap <= 0) return;
    if (overlap < bestDepth) {
      bestDepth = overlap;
      bestAxis = axis;
    }
  }
  let nx = bestAxis.x;
  let ny = bestAxis.y;
  if ((b.x - a.x) * nx + (b.y - a.y) * ny < 0) {
    nx = -nx;
    ny = -ny;
  }
  // Contact points: corners of each box sunk inside the other.
  const points = [];
  for (const c of cornersA) {
    const d = cornerDepthInBox(b, c.x, c.y);
    if (d >= 0) points.push({ x: c.x, y: c.y, depth: Math.max(d, bestDepth * 0.6) });
  }
  for (const c of cornersB) {
    const d = cornerDepthInBox(a, c.x, c.y);
    if (d >= 0) points.push({ x: c.x, y: c.y, depth: Math.max(d, bestDepth * 0.6) });
  }
  if (points.length === 0) {
    points.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, depth: bestDepth });
  }
  // Keep at most two points, the deepest and the one farthest from it, so a resting box is
  // held level instead of balanced on a single corner.
  points.sort((p, q) => q.depth - p.depth);
  const kept = [points[0]];
  let farthest = null;
  let farthestD = -1;
  for (let i = 1; i < points.length; i++) {
    const d = (points[i].x - points[0].x) ** 2 + (points[i].y - points[0].y) ** 2;
    if (d > farthestD) {
      farthestD = d;
      farthest = points[i];
    }
  }
  if (farthest && farthestD > 9) kept.push(farthest);
  for (const p of kept) out.push({ nx, ny, depth: p.depth, x: p.x, y: p.y });
}

/**
 * Every contact between bodies a and b, appended to `out`. The normal points from a to b.
 * Returns nothing; an empty `out` growth means the pair is not touching.
 */
export function collideBodies(a, b, out) {
  if (a.kind === 'circle' && b.kind === 'circle') {
    collideCircleCircle(a, b, out);
    return;
  }
  if (a.kind === 'box' && b.kind === 'box') {
    collideBoxBox(a, b, out);
    return;
  }
  if (a.kind === 'box' && b.kind === 'circle') {
    const before = out.length;
    collideBoxCircle(a, b, out);
    // collideBoxCircle's normal already points box -> circle, i.e. a -> b. Nothing to flip.
    void before;
    return;
  }
  // a is the circle, b is the box: compute box -> circle, then flip to a -> b.
  const before = out.length;
  collideBoxCircle(b, a, out);
  for (let i = before; i < out.length; i++) {
    out[i].nx = -out[i].nx;
    out[i].ny = -out[i].ny;
  }
}

/** The axis-aligned bounding box of a body, padded by `pad`. */
export function bodyAABB(body, pad = 0) {
  if (body.kind === 'circle') {
    return { minX: body.x - body.r - pad, minY: body.y - body.r - pad, maxX: body.x + body.r + pad, maxY: body.y + body.r + pad };
  }
  const corners = boxCorners(body);
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const c of corners) {
    if (c.x < minX) minX = c.x;
    if (c.y < minY) minY = c.y;
    if (c.x > maxX) maxX = c.x;
    if (c.y > maxY) maxY = c.y;
  }
  return { minX: minX - pad, minY: minY - pad, maxX: maxX + pad, maxY: maxY + pad };
}

export { closestPointOnBox };
