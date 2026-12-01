// One run: from the hearth until the sun runs out (or Spring arrives). Deterministic given the same inputs.
import { World, Frozen } from './world';
import { Save, startHeat, fuelTime, glowMult, luckMult } from './progress';
import { rng, clamp } from './rng';
import { ISLANDS } from './islands';
export let GROW = 0.15;
export const setGrow = (g: number) => { GROW = g; };
const ISL_INDEX = (w: World) => Math.max(0, ISLANDS.indexOf(w.def));
export type Ev = { k: 'shatter'; o: Frozen; gain: number; combo: number } | { k: 'blocked'; o: Frozen } | { k: 'spark'; x: number; z: number } | { k: 'spring' } | { k: 'end' } | { k: 'level'; lvl: number };
export interface Spark { x: number; z: number; y: number; alive: boolean }
export interface Blizzard { x: number; z: number; r: number; dx: number; dz: number }
export class Run {
  x: number; z: number; vx = 0; vz = 0; heat: number; fuel: number; fuelMax: number; t = 0; ended = false; spring = false;
  warmth = 0; meltWarm = 0; thawStart: number; found: Record<string, number> = {}; events: Ev[] = []; sparks: Spark[] = []; blizzards: Blizzard[] = [];
  combo = 0; comboT = 0; private heartWas: boolean; glow: number; luck: number; inBlizzard = false; melting = 0; private blockedT = new Map<number, number>(); private lvl = 0;
  constructor(public world: World, save: Save, seed = 1) {
    this.x = world.hearth.x; this.z = world.hearth.z - 2.2; /* just in front of the campfire */ this.heat = startHeat(save.up.heat) + world.friendHeat(); this.fuel = this.fuelMax = fuelTime(save.up.sun);
    this.glow = glowMult(save.up.glow); this.luck = luckMult(save.up.luck); this.thawStart = world.thawed(); this.heartWas = world.objs[0].thawed; this.lvl = Math.floor(this.heat);
    const r = rng(seed * 9973 + world.def.seed); const R = world.R;
    for (let k = 0, tries = 0; k < 12 && tries < 400; tries++) { const x = (r() * 2 - 1) * R, z = (r() * 2 - 1) * R; if (world.depthAt(x, z) < 0.5) continue; this.sparks.push({ x, z, y: world.heightAt(x, z), alive: true }); k++; }
    for (let k = 0; k < world.def.blizzards; k++) { const a = r() * Math.PI * 2, d = R * (0.35 + r() * 0.5); this.blizzards.push({ x: Math.cos(a) * d, z: Math.sin(a) * d, r: 5 + r() * 4, dx: Math.cos(a + 1.7) * 1.2, dz: Math.sin(a + 1.7) * 1.2 }); }
  }
  radius() { return (0.75 + 0.26 * Math.sqrt(this.heat / this.world.mult)) * this.glow; } // colder islands need more heat for the same reach
  speed() { return 6 + this.radius() * 0.8; }
  step(dt: number, tx: number | null, tz: number | null) {
    if (this.ended) return; this.t += dt; const w = this.world, r = this.radius();
    // steer towards the pointer, easing in as it gets close
    let ax = 0, az = 0; if (tx !== null && tz !== null) { const dx = tx - this.x, dz = tz - this.z, d = Math.hypot(dx, dz); if (d > 0.05) { const sp = Math.min(this.speed(), d * 3.2); ax = dx / d * sp; az = dz / d * sp; } }
    const k = 1 - Math.exp(-dt * 7); this.vx += (ax - this.vx) * k; this.vz += (az - this.vz) * k; this.x += this.vx * dt; this.z += this.vz * dt;
    const lim = w.R * 1.12, d0 = Math.hypot(this.x, this.z); if (d0 > lim) { this.x *= lim / d0; this.z *= lim / d0; }
    // melt
    const area = w.melt(this.x, this.z, r, dt * 5.5 * this.glow); this.melting = area / Math.max(dt, 1e-3);
    this.heat += area * 0.008; this.meltWarm += area * 0.06 * this.luck;
    // thaw frozen things in reach
    for (const o of w.objs) { if (o.thawed) continue; const d = Math.hypot(o.x - this.x, o.z - this.z); if (d > r + o.type.size * 0.6) { if (o.thaw > 0 && o.i !== 0) o.thaw = Math.max(0, o.thaw - dt * 0.6); continue; }
      const heart = o.i === 0, need = heart ? o.req * 0.5 : o.req;
      if (this.heat + 1e-6 < need) { const last = this.blockedT.get(o.i) || -9; if (this.t - last > 1.2) { this.blockedT.set(o.i, this.t); this.events.push({ k: 'blocked', o }); } continue; }
      // the heart's ice can be worn down from half its heat, and that progress is kept between runs
      if (heart && this.heat < o.req) o.thaw += dt * 0.3 * (this.heat / o.req) ** 3 / (1 + o.req / 500);
      else o.thaw += dt * 3.2 / (1 + o.req / 60) * Math.max(1, this.heat / o.req) ** 0.5;
      if (o.thaw >= 1) { o.thawed = true; o.thaw = 1; this.combo = this.comboT > 0 ? this.combo + 1 : 1; this.comboT = 1.4;
        const gain = Math.round((o.type.req * 1.5 + 2) * (1 + ISL_INDEX(this.world) * 0.3) * this.luck * (1 + Math.min(this.combo - 1, 10) * 0.1)); this.warmth += gain; this.heat += 0.3 + o.req * GROW * Math.min(1, o.req / this.heat) ** 2; // things far smaller than you barely help
        this.found[o.type.id] = (this.found[o.type.id] || 0) + 1; this.events.push({ k: 'shatter', o, gain, combo: this.combo }); } }
    if (this.comboT > 0) this.comboT -= dt;
    const lvl = Math.floor(this.heat); if (lvl > this.lvl) { this.lvl = lvl; this.events.push({ k: 'level', lvl }); }
    // sparks top up the sun
    for (const s of this.sparks) if (s.alive && Math.hypot(s.x - this.x, s.z - this.z) < r + 0.8) { s.alive = false; this.fuel = Math.min(this.fuelMax + 10, this.fuel + 3); this.events.push({ k: 'spark', x: s.x, z: s.z }); }
    // blizzards drift and chill
    this.inBlizzard = false; for (const b of this.blizzards) { b.x += b.dx * dt; b.z += b.dz * dt; const bd = Math.hypot(b.x, b.z); if (bd > w.R * 0.9) { b.dx = -b.x / bd * 1.2 + b.dz * 0.3; b.dz = -b.z / bd * 1.2 - b.dx * 0.3; }
      if (Math.hypot(b.x - this.x, b.z - this.z) < b.r) this.inBlizzard = true; }
    this.fuel -= dt * (this.inBlizzard ? 2.5 : 1);
    if (!this.heartWas && w.objs[0].thawed) { /* Spring comes once, when the heart wakes (a finished island stays free to roam) */ this.spring = true; this.ended = true; this.events.push({ k: 'spring' }); return; }
    if (this.fuel <= 0) { this.fuel = 0; this.ended = true; this.events.push({ k: 'end' }); }
  }
  /** warmth from this run, everything included */
  total() { return Math.round(this.warmth + this.meltWarm + (this.spring ? 300 * (1 + ISL_INDEX(this.world) * 0.6) : 0)); }
  thawGain() { return clamp(this.world.thawed() - this.thawStart, 0, 1); }
}
