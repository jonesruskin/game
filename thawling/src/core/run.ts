// One run: from the hearth until the sun runs out (or Spring arrives). Deterministic given the same inputs.
// On top of the core (steer, melt, thaw, grow): Frost Wisps that re-freeze ground and chill you until you are hot
// enough to melt them, a Supernova meter filled by combos, pickups, golden finds, three run goals and each
// island's twist (icebergs, chain lanterns, sun-mirrors, bells, fountains, lava vents).
import { World, Frozen } from './world';
import { Save, startHeat, fuelTime, glowMult, luckMult } from './progress';
import { rng, clamp } from './rng';
import { ISLANDS } from './islands';
import { Goal, pickGoals } from './goals';
export let GROW = 0.1;
export const setGrow = (g: number) => { GROW = g; };
const ISL_INDEX = (w: World) => Math.max(0, ISLANDS.indexOf(w.def));
export type PickKind = 'comet' | 'sun' | 'magnet' | 'globe';
export type Ev = { k: 'shatter'; o: Frozen; gain: number; combo: number } | { k: 'blocked'; o: Frozen } | { k: 'spark'; x: number; z: number } | { k: 'spring' } | { k: 'end' } | { k: 'level'; lvl: number }
  | { k: 'wisp'; w: Wisp; gain: number } | { k: 'chill'; w: Wisp } | { k: 'nova' } | { k: 'pick'; p: Pickup } | { k: 'goal'; g: Goal; stars: number } | { k: 'burst'; x: number; z: number; r: number } | { k: 'twist'; o: Frozen };
export interface Spark { x: number; z: number; y: number; alive: boolean }
export interface Blizzard { x: number; z: number; r: number; dx: number; dz: number }
export interface Wisp { i: number; x: number; z: number; vx: number; vz: number; heat: number; alive: boolean; tx: number; tz: number; think: number; hurt: number; frozen: number; mood: 'roam' | 'flee' | 'hunt' }
export interface Pickup { kind: PickKind; x: number; z: number; y: number; alive: boolean }
export class Run {
  x: number; z: number; vx = 0; vz = 0; heat: number; fuel: number; fuelMax: number; t = 0; ended = false; spring = false;
  warmth = 0; meltWarm = 0; thawStart: number; found: Record<string, number> = {}; gold: string[] = []; events: Ev[] = []; sparks: Spark[] = []; blizzards: Blizzard[] = [];
  wisps: Wisp[] = []; picks: Pickup[] = []; goals: Goal[] = []; stars = 0; nova = 0; novaT = 0; cometT = 0; magnetT = 0; globeT = 0; chillT = 0; inMirror = false; refrozen = 0; meltedRun = 0;
  combo = 0; comboT = 0; maxCombo = 0; private heartWas: boolean; glow: number; luck: number; inBlizzard = false; melting = 0; private blockedT = new Map<number, number>(); private lvl = 0; private sparksGot = 0;
  constructor(public world: World, save: Save, seed = 1) {
    this.x = world.hearth.x; this.z = world.hearth.z - 2.2; /* just in front of the campfire */ this.heat = startHeat(save.up.heat) + world.friendHeat(); this.fuel = this.fuelMax = fuelTime(save.up.sun);
    this.glow = glowMult(save.up.glow); this.luck = luckMult(save.up.luck); this.thawStart = world.thawed(); this.heartWas = world.objs[0].thawed; this.lvl = Math.floor(this.heat);
    const r = rng(seed * 9973 + world.def.seed); const R = world.R; const start = this.heat;
    const snowy = (minD: number) => { for (let t = 0; t < 300; t++) { const x = (r() * 2 - 1) * R, z = (r() * 2 - 1) * R; if (world.depthAt(x, z) < 0.5 || Math.hypot(x - this.x, z - this.z) < minD) continue; return [x, z]; } return null; };
    for (let k = 0; k < 12; k++) { const p = snowy(0); if (p) this.sparks.push({ x: p[0], z: p[1], y: world.heightAt(p[0], p[1]), alive: true }); }
    for (let k = 0; k < world.def.blizzards; k++) { const a = r() * Math.PI * 2, d = R * (0.35 + r() * 0.5); this.blizzards.push({ x: Math.cos(a) * d, z: Math.sin(a) * d, r: 5 + r() * 4, dx: Math.cos(a + 1.7) * 1.2, dz: Math.sin(a + 1.7) * 1.2 }); }
    // the very first run on Meadow Isle is the pure "melt and free" moment: no wisps, pickups or goals yet
    const intro = world.def.id === 'meadow' && !(save.isl.meadow && save.isl.meadow.runs > 0);
    if (!intro && !this.heartWas) {
      // wisps are as warm as the things around the middle of the island's ladder: run-one prey, later a threat you outgrow
      const reqs = world.objs.filter((o) => o.i > 0).map((o) => o.req).sort((a, b) => a - b); const q = (f: number) => reqs[Math.min(reqs.length - 1, Math.floor(f * reqs.length))] || 5;
      for (let k = 0; k < world.def.wisps; k++) { const p = snowy(14); if (!p) continue; const heat = Math.max(start * 0.6, q(0.25 + 0.65 * k / Math.max(1, world.def.wisps - 1))); this.wisps.push({ i: k, x: p[0], z: p[1], vx: 0, vz: 0, heat: Math.round(heat), alive: true, tx: p[0], tz: p[1], think: 0, hurt: 0, frozen: 0, mood: 'roam' }); }
      const kinds: PickKind[] = ['comet', 'sun', 'magnet', 'globe']; const n = 3 + (r() < 0.5 ? 1 : 0);
      for (let k = 0; k < n; k++) { const p = snowy(8); if (p) this.picks.push({ kind: kinds[(k + Math.floor(r() * 4)) % 4], x: p[0], z: p[1], y: world.heightAt(p[0], p[1]), alive: true }); }
      if (save.runs >= 1) this.goals = pickGoals(world, start, seed, this.wisps.some((w) => w.heat <= start * 2));
    }
  }
  radius() { return (0.75 + 0.26 * Math.sqrt(this.heat / this.world.mult)) * this.glow * (this.novaT > 0 ? 1.6 : 1) * (this.inMirror ? 1.4 : 1); } // colder islands need more heat for the same reach
  speed() { return (6 + this.radius() * 0.8) * (this.cometT > 0 ? 1.7 : 1) * (this.chillT > 0 ? 0.6 : 1); }
  private goal(kind: Goal['kind'], amount: number, id?: string, set = false) { for (const g of this.goals) { if (g.done || g.kind !== kind || (g.id && g.id !== id)) continue; g.prog = set ? Math.max(g.prog, amount) : g.prog + amount; if (g.prog >= g.n) { g.prog = g.n; g.done = true; this.stars++; this.events.push({ k: 'goal', g, stars: this.stars }); } } }
  private free(o: Frozen) { const w = this.world; o.thawed = true; o.thaw = 1; this.combo = this.comboT > 0 ? this.combo + 1 : 1; this.comboT = 1.4; this.maxCombo = Math.max(this.maxCombo, this.combo);
    const gain = Math.round((o.type.req * 1.5 + 2) * (1 + ISL_INDEX(w) * 0.3) * this.luck * (1 + Math.min(this.combo - 1, 10) * 0.1) * (o.gold ? 4 : 1)); this.warmth += gain;
    this.heat += 0.3 + o.req * GROW * Math.min(1, o.req / this.heat) ** 2; // things far smaller than you barely help
    this.found[o.type.id] = (this.found[o.type.id] || 0) + 1; if (o.gold) this.gold.push(o.type.id);
    this.nova = Math.min(1, this.nova + 0.025 + Math.min(this.combo, 12) * 0.002); if (this.nova >= 1 && this.novaT <= 0) { this.nova = 0; this.novaT = 5; this.events.push({ k: 'nova' }); }
    this.events.push({ k: 'shatter', o, gain, combo: this.combo }); this.goal('free', 1, o.type.id); this.goal('combo', this.combo, undefined, true); if (o.gold) this.goal('gold', 1);
    this.twist(o); }
  // each island's signature toy, triggered by freeing its special thing
  private twist(o: Frozen) { const w = this.world, t = w.def.twist; if (!t) return;
    if (t === 'lanterns' && o.type.id === 'lantern') { for (const q of w.objs) if (!q.thawed && q.type.id === 'lantern' && Math.hypot(q.x - o.x, q.z - o.z) < 10 && q.req <= this.heat * 2.5) q.thaw = Math.max(q.thaw, 0.97); this.events.push({ k: 'twist', o }); }
    if (t === 'bells' && o.type.id === 'bell') { for (const q of w.objs) if (!q.thawed && q.i > 0 && Math.hypot(q.x - o.x, q.z - o.z) < 11 && q.req <= o.req * 0.6) q.thaw = Math.max(q.thaw, 0.97); this.events.push({ k: 'twist', o }); }
    if (t === 'fountains' && o.type.id === 'fountain') { this.burst(o.x, o.z, 9); this.events.push({ k: 'twist', o }); }
    if (t === 'vents' && o.type.id === 'geyser') { this.fuel = Math.min(this.fuelMax + 15, this.fuel + 8); this.burst(o.x, o.z, 6); this.events.push({ k: 'twist', o }); }
    if (t === 'icebergs' && o.type.id === 'iceberg') { this.fuel = Math.min(this.fuelMax + 15, this.fuel + 4); this.events.push({ k: 'twist', o }); } }
  private burst(x: number, z: number, r: number) { const a = this.world.melt(x, z, r, 1) + this.world.melt(x, z, r * 0.9, 1); this.meltWarm += a * 0.06 * this.luck; this.meltedRun += a; this.events.push({ k: 'burst', x, z, r }); }
  step(dt: number, tx: number | null, tz: number | null) {
    if (this.ended) return; this.t += dt; const w = this.world;
    this.inMirror = w.mirrors.some((m) => Math.hypot(m.x - this.x, m.z - this.z) < m.r); const r = this.radius();
    for (const k of ['novaT', 'cometT', 'magnetT', 'globeT', 'chillT'] as const) if (this[k] > 0) this[k] = Math.max(0, this[k] - dt);
    // steer towards the pointer, easing in as it gets close
    let ax = 0, az = 0; if (tx !== null && tz !== null) { const dx = tx - this.x, dz = tz - this.z, d = Math.hypot(dx, dz); if (d > 0.05) { const sp = Math.min(this.speed(), d * 3.2); ax = dx / d * sp; az = dz / d * sp; } }
    const k = 1 - Math.exp(-dt * 7); this.vx += (ax - this.vx) * k; this.vz += (az - this.vz) * k; this.x += this.vx * dt; this.z += this.vz * dt;
    const lim = w.R * 1.12 + (w.def.twist === 'icebergs' ? 4 : 0), d0 = Math.hypot(this.x, this.z); if (d0 > lim) { this.x *= lim / d0; this.z *= lim / d0; }
    // melt
    const area = w.melt(this.x, this.z, r, dt * 5.5 * this.glow * (this.novaT > 0 ? 2 : 1)); this.melting = area / Math.max(dt, 1e-3); this.meltedRun += area;
    this.heat += area * 0.008; this.meltWarm += area * 0.06 * this.luck;
    // thaw frozen things in reach (the magnet reaches further for small things)
    for (const o of w.objs) { if (o.thawed) continue; const d = Math.hypot(o.x - this.x, o.z - this.z); const reach = r + o.type.size * 0.6 + (this.magnetT > 0 && o.req <= this.heat ? 5 : 0);
      if (o.thaw >= 0.97 && o.i > 0) { this.free(o); continue; } // chained by a twist
      if (d > reach) { if (o.thaw > 0 && o.i !== 0) o.thaw = Math.max(0, o.thaw - dt * 0.6); continue; }
      const heart = o.i === 0, need = heart ? o.req * 0.5 : o.req; const novaOk = this.novaT > 0 && !heart && o.req <= this.heat * 1.25;
      if (this.heat + 1e-6 < need && !novaOk) { const last = this.blockedT.get(o.i) || -9; if (this.t - last > 1.2) { this.blockedT.set(o.i, this.t); this.events.push({ k: 'blocked', o }); } continue; }
      // the heart's ice can be worn down from half its heat, and that progress is kept between runs
      if (heart && this.heat < o.req) o.thaw += dt * 0.3 * (this.heat / o.req) ** 3 / (1 + o.req / 500);
      else o.thaw += dt * 3.2 / (1 + o.req / 60) * Math.max(1, this.heat / o.req) ** 0.5 * (this.novaT > 0 ? 6 : 1);
      if (o.thaw >= 1) this.free(o); }
    if (this.comboT > 0) this.comboT -= dt;
    const lvl = Math.floor(this.heat); if (lvl > this.lvl) { this.lvl = lvl; this.events.push({ k: 'level', lvl }); }
    // sparks top up the sun (the magnet pulls them in)
    for (const s of this.sparks) { if (!s.alive) continue; const d = Math.hypot(s.x - this.x, s.z - this.z);
      if (this.magnetT > 0 && d < 16) { s.x += (this.x - s.x) * Math.min(1, dt * 3); s.z += (this.z - s.z) * Math.min(1, dt * 3); }
      if (d < r + 0.8) { s.alive = false; this.fuel = Math.min(this.fuelMax + 10, this.fuel + 3); this.sparksGot++; this.goal('spark', 1); this.events.push({ k: 'spark', x: s.x, z: s.z }); } }
    // pickups
    for (const p of this.picks) if (p.alive && Math.hypot(p.x - this.x, p.z - this.z) < r + 1) { p.alive = false; this.events.push({ k: 'pick', p });
      if (p.kind === 'comet') this.cometT = 4; if (p.kind === 'magnet') this.magnetT = 8; if (p.kind === 'globe') this.globeT = 6; if (p.kind === 'sun') this.burst(p.x, p.z, Math.max(5, r * 2.6)); }
    this.wispStep(dt, r);
    // blizzards drift and chill
    this.inBlizzard = false; for (const b of this.blizzards) { b.x += b.dx * dt; b.z += b.dz * dt; const bd = Math.hypot(b.x, b.z); if (bd > w.R * 0.9) { b.dx = -b.x / bd * 1.2 + b.dz * 0.3; b.dz = -b.z / bd * 1.2 - b.dx * 0.3; }
      if (Math.hypot(b.x - this.x, b.z - this.z) < b.r) this.inBlizzard = true; }
    this.fuel -= dt * (this.inBlizzard ? 2.5 : 1);
    this.goal('thaw', Math.floor((w.thawed() - this.thawStart) * 100), undefined, true);
    if (!this.heartWas && w.objs[0].thawed) { /* Spring comes once, when the heart wakes (a finished island stays free to roam) */ this.spring = true; this.ended = true; this.events.push({ k: 'spring' }); return; }
    if (this.fuel <= 0) { this.fuel = 0; this.ended = true; this.events.push({ k: 'end' }); }
  }
  // Frost Wisps: roam towards green ground and freeze it back; hunt you when they are warmer, flee when you are
  private wispStep(dt: number, r: number) { const w = this.world;
    for (const s of this.wisps) { if (!s.alive) continue; if (s.hurt > 0) s.hurt -= dt;
      if (this.globeT > 0) { s.frozen = this.globeT; s.vx = s.vz = 0; } else s.frozen = 0;
      const dx = this.x - s.x, dz = this.z - s.z, d = Math.hypot(dx, dz); const stronger = s.heat > this.heat;
      if (s.frozen <= 0) {
        s.mood = d < 9 ? (stronger ? 'hunt' : 'flee') : 'roam'; s.think -= dt;
        if (s.mood === 'roam' && s.think <= 0) { s.think = 1.5; let best = 9; for (let k = 0; k < 10; k++) { const a = k * 0.63 + this.t, q = 4 + (k % 3) * 3, x = s.x + Math.cos(a) * q, z = s.z + Math.sin(a) * q; if (Math.hypot(x, z) > w.R) continue; const dep = w.depthAt(x, z); if (dep < best) { best = dep; s.tx = x; s.tz = z; } } }
        let gx = s.tx - s.x, gz = s.tz - s.z, sp = 2.2; if (s.mood === 'flee') { gx = -dx; gz = -dz; sp = 3.6; } if (s.mood === 'hunt') { gx = dx; gz = dz; sp = 2.8; }
        const gl = Math.hypot(gx, gz) || 1; const kk = 1 - Math.exp(-dt * 3); s.vx += (gx / gl * sp - s.vx) * kk; s.vz += (gz / gl * sp - s.vz) * kk; s.x += s.vx * dt; s.z += s.vz * dt;
        const sd = Math.hypot(s.x, s.z); if (sd > w.R * 0.98) { s.x *= w.R * 0.98 / sd; s.z *= w.R * 0.98 / sd; }
        // its trail freezes over again, gently: the island fights back but never undoes a run
        this.refrozen += w.refreeze(s.x, s.z, 1.3, dt * 0.9);
      }
      if (d < r + 0.7) {
        if (!stronger || this.novaT > 0) { s.alive = false; const gain = Math.round((s.heat * 2 + 8) * this.luck); this.warmth += gain; this.heat += 0.3 + s.heat * 0.1 * Math.min(1, s.heat / this.heat); this.fuel = Math.min(this.fuelMax + 10, this.fuel + 2);
          this.nova = Math.min(1, this.nova + 0.15); if (this.nova >= 1 && this.novaT <= 0) { this.nova = 0; this.novaT = 5; this.events.push({ k: 'nova' }); } this.goal('wisp', 1); this.events.push({ k: 'wisp', w: s, gain }); }
        else if (s.hurt <= 0 && s.frozen <= 0) { s.hurt = 1.4; this.fuel = Math.max(0.5, this.fuel - 2); this.chillT = 1.2; this.vx = -dx / (d || 1) * -9; this.vz = -dz / (d || 1) * -9; this.events.push({ k: 'chill', w: s }); }
      } } }
  /** warmth from this run, everything included */
  total() { return Math.round(this.warmth + this.meltWarm + (this.spring ? 300 * (1 + ISL_INDEX(this.world) * 0.6) : 0)); }
  /** the chest for three stars */
  chest() { return this.stars >= 3 ? Math.round(80 * (1 + ISL_INDEX(this.world) * 0.8) * this.luck) : 0; }
  thawGain() { return clamp(this.world.thawed() - this.thawStart, 0, 1); }
}
