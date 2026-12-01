// Particles: steam, snow spray, ice shards, sparkles (two pools: normal and additive), the falling snow, the
// blizzard swirls and the ember sparks that top up the sun.
import * as THREE from 'three';
import { glowTex } from './player';
const VS = `attribute float aSize; attribute float aAlpha; attribute vec3 aColor; varying float vA; varying vec3 vC; uniform float uScale;
void main(){ vA = aAlpha; vC = aColor; vec4 mv = modelViewMatrix * vec4(position, 1.); gl_PointSize = aSize * uScale / -mv.z; gl_Position = projectionMatrix * mv; }`;
const FS_SOFT = `varying float vA; varying vec3 vC; void main(){ vec2 d = gl_PointCoord - .5; float r = length(d); if (r > .5) discard; gl_FragColor = vec4(vC, vA * smoothstep(.5, .15, r)); }`;
const FS_SHARD = `varying float vA; varying vec3 vC; void main(){ vec2 d = abs(gl_PointCoord - .5); if (d.x + d.y > .5) discard; float e = smoothstep(.5, .3, d.x + d.y); gl_FragColor = vec4(mix(vec3(1.), vC, e), vA); }`;
interface P { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; max: number; size: number; grow: number; r: number; g: number; b: number; a: number; grav: number; drag: number }
class Pool { pts: THREE.Points; private ps: P[] = []; private pos: Float32Array; private col: Float32Array; private size: Float32Array; private alpha: Float32Array; private n = 0;
  constructor(public max: number, fs: string, additive: boolean, public mat: THREE.ShaderMaterial = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { uScale: { value: 400 } } })) {
    const g = new THREE.BufferGeometry(); this.pos = new Float32Array(max * 3); this.col = new Float32Array(max * 3); this.size = new Float32Array(max); this.alpha = new Float32Array(max);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('aColor', new THREE.BufferAttribute(this.col, 3)); g.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1)); g.setAttribute('aAlpha', new THREE.BufferAttribute(this.alpha, 1));
    this.pts = new THREE.Points(g, mat); this.pts.frustumCulled = false; this.pts.renderOrder = 5; }
  add(p: Partial<P> & { x: number; y: number; z: number }) { if (this.ps.length >= this.max) this.ps.shift(); this.ps.push({ vx: 0, vy: 0, vz: 0, life: 0, max: 1, size: 0.3, grow: 0, r: 1, g: 1, b: 1, a: 1, grav: 0, drag: 0, ...p }); }
  update(dt: number) { let k = 0; for (let i = 0; i < this.ps.length; i++) { const p = this.ps[i]; p.life += dt; if (p.life >= p.max) continue; p.vy -= p.grav * dt; const d = Math.exp(-p.drag * dt); p.vx *= d; p.vy *= d; p.vz *= d; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.size += p.grow * dt;
      const f = p.life / p.max; this.ps[k] = p; this.pos[k * 3] = p.x; this.pos[k * 3 + 1] = p.y; this.pos[k * 3 + 2] = p.z; this.col[k * 3] = p.r; this.col[k * 3 + 1] = p.g; this.col[k * 3 + 2] = p.b; this.size[k] = p.size; this.alpha[k] = p.a * (f < 0.15 ? f / 0.15 : 1 - (f - 0.15) / 0.85); k++; }
    this.ps.length = k; this.n = k; const g = this.pts.geometry; g.setDrawRange(0, k); (['position', 'aColor', 'aSize', 'aAlpha'] as const).forEach((a) => (g.attributes[a] as THREE.BufferAttribute).needsUpdate = true); }
}
export class Fx {
  group = new THREE.Group(); soft = new Pool(1600, FS_SOFT, false); glow = new Pool(900, FS_SOFT, true); shards = new Pool(700, FS_SHARD, false);
  private fall: THREE.Points; private fallPos: Float32Array; private sparks: THREE.Sprite[] = []; private blizz: THREE.Points[] = []; private sparkTex = glowTex('rgba(255,255,220,1)', 'rgba(255,190,60,0.6)');
  constructor() {
    this.group.add(this.soft.pts, this.glow.pts, this.shards.pts);
    const n = 1400; this.fallPos = new Float32Array(n * 3); for (let i = 0; i < n; i++) { this.fallPos[i * 3] = (Math.random() - 0.5) * 70; this.fallPos[i * 3 + 1] = Math.random() * 30; this.fallPos[i * 3 + 2] = (Math.random() - 0.5) * 70; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.fallPos, 3));
    this.fall = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 0.16, transparent: true, opacity: 0.8, depthWrite: false })); this.fall.frustumCulled = false; this.group.add(this.fall);
  }
  setScale(h: number) { const s = h / 2 / Math.tan(22.5 * Math.PI / 180); this.soft.mat.uniforms.uScale.value = s; this.glow.mat.uniforms.uScale.value = s; this.shards.mat.uniforms.uScale.value = s; }
  // ---- effects
  steam(x: number, y: number, z: number, n = 1) { for (let i = 0; i < n; i++) this.soft.add({ x: x + (Math.random() - 0.5) * 0.6, y, z: z + (Math.random() - 0.5) * 0.6, vx: (Math.random() - 0.5) * 0.4, vy: 1.2 + Math.random() * 1.2, vz: (Math.random() - 0.5) * 0.4, max: 0.9 + Math.random() * 0.8, size: 0.5, grow: 1.2, a: 0.35, drag: 0.8 }); }
  spray(x: number, y: number, z: number, dx: number, dz: number, n = 1) { for (let i = 0; i < n; i++) this.soft.add({ x, y, z, vx: dx * (1 + Math.random()) + (Math.random() - 0.5) * 1.5, vy: 1.5 + Math.random() * 2, vz: dz * (1 + Math.random()) + (Math.random() - 0.5) * 1.5, max: 0.5 + Math.random() * 0.4, size: 0.12 + Math.random() * 0.12, a: 0.95, grav: 9, r: 0.97, g: 0.99, b: 1 }); }
  twinkle(x: number, y: number, z: number, r = 1, g = 0.85, b = 0.5, n = 1, spread = 0.5) { for (let i = 0; i < n; i++) this.glow.add({ x: x + (Math.random() - 0.5) * spread, y: y + Math.random() * spread, z: z + (Math.random() - 0.5) * spread, vy: 0.6 + Math.random(), max: 0.6 + Math.random() * 0.6, size: 0.18 + Math.random() * 0.15, r, g, b, a: 0.9 }); }
  shatter(x: number, y: number, z: number, size: number, h: number) { const n = Math.min(70, 14 + Math.round(size * 14));
    for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, s = (2 + Math.random() * 5) * (0.6 + size * 0.25); this.shards.add({ x: x + Math.cos(a) * size * 0.4, y: y + Math.random() * h, z: z + Math.sin(a) * size * 0.4, vx: Math.cos(a) * s, vy: 3 + Math.random() * 5 * (0.5 + size * 0.2), vz: Math.sin(a) * s, max: 0.8 + Math.random() * 0.6, size: (0.18 + Math.random() * 0.3) * (0.7 + size * 0.2), r: 0.6, g: 0.85, b: 1, a: 0.95, grav: 14, drag: 0.6 }); }
    for (let i = 0; i < n / 2; i++) this.steam(x, y + Math.random() * h, z); this.twinkle(x, y + h * 0.5, z, 1, 1, 1, Math.round(n / 3), size * 1.5);
    this.glow.add({ x, y: y + h * 0.5, z, max: 0.35, size: 2.5 + size * 3, grow: 14 + size * 6, r: 1, g: 0.95, b: 0.8, a: 0.7 }); }
  burst(x: number, y: number, z: number, colors: number[], n = 40, power = 6) { const c = new THREE.Color(); for (let i = 0; i < n; i++) { c.set(colors[i % colors.length]); const a = Math.random() * Math.PI * 2, s = power * (0.4 + Math.random()); this.glow.add({ x, y, z, vx: Math.cos(a) * s, vy: 2 + Math.random() * power, vz: Math.sin(a) * s, max: 1 + Math.random(), size: 0.3 + Math.random() * 0.3, r: c.r, g: c.g, b: c.b, a: 1, grav: 5, drag: 1 }); } }
  // ---- ember sparks (the run's fuel pickups)
  setSparks(list: { x: number; y: number; z: number; alive: boolean }[]) { for (const s of this.sparks) { this.group.remove(s); s.material.dispose(); } this.sparks = list.map((p) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.sparkTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); s.position.set(p.x, p.y + 1.1, p.z); s.scale.setScalar(1.0); (s.material as THREE.SpriteMaterial).color.set(0xffb040); s.userData.p = p; this.group.add(s); return s; }); }
  // ---- blizzards: swirling white columns
  setBlizzards(n: number) { for (const b of this.blizz) { this.group.remove(b); b.geometry.dispose(); } this.blizz = [];
    for (let k = 0; k < n; k++) { const m = 320, pos = new Float32Array(m * 3), seed = new Float32Array(m); for (let i = 0; i < m; i++) seed[i] = Math.random(); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.userData.seed = seed;
      const p = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xeef6ff, size: 0.28, transparent: true, opacity: 0.85, depthWrite: false })); p.frustumCulled = false; this.blizz.push(p); this.group.add(p); } }
  update(dt: number, t: number, cam: THREE.Vector3, focus: THREE.Vector3, snowfall: number, blizzards: { x: number; z: number; r: number }[], groundAt: (x: number, z: number) => number) {
    this.soft.update(dt); this.glow.update(dt); this.shards.update(dt);
    // snowfall around the focus, thinning as Spring comes
    (this.fall.material as THREE.PointsMaterial).opacity = 0.85 * snowfall; this.fall.visible = snowfall > 0.02; if (this.fall.visible) { const p = this.fallPos; for (let i = 0; i < p.length; i += 3) { p[i + 1] -= dt * (2.2 + (i % 7) * 0.15); p[i] += Math.sin(t + i) * dt * 0.4; if (p[i + 1] < 0) { p[i + 1] += 30; p[i] = focus.x + (Math.random() - 0.5) * 70; p[i + 2] = focus.z + (Math.random() - 0.5) * 70; } } this.fall.geometry.attributes.position.needsUpdate = true; }
    for (const s of this.sparks) { const p = s.userData.p; s.visible = p.alive; if (p.alive) { s.position.y = p.y + 1.1 + Math.sin(t * 3 + p.x) * 0.25; s.scale.setScalar(1.1 + Math.sin(t * 6 + p.z) * 0.15); } }
    this.blizz.forEach((b, k) => { const bz = blizzards[k]; if (!bz) { b.visible = false; return; } b.visible = true; const pos = b.geometry.attributes.position as THREE.BufferAttribute; const seed = b.geometry.userData.seed as Float32Array; const gy = groundAt(bz.x, bz.z);
      for (let i = 0; i < seed.length; i++) { const s = seed[i]; const a = t * (1.5 + s * 2) + s * 40, r = bz.r * (0.2 + 0.8 * ((s * 7.3) % 1)), y = ((t * (0.6 + s) + s * 9) % 5); pos.setXYZ(i, bz.x + Math.cos(a) * r, gy + y, bz.z + Math.sin(a) * r); } pos.needsUpdate = true; });
  }
}
