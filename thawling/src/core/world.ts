// An island: its land shape and heights, the snow mask (the one source of truth for what is thawed), the frozen
// things and the hearth where every run starts. Pure data, no rendering, so the balance simulator can use it too.
import { IslandDef, ISLANDS } from './islands';
import { TYPE, ObjType } from './catalog';
import { rng, fbm, smooth, clamp } from './rng';
export const N = 256; // snow mask resolution (cells per side)
export interface Frozen { i: number; type: ObjType; req: number; x: number; z: number; y: number; rot: number; thawed: boolean; thaw: number; gold: boolean }
export class World {
  def: IslandDef; S: number; half: number; cell: number; R: number;
  heights: Float32Array; // (N+1)² vertex heights
  land: Uint8Array;      // N² cells: 1 = land
  mask: Uint8Array;      // N² cells: snow depth 0..255
  mult = 1; landCount = 0; snowSum = 0; dirty = true;
  objs: Frozen[] = []; hearth = { x: 0, z: 0 }; mirrors: { x: number; z: number; r: number }[] = [];
  constructor(def: IslandDef) {
    this.def = def; this.S = def.size * 1.5; this.half = this.S / 2; this.cell = this.S / N; this.R = def.size / 2;
    const s = def.seed; const R = this.R;
    const landness = (x: number, z: number) => { const a = Math.atan2(z, x); const r = Math.hypot(x, z);
      const rr = R * (0.86 + 0.26 * fbm(Math.cos(a) * 1.6 + 5, Math.sin(a) * 1.6 + 5, s, 3) + 0.06 * Math.sin(a * 3 + s));
      return (rr - r) / R; };
    const height = (x: number, z: number) => { const L = landness(x, z);
      if (L < 0) return Math.max(-3, L * 9) + 0.25;
      let h = 0.25 + smooth(0, 0.12, L) * 0.35 + smooth(0.05, 0.45, L) * (fbm(x * 0.045, z * 0.045, s + 3, 4) - 0.35) * 3.2;
      if (def.flora === 'volcanic') h += smooth(0.45, 1, L) * 5; if (def.flora === 'alpine') h += smooth(0.3, 1, L) * 3.5;
      return Math.max(0.3, h); };
    this.heights = new Float32Array((N + 1) * (N + 1));
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) this.heights[j * (N + 1) + i] = height(-this.half + i * this.cell, -this.half + j * this.cell);
    this.land = new Uint8Array(N * N); this.mask = new Uint8Array(N * N);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = -this.half + (i + 0.5) * this.cell, z = -this.half + (j + 0.5) * this.cell;
      if (landness(x, z) > -0.015) { this.land[j * N + i] = 1; this.mask[j * N + i] = 255; this.landCount++; } }
    this.snowSum = this.landCount * 255;
    // the hearth sits near the south shore (towards the camera), the heart in the middle
    this.hearth = { x: 0, z: R * 0.62 };
    this.place(rng(s * 7 + 1), landness);
  }
  private place(r: () => number, landness: (x: number, z: number) => number) {
    const def = this.def, R = this.R, out: Frozen[] = [];
    const ok = (x: number, z: number, size: number) => { if (landness(x, z) < 0.05 + size / R) return false;
      if (Math.hypot(x - this.hearth.x, z - this.hearth.z) < 2.2 + size) return false;
      for (const o of out) if (Math.hypot(o.x - x, o.z - z) < o.type.size + size + 0.5) return false; return true; };
    const mult = this.mult = def.mult ?? 1 + Math.max(0, ISLANDS.indexOf(def)) * 0.55; // later islands are colder: everything needs more heat
    const add = (t: ObjType, x: number, z: number) => out.push({ i: out.length, type: t, req: Math.max(1, Math.round(t.req * mult)), x, z, y: this.heightAt(x, z), rot: r() * Math.PI * 2, thawed: false, thaw: 0, gold: false });
    add(TYPE[def.heart], 0, -R * 0.08);
    // a few tiny things right in front of the hearth, so the first thaw happens in seconds
    const list = def.objects.map(([id, n]) => ({ t: TYPE[id], n })); list.sort((a, b) => a.t.req - b.t.req);
    const tiny = list[0].t; const hx = this.hearth.x, hz = this.hearth.z;
    for (const [dx, dz] of [[-1.6, -3.4], [1.9, -4.2], [0.2, -5.6]]) add(tiny, hx + dx, hz + dz);
    if (list[1]) add(list[1].t, hx - 3.2, hz - 6.8);
    const starters = out.slice(1); // whatever the island, the first few always thaw at a cold start
    const maxReq = Math.log(list[list.length - 1].t.req + 1);
    for (const { t, n } of list) for (let k = 0; k < n; k++) {
      // bigger things sit further from the hearth: the island opens up as you grow
      const want = 0.18 + 0.75 * Math.log(t.req + 1) / maxReq; let best: [number, number] | null = null, bestErr = 1e9;
      for (let a = 0; a < 90; a++) { const x = (r() * 2 - 1) * R, z = (r() * 2 - 1) * R; if (!ok(x, z, t.size)) continue;
        const d = Math.hypot(x - this.hearth.x, z - this.hearth.z) / (R * 1.6); if (d < want - 0.22) continue; /* never big things right by the hearth */ const err = Math.abs(d - want) + r() * 0.25; if (err < bestErr) { bestErr = err; best = [x, z]; } }
      if (best) add(t, best[0], best[1]);
    }
    starters.forEach((o, k) => { o.req = k < 3 ? 1 : Math.min(o.req, 2); });
    // island twists placed on the map
    if (def.twist === 'icebergs') for (let k = 0; k < 5; k++) { const a = -Math.PI * 0.9 + k * 0.45 + r() * 0.2; let d = R * 0.8; while (landness(Math.cos(a) * d, Math.sin(a) * d) > -0.03 && d < R * 1.4) d += 0.5; const x = Math.cos(a) * (d + 1.5), z = Math.sin(a) * (d + 1.5); out.push({ i: out.length, type: TYPE.iceberg, req: Math.round(TYPE.iceberg.req * mult), x, z, y: 0.05, rot: r() * 6.28, thawed: false, thaw: 0, gold: false }); }
    if (def.twist === 'mirrors') for (let k = 0; k < 3; k++) { const a = k * 2.1 + r(), d = R * (0.35 + r() * 0.3); this.mirrors.push({ x: Math.cos(a) * d, z: Math.sin(a) * d, r: 4.5 }); }
    // about one in twelve things is golden: five times the warmth, its own place in the book
    for (let k = 1 + starters.length; k < out.length; k++) out[k].gold = r() < 1 / 12;
    // the heart needs two fifths more heat than the biggest thing on its island
    let mx = 0; for (let k = 1; k < out.length; k++) mx = Math.max(mx, out[k].req); out[0].req = Math.max(out[0].type.req, Math.round(mx * 1.4 / 10) * 10);
    this.objs = out;
  }
  /** every thing freed on this island warms each later run: freeing them all gives 60% of the heart's heat */
  friendHeat() { let sum = 0, got = 0; for (let k = 1; k < this.objs.length; k++) { sum += this.objs[k].req; if (this.objs[k].thawed) got += this.objs[k].req; } return sum ? this.objs[0].req * 0.6 * got / sum : 0; }
  heightAt(x: number, z: number) { const fx = clamp((x + this.half) / this.cell, 0, N - 0.001), fz = clamp((z + this.half) / this.cell, 0, N - 0.001);
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, W = N + 1, h = this.heights;
    return (h[j * W + i] * (1 - u) + h[j * W + i + 1] * u) * (1 - v) + (h[(j + 1) * W + i] * (1 - u) + h[(j + 1) * W + i + 1] * u) * v; }
  depthAt(x: number, z: number) { const i = Math.floor((x + this.half) / this.cell), j = Math.floor((z + this.half) / this.cell); if (i < 0 || j < 0 || i >= N || j >= N) return 0; return this.mask[j * N + i] / 255; }
  /** fraction of the island's snow already melted (0..1) */
  thawed() { return this.landCount ? 1 - this.snowSum / (this.landCount * 255) : 1; }
  /** melt a disc: returns the melted area in world units² */
  melt(x: number, z: number, r: number, amount: number) {
    const c = this.cell, i0 = Math.max(0, Math.floor((x - r + this.half) / c)), i1 = Math.min(N - 1, Math.floor((x + r + this.half) / c));
    const j0 = Math.max(0, Math.floor((z - r + this.half) / c)), j1 = Math.min(N - 1, Math.floor((z + r + this.half) / c)); let melted = 0; const m = this.mask, r2 = r * r;
    for (let j = j0; j <= j1; j++) { const cz = -this.half + (j + 0.5) * c - z; for (let i = i0; i <= i1; i++) { const k = j * N + i; if (!m[k]) continue;
      const cx = -this.half + (i + 0.5) * c - x, d2 = cx * cx + cz * cz; if (d2 > r2) continue;
      const f = 1 - smooth(0.62, 1, Math.sqrt(d2) / r); const dec = Math.min(m[k], Math.ceil(amount * f * 255)); if (dec <= 0) continue; m[k] -= dec; melted += dec; } }
    if (melted) { this.snowSum -= melted; this.dirty = true; } return (melted / 255) * c * c;
  }
  /** a Frost Wisp's touch: snow creeps back over a disc (land only); returns the area re-frozen */
  refreeze(x: number, z: number, r: number, amount: number) { const c = this.cell, i0 = Math.max(0, Math.floor((x - r + this.half) / c)), i1 = Math.min(N - 1, Math.floor((x + r + this.half) / c)), j0 = Math.max(0, Math.floor((z - r + this.half) / c)), j1 = Math.min(N - 1, Math.floor((z + r + this.half) / c));
    let added = 0; const m = this.mask, r2 = r * r; for (let j = j0; j <= j1; j++) { const cz = -this.half + (j + 0.5) * c - z; for (let i = i0; i <= i1; i++) { const k = j * N + i; if (!this.land[k] || m[k] >= 255) continue; const cx = -this.half + (i + 0.5) * c - x; if (cx * cx + cz * cz > r2) continue; const inc = Math.min(255 - m[k], Math.ceil(amount * 255)); m[k] += inc; added += inc; } }
    if (added) { this.snowSum += added; this.dirty = true; } return (added / 255) * c * c; }
  /** melt everything (Spring) */
  meltAll() { this.mask.fill(0); this.snowSum = 0; this.dirty = true; }
  // ---- persistence: snow quantised to 4 levels, 2 bits per cell
  encode() { const b = new Uint8Array(N * N / 4); for (let k = 0; k < N * N; k++) b[k >> 2] |= Math.min(3, Math.round(this.mask[k] / 85)) << ((k & 3) * 2);
    let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode.apply(null, Array.from(b.subarray(i, i + 8192))); return btoa(s); }
  decode(str: string) { try { const raw = atob(str); if (raw.length !== N * N / 4) return; this.snowSum = 0;
    for (let k = 0; k < N * N; k++) { if (!this.land[k]) continue; const q = (raw.charCodeAt(k >> 2) >> ((k & 3) * 2)) & 3; this.mask[k] = q * 85; this.snowSum += q * 85; } this.dirty = true; } catch (e) { /* corrupt: keep fresh snow */ } }
}
