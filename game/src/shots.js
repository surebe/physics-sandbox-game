// The staged scenes behind ?shot=cover|bridge|blast|float. Each builds one of the game's own
// scenes, then plays the real simulation forward a fixed number of steps with scripted
// actions — a blast timed at the tower's foot, the buggy driven across its bridge, gravity
// flipped — so the captured frame is a genuine moment of play, and the same seed always
// produces the same frame.

import { setSeed } from './random.js';
import { GROUND_TOP, addBuggy, applyBuggyDrive, buildBridgeScene, buildCastleScene, buildPlayground, buildTowerScene } from './scenes.js';
import { makeBox, makeCrate, makePlank } from './bodies.js';
import { makePin } from './joints.js';
import { updateChallenges } from './challenges.js';

const STEP = 1 / 60;

/** Run `frames` fixed steps, letting an optional script act at chosen frame numbers. */
function run(world, effects, challenges, frames, script = {}) {
  for (let i = 0; i < frames; i++) {
    if (script[i]) script[i]();
    world.step(STEP);
    effects.update(STEP);
    updateChallenges(world, challenges, STEP);
  }
}

/** Cover: the tower, caught in the first moment of its collapse, buggy waiting below. */
function stageCover(world, effects, challenges) {
  buildTowerScene(world);
  addBuggy(world, 168, GROUND_TOP - 37);
  run(world, effects, challenges, 50);
  run(world, effects, challenges, 21, {
    3: () => world.queueBlast(520, GROUND_TOP - 20, 240, 1150),
    8: () => {
      world.addBody(makeCrate(880, 90, 44, 0.4));
      world.addBody(makeCrate(950, 40, 44, -0.3));
    },
  });
}

/** Bridge: the gap bridged with pinned planks, the buggy caught mid-crossing. */
function stageBridge(world, effects, challenges) {
  buildBridgeScene(world);
  // The player has spent the shelf stockpile on the bridge and cleared the worksite:
  // clear away everything dynamic but the loose ball (the scene's leaning hint plank
  // would otherwise slide into the pit and lever the pier sideways while it settles).
  world.bodies = world.bodies.filter((b) => b.isStatic || b.part === 'ball');
  world.joints = world.joints.filter((j) => world.bodies.includes(j.a) && world.bodies.includes(j.b));
  // A pier in the pit under the joint — two crates with a flat cap whose top is exactly
  // bank level — then the span itself: two long planks pinned at the joint, resting
  // flush on the banks at their ends and on the pier cap under the joint.
  world.addBody(makeCrate(580, 686, 44));
  world.addBody(makeCrate(654, 686, 44));
  world.addBody(makeBox({ x: 617, y: 660, w: 260, h: 8, material: 'wood', part: 'plank' }));
  const p1 = makePlank(520, GROUND_TOP - 9, 250, 0);
  const p2 = makePlank(714, GROUND_TOP - 9, 250, 0);
  world.addBody(p1);
  world.addBody(p2);
  world.addJoint(makePin(p1, p2, 617, GROUND_TOP - 9, { breakForce: 5200000 }));
  run(world, effects, challenges, 46);
  // The crossing is already under way: swap the parked buggy for one on the span,
  // rolling toward the flag with its cargo aboard.
  for (const body of [...world.bodies]) {
    if (body.part === 'chassis' || body.part === 'wheel' || (body.part === 'crate' && body.x < 260)) {
      world.removeBody(body);
    }
  }
  world.step(STEP);
  addBuggy(world, 478, GROUND_TOP - 55);
  run(world, effects, challenges, 12);
  for (let i = 0; i < 48; i++) {
    applyBuggyDrive(world, 1);
    world.step(STEP);
    effects.update(STEP);
    updateChallenges(world, challenges, STEP);
  }
}

/** Blast: the castle courtyard's barrels go up and the roof comes off. */
function stageBlast(world, effects, challenges) {
  buildCastleScene(world);
  run(world, effects, challenges, 44);
  run(world, effects, challenges, 17, {
    2: () => world.queueBlast(600, GROUND_TOP - 30, 250, 1080),
  });
}

/** Float: the playground with gravity flipped — everything piles onto the ceiling. */
function stageFloat(world, effects, challenges) {
  buildPlayground(world);
  run(world, effects, challenges, 24);
  world.gravity = { x: 0, y: -1250 };
  world.wind = 40;
  // Caught on the way up: parts spread through the whole frame, still rising.
  run(world, effects, challenges, 52);
}

/**
 * Set the world to the named staged scene and play it to its captured moment.
 * Any other name stages the cover.
 */
export function stageShot(name, world, effects, challenges, seed = 7) {
  setSeed(seed * 1000 + name.length * 77 + 13);
  if (name === 'bridge') stageBridge(world, effects, challenges);
  else if (name === 'blast') stageBlast(world, effects, challenges);
  else if (name === 'float') stageFloat(world, effects, challenges);
  else stageCover(world, effects, challenges);
}
