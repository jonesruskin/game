// Thawling: a world buried in snow, and a little sun-spirit that melts it. Steer with the mouse (or a finger, or
// arrow keys / WASD by physical key), melt the snow, free what is frozen, grow hotter, wake the island's heart.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Platform } from '@platform';
import './ui/style.css';
import { ISLANDS, IslandDef, dailyDef } from './core/islands';
import { World, N } from './core/world';
import { Run, Ev } from './core/run';
import { Save, load as loadSave, islandSave } from './core/progress';
import { Terrain, SNOW_H } from './render/terrain';
import { FrozenLayer, View } from './render/frozen';
import { PlayerView } from './render/player';
import { Fx } from './render/fx';
import { Extras } from './render/extras';
import { buildModel } from './render/models';
import { thumb } from './render/thumbs';
import { Hud, BadgeIn, fmt } from './ui/hud';
import { IC } from './ui/icons';
import * as Scr from './ui/screens';
import { Audio } from './audio';
const KEY = 'thawling.v1';
// ---------------- renderer, scene, lights
const canvas = document.getElementById('gl') as HTMLCanvasElement;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
// first guess from the media query; replaced by the portal's own device info once the SDK is up (see boot)
let mobile = matchMedia('(pointer: coarse)').matches;
renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.75 : 2)); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.95; renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene(); const WINTER = new THREE.Color(0xb8c8da); scene.background = WINTER.clone(); scene.fog = new THREE.Fog(WINTER.clone(), 40, 120);
const pmrem = new THREE.PMREMGenerator(renderer); scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.35;
const hemi = new THREE.HemisphereLight(0xdfeaff, 0x6a7a90, 0.85); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff2e0, 3.1); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04; scene.add(sun, sun.target);
const cam = new THREE.PerspectiveCamera(45, 1, 0.3, 400);
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); cam.aspect = w / h; cam.fov = w < h ? 58 : 45; cam.updateProjectionMatrix(); fx.setScale(h * renderer.getPixelRatio()); }
// ---------------- game objects
const fx = new Fx(); scene.add(fx.group); const extras = new Extras(); scene.add(extras.group); const player = new PlayerView(); scene.add(player.group);
const audio = new Audio(); const hud = new Hud();
let save: Save = loadSave(Platform.load(KEY)); let world!: World; let terrain: Terrain | null = null; let frozen: FrozenLayer | null = null; let views: View[] = [];
let hearth: THREE.Group | null = null; let daily = false; const today = () => new Date().toISOString().slice(0, 10); let run: Run | null = null; let state: 'play' | 'ending' | 'spring' | 'menu' = 'menu'; let armed = false; let t = 0; let stateT = 0; let lastAd = 0; let timeScale = 1; let manual = false; let autopilot = false; let shotCam: { x: number; z: number; dist: number; pitch: number } | null = null; let growT = 0; const nope = new Map<number, number>();
const persist = () => Platform.save(KEY, JSON.stringify(save));
const tn = (id: string) => thumb(renderer, id, world ? world.def.pal.flowers : ISLANDS[0].pal.flowers);
const ctx: Scr.Ctx = { save, thumb: tn, islandThumb: (i) => thumb(renderer, ISLANDS[i].heart, ISLANDS[i].pal.flowers), tap: () => audio.tap(), buySound: () => audio.buy(), deny: () => audio.deny(), persist };
function loadIsland(i: number) {
  if (terrain) { scene.remove(terrain.group); terrain.dispose(); } if (frozen) { scene.remove(frozen.group); frozen.dispose(); }
  daily = i < 0; const def: IslandDef = daily ? dailyDef(today(), save.unlocked) : ISLANDS[i]; if (!daily) save.cur = i; world = new World(def); const is = daily ? { thawed: [], done: false, runs: 0, mask: undefined, heart: 0 } : islandSave(save, def.id);
  if (is.done) { world.meltAll(); for (const o of world.objs) { o.thawed = true; o.thaw = 1; } }
  else { if (is.mask) world.decode(is.mask); for (const k of is.thawed) if (world.objs[k]) { world.objs[k].thawed = true; world.objs[k].thaw = 1; } world.objs[0].thaw = Math.min(0.99, is.heart || 0); }
  terrain = new Terrain(world); scene.add(terrain.group); if (hearth) scene.remove(hearth); hearth = buildModel('hearth', def.pal.flowers); hearth.position.set(world.hearth.x, world.heightAt(world.hearth.x, world.hearth.z), world.hearth.z); scene.add(hearth);
  // the hearth's patch of ground is always clear
  world.melt(world.hearth.x, world.hearth.z, 2.6, 1); world.melt(world.hearth.x, world.hearth.z, 2.6, 1); frozen = new FrozenLayer(world); scene.add(frozen.group); views = frozen.views; if (!daily) frozen.gatherAtHearth();
  const p = world.hearth; camPos.set(p.x, 0, p.z); player.update(0, p.x, world.heightAt(p.x, p.z) + SNOW_H, p.z, world.heightAt(p.x, p.z), 1, 0, 0, 1, 1, false);
}
function startRun() {
  Scr.hide(); hud.show(true); hud.resetHeat(); run = new Run(world, save, save.runs + 1); armed = false; moved = 0; state = 'play'; stateT = 0;
  fx.setSparks(run.sparks); fx.setBlizzards(run.blizzards.length); extras.setRun(run, world); hud.hint(save.runs < 3, lastTouch); hud.setWarmth(save.warmth, 0);
  player.setLook(save.look); const fh = Math.round(world.friendHeat()); if (fh > 0) setTimeout(() => { if (!run) return; const [sx, sy] = screen(run.x, world.heightAt(run.x, run.z) + 2.2, run.z); hud.pop(sx, sy, IC.heart + ' +' + fmt(fh) + ' ' + IC.flame, 'big'); }, 500);
}
// ---------------- input: pointer (mouse or touch) steers towards the point under it; keys by physical position
let ptrX = innerWidth / 2, ptrY = innerHeight / 2, hasPtr = false, lastTouch = mobile, moved = 0; const keys = new Set<string>();
canvas.addEventListener('pointermove', (e) => { moved += hasPtr ? Math.hypot(e.clientX - ptrX, e.clientY - ptrY) : 30; ptrX = e.clientX; ptrY = e.clientY; hasPtr = true; lastTouch = e.pointerType === 'touch'; });
canvas.addEventListener('pointerdown', (e) => { ptrX = e.clientX; ptrY = e.clientY; hasPtr = true; lastTouch = e.pointerType === 'touch'; audio.unlock(); moved += 100; });
// iOS can suspend audio at any time; it may only be resumed inside a user gesture, so try on every one
for (const ev of ['pointerdown', 'touchend', 'keydown']) addEventListener(ev, () => audio.unlock(), { capture: true });
const MOVE: Record<string, [number, number]> = { KeyW: [0, -1], KeyS: [0, 1], KeyA: [-1, 0], KeyD: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
addEventListener('keydown', (e) => { if (MOVE[e.code]) { keys.add(e.code); e.preventDefault(); audio.unlock(); } if (e.code === 'Space' || e.code === 'Enter') { const go = document.getElementById('go'); if (go) { e.preventDefault(); (go as HTMLButtonElement).click(); } } });
addEventListener('keyup', (e) => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
const ray = new THREE.Raycaster(); const ndc = new THREE.Vector2();
function steer(): [number, number] | null { if (!run) return null; if (autopilot) return pilot(run);
  if (keys.size) { let dx = 0, dz = 0; keys.forEach((k) => { dx += MOVE[k][0]; dz += MOVE[k][1]; }); const d = Math.hypot(dx, dz); if (d === 0) return null; return [run.x + dx / d * 6, run.z + dz / d * 6]; }
  if (!hasPtr) return null; ndc.set(ptrX / innerWidth * 2 - 1, -(ptrY / innerHeight) * 2 + 1); ray.setFromCamera(ndc, cam); const gy = world.heightAt(run.x, run.z) + 0.3; const d = ray.ray.direction, o = ray.ray.origin; if (d.y > -0.01) return null; const k = (gy - o.y) / d.y; return [o.x + d.x * k, o.z + d.z * k]; }
// store capture: a simple pilot that chases the nearest thing it can thaw, else the nearest deep snow
let pilotT: [number, number] | null = null, pilotAge = 0;
function pilot(r: Run): [number, number] { pilotAge -= 1; if (pilotT && pilotAge > 0) return pilotT; pilotAge = 12; let best = 1e9; pilotT = null;
  for (const o of world.objs) if (!o.thawed && (r.heat >= o.req || (o.i === 0 && r.heat >= o.req * 0.5))) { const d = Math.hypot(o.x - r.x, o.z - r.z); if (d < best && d < 16) { best = d; pilotT = [o.x, o.z]; } }
  if (!pilotT) { best = 1e9; for (let k = 0; k < 300; k++) { const a = k * 2.399, d = 2 + k * 0.12, x = r.x + Math.cos(a) * d, z = r.z + Math.sin(a) * d; if (world.depthAt(x, z) > 0.6 && d < best) { best = d; pilotT = [x, z]; break; } } }
  return pilotT || [r.x, r.z - 5]; }
// ---------------- the camera: follows the Thawling, pulls back as it grows
const camPos = new THREE.Vector3(); let camDist = 16;
function updateCam(dt: number, x: number, z: number, r: number, wide = 0) { if (shotCam) { camPos.set(shotCam.x, 0, shotCam.z); camDist = shotCam.dist; const y = world.heightAt(shotCam.x, shotCam.z); cam.position.set(shotCam.x, y + camDist * Math.sin(shotCam.pitch), shotCam.z + camDist * Math.cos(shotCam.pitch)); cam.lookAt(shotCam.x, y, shotCam.z); sun.position.set(camPos.x - 26, 30, camPos.z - 14); sun.target.position.set(camPos.x, 0, camPos.z); const sc = sun.shadow.camera; const ext = 14 + camDist * 0.9; sc.left = -ext; sc.right = ext; sc.top = ext; sc.bottom = -ext; sc.updateProjectionMatrix(); return; } const k = 1 - Math.exp(-dt * 4); camPos.x += (x - camPos.x) * k; camPos.z += (z - camPos.z) * k; const want = (16 + r * 4.6) * (cam.aspect < 1 ? 1.25 : 1) + wide; camDist += (want - camDist) * (1 - Math.exp(-dt * 1.5));
  const pitch = 0.84, y = world.heightAt(camPos.x, camPos.z); cam.position.set(camPos.x, y + camDist * Math.sin(pitch), camPos.z + camDist * Math.cos(pitch)); cam.lookAt(camPos.x, y, camPos.z - 1);
  (scene.fog as THREE.Fog).near = camDist * 1.6; (scene.fog as THREE.Fog).far = camDist * 5 + 40;
  sun.position.set(camPos.x - 26, 30, camPos.z - 14); sun.target.position.set(camPos.x, 0, camPos.z); const sc = sun.shadow.camera; const ext = 14 + camDist * 0.9; if (sc.right !== ext) { sc.left = -ext; sc.right = ext; sc.top = ext; sc.bottom = -ext; sc.near = 1; sc.far = 120; sc.updateProjectionMatrix(); } }
// ---------------- events from the run → effects, sound, numbers
const v3 = new THREE.Vector3();
function screen(x: number, y: number, z: number): [number, number, boolean] { v3.set(x, y, z).project(cam); return [(v3.x + 1) / 2 * innerWidth, (1 - v3.y) / 2 * innerHeight, v3.z < 1 && Math.abs(v3.x) < 1.1 && Math.abs(v3.y) < 1.1]; }
function onEvent(e: Ev) {
  if (e.k === 'shatter') { const v = views[e.o.i]; frozen!.free(v); fx.shatter(e.o.x, e.o.y, e.o.z, e.o.type.size, v.h); audio.shatter(e.o.type.size, e.combo); const [sx, sy] = screen(e.o.x, e.o.y + v.h + 0.4, e.o.z); hud.pop(sx, sy, '+' + fmt(e.gain) + ' ' + IC.warmth, e.o.type.size > 2 ? 'big' : ''); hud.combo(e.combo);
    if (e.o.i === 0) { fx.burst(e.o.x, e.o.y + v.h * 0.6, e.o.z, world.def.pal.flowers, 120, 10); } }
  else if (e.k === 'blocked') { nope.set(e.o.i, t); if (Math.hypot(e.o.x - run!.x, e.o.z - run!.z) < run!.radius() + e.o.type.size) audio.blocked(); }
  else if (e.k === 'spark') { fx.twinkle(e.x, world.heightAt(e.x, e.z) + 1, e.z, 1, 0.85, 0.4, 16, 1.2); audio.spark(); const [sx, sy] = screen(e.x, world.heightAt(e.x, e.z) + 1.5, e.z); hud.pop(sx, sy, '+3 ' + IC.sun, 'blue'); }
  else if (e.k === 'level') { if (t - growT > 0.5) { growT = t; audio.grow(); } }
  else if (e.k === 'spring') { state = 'spring'; stateT = 0; Platform.gameplayStop(); Platform.happytime(); audio.spring(); hud.hint(false, false); }
  else if (e.k === 'wisp') { const y = world.heightAt(e.w.x, e.w.z) + 1; fx.shatter(e.w.x, y - 0.5, e.w.z, 1.2, 1.2); fx.twinkle(e.w.x, y, e.w.z, 0.7, 0.9, 1, 20, 1.5); audio.wisp(); const [sx, sy] = screen(e.w.x, y + 1, e.w.z); hud.pop(sx, sy, '+' + fmt(e.gain) + ' ' + IC.warmth, 'big'); }
  else if (e.k === 'chill') { audio.chill(); hud.frost(); fx.twinkle(run!.x, world.heightAt(run!.x, run!.z) + 1, run!.z, 0.7, 0.9, 1, 14, 1.6); }
  else if (e.k === 'nova') { audio.nova(); fx.burst(run!.x, world.heightAt(run!.x, run!.z) + 1, run!.z, [0xffe070, 0xffb02e, 0xffffff], 70, 9); const [sx, sy] = screen(run!.x, world.heightAt(run!.x, run!.z) + 3, run!.z); hud.pop(sx, sy, IC.sun + IC.sun + IC.sun, 'big'); }
  else if (e.k === 'pick') { audio.pick(); fx.twinkle(e.p.x, world.heightAt(e.p.x, e.p.z) + 1.4, e.p.z, 1, 1, 0.8, 18, 1.4); }
  else if (e.k === 'burst') { audio.boom(); for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; fx.steam(e.x + Math.cos(a) * e.r * 0.8, world.heightAt(e.x, e.z) + 0.3, e.z + Math.sin(a) * e.r * 0.8); } fx.burst(e.x, world.heightAt(e.x, e.z) + 1, e.z, world.def.pal.flowers, 30, 6); }
  else if (e.k === 'goal') { audio.goal(); const [sx, sy] = screen(run!.x, world.heightAt(run!.x, run!.z) + 2.6, run!.z); hud.pop(sx, sy, IC.star.repeat(e.stars), 'big'); }
  else if (e.k === 'twist') { fx.burst(e.o.x, e.o.y + 1.5, e.o.z, [0xffd25a, 0xffffff, ...world.def.pal.flowers], 40, 7); }
  else if (e.k === 'end') { state = 'ending'; stateT = 0; Platform.gameplayStop(); audio.end(); hud.hint(false, false); }
}
// ---------------- between runs
function commit(r: Run) { const def = world.def; const chest = r.chest(); if (chest) { save.warmth += chest; save.chests++; } for (const g of r.gold) if (!save.gold.includes(g)) save.gold.push(g);
  if (daily) { const gain = r.total(); save.warmth += gain; save.total += gain; save.runs++; const newIds = Object.keys(r.found).filter((id) => !save.book.includes(id)); save.book.push(...newIds); const pc = Math.round(world.thawed() * 100); if (save.daily.day !== today()) save.daily = { day: today(), best: 0 }; save.daily.best = Math.max(save.daily.best, pc); persist(); return { gain, newIds }; }
  const is = islandSave(save, def.id); const gain = r.total(); save.warmth += gain; save.total += gain; save.runs++; is.runs++;
  is.thawed = world.objs.filter((o) => o.thawed).map((o) => o.i); is.heart = world.objs[0].thaw; const newIds = Object.keys(r.found).filter((id) => !save.book.includes(id)); save.book.push(...newIds);
  if (r.spring) { is.done = true; delete is.mask; save.unlocked = Math.max(save.unlocked, Math.min(ISLANDS.length - 1, save.cur + 1)); if (!save.book.includes(def.heart)) save.book.push(def.heart); } else is.mask = world.encode();
  persist(); return { gain, newIds }; }
function showResults(r: Run) { const thawFrom = r.thawStart; const { gain, newIds } = commit(r); hud.setWarmth(save.warmth, 0); hud.show(true); (document.getElementById('hudbtns') as HTMLElement).style.display = '';
  Scr.results({ gain, found: r.found, newIds, thawFrom, thawTo: world.thawed(), island: world.def.name, ad: Platform.adsAvailable, heat: r.heat, stars: r.stars, goals: r.goals.length, chest: r.chest(), gold: r.gold }, ctx, {
    play: () => playAgain(), book: () => Scr.book(ctx, () => showResultsAgain(r, gain, newIds, thawFrom)), islands: () => openIslands(() => showResultsAgain(r, gain, newIds, thawFrom)), looks: () => Scr.looks(ctx, () => showResultsAgain(r, gain, newIds, thawFrom), (i) => { save.look = i; player.setLook(i); persist(); }),
    double: async () => { const ok = await Platform.rewarded(() => audio.setMuted(true)); audio.setMuted(save.muted || Platform.muted()); if (ok) { save.warmth += gain; save.total += gain; persist(); } return ok; } }); }
function showResultsAgain(r: Run, gain: number, newIds: string[], thawFrom: number) { Scr.results({ gain, found: r.found, newIds, thawFrom, thawTo: world.thawed(), island: world.def.name, ad: false, heat: r.heat, stars: r.stars, goals: r.goals.length, chest: r.chest(), gold: r.gold }, ctx, {
  play: () => playAgain(), book: () => Scr.book(ctx, () => showResultsAgain(r, gain, newIds, thawFrom)), islands: () => openIslands(() => showResultsAgain(r, gain, newIds, thawFrom)), looks: () => Scr.looks(ctx, () => showResultsAgain(r, gain, newIds, thawFrom), (i) => { save.look = i; player.setLook(i); persist(); }), double: async () => false }); }
function openIslands(back: () => void) { Scr.islands(ctx, (i) => { const is = save.isl[ISLANDS[i].id]; if (!is) return 0; if (is.done) return 1; if (i === save.cur && !daily) return world.thawed(); return is.mask ? quickThaw(is.mask) : 0; }, back, (i) => { if (i < 0 || daily || i !== save.cur) loadIsland(i); persist(); startRun(); }, save.daily.day === today() ? save.daily.best : -1); }
function quickThaw(mask: string) { const w = new World(ISLANDS[save.cur]); w.decode(mask); return w.thawed(); }
async function playAgain() { if (daily) loadIsland(-1); if (Platform.adsAvailable && save.runs >= 3 && performance.now() - lastAd > 180000) { lastAd = performance.now(); await Platform.midgame(() => audio.setMuted(true)); /* mute only once the ad really starts */ audio.setMuted(save.muted || Platform.muted()); } startRun(); }
function showSpring(r: Run) { const { gain } = commit(r); const last = save.cur >= ISLANDS.length - 1; hud.setWarmth(save.warmth, 0);
  Scr.spring(ctx, save.cur, world.def.heart, gain, last, { next: () => { if (!last) loadIsland(save.cur + 1); persist(); startRun(); } }); }
// ---------------- Spring: a wave of green rolls out from the heart and frees everything
function springWave(r: number) { const h = world.objs[0], m = world.mask; let changed = false;
  for (let j = 0; j < N; j++) { const z = -world.half + (j + 0.5) * world.cell - h.z; for (let i = 0; i < N; i++) { const k = j * N + i; if (!m[k]) continue; const x = -world.half + (i + 0.5) * world.cell - h.x; if (x * x + z * z < r * r) { world.snowSum -= m[k]; m[k] = 0; changed = true; } } }
  if (changed) world.dirty = true;
  for (const o of world.objs) if (!o.thawed && Math.hypot(o.x - h.x, o.z - h.z) < r) { o.thawed = true; o.thaw = 1; frozen!.free(views[o.i]); if (Math.random() < 0.5) fx.shatter(o.x, o.y, o.z, o.type.size * 0.6, views[o.i].h); run!.found[o.type.id] = (run!.found[o.type.id] || 0) + 1; } }
// ---------------- the frame
const sky = new THREE.Color(), tmp = new THREE.Color(); let last = performance.now();
// adaptive resolution: if frames are slow for a couple of seconds, render fewer pixels (never below 1×)
let slowT = 0, perfT = 0;
function adapt(raw: number) { perfT += raw; if (raw > 1 / 42) slowT += raw; if (perfT < 2) return; const slow = slowT / perfT > 0.5; perfT = 0; slowT = 0; const pr = renderer.getPixelRatio();
  if (slow && pr > 1) { renderer.setPixelRatio(Math.max(1, pr - 0.25)); resize(); } }
function frame(now: number) { requestAnimationFrame(frame); if (manual) { last = now; return; } const raw = (now - last) / 1000; const dt = Math.min(0.05, raw) * timeScale; last = now; if (!document.hidden && raw < 0.5) adapt(raw); if (document.hidden || !world) return; t += dt; stateT += dt; update(dt); renderer.render(scene, cam); }
function update(dt: number) {
  const r = run; const thaw = world.thawed(); let px = world.hearth.x, pz = world.hearth.z, rad = 1, vx = 0, vz = 0;
  if (r) { px = r.x; pz = r.z; rad = r.radius(); vx = r.vx; vz = r.vz; }
  if (state === 'play' && r) {
    if (!armed && (moved > 24 || keys.size || autopilot)) { armed = true; hud.hint(false, false); Platform.gameplayStart(); }
    if (armed) { const tg = steer(); r.step(dt, tg ? tg[0] : null, tg ? tg[1] : null); }
    for (const e of r.events) onEvent(e); r.events.length = 0;
    // snow spray at the rim, steam where it melts
    if (r.melting > 0.4) { const sp = Math.hypot(r.vx, r.vz) || 1, dx = r.vx / sp, dz = r.vz / sp; const n = Math.min(3, r.melting * 0.04); for (let i = 0; i < n; i++) { if (Math.random() > n) break; const a = Math.atan2(dz, dx) + (Math.random() - 0.5) * 2.2; const ex = r.x + Math.cos(a) * rad, ez = r.z + Math.sin(a) * rad; const ey = world.heightAt(ex, ez) + world.depthAt(ex, ez) * SNOW_H; if (world.depthAt(ex, ez) > 0.2) fx.spray(ex, ey, ez, Math.cos(a) * 2, Math.sin(a) * 2, 1); }
      if (Math.random() < 0.25) fx.steam(r.x + (Math.random() - 0.5) * rad, world.heightAt(r.x, r.z) + 0.2, r.z + (Math.random() - 0.5) * rad); }
    for (const o of world.objs) if (!o.thawed && o.thaw > 0.05 && Math.random() < 0.08) { audio.crack(o.thaw); fx.steam(o.x, o.y + views[o.i].h * Math.random(), o.z); }
    hud.chill(r.inBlizzard ? 'on' : armed && r.fuel < 5 ? 'low' : '');
    hud.setWarmth(save.warmth, r.total());
  } else if (state === 'ending' && r) { hud.chill(''); if (stateT > 1.1) { state = 'menu'; showResults(r); } }
  else if (state === 'spring' && r) { const R = world.R * 1.7; springWave(Math.min(R, stateT * R / 2.4)); if (Math.random() < 0.5) fx.burst(world.objs[0].x + (Math.random() - 0.5) * 20, world.objs[0].y + 4, world.objs[0].z + (Math.random() - 0.5) * 20, world.def.pal.flowers, 6, 5); if (stateT > 3.4) { state = 'menu'; world.meltAll(); if (daily) showResults(r); else showSpring(r); } }
  // the world
  const py = world.heightAt(px, pz); const snowY = py + world.depthAt(px, pz) * SNOW_H;
  updateCam(dt, px, pz, rad, state === 'spring' ? Math.min(30, stateT * 10) : state === 'menu' ? 2 : 0);
  terrain!.update(t, thaw); frozen!.update(dt, t, px, pz, r ? r.heat : 0);
  player.group.visible = !!r; if (r) player.update(t, px, snowY * 0.5 + py * 0.5, pz, py, rad, vx, vz, armed ? r.fuel : r.fuelMax, r.fuelMax, r.inBlizzard || state === 'ending' || r.chillT > 0, r.nova, r.novaT);
  fx.update(dt, t, cam.position, camPos, Math.max(0, 1 - thaw * 1.4), r ? r.blizzards : [], (x, z) => world.heightAt(x, z));
  // the sky warms as the island thaws
  const w = Math.min(1, thaw * 1.15); sky.copy(WINTER).lerp(tmp.set(world.def.pal.sky), w); (scene.background as THREE.Color).copy(sky); (scene.fog as THREE.Fog).color.copy(sky);
  hemi.color.set(0xcfe0ff).lerp(tmp.set(0xfff6e0), w); hemi.groundColor.set(0x6a7a90).lerp(tmp.set(world.def.pal.grass).multiplyScalar(0.6), w); sun.color.set(0xfff2e0).lerp(tmp.set(0xffe8c8), w); sun.intensity = 3.0 + w * 0.4;
  // interface
  extras.update(t, r, world); if (r && state === 'play') hud.setGoals(r.goals, tn);
  if (Math.random() < 0.3) { const o = world.objs[Math.floor(Math.random() * world.objs.length)]; if (o.gold && !o.thawed && Math.hypot(o.x - px, o.z - pz) < 30) fx.twinkle(o.x, o.y + views[o.i].h * Math.random(), o.z, 1, 0.85, 0.3, 2, o.type.size); }
  hud.tick(dt); hud.setThaw(thaw, world.def.name);
  if (r && state === 'play') { const [hx, hy] = screen(px, snowY + 0.9 + rad * 0.45, pz); hud.setHeat(hx, hy, r.heat); badges(r); } else { hud.setBadges([]); hud.setEdge(false); }
  audio.beds(r && state === 'play' && armed ? Math.min(1, r.melting / 30) : 0, 1 - thaw, !!(r && r.inBlizzard)); audio.music(state === 'spring' ? 1 : thaw);
}
function badges(r: Run) { const list: (BadgeIn & { d: number })[] = []; const range = 7 + r.radius() * 2.5;
  for (const o of world.objs) { if (o.thawed) continue; const d = Math.hypot(o.x - r.x, o.z - r.z); const heart = o.i === 0; if (!heart && d > range) continue; const v = views[o.i]; const [sx, sy, on] = screen(o.x, o.y + v.h + 0.35, o.z);
    if (!on) { if (heart) edge(sx, sy, r.heat >= o.req * 0.5); continue; } if (heart) hud.setEdge(false);
    list.push({ x: sx, y: sy, req: o.req, ok: r.heat >= (heart ? o.req * 0.5 : o.req) || (r.novaT > 0 && !heart && o.req <= r.heat * 1.25), heart, thaw: o.thaw, nope: t - (nope.get(o.i) || -9) < 0.4, part: heart && r.heat < o.req, d, gold: o.gold }); }
  for (const w of r.wisps) { if (!w.alive) continue; const d = Math.hypot(w.x - r.x, w.z - r.z); if (d > range + 4) continue; const [sx, sy, on] = screen(w.x, world.heightAt(w.x, w.z) + 2.3, w.z); if (on) list.push({ x: sx, y: sy, req: w.heat, ok: r.heat >= w.heat, heart: false, thaw: 0, nope: false, part: false, d: d - 3, wisp: true }); }
  list.sort((a, b) => a.d - b.d); hud.setBadges(list.slice(0, 12)); if (world.objs[0].thawed) hud.setEdge(false); }
function edge(sx: number, sy: number, ok: boolean) { const cx = innerWidth / 2, cy = innerHeight / 2; let dx = sx - cx, dy = sy - cy; if (v3.z > 1) { dx = -dx; dy = -dy; } const a = Math.atan2(dy, dx); const m = 44, mt = 96; const kx = (cx - m) / Math.abs(Math.cos(a) || 1e-6), ky = ((Math.sin(a) < 0 ? cy - mt : cy - m)) / Math.abs(Math.sin(a) || 1e-6); const k = Math.min(kx, ky); hud.setEdge(true, cx + Math.cos(a) * k, cy + Math.sin(a) * k, a, ok); }
// ---------------- boot
async function boot() {
  Platform.loadingStart(); await Platform.init(); const cloud = Platform.load(KEY); if (cloud) { save = loadSave(cloud); ctx.save = save; }
  const dev = Platform.device ? Platform.device() : null; if (dev) { mobile = dev !== 'desktop'; lastTouch = mobile; renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.75 : 2)); }
  audio.setMuted(save.muted || Platform.muted()); hud.setMuted(save.muted); Platform.onMute = (m) => audio.setMuted(m || save.muted);
  hud.onMute = () => { save.muted = !save.muted; audio.unlock(); audio.setMuted(save.muted || Platform.muted()); hud.setMuted(save.muted); persist(); };
  resize(); addEventListener('resize', resize);
  loadIsland(Math.min(save.cur, save.unlocked)); if (islandSave(save, world.def.id).done && save.cur < save.unlocked) loadIsland(save.unlocked);
  renderer.compile(scene, cam); Platform.loadingStop(); const ld = document.getElementById('load')!; ld.style.opacity = '0'; setTimeout(() => ld.remove(), 400);
  startRun(); requestAnimationFrame(frame);
  (window as any).__app = { get run() { return run; }, get world() { return world; }, get save() { return save; }, get state() { return state; }, cam, renderer, startRun, loadIsland, persist, set timeScale(v: number) { timeScale = v; },
    set manual(v: boolean) { manual = v; }, set autopilot(v: boolean) { autopilot = v; pilotT = null; }, aim(x: number, z: number) { autopilot = true; pilotT = [x, z]; pilotAge = 1e9; }, set shotCam(v: any) { shotCam = v; }, get frozen() { return frozen; }, get hud() { return hud; }, fx,
    frameStep(dt: number, draw = true) { t += dt; stateT += dt; update(dt); if (draw) renderer.render(scene, cam); }, free(i: number) { const o = world.objs[i]; if (o.thawed) return; o.thawed = true; o.thaw = 1; frozen!.free(views[i]); } };
}
boot();
