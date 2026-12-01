// Three picture-goals per run (from the second run on): free some of a kind, reach a combo, melt a Frost Wisp,
// thaw a slice of the island, catch sparks, find something golden. Picked from what is actually left to do.
import { World } from './world';
import { rng } from './rng';
export type GoalKind = 'free' | 'combo' | 'wisp' | 'thaw' | 'spark' | 'gold';
export interface Goal { kind: GoalKind; id?: string; n: number; prog: number; done: boolean }
export function pickGoals(w: World, startHeat: number, seed: number, wispsEdible: boolean): Goal[] {
  const r = rng(seed * 131 + w.def.seed); const pool: Goal[] = [];
  // a kind of thing that is still frozen, warm enough to thaw this run, with a few left
  const left = new Map<string, number>(); for (const o of w.objs) if (!o.thawed && o.i > 0 && o.req <= Math.max(startHeat * 2.5, 6)) left.set(o.type.id, (left.get(o.type.id) || 0) + 1);
  const kinds = [...left.entries()].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]);
  if (kinds.length) { const [id, n] = kinds[Math.floor(r() * Math.min(4, kinds.length))]; pool.push({ kind: 'free', id, n: Math.min(n, 2 + Math.floor(r() * 3)), prog: 0, done: false }); }
  pool.push({ kind: 'combo', n: 6 + Math.floor(r() * 4) * 3, prog: 0, done: false });
  if (wispsEdible) pool.push({ kind: 'wisp', n: 1, prog: 0, done: false });
  if (w.thawed() < 0.85) pool.push({ kind: 'thaw', n: 4 + Math.floor(r() * 4), prog: 0, done: false });
  pool.push({ kind: 'spark', n: 4 + Math.floor(r() * 3), prog: 0, done: false });
  if (w.objs.some((o) => o.gold && !o.thawed && o.req <= startHeat * 3)) pool.push({ kind: 'gold', n: 1, prog: 0, done: false });
  // shuffle, keep three, always including the "free" goal when there is one (it points the player somewhere)
  const first = pool[0].kind === 'free' ? [pool.shift()!] : []; for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  return [...first, ...pool].slice(0, 3);
}
