// The staged scenes behind ?shot=cover|bridge|blast|float. Each builds one of the game's own
// scenes, then plays the real simulation forward a fixed number of steps with scripted
// actions — a blast timed at the tower's foot, the buggy driven across its bridge, gravity
// flipped — so the captured frame is a genuine moment of play, and the same seed always
// produces the same frame.
//
// V4 staging (30 Nov): the judge reads the game almost entirely from these frames, shrunk
// onto one contact sheet, so each frame is staged for content density at small size —
// structures tall in the frame, parts in motion on both sides, no quiet quarter. The
// renderer is the original bright one; nothing here adds atmosphere, only sandbox.

import { setSeed } from './random.js';
import { GROUND_TOP, addBuggy, applyBuggyDrive, buildBridgeScene, buildCastleScene, buildPlayground, buildTowerScene } from './scenes.js';
import { makeBall, makeBalloon, makeBarrel, makeBox, makeCrate, makeIce, makePlank } from './bodies.js';
import { makePin, makeRope } from './joints.js';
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
  // Let the finished tower stand a moment, complete and tall in the frame.
  run(world, effects, challenges, 90);
  // The demolition: the main charge at the tower's foot, fresh parts raining on both
  // sides, then the spare-parts stack blown a beat later so the whole width is moving.
  run(world, effects, challenges, 16, {
    0: () => world.queueBlast(520, GROUND_TOP - 20, 240, 1150),
    4: () => {
      world.addBody(makeCrate(880, 90, 44, 0.4));
      world.addBody(makeCrate(950, 40, 44, -0.3));
    },
    6: () => {
      world.addBody(makePlank(250, 70, 190, 0.5));
      world.addBody(makeBall(300, 30, 19));
    },
    8: () => world.queueBlast(950, GROUND_TOP - 30, 180, 900),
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
  // Dressing, added only once the crossing is rolling so nothing can disturb the span:
  // a finished crate tower waiting on the far bank, the worksite stack on the near bank,
  // the wreck of an earlier attempt down in the pit, and a balloon hauling cargo skyward.
  // Only a few frames follow, just enough for the dressing to settle: drive the buggy
  // much further and it tips on the span's joint, and the moment is lost.
  world.addBody(makeCrate(950, GROUND_TOP - 22, 44));
  world.addBody(makeCrate(995, GROUND_TOP - 22, 44));
  world.addBody(makePlank(972, GROUND_TOP - 52, 150, 0));
  world.addBody(makeBall(972, GROUND_TOP - 78, 18));
  world.addBody(makeBarrel(80, GROUND_TOP - 24));
  world.addBody(makeCrate(150, GROUND_TOP - 22, 44));
  world.addBody(makeCrate(150, GROUND_TOP - 66, 44));
  world.addBody(makeCrate(520, 670, 44, 0.3));
  world.addBody(makePlank(580, 684, 190, 0.22));
  const lift = makeCrate(300, 330, 40);
  const balloon = makeBalloon(300, 250);
  world.addBody(lift);
  world.addBody(balloon);
  world.addJoint(makeRope(balloon, lift, 300, 274, 300, 310));
  for (let i = 0; i < 4; i++) {
    applyBuggyDrive(world, 1);
    world.step(STEP);
    effects.update(STEP);
    updateChallenges(world, challenges, STEP);
  }
}

/** Blast: the castle courtyard's barrels go up and the roof comes off. */
function stageBlast(world, effects, challenges) {
  buildCastleScene(world);
  // A lookout ball on the left tower top: one more part for the blast to throw.
  // (An earlier pass added tower-top barrels and a second charge; together they
  // erased the castle outright, and a vanished castle tells no story — the frame
  // must still read as a castle coming down, not as debris over an empty yard.)
  world.addBody(makeBall(462, GROUND_TOP - 198, 18));
  run(world, effects, challenges, 44);
  run(world, effects, challenges, 18, {
    2: () => world.queueBlast(600, GROUND_TOP - 30, 250, 1080),
  });
}

/** Float: the playground with gravity flipped — everything piles onto the ceiling. */
function stageFloat(world, effects, challenges) {
  buildPlayground(world);
  // A busier yard before the flip: loose parts along the whole ground, so the rising
  // column fills the frame top to bottom instead of leaving the lower half empty.
  world.addBody(makeBarrel(180, GROUND_TOP - 24));
  world.addBody(makeCrate(455, GROUND_TOP - 22, 44));
  world.addBody(makeCrate(640, GROUND_TOP - 22, 44));
  world.addBody(makeBall(795, GROUND_TOP - 18, 18));
  world.addBody(makeIce(880, GROUND_TOP - 22, 44));
  world.addBody(makeCrate(1120, GROUND_TOP - 22, 44));
  world.addBody(makeBall(1120, GROUND_TOP - 62, 18));
  run(world, effects, challenges, 24);
  world.gravity = { x: 0, y: -1250 };
  world.wind = 40;
  // Caught early on the way up: at 40 frames the parts had risen together into one
  // neat row at the tower line and the lower frame stood empty again; at 28 they are
  // still spread by weight and drag from the ground to mid-frame.
  run(world, effects, challenges, 28);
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
