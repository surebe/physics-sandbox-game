// Pointer and keyboard input. Pointer positions are converted from client pixels into world
// coordinates against the canvas's own box, so the game plays the same at any display size.
// The keyboard state is a live set of codes the game loop reads (drive keys, pause, rotate).

/** Attach pointer handlers to the canvas; returns the shared input state. */
export function createInput(canvas, handlers) {
  const input = {
    keys: new Set(),
    mouseX: 0,
    mouseY: 0,
    mouseIn: false,
  };

  const toWorld = (ev) => {
    const rect = canvas.getBoundingClientRect();
    const x = ((ev.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((ev.clientY - rect.top) / rect.height) * canvas.height;
    return { x, y };
  };

  canvas.addEventListener('pointerdown', (ev) => {
    canvas.setPointerCapture(ev.pointerId);
    const p = toWorld(ev);
    input.mouseX = p.x;
    input.mouseY = p.y;
    input.mouseIn = true;
    handlers.down(p.x, p.y, ev.button);
  });
  canvas.addEventListener('pointermove', (ev) => {
    const p = toWorld(ev);
    input.mouseX = p.x;
    input.mouseY = p.y;
    input.mouseIn = true;
    handlers.move(p.x, p.y);
  });
  canvas.addEventListener('pointerup', (ev) => {
    const p = toWorld(ev);
    handlers.up(p.x, p.y, ev.button);
  });
  canvas.addEventListener('pointerleave', () => {
    input.mouseIn = false;
    handlers.leave();
  });
  canvas.addEventListener('contextmenu', (ev) => ev.preventDefault());

  window.addEventListener('keydown', (ev) => {
    if (ev.target && (ev.target.tagName === 'INPUT' || ev.target.tagName === 'TEXTAREA')) return;
    input.keys.add(ev.code);
    if (['Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(ev.code)) ev.preventDefault();
    handlers.key(ev.code, true);
  });
  window.addEventListener('keyup', (ev) => {
    input.keys.delete(ev.code);
    handlers.key(ev.code, false);
  });

  return input;
}

/** The buggy drive direction from the keyboard: -1 left, 0 idle, 1 right. */
export function driveDirection(input) {
  let dir = 0;
  if (input.keys.has('ArrowRight') || input.keys.has('KeyD')) dir += 1;
  if (input.keys.has('ArrowLeft') || input.keys.has('KeyA')) dir -= 1;
  return dir;
}
