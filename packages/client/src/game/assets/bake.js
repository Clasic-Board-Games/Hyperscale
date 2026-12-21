// Turns a detailed asset (hundreds of small meshes) into a handful of merged meshes so the game can afford it.
// Plain painted materials collapse into shared vertex-coloured ones; textured or see-through materials keep their own mesh.
// Sub-trees marked userData.isRotor (fan rotors) or matched by o.keep stay live so they can still move.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const shared = new Map();
function keyOf(m) {
  if (m.map || m.alphaMap || m.normalMap || m.emissiveMap || m.transparent || m.side !== THREE.FrontSide || m.vertexColors || (m.emissive && m.emissive.getHex())) return null;
  if (m.isMeshBasicMaterial) return 'B' + (m.toneMapped ? 1 : 0);
  if (m.isMeshStandardMaterial) return 'S' + Math.round(m.metalness * 2) + '_' + Math.round(m.roughness * 3);
  return null;
}
function sharedMat(k) {
  if (shared.has(k)) return shared.get(k);
  let m;
  if (k[0] === 'B') { m = new THREE.MeshBasicMaterial({ vertexColors: true }); m.toneMapped = k[1] === '1'; }
  else { const [a, b] = k.slice(1).split('_'); m = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: a / 2, roughness: Math.max(0.2, b / 3) }); }
  shared.set(k, m); return m;
}
const white = new THREE.Color(1, 1, 1);
function prep(geo, mx, color) {
  let g = geo.clone(); if (!g.index) { const n = g.attributes.position.count, idx = n > 65535 ? new Uint32Array(n) : new Uint16Array(n); for (let i = 0; i < n; i++) idx[i] = i; g.setIndex(new THREE.BufferAttribute(idx, 1)); }
  g.applyMatrix4(mx);
  if (mx.determinant() < 0) { const a = g.index.array; for (let i = 0; i < a.length; i += 3) { const t = a[i]; a[i] = a[i + 2]; a[i + 2] = t; } }
  const n = g.attributes.position.count;
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  Object.keys(g.attributes).forEach(k => { if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); });
  ['position', 'normal', 'uv'].forEach(k => { const a = g.attributes[k]; if (a.isInterleavedBufferAttribute || !(a.array instanceof Float32Array)) { const f = new Float32Array(a.count * a.itemSize); for (let i = 0; i < a.count; i++) for (let j = 0; j < a.itemSize; j++) f[i * a.itemSize + j] = a.getComponent(i, j); g.setAttribute(k, new THREE.BufferAttribute(f, a.itemSize)); } });
  if (color) { const c = new Float32Array(n * 3); for (let i = 0; i < n; i++) { c[i * 3] = color.r; c[i * 3 + 1] = color.g; c[i * 3 + 2] = color.b; } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); }
  g.morphAttributes = {}; g.groups = [];
  return g;
}
/** root: a THREE.Group as an asset builder returns it. Returns a new group in the same local space. */
export function bake(root, o = {}) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), buckets = new Map(), out = new THREE.Group(), live = [];
  const rel = new THREE.Matrix4(), tmp = new THREE.Matrix4(), col = new THREE.Color();
  const push = (key, mat, geo) => { let b = buckets.get(key); if (!b) buckets.set(key, b = { mat, geos: [] }); b.geos.push(geo); };
  const walk = (obj) => {
    if (!obj.visible) return;
    if (obj !== root && (obj.userData.isRotor || (o.keep && o.keep(obj)))) { live.push(obj); return; }
    if (obj.isSprite) { if (o.sprites) live.push(obj); return; }
    if (obj.isMesh && obj.geometry && obj.material && !Array.isArray(obj.material)) {
      const m = obj.material, k = keyOf(m); rel.multiplyMatrices(inv, obj.matrixWorld);
      // tiny printed stickers are unreadable from where a rack is normally seen, and each one costs a draw
      if (o.dropStickers && m.map && !m.transparent && !obj.isInstancedMesh) { if (!obj.geometry.boundingSphere) obj.geometry.computeBoundingSphere(); if (obj.geometry.boundingSphere.radius * rel.getMaxScaleOnAxis() < o.dropStickers) { obj.children.forEach(walk); return; } }
      if (obj.isInstancedMesh) { for (let i = 0; i < obj.count; i++) { obj.getMatrixAt(i, tmp); tmp.premultiply(rel); col.copy(m.color || white); if (obj.instanceColor) { const c = new THREE.Color().fromBufferAttribute(obj.instanceColor, i); col.multiply(c); }
          if (k) push(k, sharedMat(k), prep(obj.geometry, tmp, col)); else push(m.uuid, m, prep(obj.geometry, tmp, null)); } }
      else if (k) push(k, sharedMat(k), prep(obj.geometry, rel, m.color || white)); else push(m.uuid, m, prep(obj.geometry, rel, null));
    }
    obj.children.forEach(walk);
  };
  walk(root);
  buckets.forEach(b => { const g = b.geos.length > 1 ? mergeGeometries(b.geos, false) : b.geos[0]; if (!g) return; b.geos.forEach(x => x !== g && x.dispose()); const mesh = new THREE.Mesh(g, b.mat); mesh.castShadow = o.shadow !== false; mesh.receiveShadow = true; mesh.userData.skip = true; mesh.userData.baked = true; out.add(mesh); });
  live.forEach(obj => { const m = new THREE.Matrix4().multiplyMatrices(inv, obj.matrixWorld); obj.removeFromParent(); m.decompose(obj.position, obj.quaternion, obj.scale); out.add(obj); });
  out.userData = Object.assign({}, root.userData, { live });
  return out;
}
/** Bake once per key and hand out cheap copies that share geometry and materials. */
const cache = new Map();
export function baked(key, make, o) {
  let t = cache.get(key); if (!t) { t = bake(make(), o); cache.set(key, t); }
  const c = t.clone(true); c.userData = Object.assign({}, t.userData); c.userData.live = []; c.traverse(x => { if (x.userData.isRotor) c.userData.live.push(x); });
  return c;
}
export const template = key => cache.get(key);
