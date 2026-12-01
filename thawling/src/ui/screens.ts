// Between runs: the results card (what you thawed, warmth earned, the island's progress, four upgrades and a big
// Play button), the Spring celebration, the critter book, the island picker and the Thawling's looks.
import { IC } from './icons';
import { fmt } from './hud';
import { Save, UPGRADES, upCost, UpKey } from '../core/progress';
import { ISLANDS } from '../core/islands';
import { TYPE } from '../core/catalog';
import { LOOKS } from '../render/player';
const el = () => document.getElementById('screen')!;
export function hide() { el().classList.add('hidden'); el().innerHTML = ''; }
function open(html: string) { const s = el(); s.innerHTML = html; s.classList.remove('hidden'); return s; }
export interface Ctx { save: Save; thumb: (id: string) => string; islandThumb: (i: number) => string; tap: () => void; buySound: () => void; deny: () => void; persist: () => void }
const UPIC: Record<UpKey, string> = { heat: IC.flame, sun: IC.sun, glow: IC.glow, luck: IC.luck };
export interface ResultsIn { gain: number; found: Record<string, number>; newIds: string[]; thawFrom: number; thawTo: number; island: string; ad: boolean; heat: number; stars: number; goals: number; chest: number; gold: string[] }
export function results(r: ResultsIn, c: Ctx, on: { play: () => void; book: () => void; islands: () => void; looks: () => void; double: () => Promise<boolean> }) {
  const items = Object.entries(r.found).sort((a, b) => TYPE[b[0]].req - TYPE[a[0]].req);
  const s = open(`<div class="card"><div class="big">${IC.warmth}<span id="gainN">+0</span></div>
    <div class="found">${items.slice(0, 14).map(([id, n], i) => `<div class="it${r.newIds.includes(id) ? ' new' : ''}${r.gold.includes(id) ? ' gold' : ''}" style="animation-delay:${0.05 * i}s"><img src="${c.thumb(id)}" alt=""><b>${n}</b></div>`).join('') || `<div class="sub">${IC.snow}</div>`}</div>
    ${r.goals ? `<div class="stars">${[0, 1, 2].map((i) => `<span class="${i < r.stars ? '' : 'off'}">${IC.star}</span>`).join('')}</div>` : ''}${r.chest ? `<div class="chest">${IC.chest}+${fmt(r.chest)} ${IC.warmth}</div>` : ''}
    <div class="prog">${IC.snow}<div class="bar"><s style="width:${r.thawFrom * 100}%"></s><i style="width:${r.thawFrom * 100}%"></i><b>${Math.floor(r.thawTo * 100)}%</b></div>${IC.flower}</div>
    <div class="ups"></div>
    <div class="row"><button class="btn ico" id="bk" aria-label="Critter book" title="Critter book">${IC.book}</button><button class="btn go" id="go" aria-label="Play" title="Play">${IC.play}</button><button class="btn ico" id="isles" aria-label="Islands" title="Islands">${IC.map}</button><button class="btn ico" id="lk" aria-label="Looks" title="Looks">${IC.look}</button></div>
    ${r.ad ? `<div class="row"><button class="btn ad" id="dbl" aria-label="Watch an ad for double warmth">${IC.video} ×2 ${IC.warmth}</button></div>` : ''}</div>`);
  // count the warmth up, slide the thaw bar from where it was to where it is now
  const gn = s.querySelector('#gainN')!; const t0 = performance.now(); const tick = () => { const k = Math.min(1, (performance.now() - t0) / 900); gn.textContent = '+' + fmt(Math.round(r.gain * (1 - Math.pow(1 - k, 3)))); if (k < 1) requestAnimationFrame(tick); }; tick();
  requestAnimationFrame(() => requestAnimationFrame(() => { const i = s.querySelector('.prog .bar i') as HTMLElement; if (i) { i.style.transition = 'width 1.1s ease-out'; i.style.width = r.thawTo * 100 + '%'; } }));
  const drawUps = () => { const box = s.querySelector('.ups')!; box.innerHTML = UPGRADES.map((d) => { const lv = c.save.up[d.key], max = lv >= d.max, cost = upCost(d, lv), can = !max && c.save.warmth >= cost;
      return `<button class="up${max ? ' max' : can ? ' afford' : ' no'}" data-k="${d.key}">${UPIC[d.key]}<span class="nm">${d.label}</span><span class="lv">Lv ${lv}</span><span class="cost">${max ? '★' : IC.warmth + fmt(cost)}</span></button>`; }).join('');
    box.querySelectorAll('.up').forEach((b) => b.addEventListener('click', () => { const d = UPGRADES.find((u) => u.key === (b as HTMLElement).dataset.k)!; const lv = c.save.up[d.key]; const cost = upCost(d, lv);
      if (lv >= d.max || c.save.warmth < cost) { c.deny(); return; } c.save.warmth -= cost; c.save.up[d.key]++; c.buySound(); c.persist(); drawUps(); const nb = s.querySelector(`.up[data-k="${d.key}"]`); nb?.classList.add('bought'); updWarm(); })); };
  const updWarm = () => { const w = document.querySelector('#warm .n'); if (w) w.textContent = fmt(c.save.warmth); };
  drawUps();
  s.querySelector('#go')!.addEventListener('click', () => { c.tap(); on.play(); });
  s.querySelector('#bk')!.addEventListener('click', () => { c.tap(); on.book(); }); s.querySelector("#isles")!.addEventListener('click', () => { c.tap(); on.islands(); }); s.querySelector('#lk')!.addEventListener('click', () => { c.tap(); on.looks(); });
  const dbl = s.querySelector('#dbl') as HTMLButtonElement | null; if (dbl) dbl.addEventListener('click', async () => { dbl.disabled = true; const ok = await on.double(); if (ok) { gn.textContent = '+' + fmt(r.gain * 2); updWarm(); drawUps(); } dbl.remove(); });
}
export function spring(c: Ctx, island: number, heartId: string, bonus: number, last: boolean, on: { next: () => void }) {
  const s = open(`<div class="card spring"><h1>SPRING!</h1><img class="hero" src="${c.thumb(heartId)}" alt=""><div class="big">${IC.warmth}+${fmt(bonus)}</div>
    <div class="row"><button class="btn go" id="go">${IC.play} ${last ? IC.star : IC.map}</button></div></div>`);
  s.querySelector('#go')!.addEventListener('click', () => { c.tap(); on.next(); });
}
export function book(c: Ctx, back: () => void) {
  const ids: string[] = []; for (let i = 0; i <= Math.min(c.save.unlocked, ISLANDS.length - 1); i++) { const d = ISLANDS[i]; for (const [id] of d.objects) if (!ids.includes(id)) ids.push(id); if (!ids.includes(d.heart)) ids.push(d.heart); }
  ids.sort((a, b) => TYPE[a].req - TYPE[b].req); const got = ids.filter((id) => c.save.book.includes(id)).length;
  const s = open(`<div class="card"><button class="rbtn x" id="x">${IC.close}</button><h2>${IC.book} ${got} / ${ids.length} &nbsp; ${IC.star} ${ids.filter((id) => c.save.gold.includes(id)).length}</h2><div class="grid">${ids.map((id) => { const on = c.save.book.includes(id); return `<div class="cell${on ? '' : ' off'}${c.save.gold.includes(id) ? ' gold' : ''}"><img src="${c.thumb(id)}" alt="">${on ? TYPE[id].name : '?'}</div>`; }).join('')}</div></div>`);
  s.querySelector('#x')!.addEventListener('click', () => { c.tap(); back(); });
}
export function islands(c: Ctx, thawOf: (i: number) => number, back: () => void, pick: (i: number) => void, dailyBest = -1) {
  const s = open(`<div class="card"><button class="rbtn x" id="x">${IC.close}</button><h2>${IC.map}</h2><div class="islands"><button class="isle daily" data-i="-1"><span style="font-size:64px">${IC.daily}</span>Frost Island<span class="pc">${dailyBest >= 0 ? IC.star + ' ' + dailyBest + '%' : IC.snow}</span></button>${ISLANDS.map((d, i) => { const lock = i > c.save.unlocked; const done = c.save.isl[d.id]?.done;
      return `<button class="isle${lock ? ' lock' : ''}${i === c.save.cur ? ' cur' : ''}${done ? ' done' : ''}" data-i="${i}">${lock ? `<span style="font-size:48px;opacity:.5">${IC.lock}</span>` : `<img src="${c.islandThumb(i)}" alt="">`}${lock ? '' : d.name}<span class="pc">${lock ? '' : done ? IC.flower + ' 100%' : Math.floor(thawOf(i) * 100) + '%'}</span></button>`; }).join('')}</div></div>`);
  s.querySelector('#x')!.addEventListener('click', () => { c.tap(); back(); });
  s.querySelectorAll('.isle').forEach((b) => b.addEventListener('click', () => { const i = Number((b as HTMLElement).dataset.i); if (i > c.save.unlocked) { c.deny(); return; } c.tap(); pick(i); }));
}
export function looks(c: Ctx, back: () => void, set: (i: number) => void) {
  const s = open(`<div class="card"><button class="rbtn x" id="x">${IC.close}</button><h2>${IC.look}</h2><div class="looks">${LOOKS.map((l, i) => { const lock = i > c.save.unlocked; const col = '#' + l.core.toString(16).padStart(6, '0'), fl = '#' + l.flame.toString(16).padStart(6, '0');
      return `<button class="lk${lock ? ' lock' : ''}${c.save.look === i ? ' cur' : ''}" data-i="${i}" style="background:radial-gradient(circle at 40% 40%, ${col}, ${fl})">${lock ? `<span class="lv">${IC.flower} ${i}</span>` : ''}</button>`; }).join('')}</div></div>`);
  s.querySelector('#x')!.addEventListener('click', () => { c.tap(); back(); });
  s.querySelectorAll('.lk').forEach((b) => b.addEventListener('click', () => { const i = Number((b as HTMLElement).dataset.i); if (i > c.save.unlocked) { c.deny(); return; } c.tap(); set(i); looks(c, back, set); }));
}
