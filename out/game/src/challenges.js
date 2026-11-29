// The three challenges: goals beyond free play. Each watches the world for its condition —
// a stack held above the tower line, a ball resting in the goal bin, the buggy reaching the
// flag — and latches done the moment it is met. The panel in the corner shows all three, so
// a finished challenge is a visible result of the player's construction.

export const CHALLENGE_DEFS = [
  {
    id: 'tower',
    title: 'Towering',
    hint: 'Stack parts above the amber line and hold them there for 3 seconds.',
  },
  {
    id: 'delivery',
    title: 'Special delivery',
    hint: 'Get a ball to rest inside the goal bin.',
  },
  {
    id: 'bridge',
    title: 'Bridge crew',
    hint: 'Build across the river gap and drive the buggy to the flag.',
  },
];

/** Fresh challenge progress. */
export function createChallengeState() {
  return {
    tower: { done: false, hold: 0 },
    delivery: { done: false },
    bridge: { done: false },
    completedCount: 0,
  };
}

function speedOf(body) {
  return Math.hypot(body.vx, body.vy);
}

/**
 * Watch the world for one frame's worth of challenge progress. Returns the ids of any
 * challenges completed by this call (usually none).
 */
export function updateChallenges(world, state, dt) {
  const newly = [];
  const props = world.props ?? {};

  if (!state.tower.done && props.towerLineY !== undefined) {
    let held = false;
    for (const body of world.bodies) {
      if (body.isStatic || body.sensor || body.dead) continue;
      const top = body.kind === 'circle' ? body.y - body.r : body.y - body.h / 2;
      if (top < props.towerLineY && speedOf(body) < 55) {
        held = true;
        break;
      }
    }
    state.tower.hold = held ? state.tower.hold + dt : Math.max(0, state.tower.hold - dt * 2);
    if (state.tower.hold >= 3) {
      state.tower.done = true;
      newly.push('tower');
    }
  }

  if (!state.delivery.done && props.bin) {
    const b = props.bin;
    for (const body of world.bodies) {
      if (body.part !== 'ball' || body.dead) continue;
      if (body.x > b.x && body.x < b.x + b.w && body.y > b.y && body.y < b.y + b.h && speedOf(body) < 70) {
        state.delivery.done = true;
        newly.push('delivery');
        break;
      }
    }
  }

  if (!state.bridge.done && props.flag) {
    for (const body of world.bodies) {
      if (body.part !== 'chassis' || body.dead) continue;
      if (body.x > props.flag.x - 6) {
        state.bridge.done = true;
        newly.push('bridge');
        break;
      }
    }
  }

  state.completedCount = CHALLENGE_DEFS.filter((d) => state[d.id].done).length;
  return newly;
}
