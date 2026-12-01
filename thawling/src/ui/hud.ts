// The in-run interface: warmth, the island's thaw bar, the Thawling's heat, heat badges over frozen things
// (orange = warm enough, grey = not yet), an arrow to the island's heart when it is off screen, number pops.
import { IC } from './icons';
const $ = (id: string) => document.getElementById(id)!;
const fmt = (n: number) => n >= 1e6 ? (n / 1e6).toFixed(n >= 1e7 ? 0 : 1) + 'M' : n >= 1e4 ? (n / 1e3).toFixed(n >= 1e5 ? 0 : 1) + 'K' : String(Math.floor(n));
export { fmt };
export interface BadgeIn { x: number; y: number; req: number; ok: boolean; heart: boolean; thaw: number; nope: boolean; part: boolean; wisp?: boolean; gold?: boolean }
import type { Goal } from '../core/goals';
export class Hud {
  private warm: HTMLElement; private warmN: HTMLElement; private warmG: HTMLElement; private bar: HTMLElement; private barT: HTMLElement; private isl: HTMLElement; private heat: HTMLElement; private hintEl: HTMLElement; private comboEl: HTMLElement; private edgeEl: HTMLElement; private muteBtn: HTMLButtonElement;
  private badges: HTMLElement[] = []; private badgeRoot = $('badges'); private pops = $('pops'); private chillEl = $('chill'); private comboT = 0; private lastHeat = -1;
  onMute: (() => void) | null = null;
  constructor() {
    const h = $('hud');
    h.innerHTML = `<div id="warm" class="chip">${IC.warmth}<span class="n">0</span><span class="gain"></span></div>
      <div id="topbar">${IC.snow}<div class="bar"><i></i><b>0%</b></div>${IC.flower}</div><div id="isl"></div><div id="goals"></div>
      <div id="hudbtns"><button class="rbtn" id="mute" aria-label="Sound" title="Sound">${IC.sound}</button></div>
      <div id="hint" class="hidden"><div class="trail"></div><span class="ic">${IC.mouse}</span></div><div id="combo"></div>`;
    this.warm = $('warm'); this.warmN = this.warm.querySelector('.n')!; this.warmG = this.warm.querySelector('.gain')!; this.bar = h.querySelector('.bar i')!; this.barT = h.querySelector('.bar b')!; this.isl = $('isl'); this.hintEl = $('hint'); this.comboEl = $('combo');
    this.muteBtn = $('mute') as HTMLButtonElement; this.muteBtn.addEventListener('pointerdown', (e) => { e.stopPropagation(); this.onMute && this.onMute(); });
    this.heat = document.createElement('div'); this.heat.className = 'heat'; this.badgeRoot.appendChild(this.heat);
    this.edgeEl = document.createElement('div'); this.edgeEl.className = 'edge hidden'; this.badgeRoot.appendChild(this.edgeEl);
  }
  setMuted(m: boolean) { this.muteBtn.innerHTML = m ? IC.mute : IC.sound; }
  show(on: boolean) { $('hud').style.display = on ? '' : 'none'; this.badgeRoot.style.display = on ? '' : 'none'; }
  setWarmth(bank: number, gain: number) { this.warmN.textContent = fmt(bank); this.warmG.textContent = gain > 0 ? '+' + fmt(gain) : ''; }
  setThaw(p: number, name: string) { const pc = Math.floor(p * 100); this.bar.style.width = pc + '%'; this.barT.textContent = pc + '%'; this.isl.textContent = ''; }
  setHeat(x: number, y: number, heat: number) { const h = Math.floor(heat); this.heat.style.left = x + 'px'; this.heat.style.top = y + 'px';
    if (h !== this.lastHeat) { this.heat.innerHTML = IC.flame + ' ' + fmt(h); if (this.lastHeat >= 0 && h > this.lastHeat) { this.heat.classList.add('bump'); setTimeout(() => this.heat.classList.remove('bump'), 140); } this.lastHeat = h; } }
  resetHeat() { this.lastHeat = -1; }
  setBadges(list: BadgeIn[]) { while (this.badges.length < list.length) { const b = document.createElement('div'); this.badgeRoot.appendChild(b); this.badges.push(b); }
    this.badges.forEach((b, i) => { const d = list[i]; if (!d) { b.style.display = 'none'; return; } b.style.display = ''; b.style.left = d.x + 'px'; b.style.top = d.y + 'px';
      const cls = 'badge' + (d.ok ? ' ok' : '') + (d.heart ? ' heart' : '') + (d.nope ? ' near' : '') + (d.wisp ? ' wisp' : '') + (d.gold ? ' gold' : ''); if (b.className !== cls) b.className = cls;
      const html = IC.flame + fmt(d.req) + (d.heart && d.thaw > 0 ? `<span class="ring" style="--p:${Math.round(d.thaw * 100)}%"></span>` : ''); if (b.dataset.h !== html) { b.innerHTML = html; b.dataset.h = html; } }); }
  setEdge(on: boolean, x = 0, y = 0, ang = 0, ok = false) { this.edgeEl.classList.toggle('hidden', !on); if (!on) return; this.edgeEl.style.left = x + 'px'; this.edgeEl.style.top = y + 'px'; this.edgeEl.style.setProperty('--a', ang + 'rad'); if (!this.edgeEl.innerHTML) this.edgeEl.innerHTML = IC.heart; this.edgeEl.style.background = ok ? '#ff7a2e' : ''; }
  pop(x: number, y: number, html: string, cls = '') { const p = document.createElement('div'); p.className = 'pop ' + cls; p.innerHTML = html; p.style.left = x + 'px'; p.style.top = y + 'px'; this.pops.appendChild(p); setTimeout(() => p.remove(), 1000); }
  combo(n: number) { if (n < 3) return; this.comboEl.textContent = '×' + n; this.comboEl.classList.remove('on'); void this.comboEl.offsetWidth; this.comboEl.classList.add('on'); this.comboT = 1.2; }
  hint(show: boolean, touch: boolean) { this.hintEl.classList.toggle('hidden', !show); if (show) (this.hintEl.querySelector('.ic') as HTMLElement).innerHTML = touch ? IC.hand : IC.mouse; }
  chill(mode: '' | 'on' | 'low') { this.chillEl.className = mode; }
  /** the run's three picture-goals: icon + progress, a tick when done */
  setGoals(goals: Goal[], thumb: (id: string) => string) { const el = document.getElementById('goals')!; if (!goals.length) { el.innerHTML = ''; el.dataset.h = ''; return; }
    const ic = (g: Goal) => g.kind === 'free' ? `<img src="${thumb(g.id!)}" alt="">` : g.kind === 'combo' ? IC.combo : g.kind === 'wisp' ? IC.wisp : g.kind === 'thaw' ? IC.thaw : g.kind === 'spark' ? IC.sun : IC.star;
    const html = goals.map((g) => `<div class="goal${g.done ? ' done' : ''}">${ic(g)}<b>${g.done ? '✓' : g.kind === 'thaw' ? g.prog + '/' + g.n + '%' : g.kind === 'combo' ? '×' + g.n : g.prog + '/' + g.n}</b></div>`).join('');
    if (el.dataset.h !== html) { const was = el.querySelectorAll('.goal.done').length; el.innerHTML = html; el.dataset.h = html; if (el.querySelectorAll('.goal.done').length > was) el.querySelectorAll('.goal.done').forEach((g, i) => { if (i === el.querySelectorAll('.goal.done').length - 1) g.classList.add('gpop'); }); } }
  frost() { const c = this.chillEl; c.classList.remove('frost'); void c.offsetWidth; c.classList.add('frost'); setTimeout(() => c.classList.remove('frost'), 700); }
  tick(dt: number) { if (this.comboT > 0) { this.comboT -= dt; if (this.comboT <= 0) this.comboEl.classList.remove('on'); } }
}
