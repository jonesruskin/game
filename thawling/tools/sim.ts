// Balance simulator: a bot plays every island with a greedy upgrade policy and reports runs and time per island.
// npx tsx tools/sim.ts [skill 0..1]   (skill < 1 makes the bot wander like a casual player)
import { ISLANDS } from '../src/core/islands';
import { World, N } from '../src/core/world';
import { Run } from '../src/core/run';
import { fresh, UPGRADES, upCost, islandSave } from '../src/core/progress';
if (process.argv.includes('--dt-check')) { // CrazyGames: physics must behave the same at any refresh rate (they test 144/165 Hz)
  const out: string[] = []; const res: number[] = [];
  for (const hz of [30, 60, 144, 165]) { const w = new World(ISLANDS[0]); const r = new Run(w, fresh(), 7); const dt = 1 / hz; let t = 0;
    while (t < 20) { const a = t * 0.6; r.step(dt, w.hearth.x + Math.cos(a) * 14, w.hearth.z - 12 + Math.sin(a) * 10); r.events.length = 0; t += dt; }
    res.push(w.thawed()); out.push(`${hz} Hz: thaw ${(w.thawed() * 100).toFixed(2)}% heat ${r.heat.toFixed(1)} pos ${r.x.toFixed(2)},${r.z.toFixed(2)}`); }
  console.log(out.join('\n')); const spread = (Math.max(...res) - Math.min(...res)) / Math.max(...res); console.log(spread < 0.03 ? `OK: spread ${(spread * 100).toFixed(1)}%` : `FAIL: spread ${(spread * 100).toFixed(1)}%`); process.exit(spread < 0.03 ? 0 : 1);
}
const skill = Number(process.argv[2] || 0.8);
const s = fresh(); let total = 0; const dt = 1 / 30; let seed = 1;
for (let ii = 0; ii < ISLANDS.length; ii++) {
  const def = ISLANDS[ii]; const w = new World(def); let runs = 0, time = 0; const log: string[] = []; const stat = { eat: 0, chill: 0, nova: 0, pick: 0, twist: 0, refrozen: 0, melted: 0, stars: 0, goals: 0 };
  while (!islandSave(s, def.id).done && runs < 80) {
    const r = new Run(w, s, seed++); runs++; let tgt: [number, number] | null = null, retarget = 0; let wander = Math.random() * 6;
    while (!r.ended) {
      retarget -= dt; if (retarget <= 0) { retarget = 0.4 + (1 - skill) * 1.5;
        // nearest thawable thing, else the nearest deep snow
        let best = 1e9; tgt = null; for (const o of w.objs) if (!o.thawed && (o.req <= r.heat || (o.i === 0 && o.req * 0.5 <= r.heat))) { const d = Math.hypot(o.x - r.x, o.z - r.z); if (d < best && d < 18) { best = d; tgt = [o.x, o.z]; } }
        if (!tgt) { best = 1e9; for (let k = 0; k < 400; k++) { const i = Math.floor(Math.random() * N), j = Math.floor(Math.random() * N); if (w.mask[j * N + i] < 128) continue; const x = -w.half + (i + .5) * w.cell, z = -w.half + (j + .5) * w.cell; const d = Math.hypot(x - r.x, z - r.z); if (d < best) { best = d; tgt = [x, z]; } } }
        // edible wisps and pickups nearby are worth a detour
        for (const ws of r.wisps) if (ws.alive && ws.heat <= r.heat && Math.hypot(ws.x - r.x, ws.z - r.z) < 12) tgt = [ws.x, ws.z];
        for (const pk of r.picks) if (pk.alive && Math.hypot(pk.x - r.x, pk.z - r.z) < 9) tgt = [pk.x, pk.z];
        if (tgt && Math.random() > skill) { wander += 1; tgt = [tgt[0] + Math.cos(wander) * 8, tgt[1] + Math.sin(wander) * 8]; } }
      // dodge wisps that are warmer than us
      let st = tgt; for (const ws of r.wisps) if (ws.alive && ws.heat > r.heat && ws.frozen <= 0) { const d = Math.hypot(ws.x - r.x, ws.z - r.z); if (d < 4 && Math.random() < skill) st = [r.x + (r.x - ws.x) * 2, r.z + (r.z - ws.z) * 2]; }
      r.step(dt, st ? st[0] : null, st ? st[1] : null); for (const e of r.events) { if (e.k === 'wisp') stat.eat++; if (e.k === 'chill') stat.chill++; if (e.k === 'nova') stat.nova++; if (e.k === 'pick') stat.pick++; if (e.k === 'twist') stat.twist++; } r.events.length = 0; }
    stat.refrozen += r.refrozen; stat.melted += r.meltedRun; stat.stars += r.stars; stat.goals += r.goals.length; s.warmth += r.chest();
    time += r.t; const gain = r.total(); s.warmth += gain;
    islandSave(s, def.id).runs++; s.runs++; if (r.spring) islandSave(s, def.id).done = true;
    log.push(`${(w.thawed() * 100).toFixed(0)}%/h${r.heat.toFixed(0)}/+${gain}`);
    for (;;) { const opts = UPGRADES.filter((d) => s.up[d.key] < d.max).map((d) => ({ d, c: upCost(d, s.up[d.key]) })).sort((a, b) => a.c - b.c); if (!opts.length || opts[0].c > s.warmth) break; s.warmth -= opts[0].c; s.up[opts[0].d.key]++; }
  }
  total += time; const heart = w.objs[0]; const hr = heart.req;
  console.log(`${def.name.padEnd(20)} runs ${String(runs).padStart(2)}  ${(time / 60).toFixed(1).padStart(5)} min  total ${(total / 60).toFixed(0).padStart(4)} min  heart ${hr} ${heart.thawed ? 'yes' : 'no '}  objs ${w.objs.filter(o => o.thawed).length}/${w.objs.length}  up ${JSON.stringify(s.up)}`);
  console.log('   ' + log.slice(0, 12).join('  '));
  console.log(`   wisps eaten ${stat.eat} chills ${stat.chill} novas ${stat.nova} pickups ${stat.pick} twists ${stat.twist} refrozen ${(100 * stat.refrozen / Math.max(1, stat.melted)).toFixed(1)}% of melted, goals ${stat.stars}/${stat.goals}`);
}
