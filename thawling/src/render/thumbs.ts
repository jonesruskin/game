// Picture cards: each model rendered once (three-quarter view, soft light) into an image for the results screen
// and the critter book. Uses the main renderer with an offscreen target; results are cached.
import * as THREE from 'three';
import { buildModel } from './models';
const SIZE = 128; const cache = new Map<string, string>();
let rt: THREE.WebGLRenderTarget | null = null; let scene: THREE.Scene | null = null; let cam: THREE.PerspectiveCamera | null = null;
export function thumb(r: THREE.WebGLRenderer, id: string, flowers: number[]): string {
  const key = id + flowers[0]; const hit = cache.get(key); if (hit) return hit;
  if (!rt) { rt = new THREE.WebGLRenderTarget(SIZE, SIZE, { samples: 4 }); rt.texture.colorSpace = THREE.SRGBColorSpace; scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(30, 1, 0.1, 200);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x8899aa, 2.2)); const d = new THREE.DirectionalLight(0xfff2dd, 2.2); d.position.set(3, 6, 5); scene.add(d); }
  const m = buildModel(id, flowers); m.rotation.y = -0.6; scene!.add(m);
  const box = new THREE.Box3().setFromObject(m), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3()); const rad = Math.max(size.x, size.y, size.z) * 0.62 + 0.05;
  const dist = rad / Math.sin(15 * Math.PI / 180); cam!.position.set(c.x, c.y + dist * 0.35, c.z + dist * 0.94); cam!.lookAt(c); cam!.near = dist * 0.1; cam!.far = dist * 3; cam!.updateProjectionMatrix();
  const prevT = r.getRenderTarget(), prevC = r.getClearColor(new THREE.Color()), prevA = r.getClearAlpha(); r.setRenderTarget(rt); r.setClearColor(0x000000, 0); r.clear(); r.render(scene!, cam!);
  const px = new Uint8Array(SIZE * SIZE * 4); r.readRenderTargetPixels(rt, 0, 0, SIZE, SIZE, px); r.setRenderTarget(prevT); r.setClearColor(prevC, prevA); scene!.remove(m);
  const cv = document.createElement('canvas'); cv.width = cv.height = SIZE; const ctx = cv.getContext('2d')!; const img = ctx.createImageData(SIZE, SIZE);
  for (let y = 0; y < SIZE; y++) img.data.set(px.subarray((SIZE - 1 - y) * SIZE * 4, (SIZE - y) * SIZE * 4), y * SIZE * 4); ctx.putImageData(img, 0, 0);
  const url = cv.toDataURL('image/png'); cache.set(key, url); return url;
}
