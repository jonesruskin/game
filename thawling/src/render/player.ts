// The Thawling: a little sun-spirit with a face, a flickering crown of flame, a warm light that tints the snow,
// a heat disc on the ground showing its reach, and the sun-fuel ring that runs down during a run.
import * as THREE from 'three';
export function glowTex(inner = 'rgba(255,240,200,1)', mid = 'rgba(255,170,60,0.55)') { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d')!; const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, inner); g.addColorStop(0.25, mid); g.addColorStop(1, 'rgba(255,120,30,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
export const LOOKS: { core: number; flame: number; glow: string; name: string }[] = [
  { core: 0xffd25a, flame: 0xff8a2e, glow: 'rgba(255,170,60,0.55)', name: 'Ember' }, { core: 0xffb3d1, flame: 0xff5a9a, glow: 'rgba(255,120,180,0.5)', name: 'Blossom' },
  { core: 0xb8f0ff, flame: 0x4ac8ff, glow: 'rgba(90,200,255,0.5)', name: 'Aurora' }, { core: 0xd8ffb0, flame: 0x6ad83a, glow: 'rgba(130,230,90,0.5)', name: 'Sprout' },
  { core: 0xe0c8ff, flame: 0x9a5aff, glow: 'rgba(160,110,255,0.5)', name: 'Dusk' }, { core: 0xffffff, flame: 0xffd34d, glow: 'rgba(255,240,170,0.6)', name: 'Daystar' },
];
export class PlayerView {
  group = new THREE.Group(); body = new THREE.Group(); light: THREE.PointLight; disc: THREE.Mesh; fuel: THREE.Mesh; private fuelGeo: THREE.RingGeometry | null = null; private flames: THREE.Mesh[] = [];
  private glow: THREE.Sprite; private core: THREE.Mesh; private discMat: THREE.MeshBasicMaterial; private fuelMat: THREE.MeshBasicMaterial; private eyes: THREE.Group; private lastFuel = -1; private novaRing: THREE.Mesh; private novaMat: THREE.MeshBasicMaterial; private lastNova = -1; private novaGeo: THREE.RingGeometry | null = null;
  constructor() {
    this.core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 3), new THREE.MeshStandardMaterial({ color: 0xffd25a, emissive: 0xffb02e, emissiveIntensity: 1.6, roughness: 0.4 })); this.core.castShadow = true; this.body.add(this.core);
    for (let i = 0; i < 5; i++) { const f = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.5, 6), new THREE.MeshBasicMaterial({ color: 0xff8a2e, transparent: true, opacity: 0.9 })); const a = (i / 5) * Math.PI * 2; f.position.set(Math.cos(a) * 0.18, 0.42, Math.sin(a) * 0.18); f.userData.a = a; this.flames.push(f); this.body.add(f); }
    this.eyes = new THREE.Group(); for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), new THREE.MeshBasicMaterial({ color: 0x3a1a0a })); e.position.set(s * 0.14, 0.06, 0.37); e.scale.y = 1.35; const hl = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 4), new THREE.MeshBasicMaterial({ color: 0xffffff })); hl.position.set(s * 0.14 + 0.02, 0.1, 0.43); this.eyes.add(e, hl); }
    const blush = new THREE.MeshBasicMaterial({ color: 0xff7a5a, transparent: true, opacity: 0.55 }); for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.CircleGeometry(0.06, 10), blush); b.position.set(s * 0.25, -0.05, 0.34); b.rotation.y = s * 0.6; this.eyes.add(b); }
    this.body.add(this.eyes);
    this.glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); this.glow.scale.set(3.2, 3.2, 1); this.body.add(this.glow);
    this.light = new THREE.PointLight(0xffa040, 30, 12, 1.6); this.light.position.y = 0.6; this.body.add(this.light);
    this.group.add(this.body);
    this.discMat = new THREE.MeshBasicMaterial({ map: discTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.55 });
    this.disc = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.discMat); this.disc.rotation.x = -Math.PI / 2; this.disc.renderOrder = 3; this.group.add(this.disc);
    this.novaMat = new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }); this.novaRing = new THREE.Mesh(new THREE.RingGeometry(1, 1.06, 64), this.novaMat); this.novaRing.rotation.x = -Math.PI / 2; this.novaRing.renderOrder = 4; this.group.add(this.novaRing);
    this.fuelMat = new THREE.MeshBasicMaterial({ color: 0xffd25a, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide }); this.fuel = new THREE.Mesh(new THREE.RingGeometry(1, 1.1, 64), this.fuelMat); this.fuel.rotation.x = -Math.PI / 2; this.fuel.renderOrder = 4; this.group.add(this.fuel);
  }
  setLook(i: number) { const l = LOOKS[i] || LOOKS[0]; const m = this.core.material as THREE.MeshStandardMaterial; m.color.set(l.core); m.emissive.set(l.flame).lerp(new THREE.Color(l.core), 0.5); for (const f of this.flames) (f.material as THREE.MeshBasicMaterial).color.set(l.flame); (this.glow.material as THREE.SpriteMaterial).map = glowTex('rgba(255,250,230,1)', l.glow); this.light.color.set(l.flame).lerp(new THREE.Color(0xffffff), 0.3); }
  update(t: number, x: number, y: number, z: number, groundY: number, r: number, vx: number, vz: number, fuel: number, fuelMax: number, chill: boolean, nova = 0, novaT = 0) {
    const s = 0.75 + r * 0.32; this.body.position.set(x, y + 0.5 * s + Math.sin(t * 3) * 0.08 * s, z); this.body.scale.setScalar(s);
    const sp = Math.hypot(vx, vz); if (sp > 0.3) { const a = Math.atan2(vx, vz); let d = a - this.body.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); this.body.rotation.y += d * 0.15; }
    this.body.rotation.x = Math.min(0.35, sp * 0.02); this.core.scale.set(1 + Math.sin(t * 7) * 0.03, 1 - Math.sin(t * 7) * 0.03, 1);
    const blink = (t % 3.7) < 0.12 ? 0.1 : 1; this.eyes.children.forEach((e, i) => { if (i < 4 && i % 2 === 0) e.scale.y = 1.35 * blink; });
    for (const f of this.flames) { const a = f.userData.a; const k = 0.8 + 0.4 * Math.sin(t * 11 + a * 3); f.scale.set(1, k, 1); f.position.y = 0.42 + k * 0.12; }
    this.glow.material.opacity = chill ? 0.5 : 0.9 + Math.sin(t * 9) * 0.08;
    this.light.distance = 6 + r * 4; this.light.intensity = (14 + r * 9) * (chill ? 0.6 : 1);
    this.disc.position.set(x, groundY + 0.05, z); this.disc.scale.setScalar(r * 1.18); this.discMat.opacity = 0.42 + Math.sin(t * 4) * 0.06;
    // the sun-fuel ring: drains clockwise, turns red when low
    const f = Math.max(0, fuel / fuelMax); const q = Math.round(f * 200) / 200; if (q !== this.lastFuel) { this.lastFuel = q; this.fuelGeo?.dispose(); this.fuelGeo = new THREE.RingGeometry(1, 1.09, 72, 1, Math.PI / 2, Math.max(0.001, Math.PI * 2 * q)); this.fuel.geometry = this.fuelGeo; }
    // the Supernova: an inner gold ring fills with combos; while it burns, the whole Thawling glows gold
    const nq = novaT > 0 ? 1 : Math.round(nova * 100) / 100; if (nq !== this.lastNova) { this.lastNova = nq; this.novaGeo?.dispose(); this.novaGeo = new THREE.RingGeometry(1, 1.07, 72, 1, Math.PI / 2, Math.max(0.001, Math.PI * 2 * nq)); this.novaRing.geometry = this.novaGeo; }
    this.novaRing.position.set(x, groundY + 0.14, z); this.novaRing.scale.setScalar(r * 1.18 + 0.05); this.novaMat.opacity = novaT > 0 ? 0.6 + Math.sin(t * 20) * 0.4 : nova > 0 ? 0.85 : 0;
    this.glow.scale.setScalar(novaT > 0 ? 5 + Math.sin(t * 12) * 0.5 : 3.2); (this.glow.material as THREE.SpriteMaterial).color.set(novaT > 0 ? 0xffe070 : chill ? 0x9ad8ff : 0xffffff);
    this.fuel.position.set(x, groundY + 0.12, z); this.fuel.scale.setScalar(r * 1.18 + 0.25); this.fuelMat.color.set(f < 0.25 ? (Math.sin(t * 14) > 0 ? 0xff4a2e : 0xffd25a) : 0xffd25a);
  }
}
function discTex() { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d')!; const g = x.createRadialGradient(128, 128, 60, 128, 128, 128);
  g.addColorStop(0, 'rgba(255,150,50,0.0)'); g.addColorStop(0.7, 'rgba(255,150,50,0.18)'); g.addColorStop(0.93, 'rgba(255,190,90,0.7)'); g.addColorStop(1, 'rgba(255,190,90,0)'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
