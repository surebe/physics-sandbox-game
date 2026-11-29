// Small geometry helpers shared by the collision code, the tools and the renderer: rotating
// points, the corners of a box body, point tests, and projecting a box onto an axis for the
// separating-axis test.

/** Rotate point (x, y) by angle a around the origin. */
export function rotate(x, y, a) {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return { x: x * c - y * s, y: x * s + y * c };
}

/** A body's local point carried into world space. */
export function localToWorld(body, lx, ly) {
  const p = rotate(lx, ly, body.angle);
  return { x: body.x + p.x, y: body.y + p.y };
}

/** A world point carried into a body's local frame. */
export function worldToLocal(body, wx, wy) {
  return rotate(wx - body.x, wy - body.y, -body.angle);
}

/** The four corners of a box body in world space, in order. */
export function boxCorners(body) {
  const hw = body.w / 2;
  const hh = body.h / 2;
  return [
    localToWorld(body, -hw, -hh),
    localToWorld(body, hw, -hh),
    localToWorld(body, hw, hh),
    localToWorld(body, -hw, hh),
  ];
}

/** The two face normals of a box body in world space. */
export function boxAxes(body) {
  const c = Math.cos(body.angle);
  const s = Math.sin(body.angle);
  return [
    { x: c, y: s },
    { x: -s, y: c },
  ];
}

/** Is the world point inside the body (either shape)? */
export function pointInBody(body, wx, wy) {
  const p = worldToLocal(body, wx, wy);
  if (body.kind === 'circle') return p.x * p.x + p.y * p.y <= body.r * body.r;
  return Math.abs(p.x) <= body.w / 2 && Math.abs(p.y) <= body.h / 2;
}

/** The closest point on a box body to a world point, in world space. */
export function closestPointOnBox(body, wx, wy) {
  const p = worldToLocal(body, wx, wy);
  const cx = Math.max(-body.w / 2, Math.min(body.w / 2, p.x));
  const cy = Math.max(-body.h / 2, Math.min(body.h / 2, p.y));
  return localToWorld(body, cx, cy);
}

/** Clamp v into [min, max]. */
export function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

/** Linear interpolation between a and b. */
export function lerp(a, b, t) {
  return a + (b - a) * t;
}
