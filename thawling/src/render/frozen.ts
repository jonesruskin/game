// Frozen things: each model sits inside a faceted ice shell. As it thaws the shell shakes and glows; at 1 it
// bursts (the effect layer throws the shards) and the thing comes to life: critters hop about, homes light up.
import * as THREE from 'three';
import { World, Frozen } from '../core/world';
import { buildModel } from './models';
import { SNOW_H } from './terrain';
const iceMat = new THREE.MeshStandardMaterial({ color: 0xc9ecff, roughness: 0.08, metalness: 0.15, transparent: true, opacity: 0.42, flatShading: true, emissive: 0x6ab8e8, emissiveIntensity: 0.12, depthWrite: false });
export interface View { o: Frozen; root: THREE.Group; model: THREE.Group; shell: THREE.Mesh | null; shellMat: THREE.MeshStandardMaterial | null; h: number; pop: number; hop: { t: number; x: number; z: number; tx: number; tz: number; next: number; cx: number; cz: number } | null; spin: THREE.Object3D | null }
export class FrozenLayer {
  group = new THREE.Group(); views: View[] = [];
  constructor(public w: World) {
    for (const o of w.objs) this.views.push(this.make(o));
  }
  private make(o: Frozen): View {
    const root = new THREE.Group(); root.position.set(o.x, o.y, o.z); root.rotation.y = o.rot;
    const model = buildModel(o.type.id, this.w.def.pal.flowers); root.add(model);
    const bb = new THREE.Box3().setFromObject(model); const size = bb.getSize(new THREE.Vector3()); const h = Math.max(0.4, size.y);
    let shell: THREE.Mesh | null = null, shellMat: THREE.MeshStandardMaterial | null = null;
    if (!o.thawed) { const g = new THREE.IcosahedronGeometry(1, o.i === 0 ? 2 : 1); const p = g.attributes.position as THREE.BufferAttribute;
      for (let k = 0; k < p.count; k++) { const j = 1 + (Math.sin(k * 12.9898 + o.i) * 43758.5453 % 1) * 0.12; p.setXYZ(k, p.getX(k) * j, p.getY(k) * j, p.getZ(k) * j); } g.computeVertexNormals();
      shellMat = iceMat.clone(); if (o.gold) { shellMat.color.set(0xffe9a8); shellMat.emissive.set(0xffb02e); shellMat.emissiveIntensity = 0.45; } shell = new THREE.Mesh(g, shellMat); shell.scale.set(size.x * 0.62 + 0.25, h * 0.62 + 0.2, size.z * 0.62 + 0.25); shell.position.y = h * 0.48; shell.renderOrder = 2; root.add(shell);
      model.traverse((m: any) => { if (m.isMesh) m.material = frost(m.material); }); }
    const spin = model.getObjectByName('spin') || null;
    this.group.add(root); return { o, root, model, shell, shellMat, h, pop: o.thawed ? 1 : 0, hop: o.type.kind === 'critter' && o.thawed ? this.newHop(o) : null, spin };
  }
  private newHop(o: Frozen, cx = o.x, cz = o.z) { return { t: 0, x: cx, z: cz, tx: cx, tz: cz, next: Math.random() * 2, cx, cz }; }
  /** friends freed on earlier runs come home: up to 16 critters live around the hearth (the warm start made visible) */
  gatherAtHearth() { const h = this.w.hearth; let k = 0;
    for (const v of this.views) { if (!v.hop || !v.o.thawed) continue; if (k >= 16) break; const a = k * 2.399, d = 2.6 + (k % 4) * 0.7; const cx = h.x + Math.cos(a) * d, cz = h.z + Math.sin(a) * d * 0.8;
      v.hop = this.newHop(v.o, cx, cz); v.root.position.set(cx, this.w.heightAt(cx, cz), cz); k++; } }
  /** called when the run frees a thing */
  free(v: View) { if (v.shell) { v.root.remove(v.shell); v.shell.geometry.dispose(); v.shellMat?.dispose(); v.shell = null; } v.model.traverse((m: any) => { if (m.isMesh && m.material.userData.warm) m.material = m.material.userData.warm; }); v.pop = 0.001; if (v.o.type.kind === 'critter') v.hop = this.newHop(v.o); }
  update(dt: number, t: number, px: number, pz: number, heat: number) {
    for (const v of this.views) { const o = v.o;
      // the ice: shakes and brightens while thawing; a soft pulse when you are close but not warm enough
      if (v.shell && v.shellMat) { const th = o.thaw; const near = Math.hypot(o.x - px, o.z - pz) < 6 && heat < o.req;
        const sh = th * 0.09; v.shell.position.x = (Math.random() - 0.5) * sh; v.shell.position.z = (Math.random() - 0.5) * sh;
        v.shellMat.emissiveIntensity = (o.gold ? 0.45 + Math.sin(t * 4 + o.i) * 0.2 : 0.12) + th * 1.4 + (near ? 0.1 * Math.sin(t * 6) : 0); v.shellMat.opacity = 0.42 - th * 0.15; }
      // the bob of a freshly freed thing: overshoot and settle
      if (v.pop > 0 && v.pop < 1) { v.pop = Math.min(1, v.pop + dt * 2.2); const p = v.pop; const k = 1 + Math.sin(p * Math.PI * 2.5) * (1 - p) * 0.45; v.model.scale.set(1 / Math.sqrt(k), k, 1 / Math.sqrt(k)); }
      if (v.spin && o.thawed) v.spin.rotation.z += dt * 1.2;
      // critters hop around near where they were found
      if (v.hop) { const h = v.hop; h.next -= dt; if (h.next <= 0 && h.t >= 1) { const a = Math.random() * Math.PI * 2, d = 0.6 + Math.random() * 1.6; h.x = v.root.position.x; h.z = v.root.position.z; h.tx = h.cx + Math.cos(a) * d * 2; h.tz = h.cz + Math.sin(a) * d * 2; h.t = 0; h.next = 0.6 + Math.random() * 2.4; v.root.rotation.y = Math.atan2(h.tx - h.x, h.tz - h.z); }
        if (h.t < 1) { h.t = Math.min(1, h.t + dt * 2.2); const x = h.x + (h.tx - h.x) * h.t, z = h.z + (h.tz - h.z) * h.t; v.root.position.set(x, this.w.heightAt(x, z) + this.w.depthAt(x, z) * SNOW_H * 0.8 + Math.sin(h.t * Math.PI) * 0.35, z); } }
    }
  }
  dispose() { this.group.traverse((m: any) => { if (m.isMesh && m.geometry && m.geometry.type === 'IcosahedronGeometry' && m.material?.transparent) { m.geometry.dispose(); } }); }
}
// a frozen copy of a material: cold, pale and blue until the thing thaws
const frosted = new Map<THREE.Material, THREE.MeshStandardMaterial>();
function frost(m: THREE.MeshStandardMaterial) { let f = frosted.get(m); if (!f) { f = m.clone(); f.color.lerp(new THREE.Color(0xbfe0f5), 0.4); f.emissive = new THREE.Color(0x000000); f.emissiveIntensity = 0; f.userData.warm = m; frosted.set(m, f); } return f; }
