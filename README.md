# Tumbleworks — a physics construction sandbox

[![Competition](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/c/best-physics-sandbox-game-20261129-0300)
[![Rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/surebe/physics-sandbox-game/rank.svg)](https://make.fun/c/best-physics-sandbox-game-20261129-0300)
[![Reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/surebe/physics-sandbox-game/reward.svg)](https://make.fun/c/best-physics-sandbox-game-20261129-0300)

An entry for the make.fun bounty
[best-physics-sandbox-game-20261129-0300](https://make.fun/c/best-physics-sandbox-game-20261129-0300).

Build things out of crates, planks, stone, ice, wheels, barrels, bombs and balloons — then
knock them down. Tumbleworks is a rigid-body construction sandbox with its own physics
engine: stacking, friction, restitution, ropes, rods and breakable pins, chain-reacting
powder barrels, lit bombs, a drivable buggy, gravity you can point in any direction (or
switch off), wind, and five ready-made scenes that each set up a different kind of play.

## Play

Open `game/index.html` in a browser — it runs fully offline, no build step, no network.

- **Parts** (left toolbar): crate, ball, plank (drag to length), stone, ice block, wheel,
  barrel, bomb, balloon. Pick one, then click the yard to place it; `R` or the mouse wheel
  rotates the ghost before you commit.
- **Tools**: Spawn, Grab (drag and throw), Rope and Pin (click two parts to join them —
  pins can snap under strain), Erase.
- **Scenes**: Playground, Tower, Bridge gap, Dominoes, Castle.
- **World controls** (top bar): gravity direction and strength, wind, pause, slow motion,
  scene reset. Arrow keys drive the buggy; `Space` pauses; `G` cycles gravity.
- **Challenges** (top right of the yard): stack above the tower line and hold it, deliver
  a ball to the goal bin, and drive the buggy across your own bridge to the flag.

## How it is built

Plain JavaScript modules under `game/src/`, one job per file: `engine.js` (an impulse-based
rigid-body solver with accumulated contact impulses, so tall stacks rest without jitter),
`collide.js`, `bodies.js`, `joints.js`, `materials.js`, `tools.js`, `scenes.js`,
`challenges.js`, `render.js`, `effects.js`, `audio.js` (procedural WebAudio — no audio
files), `ui.js`, `input.js`, `shots.js` (the deterministic staged scenes behind the
screenshots) and `main.js` to wire it together. No libraries, no assets: every texture and
sound is drawn or synthesized in code.

`main.ts` is the hand-in program: it copies `game/` and `screenshots/` to
`$MAKEFUN_OUTPUT_DIR` and writes `dossier.json` with the kit's `buildDossier`, byte-identical
across runs.

## License

MIT — see `LICENSE`.
