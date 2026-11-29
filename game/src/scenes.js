// Scene builders: one function per ready-made contraption, plus the shared yard every scene
// stands on. Scenes are the sandbox's invitations — a tower begging to be knocked down, a
// gap begging for a bridge — and they double as the staged worlds the screenshots are taken
// in. Every scene starts from a cleared world with the same ground line, so parts behave
// the same way in each.

import { makeBall, makeBalloon, makeBarrel, makeBox, makeCircle, makeCrate, makeIce, makePlank, makeStone, makeWheel, resetBodyIds } from './bodies.js';
import { makePin, makeRod, makeRope, resetJointIds } from './joints.js';

export const GROUND_TOP = 656;

/** Wipe the world back to an empty yard: no bodies, no joints, default gravity, no props. */
export function clearWorld(world) {
  world.bodies.length = 0;
  world.joints.length = 0;
  world.pendingBlasts.length = 0;
  world.events.length = 0;
  world.gravity = { x: 0, y: world.gravityStrength };
  world.wind = 0;
  world.props = {};
  resetBodyIds();
  resetJointIds();
}

/** A static ground slab whose top sits at GROUND_TOP, from x0 to x1. */
function addGroundSlab(world, x0, x1) {
  const slab = makeBox({
    x: (x0 + x1) / 2,
    y: GROUND_TOP + 40,
    w: x1 - x0,
    h: 80,
    material: 'stone',
    part: 'ground',
    isStatic: true,
  });
  world.addBody(slab);
  return slab;
}

/** Invisible-ish side walls and a ceiling so parts stay in the yard. */
function addBounds(world) {
  const mk = (x, y, w, h) => world.addBody(makeBox({ x, y, w, h, material: 'stone', part: 'ground', isStatic: true }));
  mk(-30, world.height / 2, 60, world.height * 2);
  mk(world.width + 30, world.height / 2, 60, world.height * 2);
  mk(world.width / 2, -46, world.width, 60);
}

/** The goal bin: two green walls on the ground with a sensor zone between them. */
function addGoalBin(world, cx) {
  const wallL = makeBox({ x: cx - 62, y: GROUND_TOP - 34, w: 14, h: 68, material: 'metal', part: 'binwall', isStatic: true });
  const wallR = makeBox({ x: cx + 62, y: GROUND_TOP - 34, w: 14, h: 68, material: 'metal', part: 'binwall', isStatic: true });
  world.addBody(wallL);
  world.addBody(wallR);
  world.props.bin = { x: cx - 55, y: GROUND_TOP - 68, w: 110, h: 68 };
}

/** The buggy: chassis pinned to two driven wheels. Returns its parts. */
export function addBuggy(world, x, y) {
  const chassis = makeBox({ x, y, w: 118, h: 20, material: 'wood', part: 'chassis' });
  const wheelA = makeWheel(x - 38, y + 14, 23);
  const wheelB = makeWheel(x + 38, y + 14, 23);
  wheelA.drive = 1;
  wheelB.drive = 1;
  world.addBody(chassis);
  world.addBody(wheelA);
  world.addBody(wheelB);
  world.addJoint(makePin(chassis, wheelA, x - 38, y + 14));
  world.addJoint(makePin(chassis, wheelB, x + 38, y + 14));
  // A crate riding in the back, so a crossing carries visible cargo.
  const cargo = makeCrate(x - 18, y - 34, 34);
  world.addBody(cargo);
  return { chassis, wheelA, wheelB, cargo };
}

/**
 * Motor the driven wheels (-1, 0 or 1 from the drive keys). The motor sets the spin
 * outright each step: contact friction converts that spin into forward push a little at a
 * time, and a lerped motor would spend the whole step having its spin eaten by the very
 * friction it needs. With no key held, the wheels brake gently instead of free-spinning.
 */
export function applyBuggyDrive(world, dir) {
  for (const body of world.bodies) {
    if (!body.drive) continue;
    if (dir !== 0) body.va = dir * 10;
    else body.va *= 0.86;
  }
}

/** The default yard: a starter stack, a ramp, loose parts, the goal bin and the tower line. */
export function buildPlayground(world) {
  clearWorld(world);
  addGroundSlab(world, 0, world.width);
  addBounds(world);
  addGoalBin(world, 1010);
  world.props.towerLineY = GROUND_TOP - 300;
  // A starter stack on the left.
  world.addBody(makeStone(120, GROUND_TOP - 20, 64, 40));
  world.addBody(makeCrate(120, GROUND_TOP - 62, 44));
  world.addBody(makeCrate(120, GROUND_TOP - 106, 44));
  world.addBody(makeBall(120, GROUND_TOP - 148, 19));
  // A ramp with a ball resting at its top.
  const ramp = makeBox({ x: 330, y: GROUND_TOP - 26, w: 190, h: 18, material: 'wood', part: 'plank', isStatic: true, angle: -0.32 });
  world.addBody(ramp);
  world.addBody(makeBall(268, GROUND_TOP - 96, 18));
  // Loose parts mid-yard: a barrel, an ice block, a balloon on a string tied to a crate.
  world.addBody(makeBarrel(520, GROUND_TOP - 24));
  world.addBody(makeIce(590, GROUND_TOP - 22, 44));
  const anchorCrate = makeCrate(700, GROUND_TOP - 22, 44);
  world.addBody(anchorCrate);
  const balloon = makeBalloon(700, GROUND_TOP - 190);
  world.addBody(balloon);
  world.addJoint(makeRope(balloon, anchorCrate, 700, GROUND_TOP - 168, 700, GROUND_TOP - 44));
  // A small plank bridge over nothing in particular, to show off rods.
  const post1 = makeStone(830, GROUND_TOP - 30, 30, 60);
  const post2 = makeStone(950, GROUND_TOP - 30, 30, 60);
  world.addBody(post1);
  world.addBody(post2);
  const deck = makePlank(890, GROUND_TOP - 66, 190, 0);
  world.addBody(deck);
  world.addJoint(makePin(deck, post1, 845, GROUND_TOP - 62));
  world.addJoint(makePin(deck, post2, 935, GROUND_TOP - 62));
}

/** A tall, handsome tower with plank floors — built to be admired, then knocked down. */
export function buildTowerScene(world) {
  clearWorld(world);
  addGroundSlab(world, 0, world.width);
  addBounds(world);
  world.props.towerLineY = GROUND_TOP - 300;
  const cx = 430;
  // Stone feet, then crate storeys separated by plank floors.
  world.addBody(makeStone(cx - 52, GROUND_TOP - 20, 58, 40));
  world.addBody(makeStone(cx + 52, GROUND_TOP - 20, 58, 40));
  world.addBody(makePlank(cx, GROUND_TOP - 48, 240, 0));
  let y = GROUND_TOP - 48;
  for (let storey = 0; storey < 3; storey++) {
    world.addBody(makeCrate(cx - 50, y - 30, 44));
    world.addBody(makeCrate(cx + 50, y - 30, 44));
    world.addBody(makeCrate(cx, y - 30, 44));
    y -= 52;
    world.addBody(makePlank(cx, y - 8, 240, 0));
    y -= 16;
  }
  world.addBody(makeIce(cx, y - 22, 44));
  world.addBody(makeBall(cx, y - 66, 19));
  // The means of destruction, staged to the right: a barrel at the tower's foot and a ball
  // on a stand, waiting for a push.
  world.addBody(makeBarrel(cx + 190, GROUND_TOP - 24));
  world.addBody(makeStone(760, GROUND_TOP - 15, 90, 30));
  world.addBody(makeBall(760, GROUND_TOP - 52, 20));
  // Spare parts on the right for the player's own building.
  world.addBody(makeCrate(950, GROUND_TOP - 22, 44));
  world.addBody(makeCrate(950, GROUND_TOP - 66, 44));
  world.addBody(makePlank(950, GROUND_TOP - 96, 150, 0));
  world.addBody(makeBalloon(1060, GROUND_TOP - 150));
}

/** A river gap between two banks: stockpile and buggy on the left, the flag on the right. */
export function buildBridgeScene(world) {
  clearWorld(world);
  addGroundSlab(world, 0, 430);
  addGroundSlab(world, 760, world.width);
  // The pit floor, far below, where failed bridges end up.
  const pit = makeBox({ x: 595, y: world.height - 14, w: 330, h: 28, material: 'stone', part: 'ground', isStatic: true });
  world.addBody(pit);
  world.props.river = { x: 430, w: 330 };
  addBounds(world);
  world.props.flag = { x: 1058, y: GROUND_TOP };
  // The buggy, ready on the left bank, with a clear run at the gap.
  addBuggy(world, 140, GROUND_TOP - 37);
  // The building stockpile sits on a shelf above the road, held by one chunky post at
  // the cliff edge, so the buggy keeps a clear run at the gap and the parts wait where
  // the gap needs them.
  const post = makeBox({ x: 424, y: GROUND_TOP - 75, w: 18, h: 150, material: 'stone', part: 'stone', isStatic: true });
  const shelf = makeBox({ x: 340, y: GROUND_TOP - 158, w: 230, h: 16, material: 'wood', part: 'plank', isStatic: true });
  world.addBody(post);
  world.addBody(shelf);
  for (let i = 0; i < 3; i++) world.addBody(makePlank(348, GROUND_TOP - 175 - i * 17, 200, 0));
  world.addBody(makeCrate(258, GROUND_TOP - 188, 44));
  world.addBody(makeStone(428, GROUND_TOP - 186, 52, 40));
  world.addBody(makeBall(70, GROUND_TOP - 20, 20));
  // One plank already leaning into the gap, as a hint.
  const hint = makePlank(470, GROUND_TOP - 30, 210, 0.5);
  world.addBody(hint);
}

/** A row of domino planks and the ball that starts them, with a barrel finale. */
export function buildDominoScene(world) {
  clearWorld(world);
  addGroundSlab(world, 0, world.width);
  addBounds(world);
  // The launch ramp and its ball.
  const ramp = makeBox({ x: 120, y: GROUND_TOP - 40, w: 170, h: 16, material: 'wood', part: 'plank', isStatic: true, angle: 0.3 });
  world.addBody(ramp);
  world.addBody(makeBall(66, GROUND_TOP - 108, 19));
  // The dominoes: tall thin planks, spaced to fall into each other.
  for (let i = 0; i < 11; i++) {
    const x = 250 + i * 62;
    world.addBody(makeBox({ x, y: GROUND_TOP - 46, w: 15, h: 92, material: i % 3 === 2 ? 'ice' : 'wood', part: 'plank' }));
  }
  // The finale: a stone, a barrel, and a crate tower to catch the last fall.
  world.addBody(makeStone(985, GROUND_TOP - 20, 58, 40));
  world.addBody(makeBarrel(985, GROUND_TOP - 64));
  world.addBody(makeCrate(1064, GROUND_TOP - 22, 44));
  world.addBody(makeCrate(1064, GROUND_TOP - 66, 44));
  world.addBody(makeBall(1064, GROUND_TOP - 108, 18));
}

/** A little castle of stone and wood with barrels in the courtyard — a siege waiting to happen. */
export function buildCastleScene(world) {
  clearWorld(world);
  addGroundSlab(world, 0, world.width);
  addBounds(world);
  const cx = 600;
  // Two towers of stone with a wooden wall between them.
  for (const side of [-1, 1]) {
    const tx = cx + side * 170;
    world.addBody(makeStone(tx, GROUND_TOP - 20, 62, 40));
    world.addBody(makeStone(tx, GROUND_TOP - 60, 62, 40));
    world.addBody(makeStone(tx, GROUND_TOP - 100, 62, 40));
    world.addBody(makeCrate(tx, GROUND_TOP - 142, 44));
    world.addBody(makePlank(tx, GROUND_TOP - 172, 130, 0));
  }
  world.addBody(makePlank(cx, GROUND_TOP - 96, 300, 0));
  world.addBody(makeCrate(cx - 60, GROUND_TOP - 126, 44));
  world.addBody(makeCrate(cx + 60, GROUND_TOP - 126, 44));
  // The roof, held by breakable rods: knock the supports and the whole thing comes down.
  const roofL = makePlank(cx - 78, GROUND_TOP - 196, 190, 0.42);
  const roofR = makePlank(cx + 78, GROUND_TOP - 196, 190, -0.42);
  world.addBody(roofL);
  world.addBody(roofR);
  world.addJoint(makeRod(roofL, roofR, cx - 12, GROUND_TOP - 232, cx + 12, GROUND_TOP - 232, { breakForce: 2600000 }));
  // Powder barrels in the courtyard.
  world.addBody(makeBarrel(cx - 34, GROUND_TOP - 24));
  world.addBody(makeBarrel(cx + 34, GROUND_TOP - 24));
  world.addBody(makeBarrel(cx, GROUND_TOP - 70));
  // The attacker's side: a ramp and a heavy stone ball.
  const ramp = makeBox({ x: 130, y: GROUND_TOP - 34, w: 200, h: 16, material: 'wood', part: 'plank', isStatic: true, angle: -0.28 });
  world.addBody(ramp);
  world.addBody(makeCircleStone(196, GROUND_TOP - 108));
  world.addBody(makeBalloon(1010, GROUND_TOP - 170));
  world.addBody(makeCrate(1010, GROUND_TOP - 22, 44));
}

/** A heavy round stone — the castle scene's wrecking ball. */
function makeCircleStone(x, y) {
  return makeCircle({ x, y, r: 24, material: 'stone', part: 'ball' });
}
