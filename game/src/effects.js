// Visual effects: dust where parts land hard, sparks and a shockwave ring where a blast goes
// off, splinters when a joint snaps, and a camera shake scaled to the violence. Effects are
// how force reads in a still screenshot, so impacts throw visible dust and blasts freeze a
// ring mid-expansion. Particles never touch the physics; they only draw.

import { rand, randRange } from './random.js';

const MAX_PARTICLES = 420;

export class Effects {
  constructor() {
    this.particles = [];
    this.rings = [];
    this.flashes = [];
    this.trauma = 0;
    this.shakeX = 0;
    this.shakeY = 0;
    this.time = 0;
  }

  /** A puff of dust at an impact point, sized by how hard the hit was. */
  spawnDust(x, y, mag) {
    const count = Math.min(10, 3 + Math.floor(mag / 160));
    for (let i = 0; i < count; i++) {
      this.push({
        kind: 'dust',
        x: x + randRange(-8, 8),
        y: y + randRange(-4, 4),
        vx: randRange(-70, 70),
        vy: randRange(-95, -15),
        life: 0,
        ttl: randRange(0.35, 0.8),
        size: randRange(3, 8 + mag / 90),
        grow: randRange(14, 30),
      });
    }
  }

  /** The full blast picture: flash, ring, sparks and smoke. */
  spawnBlast(x, y, radius) {
    this.flashes.push({ x, y, r: radius * 0.55, life: 0, ttl: 0.16 });
    this.rings.push({ x, y, r: 12, maxR: radius * 1.15, life: 0, ttl: 0.42 });
    const sparks = 26;
    for (let i = 0; i < sparks; i++) {
      const a = rand() * Math.PI * 2;
      const speed = randRange(180, 720);
      this.push({
        kind: 'spark',
        x,
        y,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed - 120,
        life: 0,
        ttl: randRange(0.3, 0.75),
        size: randRange(2, 4.5),
        grow: 0,
      });
    }
    for (let i = 0; i < 14; i++) {
      const a = rand() * Math.PI * 2;
      const d = randRange(6, radius * 0.4);
      this.push({
        kind: 'smoke',
        x: x + Math.cos(a) * d,
        y: y + Math.sin(a) * d,
        vx: randRange(-40, 40),
        vy: randRange(-120, -40),
        life: 0,
        ttl: randRange(0.7, 1.5),
        size: randRange(10, 22),
        grow: randRange(16, 30),
      });
    }
    this.addTrauma(0.55);
  }

  /** Wood-coloured splinters where a joint snaps. */
  spawnSplinters(x, y) {
    for (let i = 0; i < 7; i++) {
      this.push({
        kind: 'splinter',
        x,
        y,
        vx: randRange(-160, 160),
        vy: randRange(-190, -30),
        life: 0,
        ttl: randRange(0.3, 0.6),
        size: randRange(3, 7),
        grow: 0,
        spin: randRange(-9, 9),
        angle: rand() * Math.PI,
      });
    }
  }

  push(p) {
    if (this.particles.length >= MAX_PARTICLES) this.particles.shift();
    this.particles.push(p);
  }

  /** Add camera trauma (0..1); the shake decays on its own. */
  addTrauma(amount) {
    this.trauma = Math.min(1, this.trauma + amount);
  }

  update(dt) {
    this.time += dt;
    for (const p of this.particles) {
      p.life += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'spark' || p.kind === 'splinter') p.vy += 620 * dt;
      if (p.kind === 'dust' || p.kind === 'smoke') {
        p.vx *= 0.96;
        p.vy *= 0.97;
      }
      if (p.angle !== undefined) p.angle += (p.spin ?? 0) * dt;
    }
    this.particles = this.particles.filter((p) => p.life < p.ttl);
    for (const r of this.rings) {
      r.life += dt;
      r.r = r.maxR * (1 - Math.pow(1 - r.life / r.ttl, 3));
    }
    this.rings = this.rings.filter((r) => r.life < r.ttl);
    for (const f of this.flashes) f.life += dt;
    this.flashes = this.flashes.filter((f) => f.life < f.ttl);
    this.trauma = Math.max(0, this.trauma - dt * 1.7);
    const s = this.trauma * this.trauma * 13;
    this.shakeX = (rand() * 2 - 1) * s;
    this.shakeY = (rand() * 2 - 1) * s;
  }

  /** Draw every live effect. Called inside the world transform, after the bodies. */
  draw(ctx) {
    for (const f of this.flashes) {
      const t = f.life / f.ttl;
      const grad = ctx.createRadialGradient(f.x, f.y, 2, f.x, f.y, f.r);
      grad.addColorStop(0, `rgba(255, 244, 200, ${0.95 * (1 - t)})`);
      grad.addColorStop(0.55, `rgba(255, 166, 66, ${0.75 * (1 - t)})`);
      grad.addColorStop(1, 'rgba(255, 120, 40, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const r of this.rings) {
      const t = r.life / r.ttl;
      ctx.strokeStyle = `rgba(255, 226, 170, ${0.85 * (1 - t)})`;
      ctx.lineWidth = 5 * (1 - t) + 1;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (const p of this.particles) {
      const t = p.life / p.ttl;
      const alpha = 1 - t;
      if (p.kind === 'dust') {
        ctx.fillStyle = `rgba(203, 182, 150, ${0.5 * alpha})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size + p.grow * t, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'smoke') {
        ctx.fillStyle = `rgba(74, 70, 78, ${0.42 * alpha})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size + p.grow * t, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'spark') {
        ctx.fillStyle = `rgba(255, ${Math.floor(170 + 60 * alpha)}, 60, ${alpha})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * alpha + 0.6, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'splinter') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle ?? 0);
        ctx.fillStyle = `rgba(160, 110, 58, ${alpha})`;
        ctx.fillRect(-p.size, -1.4, p.size * 2, 2.8);
        ctx.restore();
      }
    }
  }
}
