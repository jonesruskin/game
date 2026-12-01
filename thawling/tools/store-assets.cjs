// Thawling store assets, rendered from the real built game (dist/web), so run `npm run build` first:
//   covers (CrazyGames 1920x1080 / 800x1200 / 800x800, title only), a text-free 1024x1024 thumbnail, six
//   screenshots and silent preview videos (1920x1080 + 1080x1620, 18 s, the cover as the first second).
// Scenes are staged inside the game and advanced with fixed 1/30 s steps (manual mode), so every frame is exact.
// Needs Playwright (Chromium) and ffmpeg.  From the repo root:  node thawling/tools/store-assets.cjs [--no-video | --video-only | --covers-only]
const http = require('http'); const fs = require('fs'); const path = require('path'); const os = require('os'); const { execFileSync } = require('child_process');
const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'); const OUT = path.join(ROOT, 'thawling', 'store');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
function serve() { return new Promise((res) => { const srv = http.createServer((q, r) => { let u = decodeURIComponent(q.url.split('?')[0]); if (u.endsWith('/')) u += 'index.html'; const p = path.join(ROOT, u); fs.readFile(p, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream' }); r.end(d); }); }); srv.listen(0, () => res(srv)); }); }
let base = '';
async function boot(b, w, h) { const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 }); const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', (e) => errs.push(e.message));
  // a returning player (past the wordless first run), so wisps, pickups and goals are in play
  await pg.addInitScript(() => localStorage.setItem('thawling.v1', JSON.stringify({ v: 1, warmth: 0, total: 0, up: { heat: 1, sun: 1, glow: 1, luck: 0 }, cur: 0, unlocked: 0, isl: { meadow: { thawed: [], done: false, runs: 1 } }, book: [], gold: [], chests: 0, runs: 2, look: 0, looks: [0], muted: false, hint: false, daily: { day: '', best: 0 } })));
  await pg.goto(`${base}/thawling/dist/web/`); await pg.waitForFunction(() => window.__app && window.__app.run, null, { timeout: 60000 }); await pg.waitForTimeout(600);
  await pg.evaluate(() => { const a = window.__app; a.manual = true; }); return { ctx, pg, errs }; }
// ---- runs in the page: stage a scene ----
function scene([kind, land]) {
  const a = window.__app; const N = 256;
  const go = (i, heat) => { a.loadIsland(i); a.startRun(); a.run.heat = heat; a.hud.hint(false, false); };
  const thawWhere = (f) => { const w = a.world; let sum = 0; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * N + i; if (!w.mask[k]) continue; const x = -w.half + (i + 0.5) * w.cell, z = -w.half + (j + 0.5) * w.cell; if (f(x, z)) w.mask[k] = 0; sum += w.mask[k]; } w.snowSum = sum; w.dirty = true;
    w.objs.forEach((o, i) => { if (i > 0 && f(o.x, o.z)) a.free(i); }); };
  a.shotCam = null; a.autopilot = false;
  if (kind === 'cover') { go(0, 150); const r = a.run, w = a.world; r.x = -4; r.z = w.R * 0.42; const tilt = 0.35; a.fx.setSparks([]);
    thawWhere((x, z) => (x - r.x) + (z - r.z) * tilt < -1.2);
    window.__cov = land ? { dx: -1.5, dz: -2.5, dist: 17, pitch: 0.78 } : { dx: -1, dz: -4.5, dist: 23, pitch: 0.86 }; a.aim(r.x + 5, r.z + 5); }
  if (kind === 'early') { go(0, 1); a.autopilot = true; }
  if (kind === 'mid') { go(0, 28); a.autopilot = true; }
  if (kind === 'nova') { go(0, 34); a.run.nova = 0.97; a.autopilot = true; }
  if (kind === 'big') { go(0, 75); const r = a.run, w = a.world; thawWhere((x, z) => Math.hypot(x - w.hearth.x, z - w.hearth.z) < w.R * 0.45); a.autopilot = true; }
  if (kind === 'spring') { go(0, 220); const w = a.world, h = w.objs[0], r = a.run; thawWhere((x, z) => Math.hypot(x - h.x, z - h.z) > w.R * 0.55 || Math.hypot(x - w.hearth.x, z - w.hearth.z) < w.R * 0.5); r.x = h.x + 5; r.z = h.z + 6; a.aim(h.x, h.z); }
  if (kind === 'pines') { go(1, 70); a.autopilot = true; }
  if (kind === 'city') { go(6, 380); a.autopilot = true; }
  if (kind === 'harbour') { go(2, 160); a.autopilot = true; }
  return true;
}
const steps = (pg, n, drawLast = true) => pg.evaluate(([n, d]) => { for (let i = 0; i < n; i++) window.__app.frameStep(1 / 30, d && i >= n - 2); }, [n, drawLast]);
async function shot(b, w, h, out, kind, opts = {}) { const { ctx, pg, errs } = await boot(b, w, h);
  if (opts.clean) await pg.addStyleTag({ content: '#hud,#badges,#pops,#chill{display:none!important}' });
  await pg.evaluate(scene, [kind, w >= h]); await steps(pg, opts.frames || 150);
  if (kind === 'cover') { await pg.evaluate(() => { const a = window.__app, c = window.__cov, r = a.run; a.shotCam = { x: r.x + c.dx, z: r.z + c.dz, dist: c.dist, pitch: c.pitch }; }); await steps(pg, 2); }
  if (opts.end) { await pg.evaluate(() => { window.__app.run.fuel = 0.01; }); await steps(pg, 45); await pg.waitForTimeout(1600); }
  if (opts.title !== undefined) await pg.evaluate(([t, land, wd]) => { const d = document.createElement('div'); d.textContent = t; const fs = Math.round(wd * (land ? 0.105 : 0.16));
    Object.assign(d.style, { position: 'fixed', left: '0', right: '0', [land ? 'top' : 'bottom']: land ? '5%' : '6%', textAlign: 'center', font: `700 ${fs}px Fredoka, sans-serif`, letterSpacing: `${fs * 0.04}px`, color: '#fff', zIndex: 20,
      textShadow: `0 ${fs * 0.06}px 0 #d8701a, 0 ${fs * 0.1}px 0 rgba(90,40,10,.35), 0 0 ${fs * 0.35}px rgba(255,190,90,.85)`, WebkitTextStroke: `${Math.max(2, fs * 0.025)}px #e8802a`, paintOrder: 'stroke fill' }); document.body.appendChild(d); }, [opts.title, w >= h, w]);
  await pg.waitForTimeout(500); await pg.screenshot({ path: out }); if (errs.length) console.warn('page errors:', errs.slice(0, 3)); await ctx.close(); }
async function video(b, w, h, coverPng) {
  const { ctx, pg, errs } = await boot(b, w, h); await pg.addStyleTag({ content: '#chill{display:none!important}' });
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'thaw-frames-')); const FRAMES = 17 * 30; const cuts = { 0: 'early', 135: 'nova', 270: 'spring', 420: 'pines' };
  for (let f = 0; f < FRAMES; f++) { if (cuts[f]) { await pg.evaluate(scene, [cuts[f], w >= h]); await steps(pg, cuts[f] === 'early' ? 2 : 20, false); }
    await steps(pg, 1); await pg.screenshot({ path: path.join(tmp, `f${String(f).padStart(4, '0')}.jpg`), type: 'jpeg', quality: 90 }); }
  if (errs.length) console.warn('page errors:', errs.slice(0, 3));
  const out = path.join(OUT, `preview-${w > h ? 'landscape' : 'portrait'}-${w}x${h}.mp4`);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-loop', '1', '-t', '1', '-framerate', '30', '-i', coverPng, '-framerate', '30', '-i', path.join(tmp, 'f%04d.jpg'),
    '-filter_complex', `[0:v]scale=${w}:${h},setsar=1,format=yuv420p[a];[1:v]scale=${w}:${h},setsar=1,format=yuv420p[b];[a][b]concat=n=2:v=1:a=0[v]`, '-map', '[v]', '-c:v', 'libx264', '-preset', 'medium', '-crf', '21', '-movflags', '+faststart', '-an', out]);
  fs.rmSync(tmp, { recursive: true, force: true }); await ctx.close(); console.log(`  ✔ ${path.relative(ROOT, out)} (${(fs.statSync(out).size / 1e6).toFixed(1)} MB)`); }
(async () => {
  if (!fs.existsSync(path.join(ROOT, 'thawling', 'dist', 'web', 'index.html'))) { console.error('Build first: cd thawling && npm run build'); process.exit(1); }
  const A = process.argv; fs.mkdirSync(OUT, { recursive: true }); const srv = await serve(); base = `http://localhost:${srv.address().port}`;
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }); console.log('▶ thawling');
  const cov = (w, h, out, title = 'THAWLING') => shot(b, w, h, out, 'cover', { clean: true, frames: 30, title });
  if (!A.includes('--video-only')) {
    await cov(1920, 1080, path.join(OUT, 'cover-landscape-1920x1080.png')); await cov(800, 1200, path.join(OUT, 'cover-portrait-800x1200.png')); await cov(800, 800, path.join(OUT, 'cover-square-800x800.png'));
    await shot(b, 1024, 1024, path.join(OUT, 'poki-thumbnail-1024x1024.png'), 'cover', { clean: true, frames: 30 }); console.log('  ✔ covers + thumbnail');
    if (A.includes('--covers-only')) { await b.close(); srv.close(); return; }
    const shots = [['early', 'the first seconds', 75], ['mid', 'a run with Frost Wisps and goals', 260], ['nova', 'a Supernova', 120], ['spring', 'Spring arriving', 0], ['pines', 'Pine Village', 240], ['mid', 'the results card with stars', 200, true]];
    for (let i = 0; i < shots.length; i++) { const [k, , fr, end] = shots[i]; let frames = fr; if (k === 'spring') frames = 150; await shot(b, 1920, 1080, path.join(OUT, `screenshot-${i + 1}.png`), k, { frames, end }); }
    console.log('  ✔ screenshots: ' + shots.map((x) => x[1]).join(', '));
  }
  if (!A.includes('--no-video')) { const cl = path.join(os.tmpdir(), 'thaw-cl.png'), cp = path.join(os.tmpdir(), 'thaw-cp.png');
    await cov(1920, 1080, cl); await cov(1080, 1620, cp); await video(b, 1920, 1080, cl); await video(b, 1080, 1620, cp); }
  await b.close(); srv.close();
})().catch((e) => { console.error(e); process.exit(1); });
