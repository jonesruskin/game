// The run's extra cast: Frost Wisps (icy little spirits with a scowl that turns to fright once you are hotter),
// pickups (comet, sunflower, magnet, snowglobe) bobbing on the snow, and the Oasis sun-mirrors.
import * as THREE from 'three';
import { Run, Wisp, Pickup } from '../core/run';
import { World } from '../core/world';
import { SNOW_H } from './terrain';
import { glowTex } from './player';
const wispGlow = glowTex('rgba(230,250,255,1)', 'rgba(110,200,255,0.55)');
function wispModel() { const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.IcosahedronGeometry(0.5, 2), new THREE.MeshStandardMaterial({ color: 0x5ab4ff, emissive: 0x1a6ad8, emissiveIntensity: 0.6, roughness: 0.15, transparent: true, opacity: 0.92 })); body.name = 'body'; g.add(body);
  for (let i = 0; i < 4; i++) { const sp = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.45, 5), body.material); const a = i / 4 * Math.PI * 2 + 0.4; sp.position.set(Math.cos(a) * 0.28, 0.42, Math.sin(a) * 0.28); sp.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5); g.add(sp); }
  const eyeM = new THREE.MeshBasicMaterial({ color: 0x0a2a4a }); for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), eyeM); e.position.set(s * 0.17, 0.08, 0.44); g.add(e);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.04, 0.04), eyeM); brow.position.set(s * 0.17, 0.2, 0.45); brow.name = 'brow' + (s > 0 ? 'R' : 'L'); g.add(brow); }
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: wispGlow, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); glow.scale.setScalar(2.4); g.add(glow);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.8, 24), new THREE.MeshBasicMaterial({ color: 0x2a7ad8, transparent: true, opacity: 0.45, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.name = 'ring'; g.add(ring);
  return g; }
const PICK_COL: Record<string, number> = { comet: 0x6ad0ff, sun: 0xffd34d, magnet: 0xff5a5a, globe: 0xbfe6ff };
function pickModel(kind: string) { const g = new THREE.Group(); const m = (c: number, e = 0.5) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: e, roughness: 0.3, flatShading: true });
  if (kind === 'comet') { const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.38, 0), m(0xffffff, 0.9)); g.add(star); const tail = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.2, 8), new THREE.MeshBasicMaterial({ color: 0x6ad0ff, transparent: true, opacity: 0.6 })); tail.rotation.z = Math.PI / 2; tail.position.x = -0.7; g.add(tail); }
  if (kind === 'sun') { g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.8, 5).translate(0, -0.4, 0), m(0x4f9a3a, 0.1))); for (let i = 0; i < 10; i++) { const p = new THREE.Mesh(new THREE.SphereGeometry(0.16, 6, 4), m(0xffd34d, 0.6)); const a = i / 10 * Math.PI * 2; p.position.set(Math.cos(a) * 0.3, 0, Math.sin(a) * 0.3); p.scale.set(1, 0.4, 0.6); p.rotation.y = -a; g.add(p); } g.add(new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), m(0x7a4a1a, 0.2))); g.rotation.x = -0.9; }
  if (kind === 'magnet') { const u = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.12, 6, 12, Math.PI), m(0xff4a3a, 0.5)); u.rotation.z = Math.PI; g.add(u); for (const s of [-1, 1]) { const tip = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.22, 0.25), m(0xeeeeee, 0.4)); tip.position.set(s * 0.32, 0.1, 0); g.add(tip); } }
  if (kind === 'globe') { g.add(new THREE.Mesh(new THREE.SphereGeometry(0.4, 16, 12), new THREE.MeshStandardMaterial({ color: 0xdff4ff, transparent: true, opacity: 0.45, roughness: 0.05, metalness: 0.2 }))); g.add(new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.3, 6).translate(0, -0.05, 0), m(0x2f6e3e, 0.2))); g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.16, 12).translate(0, -0.42, 0), m(0x8a5a34, 0.1))); }
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex('rgba(255,255,255,1)', 'rgba(255,255,255,0.4)'), color: PICK_COL[kind], blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); glow.scale.setScalar(2.2); g.add(glow);
  return g; }
export class Extras {
  group = new THREE.Group(); private wisps: THREE.Group[] = []; private picks: THREE.Group[] = []; private mirrors: THREE.Group[] = [];
  setRun(r: Run | null, w: World) { for (const o of [...this.wisps, ...this.picks, ...this.mirrors]) this.group.remove(o); this.wisps = []; this.picks = []; this.mirrors = [];
    if (!r) return;
    this.wisps = r.wisps.map(() => { const m = wispModel(); this.group.add(m); return m; });
    this.picks = r.picks.map((p) => { const m = pickModel(p.kind); this.group.add(m); return m; });
    this.mirrors = w.mirrors.map((mi) => { const g = new THREE.Group(); g.position.set(mi.x, w.heightAt(mi.x, mi.z), mi.z);
      const disc = new THREE.Mesh(new THREE.CircleGeometry(mi.r, 40), new THREE.MeshBasicMaterial({ color: 0xffd25a, transparent: true, opacity: 0.18, depthWrite: false, blending: THREE.AdditiveBlending })); disc.rotation.x = -Math.PI / 2; disc.position.y = SNOW_H + 0.1; g.add(disc);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 2.2, 6), new THREE.MeshStandardMaterial({ color: 0x8a6a44 })); post.position.y = 1.1; g.add(post);
      const mir = new THREE.Mesh(new THREE.CircleGeometry(0.9, 8), new THREE.MeshStandardMaterial({ color: 0xfff4d0, metalness: 0.9, roughness: 0.05, emissive: 0xffc83a, emissiveIntensity: 0.6, side: THREE.DoubleSide })); mir.position.y = 2.4; mir.rotation.x = -0.6; mir.name = 'mir'; g.add(mir);
      this.group.add(g); return g; }); }
  update(t: number, r: Run | null, w: World) { if (!r) return;
    r.wisps.forEach((s: Wisp, i) => { const m = this.wisps[i]; if (!m) return; m.visible = s.alive; if (!s.alive) return; const y = w.heightAt(s.x, s.z) + w.depthAt(s.x, s.z) * SNOW_H + 0.9 + Math.sin(t * 3 + i) * 0.15;
      m.position.set(s.x, y, s.z); const sc = 0.75 + Math.min(1.6, Math.sqrt(s.heat / w.mult) * 0.09); m.scale.setScalar(sc); if (Math.hypot(s.vx, s.vz) > 0.2) m.rotation.y = Math.atan2(s.vx, s.vz);
      const scared = s.heat <= r.heat; const bl = m.getObjectByName('browL')!, br = m.getObjectByName('browR')!; bl.rotation.z = scared ? -0.5 : 0.5; br.rotation.z = scared ? 0.5 : -0.5; // angry when warmer than you, worried when not
      const body = m.getObjectByName('body') as THREE.Mesh; const mat = body.material as THREE.MeshStandardMaterial; mat.emissiveIntensity = s.frozen > 0 ? 0.15 : 0.6 + Math.sin(t * 5 + i) * 0.15; mat.color.set(s.frozen > 0 ? 0xffffff : scared ? 0x8ad0ff : 0x3a9aff); const ring = m.getObjectByName('ring')!; ring.position.y = -(0.9 + Math.sin(t * 3 + i) * 0.15) / sc + 0.05; });
    r.picks.forEach((p: Pickup, i) => { const m = this.picks[i]; if (!m) return; m.visible = p.alive; if (!p.alive) return; m.position.set(p.x, p.y + SNOW_H + 1.1 + Math.sin(t * 2.5 + i) * 0.2, p.z); m.rotation.y = t * 1.5; });
    this.mirrors.forEach((g) => { const mi = g.getObjectByName('mir')!; mi.rotation.y = Math.sin(t * 0.6) * 0.3; }); }
}
