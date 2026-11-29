// Seeded random number generator (mulberry32). Every random choice the game makes — particle
// jitter, speckle patterns, blast debris — comes from here, so a staged screenshot scene with a
// fixed seed always produces the same frame.

let state = 1;

/** Restart the stream from a seed. */
export function setSeed(seed) {
  state = (seed >>> 0) || 1;
}

/** Next float in [0, 1). */
export function rand() {
  state = (state + 0x6d2b79f5) >>> 0;
  let t = state;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** Next float in [min, max). */
export function randRange(min, max) {
  return min + rand() * (max - min);
}

/** Next integer in [min, max]. */
export function randInt(min, max) {
  return min + Math.floor(rand() * (max - min + 1));
}

/** A random sign, -1 or 1. */
export function randSign() {
  return rand() < 0.5 ? -1 : 1;
}
