// Tiny procedural sound: no audio files, just short synthesized thuds, pops and clicks from
// the Web Audio API, so a hard landing sounds heavy and a blast sounds like a blast. The
// context stays locked until the player's first click (browser policy); every call is a
// no-op before that, and staged screenshots run silent.

export class GameAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.lastThud = 0;
  }

  /** Unlock audio after a user gesture. Safe to call repeatedly. */
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
    } catch {
      this.ctx = null;
    }
  }

  /** A filtered noise burst + sine drop: the workhorse impact sound. */
  burst(freq, dur, vol, type = 'sine') {
    if (!this.ctx || !this.master) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq * 0.35), t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  /** A landing thud, deeper and louder the harder the impact (rate-limited). */
  thud(mag) {
    const now = performance.now();
    if (now - this.lastThud < 55) return;
    this.lastThud = now;
    const v = Math.min(0.5, 0.08 + mag / 2600);
    this.burst(120 - Math.min(60, mag / 22), 0.14, v, 'triangle');
  }

  /** An explosion: a long low boom. */
  blast() {
    this.burst(82, 0.55, 0.85, 'sine');
    this.burst(46, 0.8, 0.7, 'triangle');
  }

  /** A joint snapping: a short woody crack. */
  snap() {
    this.burst(340, 0.07, 0.22, 'square');
  }

  /** A UI click. */
  click() {
    this.burst(660, 0.045, 0.12, 'sine');
  }

  /** A small two-note chime when a challenge is completed. */
  win() {
    this.burst(523, 0.16, 0.2, 'sine');
    setTimeout(() => this.burst(784, 0.24, 0.2, 'sine'), 90);
  }
}
