// The renderer: draws the whole scene on the canvas — a dusk workshop backdrop, the ground
// and props (goal bin, flag, tower line), every joint, and every body painted by material
// with grain, speckle, shading and highlights so parts read as wood, stone, ice and iron
// rather than flat shapes. Fast bodies drag motion streaks; the tool ghost and the drag
// spring are drawn last so the player always sees what they are about to do.

import { materialOf } from './materials.js';
import { jointAnchorWorld } from './joints.js';

/** Deterministic 0..1 hash from an integer seed (speckles and grain that never shimmer). */
function hash(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/** The full scene. `view` carries the tool ghost, drag line and staged overlays. */
export function drawScene(ctx, world, effects, view, time) {
  drawBackground(ctx, world, time);
  ctx.save();
  ctx.translate(effects.shakeX, effects.shakeY);
  drawProps(ctx, world, time);
  for (const joint of world.joints) drawJoint(ctx, joint);
  for (const body of world.bodies) {
    if (body.sensor || body.isStatic) continue;
    drawShadow(ctx, body);
  }
  for (const body of world.bodies) {
    if (body.sensor) continue;
    if (body.isStatic) drawStatic(ctx, body);
    else drawBody(ctx, body, time);
  }
  effects.draw(ctx);
  drawViewOverlays(ctx, world, view);
  ctx.restore();
  drawVignette(ctx, world);
}

/** A soft offset silhouette under every loose part — the depth cue that grounds them. */
function drawShadow(ctx, body) {
  ctx.save();
  ctx.translate(body.x + 7, body.y + 10);
  ctx.rotate(body.angle);
  ctx.fillStyle = 'rgba(26, 19, 12, 0.20)';
  if (body.kind === 'circle') {
    ctx.beginPath();
    ctx.ellipse(0, 0, body.r * 1.03, body.r * 0.95, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillRect(-body.w / 2, -body.h / 2, body.w, body.h);
  }
  ctx.restore();
}

/** A gentle corner vignette that frames the yard like a photograph. */
function drawVignette(ctx, world) {
  const { width, height } = world;
  const g = ctx.createRadialGradient(
    width / 2, height * 0.46, Math.min(width, height) * 0.42,
    width / 2, height * 0.52, Math.max(width, height) * 0.78,
  );
  g.addColorStop(0, 'rgba(24, 16, 8, 0)');
  g.addColorStop(1, 'rgba(24, 16, 8, 0.22)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, width, height);
}

/** Sky, distant yard silhouettes and a soft vignette. */
function drawBackground(ctx, world, time) {
  const { width, height } = world;
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, '#2e4a67');
  sky.addColorStop(0.55, '#7fa3b8');
  sky.addColorStop(0.8, '#d9c9a3');
  sky.addColorStop(1, '#c9b489');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);
  // Sun, low and warm.
  const sunX = width * 0.82;
  const sunY = height * 0.2;
  const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 130);
  glow.addColorStop(0, 'rgba(255, 236, 180, 0.95)');
  glow.addColorStop(0.25, 'rgba(255, 214, 130, 0.5)');
  glow.addColorStop(1, 'rgba(255, 214, 130, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 140, sunY - 140, 280, 280);
  // Warmth pooling along the horizon.
  const horizon = ctx.createLinearGradient(0, height - 320, 0, height - 60);
  horizon.addColorStop(0, 'rgba(255, 190, 110, 0)');
  horizon.addColorStop(1, 'rgba(255, 190, 110, 0.13)');
  ctx.fillStyle = horizon;
  ctx.fillRect(0, height - 320, width, 260);
  // Dusk clouds drifting almost imperceptibly, and distant birds.
  ctx.fillStyle = 'rgba(255, 246, 230, 0.20)';
  for (let i = 0; i < 5; i++) {
    const cx = ((hash(i * 41 + 3) * (width + 260) + time * (3 + i)) % (width + 260)) - 130;
    const cy = 34 + hash(i * 97 + 11) * 92;
    const s = 0.7 + hash(i * 13 + 5) * 0.9;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 52 * s, 13 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - 30 * s, cy + 4 * s, 32 * s, 9 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 34 * s, cy + 3 * s, 36 * s, 10 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(30, 40, 54, 0.5)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 3; i++) {
    const bx = ((hash(i * 57 + 21) * (width + 160) + time * (9 + i * 3)) % (width + 160)) - 80;
    const by = 52 + hash(i * 31 + 7) * 70 + Math.sin(time * 1.3 + i * 2.1) * 3;
    const f = 4 + Math.sin(time * 6 + i * 1.7) * 1.6;
    ctx.beginPath();
    ctx.moveTo(bx - 7, by);
    ctx.quadraticCurveTo(bx - 3, by - f, bx, by);
    ctx.quadraticCurveTo(bx + 3, by - f, bx + 7, by);
    ctx.stroke();
  }
  // Mid-ground rooftops and a farther crane — a second depth plane behind the yard.
  ctx.fillStyle = 'rgba(64, 88, 112, 0.38)';
  ctx.fillRect(0, height - 168, 150, 88);
  ctx.fillRect(120, height - 188, 90, 108);
  ctx.fillRect(width - 260, height - 176, 130, 96);
  ctx.fillRect(width - 190, height - 205, 22, 30);
  ctx.fillRect(width - 420, height - 232, 16, 66);
  ctx.fillRect(width - 420, height - 232, 190, 10);
  // Distant crane and warehouse silhouettes.
  ctx.fillStyle = 'rgba(38, 54, 74, 0.55)';
  ctx.fillRect(0, height - 210, 210, 130);
  ctx.fillRect(46, height - 268, 26, 60);
  ctx.fillRect(46, height - 268, 300, 14);
  ctx.fillRect(318, height - 254, 8, 44);
  ctx.beginPath();
  ctx.moveTo(322, height - 210);
  ctx.lineTo(322, height - 252);
  ctx.lineTo(352, height - 210);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(38, 54, 74, 0.4)';
  ctx.beginPath();
  ctx.moveTo(0, height - 96);
  for (let x = 0; x <= width; x += 90) {
    ctx.lineTo(x + 45, height - 96 - 26 * hash(x * 3 + 7));
    ctx.lineTo(x + 90, height - 96);
  }
  ctx.lineTo(width, height);
  ctx.lineTo(0, height);
  ctx.closePath();
  ctx.fill();
}

/** Goal bin, finish flag and the tower challenge line — the visible goals of the sandbox. */
function drawProps(ctx, world, time) {
  const props = world.props ?? {};
  if (props.towerLineY !== undefined) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 190, 64, 0.9)';
    ctx.lineWidth = 2;
    ctx.setLineDash([14, 10]);
    ctx.beginPath();
    ctx.moveTo(18, props.towerLineY);
    ctx.lineTo(world.width - 18, props.towerLineY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(255, 190, 64, 0.95)';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText('— TOWER LINE: stack above this and hold —', 24, props.towerLineY - 8);
    ctx.restore();
  }
  if (props.bin) {
    const b = props.bin;
    ctx.save();
    ctx.fillStyle = 'rgba(64, 145, 108, 0.16)';
    ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.strokeStyle = '#40916c';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 6]);
    ctx.strokeRect(b.x, b.y, b.w, b.h);
    ctx.setLineDash([]);
    ctx.fillStyle = '#2d6a4f';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('GOAL BIN', b.x + b.w / 2, b.y - 8);
    ctx.restore();
  }
  if (props.flag) {
    const f = props.flag;
    ctx.save();
    ctx.strokeStyle = '#5d4a2f';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(f.x, f.y);
    ctx.lineTo(f.x, f.y - 118);
    ctx.stroke();
    const wave = Math.sin(time * 5) * 5;
    ctx.fillStyle = '#e05252';
    ctx.beginPath();
    ctx.moveTo(f.x, f.y - 118);
    ctx.quadraticCurveTo(f.x + 22, f.y - 112 + wave, f.x + 44, f.y - 106 + wave);
    ctx.quadraticCurveTo(f.x + 22, f.y - 98 + wave * 0.4, f.x, f.y - 92);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

/** Ropes sag, rods are drawn as bars, pins as bolts. */
function drawJoint(ctx, joint) {
  const pa = jointAnchorWorld(joint, 0);
  const pb = jointAnchorWorld(joint, 1);
  ctx.save();
  if (joint.type === 'rope') {
    const dist = Math.hypot(pb.x - pa.x, pb.y - pa.y);
    const sag = Math.max(0, (joint.rest - dist) * 0.35) + 3;
    ctx.strokeStyle = '#8a6d3b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(pa.x, pa.y);
    ctx.quadraticCurveTo((pa.x + pb.x) / 2, (pa.y + pb.y) / 2 + sag, pb.x, pb.y);
    ctx.stroke();
  } else if (joint.type === 'rod') {
    ctx.strokeStyle = '#6b4f2a';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(pa.x, pa.y);
    ctx.lineTo(pb.x, pb.y);
    ctx.stroke();
    ctx.fillStyle = '#3f3a33';
    for (const p of [pa, pb]) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (joint.type === 'pin') {
    ctx.fillStyle = '#2f2a26';
    ctx.beginPath();
    ctx.arc(pa.x, pa.y, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c8ccd2';
    ctx.beginPath();
    ctx.arc(pa.x, pa.y, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Paint one body by its part and material. */
export function drawBody(ctx, body, time) {
  const speed = Math.hypot(body.vx, body.vy);
  if (speed > 420 && !body.isStatic) {
    ctx.save();
    ctx.strokeStyle = `rgba(255, 255, 255, ${Math.min(0.4, (speed - 420) / 1600)})`;
    ctx.lineWidth = 3;
    const back = 0.055;
    ctx.beginPath();
    ctx.moveTo(body.x - body.vx * back, body.y - body.vy * back - 8);
    ctx.lineTo(body.x, body.y - 8);
    ctx.moveTo(body.x - body.vx * back, body.y - body.vy * back + 8);
    ctx.lineTo(body.x, body.y + 8);
    ctx.stroke();
    ctx.restore();
  }
  ctx.save();
  ctx.translate(body.x, body.y);
  ctx.rotate(body.angle);
  switch (body.part) {
    case 'crate':
      drawCrate(ctx, body);
      break;
    case 'plank':
      drawPlank(ctx, body);
      break;
    case 'stone':
      drawStone(ctx, body);
      break;
    case 'ice':
      drawIce(ctx, body);
      break;
    case 'chassis':
      drawChassis(ctx, body);
      break;
    case 'barrel':
      drawBarrel(ctx, body, time);
      break;
    case 'ball':
      drawBall(ctx, body);
      break;
    case 'wheel':
      drawWheel(ctx, body);
      break;
    case 'bomb':
      drawBomb(ctx, body, time);
      break;
    case 'balloon':
      drawBalloon(ctx, body);
      break;
    default:
      if (body.kind === 'circle') drawBall(ctx, body);
      else drawCrate(ctx, body);
  }
  ctx.restore();
  // Ground and other statics are drawn unrotated in their own pass below.
}

/** Draw the static scenery bodies (ground slabs, ramps, bin walls) with a workyard finish. */
export function drawStatic(ctx, body) {
  const m = materialOf(body.material);
  ctx.save();
  ctx.translate(body.x, body.y);
  ctx.rotate(body.angle);
  if (body.part === 'ground') {
    ctx.fillStyle = '#4c4238';
    ctx.fillRect(-body.w / 2, -body.h / 2, body.w, body.h);
    ctx.fillStyle = '#6d5c49';
    ctx.fillRect(-body.w / 2, -body.h / 2, body.w, 10);
    // Soft occlusion where the yard's weight rests on the ground.
    const ao = ctx.createLinearGradient(0, -body.h / 2 + 10, 0, -body.h / 2 + 46);
    ao.addColorStop(0, 'rgba(0,0,0,0.20)');
    ao.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = ao;
    ctx.fillRect(-body.w / 2, -body.h / 2 + 10, body.w, 36);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    for (let x = -body.w / 2 + 26; x < body.w / 2; x += 52) {
      ctx.fillRect(x, -body.h / 2 + 3, 3, 4);
    }
    // Painted yard stripes along the top edge.
    ctx.fillStyle = 'rgba(255, 196, 64, 0.5)';
    for (let x = -body.w / 2 + 8; x < body.w / 2 - 30; x += 64) {
      ctx.fillRect(x, -body.h / 2 + 12, 30, 5);
    }
  } else if (body.part === 'binwall') {
    ctx.fillStyle = '#2d6a4f';
    ctx.fillRect(-body.w / 2, -body.h / 2, body.w, body.h);
    ctx.fillStyle = '#40916c';
    ctx.fillRect(-body.w / 2, -body.h / 2, body.w, 6);
  } else {
    ctx.fillStyle = m.base;
    ctx.fillRect(-body.w / 2, -body.h / 2, body.w, body.h);
    ctx.fillStyle = m.dark;
    ctx.fillRect(-body.w / 2, body.h / 2 - 6, body.w, 6);
  }
  ctx.restore();
}

function shade(ctx, w, h, m) {
  ctx.fillStyle = m.base;
  ctx.fillRect(-w / 2, -h / 2, w, h);
  const grad = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
  grad.addColorStop(0, 'rgba(255,255,255,0.20)');
  grad.addColorStop(0.5, 'rgba(255,255,255,0)');
  grad.addColorStop(1, 'rgba(0,0,0,0.22)');
  ctx.fillStyle = grad;
  ctx.fillRect(-w / 2, -h / 2, w, h);
}

function woodGrain(ctx, body, w, h, lines) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(-w / 2, -h / 2, w, h);
  ctx.clip();
  ctx.strokeStyle = 'rgba(90, 55, 20, 0.35)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < lines; i++) {
    const y = -h / 2 + (h * (i + 0.5)) / lines + (hash(body.id * 31 + i) - 0.5) * 3;
    ctx.beginPath();
    ctx.moveTo(-w / 2, y);
    ctx.bezierCurveTo(-w / 6, y + 2.5, w / 6, y - 2.5, w / 2, y);
    ctx.stroke();
  }
  ctx.restore();
}

function drawCrate(ctx, body) {
  const m = materialOf(body.material);
  const w = body.w;
  const h = body.h;
  shade(ctx, w, h, m);
  woodGrain(ctx, body, w, h, 3);
  ctx.strokeStyle = m.dark;
  ctx.lineWidth = 5;
  ctx.strokeRect(-w / 2 + 2.5, -h / 2 + 2.5, w - 5, h - 5);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-w / 2 + 3, -h / 2 + 3);
  ctx.lineTo(w / 2 - 3, h / 2 - 3);
  ctx.moveTo(w / 2 - 3, -h / 2 + 3);
  ctx.lineTo(-w / 2 + 3, h / 2 - 3);
  ctx.stroke();
}

function drawPlank(ctx, body) {
  const m = materialOf(body.material);
  shade(ctx, body.w, body.h, m);
  woodGrain(ctx, body, body.w, body.h, 2);
  ctx.fillStyle = m.dark;
  ctx.fillRect(-body.w / 2, -2, 5, 4);
  ctx.fillRect(body.w / 2 - 5, -2, 5, 4);
}

function drawStone(ctx, body) {
  const m = materialOf(body.material);
  shade(ctx, body.w, body.h, m);
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  for (let i = 0; i < 14; i++) {
    const x = (hash(body.id * 57 + i * 3) - 0.5) * (body.w - 10);
    const y = (hash(body.id * 91 + i * 5) - 0.5) * (body.h - 10);
    ctx.beginPath();
    ctx.arc(x, y, 1.6 + hash(i + body.id) * 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = m.dark;
  ctx.lineWidth = 3;
  ctx.strokeRect(-body.w / 2 + 1.5, -body.h / 2 + 1.5, body.w - 3, body.h - 3);
}

function drawIce(ctx, body) {
  const m = materialOf(body.material);
  shade(ctx, body.w, body.h, m);
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 3; i++) {
    const x0 = (hash(body.id * 13 + i * 7) - 0.5) * body.w * 0.7;
    const y0 = (hash(body.id * 29 + i * 11) - 0.5) * body.h * 0.7;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x0 + 9, y0 + 6);
    ctx.lineTo(x0 + 15, y0 + 3);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath();
  ctx.moveTo(-body.w / 2 + 4, -body.h / 2 + 4);
  ctx.lineTo(-body.w / 2 + 20, -body.h / 2 + 4);
  ctx.lineTo(-body.w / 2 + 4, -body.h / 2 + 16);
  ctx.closePath();
  ctx.fill();
}

function drawChassis(ctx, body) {
  const m = materialOf(body.material);
  shade(ctx, body.w, body.h, m);
  woodGrain(ctx, body, body.w, body.h, 1);
  // A little cab block and headlights so the buggy reads as a vehicle.
  ctx.fillStyle = m.dark;
  ctx.fillRect(body.w * 0.08, -body.h / 2 - 16, 30, 16);
  ctx.fillStyle = '#ffe9a8';
  ctx.fillRect(body.w / 2 - 6, -4, 5, 7);
  ctx.fillStyle = '#3f3a33';
  for (const x of [-body.w / 2 + 12, body.w / 2 - 12]) {
    ctx.beginPath();
    ctx.arc(x, 0, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBarrel(ctx, body, time) {
  const w = body.w;
  const h = body.h;
  const grad = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
  grad.addColorStop(0, '#8a4b21');
  grad.addColorStop(0.5, '#c96f2e');
  grad.addColorStop(1, '#7c421d');
  ctx.fillStyle = grad;
  ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.fillStyle = 'rgba(40, 26, 16, 0.75)';
  ctx.fillRect(-w / 2, -h * 0.22, w, 6);
  ctx.fillRect(-w / 2, h * 0.22 - 6, w, 6);
  ctx.fillRect(-w / 2, -h / 2, w, 5);
  ctx.fillRect(-w / 2, h / 2 - 5, w, 5);
  // Hazard diamond.
  ctx.save();
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = body.primed && Math.sin(time * 30) > 0 ? '#ffd23f' : '#e9c46a';
  const s = 8;
  ctx.fillRect(-s / 2, -s / 2, s, s);
  ctx.restore();
}

function drawBall(ctx, body) {
  const m = materialOf(body.material);
  const grad = ctx.createRadialGradient(-body.r * 0.35, -body.r * 0.35, body.r * 0.2, 0, 0, body.r);
  grad.addColorStop(0, m.light);
  grad.addColorStop(0.7, m.base);
  grad.addColorStop(1, m.dark);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, body.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.arc(0, 0, body.r * 0.62, 0.4, 2.2);
  ctx.stroke();
}

function drawWheel(ctx, body) {
  ctx.fillStyle = '#2b2b30';
  ctx.beginPath();
  ctx.arc(0, 0, body.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#45454d';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, body.r - 3, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#9aa3ad';
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    ctx.save();
    ctx.rotate(a);
    ctx.fillRect(-2.4, -body.r + 6, 4.8, body.r - 8);
    ctx.restore();
  }
  ctx.fillStyle = '#d7dce2';
  ctx.beginPath();
  ctx.arc(0, 0, 6, 0, Math.PI * 2);
  ctx.fill();
}

function drawBomb(ctx, body, time) {
  const grad = ctx.createRadialGradient(-6, -7, 3, 0, 0, body.r + 2);
  grad.addColorStop(0, '#6a7078');
  grad.addColorStop(0.6, '#33373d');
  grad.addColorStop(1, '#17191d');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, body.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0c0d10';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(2, -body.r + 2);
  ctx.quadraticCurveTo(8, -body.r - 8, 14, -body.r - 6);
  ctx.stroke();
  // The fuse spark flickers faster as the fuse burns down.
  const urgency = body.fuse > 0 ? Math.max(0.15, 1 - body.fuse / 2.6) : 0;
  const flicker = 0.6 + 0.4 * Math.sin(time * (18 + urgency * 40));
  ctx.fillStyle = `rgba(255, ${Math.floor(160 + 80 * flicker)}, 40, ${flicker})`;
  ctx.beginPath();
  ctx.arc(14, -body.r - 6, 3.4 * flicker + 1, 0, Math.PI * 2);
  ctx.fill();
  if (body.fuse > 0) {
    ctx.fillStyle = 'rgba(255, 220, 150, 0.95)';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(body.fuse.toFixed(1), 0, 4);
  }
}

function drawBalloon(ctx, body) {
  const m = materialOf(body.material);
  const grad = ctx.createRadialGradient(-8, -10, 4, 0, 0, body.r + 4);
  grad.addColorStop(0, m.light);
  grad.addColorStop(0.65, m.base);
  grad.addColorStop(1, m.dark);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(0, -2, body.r * 0.88, body.r * 1.02, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath();
  ctx.ellipse(-body.r * 0.34, -body.r * 0.42, body.r * 0.2, body.r * 0.34, -0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = m.dark;
  ctx.beginPath();
  ctx.moveTo(-4, body.r * 0.95);
  ctx.lineTo(4, body.r * 0.95);
  ctx.lineTo(0, body.r * 1.14);
  ctx.closePath();
  ctx.fill();
}

/** The tool ghost, the grab spring and a pending rope anchor. */
function drawViewOverlays(ctx, world, view) {
  if (!view) return;
  if (view.ghost) {
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.translate(view.ghost.x, view.ghost.y);
    ctx.rotate(view.ghost.angle ?? 0);
    ctx.fillStyle = view.ghost.ok ? '#7bd88f' : '#e05252';
    ctx.strokeStyle = 'rgba(20, 24, 30, 0.8)';
    if (view.ghost.kind === 'circle') {
      ctx.beginPath();
      ctx.arc(0, 0, view.ghost.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillRect(-view.ghost.w / 2, -view.ghost.h / 2, view.ghost.w, view.ghost.h);
      ctx.strokeRect(-view.ghost.w / 2, -view.ghost.h / 2, view.ghost.w, view.ghost.h);
    }
    ctx.restore();
  }
  if (view.drag) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 214, 90, 0.95)';
    ctx.lineWidth = 3;
    ctx.setLineDash([7, 6]);
    ctx.beginPath();
    ctx.moveTo(view.drag.fromX, view.drag.fromY);
    ctx.lineTo(view.drag.toX, view.drag.toY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#ffd65a';
    ctx.beginPath();
    ctx.arc(view.drag.toX, view.drag.toY, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  if (view.ropeFrom) {
    ctx.save();
    ctx.fillStyle = '#ffd65a';
    ctx.strokeStyle = 'rgba(20,24,30,0.85)';
    ctx.beginPath();
    ctx.arc(view.ropeFrom.x, view.ropeFrom.y, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}
