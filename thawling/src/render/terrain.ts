// The ground, the deep snow over it, the sea, and the plants and trees that come up as the snow goes.
// The snow mask (World.mask) is uploaded as a texture each frame it changes; the snow mesh reads it in its vertex
// shader to sink where it has melted (the carved channel), and plants read it to pop up.
import * as THREE from 'three';
import { World, N } from '../core/world';
import { fbm, rng, smooth } from '../core/rng';
export const SNOW_H = 0.85;
export interface Shared { uMask: { value: THREE.DataTexture }; uS: { value: number }; uHalf: { value: number }; uTime: { value: number }; uSpring: { value: number } }
const NOISE = /* glsl */`
float h21(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
`;
const SAMPLE = /* glsl */`
uniform sampler2D uMask; uniform float uS, uHalf, uTime, uSpring;
float maskAt(vec2 xz){ return texture2D(uMask, (xz + uHalf) / uS).r; }
`;
function grid(w: World) { const g = new THREE.PlaneGeometry(w.S, w.S, N, N); g.rotateX(-Math.PI / 2); const p = g.attributes.position as THREE.BufferAttribute;
  for (let k = 0; k < p.count; k++) { const i = Math.round((p.getX(k) + w.half) / w.cell), j = Math.round((p.getZ(k) + w.half) / w.cell); p.setY(k, w.heights[j * (N + 1) + i]); }
  g.computeVertexNormals(); return g; }
export class Terrain {
  group = new THREE.Group(); shared: Shared; tex: THREE.DataTexture; ground: THREE.Mesh; snow: THREE.Mesh; water: THREE.Mesh; waterMat: THREE.MeshStandardMaterial;
  private plants: THREE.InstancedMesh[] = [];
  constructor(public w: World, shared?: Shared) {
    this.tex = new THREE.DataTexture(w.mask, N, N, THREE.RedFormat, THREE.UnsignedByteType); this.tex.magFilter = THREE.LinearFilter; this.tex.minFilter = THREE.LinearFilter; this.tex.needsUpdate = true;
    this.shared = shared || { uMask: { value: this.tex }, uS: { value: w.S }, uHalf: { value: w.half }, uTime: { value: 0 }, uSpring: { value: 0 } };
    this.shared.uMask.value = this.tex; this.shared.uS.value = w.S; this.shared.uHalf.value = w.half;
    const pal = w.def.pal; const geo = grid(w);
    // ground colours: grass, earth on slopes, sand by the sea, rock on the heights
    const col = new Float32Array(geo.attributes.position.count * 3); const p = geo.attributes.position as THREE.BufferAttribute, nr = geo.attributes.normal as THREE.BufferAttribute;
    const c = new THREE.Color(), cg = new THREE.Color(pal.grass), cg2 = new THREE.Color(pal.grass2), ce = new THREE.Color(pal.earth), cs = new THREE.Color(pal.sand), cr = new THREE.Color(pal.rock);
    for (let k = 0; k < p.count; k++) { const x = p.getX(k), y = p.getY(k), z = p.getZ(k); const n = fbm(x * 0.08, z * 0.08, w.def.seed + 9, 3);
      c.copy(cg).lerp(cg2, smooth(0.35, 0.7, n)); c.lerp(ce, smooth(0.75, 0.55, nr.getY(k)) * 0.8); c.lerp(cs, smooth(0.62, 0.42, y)); if (y < 0.1) c.copy(cs).multiplyScalar(0.8);
      c.lerp(cr, smooth(2.6, 4.2, y)); c.toArray(col, k * 3); }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const gm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
    gm.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, this.shared);
      sh.vertexShader = 'varying vec3 vWP;\n' + sh.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWP = (modelMatrix * vec4(transformed,1.)).xyz;');
      sh.fragmentShader = 'varying vec3 vWP;\n' + SAMPLE + NOISE + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        float dm = maskAt(vWP.xz); float wet = smoothstep(0.0, 0.3, dm);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.55, 0.5, 0.45), wet * 0.85);
        diffuseColor.rgb *= 0.92 + 0.16 * vn(vWP.xz * 1.7);`); };
    this.ground = new THREE.Mesh(geo, gm); this.ground.receiveShadow = true; this.group.add(this.ground);
    // the snow: same grid, lifted by the mask, lumpy, with a crisp sparkling edge
    const sm = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.75, metalness: 0 });
    const cell = w.cell.toFixed(5), texel = (1 / N).toFixed(6);
    sm.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, this.shared);
      const H = `float snowH(vec2 xz){ float d = maskAt(xz); float lump = 0.8 + 0.4 * vn(xz * 0.9) + 0.12 * vn(xz * 3.1); return pow(d, 0.4) * ${SNOW_H.toFixed(2)} * lump; }
`;
      sh.vertexShader = 'varying float vD; varying vec3 vWP;\n' + SAMPLE + NOISE + H + sh.vertexShader
        .replace('#include <beginnormal_vertex>', `vec2 xz0 = position.xz; float e = ${cell};
          float hL = snowH(xz0 - vec2(e, 0.)), hR = snowH(xz0 + vec2(e, 0.)), hD = snowH(xz0 - vec2(0., e)), hU = snowH(xz0 + vec2(0., e));
          vec3 objectNormal = normalize(normal / max(normal.y, 0.2) + vec3(-(hR - hL) / (2. * e), 0., -(hU - hD) / (2. * e)));
          #ifdef USE_TANGENT
          vec3 objectTangent = vec3(1.,0.,0.);
          #endif`)
        .replace('#include <begin_vertex>', `vD = maskAt(position.xz); vec3 transformed = position + vec3(0., snowH(position.xz) - 0.03, 0.);`)
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWP = (modelMatrix * vec4(transformed,1.)).xyz;');
      sh.fragmentShader = 'varying float vD; varying vec3 vWP;\n' + SAMPLE + NOISE + sh.fragmentShader
        .replace('#include <color_fragment>', `#include <color_fragment>
          float dm = maskAt(vWP.xz); float edge = 0.06 + 0.1 * vn(vWP.xz * 4.0);
          if (dm < edge) discard;
          float slush = 1. - smoothstep(edge, edge + 0.35, dm);
          diffuseColor.rgb = mix(vec3(0.93, 0.955, 1.0), vec3(0.66, 0.77, 0.9), slush * 0.75);
          diffuseColor.rgb *= 0.9 + 0.12 * vn(vWP.xz * 0.35) + 0.06 * vn(vWP.xz * 2.3);`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          vec2 sp = floor(vWP.xz * 14.); float tw = h21(sp + floor(uTime * 1.5 + h21(sp) * 6.));
          totalEmissiveRadiance += vec3(0.9, 0.95, 1.0) * step(0.985, tw) * 0.9 * (1. - slush);
          totalEmissiveRadiance += vec3(0.02, 0.04, 0.08);`); };
    this.snow = new THREE.Mesh(grid(w), sm); this.snow.receiveShadow = true; this.snow.castShadow = false; this.group.add(this.snow);
    // the sea: frozen white at first, opening to blue as the island thaws
    this.waterMat = new THREE.MeshStandardMaterial({ color: 0xdbe8f2, roughness: 0.25, metalness: 0.05, transparent: true, opacity: 0.92 });
    this.water = new THREE.Mesh(new THREE.PlaneGeometry(w.S * 6, w.S * 6), this.waterMat); this.water.rotation.x = -Math.PI / 2; this.water.position.y = 0.05; this.water.receiveShadow = true; this.group.add(this.water);
    this.addPlants();
  }
  private plantMat(color: boolean, sway: number, popFrom = 0.45) { const m = new THREE.MeshStandardMaterial({ roughness: 0.85, flatShading: true, color: 0xffffff });
    m.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, this.shared);
      sh.vertexShader = SAMPLE + sh.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position;
        vec2 ip = vec2(instanceMatrix[3].x, instanceMatrix[3].z); float d = maskAt(ip);
        float g = clamp(1. - d / ${popFrom.toFixed(2)}, 0., 1.); g = g * (1. + 0.45 * sin(g * 3.14159));
        transformed *= g; transformed.x += sin(uTime * 1.8 + ip.x * 0.7 + ip.y * 0.3) * ${sway.toFixed(2)} * position.y;`); };
    m.customProgramCacheKey = () => 'plant' + popFrom + ':' + sway; return m; }
  private addPlants() {
    const w = this.w, r = rng(w.def.seed * 3 + 5), pal = w.def.pal, flora = w.def.flora; const dummy = new THREE.Object3D(); const col = new THREE.Color();
    const spots = (count: number, minH = 0.4) => { const out: [number, number, number][] = []; for (let t = 0; out.length < count && t < count * 6; t++) { const x = (r() * 2 - 1) * w.R * 1.05, z = (r() * 2 - 1) * w.R * 1.05; if (w.depthAt(x, z) <= 0) continue; const y = w.heightAt(x, z); if (y < minH) continue; out.push([x, y, z]); } return out; };
    const area = w.landCount * w.cell * w.cell;
    // grass tufts
    const blade = new THREE.ConeGeometry(0.05, 0.42, 3); blade.translate(0, 0.21, 0); const tuft = mergeRot(blade, 4, 0.12);
    const gs = spots(Math.round(area * (flora === 'desert' ? 0.5 : 1.5))); const grass = new THREE.InstancedMesh(tuft, this.plantMat(true, 0.12), gs.length);
    gs.forEach(([x, y, z], k) => { dummy.position.set(x, y, z); dummy.rotation.set(0, r() * 6.28, 0); const s = 0.7 + r() * 0.8; dummy.scale.set(s, s * (0.8 + r() * 0.6), s); dummy.updateMatrix(); grass.setMatrixAt(k, dummy.matrix);
      col.set(pal.grass).lerp(new THREE.Color(pal.grass2), r()).multiplyScalar(0.85 + r() * 0.3); grass.setColorAt(k, col); });
    this.addInst(grass);
    // flowers
    const head = new THREE.IcosahedronGeometry(0.11, 0); head.translate(0, 0.32, 0); const stem = new THREE.CylinderGeometry(0.015, 0.015, 0.3, 3); stem.translate(0, 0.15, 0);
    const fl = mergeGeos([head, stem]); const fs = spots(Math.round(area * (flora === 'city' ? 0.2 : 0.45))); const flowers = new THREE.InstancedMesh(fl, this.plantMat(true, 0.15, 0.3), fs.length);
    fs.forEach(([x, y, z], k) => { dummy.position.set(x, y, z); dummy.rotation.set(0, r() * 6.28, 0); const s = 0.7 + r() * 0.7; dummy.scale.set(s, s, s); dummy.updateMatrix(); flowers.setMatrixAt(k, dummy.matrix); col.set(pal.flowers[Math.floor(r() * pal.flowers.length)]); flowers.setColorAt(k, col); });
    this.addInst(flowers);
    // trees that stand above the snow: their snow caps melt away
    const ts = spots(w.def.trees * 2, 0.6).filter(([x, , z]) => Math.hypot(x - w.hearth.x, z - w.hearth.z) > 5 && !w.objs.some((o) => Math.hypot(o.x - x, o.z - z) < o.type.size + 1.4)).slice(0, w.def.trees);
    const tree = treeGeo(flora, pal); const tm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, flatShading: true }); const trees = new THREE.InstancedMesh(tree.body, tm, ts.length); trees.castShadow = true;
    const capMat = this.plantMat(false, 0, 1.0); capMat.color.set(0xeef4ff); capMat.flatShading = false; capMat.onBeforeCompile = ((orig) => (sh: any, r2: any) => { orig(sh, r2); sh.vertexShader = sh.vertexShader.replace('float g = clamp(1. - d / 1.00, 0., 1.); g = g * (1. + 0.45 * sin(g * 3.14159));', 'float g = smoothstep(0.05, 0.6, d);'); })(capMat.onBeforeCompile); capMat.customProgramCacheKey = () => 'cap';
    const caps = new THREE.InstancedMesh(tree.cap, capMat, ts.length);
    ts.forEach(([x, y, z], k) => { dummy.position.set(x, y - 0.05, z); dummy.rotation.set(0, r() * 6.28, 0); const s = 0.8 + r() * 0.6; dummy.scale.set(s, s, s); dummy.updateMatrix(); trees.setMatrixAt(k, dummy.matrix); caps.setMatrixAt(k, dummy.matrix); caps.setColorAt(k, col.set(0xffffff)); });
    this.group.add(trees); this.addInst(caps);
  }
  private addInst(m: THREE.InstancedMesh) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; m.frustumCulled = false; this.plants.push(m); this.group.add(m); }
  update(t: number, thaw: number) { this.shared.uTime.value = t; if (this.w.dirty) { this.tex.needsUpdate = true; this.w.dirty = false; }
    this.waterMat.color.set(0xdbe8f2).lerp(new THREE.Color(this.w.def.pal.water), smooth(0.1, 0.9, thaw)); this.waterMat.roughness = 0.5 - thaw * 0.4; }
  dispose() { this.group.traverse((o: any) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); this.tex.dispose(); }
}
// ---- small geometry helpers
function mergeGeos(gs: THREE.BufferGeometry[]) { const pos: number[] = [], nor: number[] = [], col: number[] = []; for (const g0 of gs) { const g = g0.index ? g0.toNonIndexed() : g0; const p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color;
    for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); if (c) col.push(c.getX(i), c.getY(i), c.getZ(i)); else col.push(1, 1, 1); } }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); o.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return o; }
function mergeRot(g: THREE.BufferGeometry, n: number, spread: number) { const gs: THREE.BufferGeometry[] = []; for (let i = 0; i < n; i++) { const c = g.clone(); c.rotateZ((i - n / 2) * 0.25); c.rotateY(i * 2.4); c.translate(Math.cos(i * 2.4) * spread, 0, Math.sin(i * 2.4) * spread); gs.push(c); } return mergeGeos(gs); }
function tint(g: THREE.BufferGeometry, color: number) { const c = new THREE.Color(color); const n = g.attributes.position.count; const a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; }
function treeGeo(flora: string, pal: { grass: number; flowers: number[] }) {
  const trunk = tint(new THREE.CylinderGeometry(0.16, 0.24, 1.2, 6).translate(0, 0.6, 0), 0x5a3a26);
  if (flora === 'pine' || flora === 'alpine') { const a = tint(new THREE.ConeGeometry(1.2, 1.6, 7).translate(0, 1.6, 0), 0x2f6e3e), b = tint(new THREE.ConeGeometry(0.9, 1.4, 7).translate(0, 2.4, 0), 0x2f6e3e), c = tint(new THREE.ConeGeometry(0.6, 1.2, 7).translate(0, 3.1, 0), 0x2f6e3e);
    const cap = mergeGeos([new THREE.ConeGeometry(0.66, 0.65, 7).translate(0, 3.45, 0), new THREE.ConeGeometry(1.0, 0.4, 7).translate(0, 2.7, 0), new THREE.ConeGeometry(1.3, 0.35, 7).translate(0, 1.9, 0)]); return { body: mergeGeos([trunk, a, b, c]), cap }; }
  if (flora === 'desert' || flora === 'volcanic' || flora === 'coast') { const parts = [tint(new THREE.CylinderGeometry(0.12, 0.2, 3, 6).translate(0, 1.5, 0), 0x8a6a44)]; for (let i = 0; i < 6; i++) { const f = tint(new THREE.BoxGeometry(0.3, 0.05, 1.5).translate(0, 0, 0.7), 0x3f9a3a); f.rotateX(0.35); f.rotateY(i / 6 * Math.PI * 2); f.translate(0, 3.0, 0); parts.push(f); }
    return { body: mergeGeos(parts), cap: new THREE.IcosahedronGeometry(0.75, 0).scale(1.2, 0.35, 1.2).translate(0, 3.15, 0) }; }
  const leaf = flora === 'cherry' ? pal.flowers[0] : 0x4a8f3e; const f1 = tint(new THREE.IcosahedronGeometry(1.1, 1).translate(0, 2.0, 0), leaf), f2 = tint(new THREE.IcosahedronGeometry(0.75, 1).translate(0.5, 2.5, 0.2), leaf);
  return { body: mergeGeos([trunk, f1, f2]), cap: new THREE.IcosahedronGeometry(0.85, 1).scale(1.0, 0.45, 1.0).translate(0, 2.8, 0) };
}
