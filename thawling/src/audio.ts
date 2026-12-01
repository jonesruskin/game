// All sound is synthesised (WebAudio, no files). Cues: a soft hiss while snow melts, creaking ice, shatters that
// climb in pitch with a combo, spark chimes, upgrade blips and the Spring fanfare. The score is generative:
// cold, sparse music-box bells in deep winter; as the island thaws a warm pad, a bass and a flute join in.
const N = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24]; // major pentatonic
const CHORDS = [[60, 64, 67, 71], [57, 60, 64, 67], [53, 57, 60, 64], [55, 59, 62, 67]]; // Cmaj7 Am7 Fmaj7 G
export class Audio {
  ctx: AudioContext | null = null; muted = false; private out!: GainNode; private mus!: GainNode; private verb!: ConvolverNode; private wet!: GainNode; private noise!: AudioBuffer;
  private hissG: GainNode | null = null; private hissF: BiquadFilterNode | null = null; private windG: GainNode | null = null; private t0 = 0; private step = 0; private warm = 0; private on = false;
  unlock() { if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try { const c = this.ctx = new (window.AudioContext || (window as any).webkitAudioContext)(); const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 3; comp.connect(c.destination);
      const master = c.createGain(); master.gain.value = this.muted ? 0 : 1; master.connect(comp); (this as any).master = master;
      this.out = c.createGain(); this.out.gain.value = 0.9; this.out.connect(master); this.mus = c.createGain(); this.mus.gain.value = 0.32; this.mus.connect(master);
      this.verb = c.createConvolver(); const len = c.sampleRate * 2.6, ir = c.createBuffer(2, len, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.4); } this.verb.buffer = ir;
      this.wet = c.createGain(); this.wet.gain.value = 0.45; this.verb.connect(this.wet); this.wet.connect(master);
      this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const nd = this.noise.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
      // continuous beds: the melt hiss and the winter wind
      const hs = c.createBufferSource(); hs.buffer = this.noise; hs.loop = true; this.hissF = c.createBiquadFilter(); this.hissF.type = 'bandpass'; this.hissF.frequency.value = 3200; this.hissF.Q.value = 0.8; this.hissG = c.createGain(); this.hissG.gain.value = 0; hs.connect(this.hissF); this.hissF.connect(this.hissG); this.hissG.connect(this.out); hs.start();
      const ws = c.createBufferSource(); ws.buffer = this.noise; ws.loop = true; const wf = c.createBiquadFilter(); wf.type = 'lowpass'; wf.frequency.value = 500; this.windG = c.createGain(); this.windG.gain.value = 0; ws.connect(wf); wf.connect(this.windG); this.windG.connect(this.out); ws.start();
      const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 0.13; lg.gain.value = 250; lfo.connect(lg); lg.connect(wf.frequency); lfo.start();
      document.addEventListener('visibilitychange', () => { if (!this.ctx) return; if (document.hidden) this.ctx.suspend(); else this.ctx.resume(); });
      this.t0 = c.currentTime + 0.1; this.on = true;
    } catch (e) { this.ctx = null; } }
  setMuted(m: boolean) { this.muted = m; const g = (this as any).master as GainNode | undefined; if (g && this.ctx) g.gain.setTargetAtTime(m ? 0 : 1, this.ctx.currentTime, 0.05); }
  private tone(f: number, t: number, dur: number, type: OscillatorType, g: number, dest: AudioNode, wet = 0.3, attack = 0.005, slide = 0) { const c = this.ctx!; const o = c.createOscillator(), a = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(f * slide, t + dur);
    a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + attack); a.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(a); a.connect(dest); if (wet) { const w = c.createGain(); w.gain.value = wet; a.connect(w); w.connect(this.verb); } o.start(t); o.stop(t + dur + 0.05); }
  private burst(t: number, dur: number, g: number, f: number, type: BiquadFilterType = 'highpass', q = 0.7) { const c = this.ctx!; const s = c.createBufferSource(); s.buffer = this.noise; const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const a = c.createGain(); a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(fl); fl.connect(a); a.connect(this.out); const w = c.createGain(); w.gain.value = 0.2; a.connect(w); w.connect(this.verb); s.start(t, Math.random()); s.stop(t + dur + 0.05); }
  /** continuous: how much snow is melting (0..1), how cold it is (0..1) */
  beds(melt: number, winter: number, chill: boolean) { if (!this.ctx || !this.hissG) return; const t = this.ctx.currentTime; this.hissG.gain.setTargetAtTime(Math.min(0.12, melt * 0.12), t, 0.08); this.hissF!.frequency.setTargetAtTime(2400 + melt * 2400, t, 0.1); this.windG!.gain.setTargetAtTime((chill ? 0.22 : 0.05) * (0.3 + winter * 0.7), t, 0.4); }
  crack(p: number) { if (!this.ctx || this.muted) return; const t = this.ctx.currentTime; this.burst(t, 0.05, 0.12, 3000 + p * 3000, 'bandpass', 4); this.tone(1800 + p * 1600 + Math.random() * 300, t, 0.05, 'triangle', 0.03, this.out, 0.1); }
  shatter(size: number, combo: number) { if (!this.ctx || this.muted) return; const t = this.ctx.currentTime; const big = Math.min(1, size / 4);
    this.burst(t, 0.25 + big * 0.5, 0.35, 2500 - big * 1500); this.burst(t, 0.12, 0.25, 6000);
    const root = 72 + SCALE[Math.min(SCALE.length - 1, combo - 1)] - Math.round(big * 12); [0, 4, 7, 12].forEach((s, i) => this.tone(N(root + s), t + 0.02 + i * 0.045, 0.5 + big, 'sine', 0.09, this.out, 0.5));
    if (big > 0.6) this.tone(N(root - 24), t, 1.2, 'triangle', 0.15, this.out, 0.4); }
  blocked() { if (!this.ctx || this.muted) return; const t = this.ctx.currentTime; this.tone(320, t, 0.12, 'triangle', 0.05, this.out, 0.1, 0.005, 0.8); this.tone(260, t + 0.08, 0.14, 'triangle', 0.04, this.out, 0.1, 0.005, 0.8); }
  spark() { if (!this.ctx || this.muted) return; const t = this.ctx.currentTime; [0, 7, 12, 19].forEach((s, i) => this.tone(N(84 + s), t + i * 0.04, 0.35, 'sine', 0.07, this.out, 0.5)); }
  grow() { if (!this.ctx || this.muted) return; const t = this.ctx.currentTime; this.tone(N(67), t, 0.3, 'triangle', 0.05, this.out, 0.3, 0.005, 1.5); }
  tap() { if (!this.ctx || this.muted) return; const t = this.ctx.currentTime; this.tone(880, t, 0.06, 'triangle', 0.07, this.out, 0.05); }
  buy() { if (!this.ctx || this.muted) return; const t = this.ctx.currentTime; [0, 4, 7].forEach((s, i) => this.tone(N(76 + s), t + i * 0.05, 0.25, 'triangle', 0.08, this.out, 0.3)); }
  deny() { if (!this.ctx || this.muted) return; const t = this.ctx.currentTime; this.tone(200, t, 0.15, 'square', 0.04, this.out, 0); }
  end() { if (!this.ctx || this.muted) return; const t = this.ctx.currentTime; [12, 7, 4, 0].forEach((s, i) => this.tone(N(67 + s), t + i * 0.09, 0.5, 'sine', 0.07, this.out, 0.5)); }
  spring() { if (!this.ctx || this.muted) return; const t = this.ctx.currentTime; const seq = [0, 4, 7, 12, 16, 19, 24]; seq.forEach((s, i) => this.tone(N(60 + s), t + i * 0.09, 1.4, 'triangle', 0.09, this.out, 0.6));
    [60, 64, 67, 72].forEach((m) => this.tone(N(m), t + 0.7, 2.6, 'sine', 0.07, this.out, 0.7, 0.3)); this.burst(t + 0.6, 1.6, 0.06, 7000); }
  wisp() { if (!this.ctx || this.muted) return; const t = this.ctx.currentTime; [24, 19, 16, 12, 7].forEach((st, i) => this.tone(N(72 + st), t + i * 0.035, 0.4, 'sine', 0.06, this.out, 0.6)); this.burst(t, 0.3, 0.2, 5000); }
  chill() { if (!this.ctx || this.muted) return; const t = this.ctx.currentTime; this.burst(t, 0.5, 0.25, 1800, 'bandpass', 2); this.tone(900, t, 0.5, 'sine', 0.05, this.out, 0.5, 0.01, 0.5); }
  nova() { if (!this.ctx || this.muted) return; const t = this.ctx.currentTime; this.tone(N(48), t, 1.6, 'sawtooth', 0.05, this.out, 0.4, 0.4, 2); [60, 64, 67, 72, 76].forEach((m, i) => this.tone(N(m), t + 0.3 + i * 0.06, 1.2, 'triangle', 0.07, this.out, 0.6)); this.burst(t + 0.3, 1.2, 0.08, 6000); }
  pick() { if (!this.ctx || this.muted) return; const t = this.ctx.currentTime; [0, 5, 9, 14].forEach((st, i) => this.tone(N(79 + st), t + i * 0.05, 0.3, 'square', 0.035, this.out, 0.4)); }
  goal() { if (!this.ctx || this.muted) return; const t = this.ctx.currentTime; [0, 4, 7, 12].forEach((st, i) => this.tone(N(76 + st), t + i * 0.07, 0.45, 'triangle', 0.09, this.out, 0.5)); }
  boom() { if (!this.ctx || this.muted) return; const t = this.ctx.currentTime; this.burst(t, 0.6, 0.3, 900, 'lowpass'); this.tone(N(43), t, 0.6, 'sine', 0.15, this.out, 0.3, 0.005, 0.5); }
  /** advance the generative score; warmth 0 (deep winter) .. 1 (Spring) */
  music(warmth: number) { if (!this.ctx || !this.on) return; this.warm += (warmth - this.warm) * 0.02; const c = this.ctx, spb = 60 / 84 / 2; // eighth notes at 84 bpm
    while (this.t0 < c.currentTime + 0.25) { const t = this.t0, st = this.step, bar = Math.floor(st / 8), ch = CHORDS[bar % 4], w = this.warm;
      if (!this.muted) {
        // music-box bells: always there, sparser in the cold
        if ((st % 2 === 0 && Math.random() < 0.55 + w * 0.3) || Math.random() < 0.12) { const n = 72 + SCALE[Math.floor(Math.random() * 7)]; this.tone(N(n), t, 1.4, 'sine', 0.05, this.mus, 0.7); this.tone(N(n + 12), t, 0.5, 'sine', 0.012, this.mus, 0.7); }
        if (st % 8 === 0) { if (w > 0.15) ch.forEach((m) => this.tone(N(m), t, spb * 8.5, 'triangle', 0.018 * Math.min(1, (w - 0.15) * 3), this.mus, 0.6, 0.6)); if (w > 0.35) this.tone(N(ch[0] - 24), t, spb * 7, 'sine', 0.09 * Math.min(1, (w - 0.35) * 3), this.mus, 0.1, 0.02); }
        if (w > 0.6 && st % 16 === 4) { const base = ch[0] + 12; [0, 2, 4].forEach((s, i) => this.tone(N(base + SCALE[s + (bar % 3)]), t + i * spb * 1.5, spb * 2.5, 'sine', 0.035 * Math.min(1, (w - 0.6) * 3), this.mus, 0.5, 0.06)); }
        if (w > 0.45 && st % 4 === 2) this.burst(t, 0.04, 0.025 * Math.min(1, (w - 0.45) * 3), 8000);
      }
      this.t0 += spb; this.step++; } }
}
