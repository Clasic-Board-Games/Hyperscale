// Shared building blocks for the Hyperscale asset set: materials, textures and small geometry helpers.
// Everything is in metres. Assets are plain THREE.Group objects so they can be dropped into the game scene.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
export { THREE };

export const U = 0.04445;            // one rack unit
export const RACK = { W: 0.6, D: 1.07, H: 2.0, RAIL: 0.4826, BODY: 0.44, U0: 0.105, UN: 42 };

export function rng(seed) { let s = seed >>> 0 || 1; return () => { s = Math.imul(s ^ (s >>> 15), 0x2c1b3c6d); s = Math.imul(s ^ (s >>> 12), 0x297a2d39); s ^= s >>> 15; return (s >>> 0) / 4294967296; }; }

export function canvasTex(w, h, draw, o = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = o.data ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.anisotropy = 8;
  if (o.repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(o.repeat[0], o.repeat[1]); }
  t.userData.canvas = c; t.userData.ctx = g; return t;
}
export const FONT = '"Inter", "Segoe UI", Arial, sans-serif';

// ---------- textures ----------
const noiseTex = (size, lo, hi, seed, streak) => canvasTex(size, size, (g, w, h) => {
  const r = rng(seed), img = g.createImageData(w, h);
  for (let y = 0; y < h; y++) { let run = 0, v = 0; for (let x = 0; x < w; x++) { if (!streak || run-- <= 0) { v = lo + (hi - lo) * r(); run = streak ? 4 + r() * 40 : 0; } const k = (y * w + x) * 4, n = v + (streak ? (r() - .5) * 6 : 0); img.data[k] = img.data[k + 1] = img.data[k + 2] = Math.min(255, n); img.data[k + 3] = 255; } }
  g.putImageData(img, 0, 0);
}, { data: true, repeat: streak ? [4, 6] : [3, 3] });
export const T = {
  rough: noiseTex(128, 205, 255, 7),            // fine grain for powder coat and paint
  brushed: noiseTex(256, 205, 240, 11, true),   // horizontal streaks for brushed and galvanised metal
};
// perforated sheet: hex pattern of round holes, used as an alpha map so you can see through it
function perfBase(hole) { return canvasTex(64, 112, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = '#000'; [[32, 28], [0, 84], [64, 84], [0, -28], [64, -28], [32, 140]].forEach(([x, y]) => { g.beginPath(); g.arc(x, y, hole, 0, 7); g.fill(); }); }, { data: true, repeat: [1, 1] }); }
const perfSrc = { round: perfBase(23), fine: perfBase(17) };
// honeycomb vent: hexagonal holes with thin walls
perfSrc.hex = canvasTex(64, 112, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = '#000'; const hex = (cx, cy) => { g.beginPath(); for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3; g[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * 31, cy + Math.sin(a) * 31); } g.fill(); }; [[32, 28], [0, 84], [64, 84], [0, -28], [64, -28], [32, 140]].forEach(p => hex(...p)); }, { data: true, repeat: [1, 1] });
// slots: long horizontal louvre slots
perfSrc.slot = canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = '#000'; g.fillRect(6, 10, 52, 16); g.fillRect(6, 42, 52, 16); }, { data: true, repeat: [1, 1] });
const perfCache = {};
/** A see-through perforated sheet. w,h = panel size in metres, pitch = hole spacing in metres. */
export function perfMat(color, w, h, pitch = 0.006, kind = 'round', extra = {}) {
  const key = [color, w.toFixed(3), h.toFixed(3), pitch, kind, extra.metalness].join();
  if (perfCache[key]) return perfCache[key];
  const t = perfSrc[kind].clone(); t.needsUpdate = true; t.repeat.set(w / pitch, kind === 'slot' ? h / pitch : h / (pitch * 1.75));
  return (perfCache[key] = new THREE.MeshStandardMaterial({ color, alphaMap: t, transparent: true, alphaTest: 0.06, side: THREE.DoubleSide, metalness: 0.7, roughness: 0.5, ...extra }));
}

// ---------- materials ----------
const std = o => new THREE.MeshStandardMaterial(o);
export const M = {
  steel: std({ color: '#c3c8ce', metalness: 1, roughness: 0.42, roughnessMap: T.brushed }),        // galvanised / zinc plated
  alu: std({ color: '#d5d9de', metalness: 1, roughness: 0.3, roughnessMap: T.brushed }),
  stainless: std({ color: '#dfe3e6', metalness: 1, roughness: 0.18 }),
  chrome: std({ color: '#f2f4f6', metalness: 1, roughness: 0.06 }),
  sheet: std({ color: '#565b62', metalness: 0.9, roughness: 0.48, roughnessMap: T.brushed }),      // server chassis
  sheetDark: std({ color: '#2b2e33', metalness: 0.85, roughness: 0.5, roughnessMap: T.brushed }),
  black: std({ color: '#24272b', metalness: 0.35, roughness: 0.62, roughnessMap: T.rough }),       // powder-coated rack steel
  blackGloss: std({ color: '#0c0d0f', metalness: 0.2, roughness: 0.22 }),
  plastic: std({ color: '#1a1b1e', metalness: 0, roughness: 0.55 }),
  plasticGrey: std({ color: '#7d838a', metalness: 0, roughness: 0.6 }),
  rubber: std({ color: '#0b0b0c', metalness: 0, roughness: 0.95 }),
  hole: new THREE.MeshBasicMaterial({ color: '#050506' }),
  white: std({ color: '#e6e9ec', metalness: 0.15, roughness: 0.5, roughnessMap: T.rough }),        // painted cabinets
  grey: std({ color: '#9ba1a8', metalness: 0.2, roughness: 0.55, roughnessMap: T.rough }),
  greyDark: std({ color: '#4b5057', metalness: 0.3, roughness: 0.6, roughnessMap: T.rough }),
  gold: std({ color: '#e0b24a', metalness: 1, roughness: 0.3 }),
  copper: std({ color: '#c97a4a', metalness: 1, roughness: 0.3 }),
  pcb: std({ color: '#12442a', metalness: 0.1, roughness: 0.5 }),
  pcbBlack: std({ color: '#111417', metalness: 0.1, roughness: 0.5 }),
  red: std({ color: '#c62828', metalness: 0.2, roughness: 0.45 }),
  blue: std({ color: '#1e63d0', metalness: 0.2, roughness: 0.45 }),
  yellow: std({ color: '#f0b400', metalness: 0.15, roughness: 0.5 }),
  orange: std({ color: '#f26a1b', metalness: 0.15, roughness: 0.5 }),
  green: std({ color: '#3d9b47', metalness: 0.15, roughness: 0.5 }),
  teal: std({ color: '#16a39a', metalness: 0.1, roughness: 0.5 }),
  cyan: std({ color: '#2ee6ff', metalness: 0.2, roughness: 0.4, emissive: '#0a4a55' }),
  wood: std({ color: '#b08d5c', metalness: 0, roughness: 0.9, roughnessMap: T.rough }),
  card: std({ color: '#b58b5a', metalness: 0, roughness: 0.85 }),
  concrete: std({ color: '#8d9095', metalness: 0, roughness: 0.95, roughnessMap: T.rough }),
  glass: new THREE.MeshPhysicalMaterial({ color: '#cfe6f2', metalness: 0, roughness: 0.04, transparent: true, opacity: 0.22, envMapIntensity: 1.6, side: THREE.DoubleSide, depthWrite: false }),
  glassDark: new THREE.MeshPhysicalMaterial({ color: '#0c1622', metalness: 0.4, roughness: 0.06, transparent: true, opacity: 0.82, envMapIntensity: 1.8 }),
  wrap: new THREE.MeshPhysicalMaterial({ color: '#e8f2f6', metalness: 0, roughness: 0.12, transparent: true, opacity: 0.38, envMapIntensity: 2, depthWrite: false }),
  fluid: new THREE.MeshPhysicalMaterial({ color: '#69c6ee', metalness: 0, roughness: 0.03, transparent: true, opacity: 0.45, envMapIntensity: 2, depthWrite: false }),
};
const colCache = {};
export function paint(color, o = {}) { const k = color + JSON.stringify(o); return colCache[k] || (colCache[k] = std({ color, metalness: 0.15, roughness: 0.55, ...o })); }
const ledCache = {};
export function led(color) { if (!ledCache[color]) { ledCache[color] = new THREE.MeshBasicMaterial({ color }); ledCache[color].toneMapped = false; } return ledCache[color]; }
export const LED = { green: '#35ff7a', amber: '#ffb020', red: '#ff3344', blue: '#3da0ff', cyan: '#5fe9ff', off: '#262a2e', white: '#f4f8ff' };

// ---------- geometry helpers ----------
const unitBox = new THREE.BoxGeometry(1, 1, 1);
function put(m, x, y, z, parent) { m.position.set(x || 0, y || 0, z || 0); m.castShadow = true; m.receiveShadow = true; if (parent) parent.add(m); return m; }
export function box(w, h, d, mat, x, y, z, parent) { const m = new THREE.Mesh(unitBox, mat); m.scale.set(w, h, d); return put(m, x, y, z, parent); }
const rbCache = {};
export function rbox(w, h, d, r, mat, x, y, z, parent) { const k = [w, h, d, r].map(n => n.toFixed(4)).join(); const g = rbCache[k] || (rbCache[k] = new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2, h / 2, d / 2))); return put(new THREE.Mesh(g, mat), x, y, z, parent); }
const cylCache = {};
export function cyl(r1, r2, len, mat, x, y, z, parent, axis = 'y', seg = 20, open = false) {
  const k = [r1, r2, len, seg, open].join(); const g = cylCache[k] || (cylCache[k] = new THREE.CylinderGeometry(r1, r2, len, seg, 1, open));
  const m = new THREE.Mesh(g, mat); if (axis === 'x') m.rotation.z = Math.PI / 2; if (axis === 'z') m.rotation.x = Math.PI / 2; return put(m, x, y, z, parent);
}
export function sphere(r, mat, x, y, z, parent, sx = 1, sy = 1, sz = 1, seg = 20) { const m = new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.round(seg * 0.7)), mat); m.scale.set(sx, sy, sz); return put(m, x, y, z, parent); }
export function plane(w, h, mat, x, y, z, parent, face = 'z') { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); if (face === 'y') m.rotation.x = -Math.PI / 2; if (face === '-z') m.rotation.y = Math.PI; if (face === 'x') m.rotation.y = Math.PI / 2; if (face === '-x') m.rotation.y = -Math.PI / 2; put(m, x, y, z, parent); m.castShadow = false; return m; }
export function torus(R, r, mat, x, y, z, parent, axis = 'z', arc = Math.PI * 2, seg = 28) { const m = new THREE.Mesh(new THREE.TorusGeometry(R, r, 8, seg, arc), mat); if (axis === 'y') m.rotation.x = Math.PI / 2; if (axis === 'x') m.rotation.y = Math.PI / 2; return put(m, x, y, z, parent); }
const V = (a) => a.isVector3 ? a : new THREE.Vector3(a[0], a[1], a[2]);
/** A cable: smooth curve through the points. */
export function tube(pts, r, mat, parent, seg, radial = 7) { const c = new THREE.CatmullRomCurve3(pts.map(V), false, 'centripetal'); const m = new THREE.Mesh(new THREE.TubeGeometry(c, seg || pts.length * 10, r, radial, false), mat); return put(m, 0, 0, 0, parent); }
/** A rigid pipe: straight runs with tight round elbows. */
export function pipe(pts, r, mat, parent, bend) {
  const P = pts.map(V), path = new THREE.CurvePath(), rad = bend || r * 2.2; let cur = P[0].clone();
  for (let i = 1; i < P.length; i++) { const p = P[i], n = P[i + 1]; if (!n) { path.add(new THREE.LineCurve3(cur, p)); break; }
    const a = p.clone().sub(cur), b = n.clone().sub(p), k = Math.min(rad, a.length() / 2, b.length() / 2); const i0 = p.clone().sub(a.normalize().multiplyScalar(k)), o0 = p.clone().add(b.normalize().multiplyScalar(k));
    if (cur.distanceTo(i0) > 1e-4) path.add(new THREE.LineCurve3(cur, i0)); path.add(new THREE.QuadraticBezierCurve3(i0, p.clone(), o0)); cur = o0; }
  const m = new THREE.Mesh(new THREE.TubeGeometry(path, P.length * 14, r, 12, false), mat); return put(m, 0, 0, 0, parent);
}
/** Many copies of one shape in a single draw call. items: [x,y,z, sx,sy,sz, rx,ry,rz, color?] */
export function inst(geo, mat, items, parent) {
  const m = new THREE.InstancedMesh(geo, mat, items.length), o = new THREE.Object3D(), c = new THREE.Color();
  items.forEach((it, i) => { o.position.set(it[0], it[1], it[2]); o.scale.set(it[3] ?? 1, it[4] ?? 1, it[5] ?? 1); o.rotation.set(it[6] || 0, it[7] || 0, it[8] || 0); o.updateMatrix(); m.setMatrixAt(i, o.matrix); if (it[9]) m.setColorAt(i, c.set(it[9])); });
  m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; m.castShadow = m.receiveShadow = true; if (parent) parent.add(m); return m;
}
export const G = { box: unitBox, cyl: new THREE.CylinderGeometry(1, 1, 1, 14), cyl6: new THREE.CylinderGeometry(1, 1, 1, 6), sph: new THREE.SphereGeometry(1, 10, 8) };
/** Lit LEDs in one draw call, each with its own colour. items: [x,y,z,w,h,d,color] */
const ledWhite = new THREE.MeshBasicMaterial({ color: '#ffffff' }); ledWhite.toneMapped = false;
export function leds(items, parent) { const m = inst(unitBox, ledWhite, items.map(i => [i[0], i[1], i[2], i[3], i[4], i[5], 0, 0, 0, i[6]]), parent); m.castShadow = false; m.userData.leds = items.map(i => i[6]); return m; }

// soft glow sprite for status lights
const glowTex = canvasTex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.25, 'rgba(255,255,255,.45)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
export function glow(color, size, x, y, z, parent) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.8 })); s.scale.set(size, size, 1); s.position.set(x, y, z); s.userData.glow = true; parent && parent.add(s); return s; }

/** Printed label / sticker / silk-screen text on a flat plane. */
export function label(text, w, h, o = {}) {
  const px = o.px || 256, ph = Math.max(8, Math.round(px * h / w));
  const t = canvasTex(px, ph, (g) => { if (o.bg) { g.fillStyle = o.bg; g.fillRect(0, 0, px, ph); } if (o.border) { g.strokeStyle = o.border; g.lineWidth = ph * 0.08; g.strokeRect(1, 1, px - 2, ph - 2); }
    g.fillStyle = o.color || '#e8ecef'; g.font = `${o.weight || 700} ${Math.round(ph * (o.size || 0.62))}px ${o.font || FONT}`; g.textAlign = o.align || 'center'; g.textBaseline = 'middle';
    String(text).split('\n').forEach((ln, i, a) => g.fillText(ln, o.align === 'left' ? ph * 0.2 : px / 2, ph * (i + 0.5) / a.length + ph * 0.03)); });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, transparent: !o.bg, roughness: 0.6, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2 }));
  m.receiveShadow = true; return m;
}
export function at(m, x, y, z, parent, ry = 0, rx = 0) { m.position.set(x, y, z); m.rotation.y = ry; m.rotation.x = rx; parent && parent.add(m); return m; }
/** A lit display. draw(g,w,h) paints it. */
export function screen(w, h, draw, px = 256) { const t = canvasTex(px, Math.round(px * h / w), draw); const mat = new THREE.MeshBasicMaterial({ map: t }); mat.toneMapped = false; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.userData.screen = t; return m; }
/** Yellow warning triangle sticker. */
export function hazard(size, kind = 'bolt') { const t = canvasTex(96, 96, (g) => { g.fillStyle = '#f5c400'; g.strokeStyle = '#111'; g.lineWidth = 6; g.lineJoin = 'round'; g.beginPath(); g.moveTo(48, 8); g.lineTo(90, 84); g.lineTo(6, 84); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#111';
  if (kind === 'bolt') { g.beginPath(); g.moveTo(52, 28); g.lineTo(36, 56); g.lineTo(47, 56); g.lineTo(42, 78); g.lineTo(60, 48); g.lineTo(49, 48); g.closePath(); g.fill(); } else { g.font = '900 52px Arial'; g.textAlign = 'center'; g.fillText('!', 48, 76); } });
  return new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 })); }
/** Black and yellow hazard stripe material. */
export const stripe = std({ map: canvasTex(64, 64, (g) => { g.fillStyle = '#f0b400'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#15171a'; for (let i = -64; i < 128; i += 32) { g.beginPath(); g.moveTo(i, 64); g.lineTo(i + 16, 64); g.lineTo(i + 80, 0); g.lineTo(i + 64, 0); g.fill(); } }, { repeat: [4, 1] }), roughness: 0.6 });
/** Louvre slats across an opening (generator and cabinet air intakes). */
export function louvres(w, h, n, mat, x, y, z, parent, tilt = 0.6, depth = 0.03) { const items = []; for (let i = 0; i < n; i++) items.push([x, y - h / 2 + (i + 0.5) * h / n, z, w, 0.003, depth, tilt, 0, 0]); return inst(unitBox, mat, items, parent); }
// ---------- fans ----------
// Built once at radius 1 and scaled: swept, twisted blades; a hub with a label; a housing; motor struts; a wire guard.
const fanCache = {};
function bladesGeo(n) {
  if (fanCache['b' + n]) return fanCache['b' + n];
  const pos = [], idx = [], NU = 10, NV = 6;
  for (let b = 0; b < n; b++) { const A = b / n * Math.PI * 2, base = pos.length / 3;
    for (let iu = 0; iu <= NU; iu++) { const u = iu / NU, r = 0.3 + u * 0.67, tip = u > 0.78 ? Math.sqrt(Math.max(0.05, 1 - Math.pow((u - 0.78) / 0.22, 2) * 0.8)) : 1, half = (Math.PI / n) * 0.8 * (0.78 + 0.3 * Math.sin(Math.PI * Math.min(1, u * 1.15))) * tip, pitch = 0.78 - 0.42 * u, cen = A + 0.6 * u * u + 0.1 * u;
      for (let iv = 0; iv <= NV; iv++) { const v = iv / NV, a = cen + (v - 0.5) * 2 * half, chord = r * 2 * half, z = -(v - 0.5) * Math.min(0.26, chord * Math.tan(pitch)) + 0.035 * Math.sin(Math.PI * v) - 0.11; pos.push(Math.cos(a) * r, Math.sin(a) * r, z); } }
    for (let iu = 0; iu < NU; iu++) for (let iv = 0; iv < NV; iv++) { const p = base + iu * (NV + 1) + iv; idx.push(p, p + NV + 1, p + 1, p + 1, p + NV + 1, p + NV + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return (fanCache['b' + n] = g);
}
function housingGeo(kind, D) {
  const k = kind + D.toFixed(2); if (fanCache[k]) return fanCache[k]; let g;
  if (kind === 'square') { const S = 1.1, c = 0.16, sh = new THREE.Shape(); sh.moveTo(-S + c, -S); sh.lineTo(S - c, -S); sh.quadraticCurveTo(S, -S, S, -S + c); sh.lineTo(S, S - c); sh.quadraticCurveTo(S, S, S - c, S); sh.lineTo(-S + c, S); sh.quadraticCurveTo(-S, S, -S, S - c); sh.lineTo(-S, -S + c); sh.quadraticCurveTo(-S, -S, -S + c, -S);
    const hole = new THREE.Path(); hole.absarc(0, 0, 1.03, 0, Math.PI * 2, true); sh.holes.push(hole); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => { const h = new THREE.Path(); h.absarc(a * (S - 0.14), b * (S - 0.14), 0.05, 0, Math.PI * 2, true); sh.holes.push(h); });
    g = new THREE.ExtrudeGeometry(sh, { depth: D, bevelEnabled: false, curveSegments: 40 }); g.translate(0, 0, -D); }
  else { const pr = [[1.03, -D], [1.03, -0.06], [1.05, -0.01], [1.1, 0.025], [1.16, 0.03], [1.2, 0.0], [1.2, -0.05], [1.13, -0.07], [1.1, -D]].map(([r, z]) => new THREE.Vector2(r, z)); g = new THREE.LatheGeometry(pr, 48); g.rotateX(Math.PI / 2); }
  return (fanCache[k] = g);
}
function guardGeo() {
  if (fanCache.guard) return fanCache.guard; const parts = [], dome = r => 0.1 + 0.11 * (1 - r * r), wire = 0.013;
  [1.08, 0.9, 0.72, 0.54, 0.36].forEach(r => { const t = new THREE.TorusGeometry(r, wire, 6, 56); t.translate(0, 0, dome(r)); parts.push(t); });
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + 0.2, pts = [0.2, 0.5, 0.8, 1.08, 1.16].map((r, k) => new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, k === 4 ? 0.02 : dome(r) + wire)); parts.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, wire * 1.15, 5, false)); }
  const badge = new THREE.CylinderGeometry(0.21, 0.21, 0.02, 24); badge.rotateX(Math.PI / 2); badge.translate(0, 0, dome(0.2) + 0.012); parts.push(badge);
  return (fanCache.guard = mergeGeometries(parts.map(p => p.index ? p.toNonIndexed() : p)));
}
function strutGeo(D) { const k = 's' + D.toFixed(2); if (fanCache[k]) return fanCache[k]; const parts = []; for (let i = 0; i < 4; i++) { const b = new THREE.BoxGeometry(0.76, 0.07, 0.035); b.translate(0.68, 0, 0); b.rotateZ(i * Math.PI / 2 + 0.5); b.translate(0, 0, -D + 0.03); parts.push(b); } const m = new THREE.CylinderGeometry(0.33, 0.33, Math.max(0.06, D - 0.3), 24); m.rotateX(Math.PI / 2); m.translate(0, 0, -D + Math.max(0.06, D - 0.3) / 2); parts.push(m); return (fanCache[k] = mergeGeometries(parts.map(p => p.toNonIndexed()))); }
const fanMat = { blade: std({ color: '#474c54', roughness: 0.42, metalness: 0.05, side: THREE.DoubleSide }), bladeMetal: std({ color: '#c9ced4', roughness: 0.32, metalness: 0.95, side: THREE.DoubleSide }), frame: std({ color: '#17181b', roughness: 0.5, metalness: 0.05, side: THREE.DoubleSide }), hub: std({ color: '#1d1f23', roughness: 0.45 }),
  sticker: new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.5, map: canvasTex(128, 128, (g) => { g.fillStyle = '#c9ced4'; g.beginPath(); g.arc(64, 64, 64, 0, 7); g.fill(); g.fillStyle = '#20242a'; g.font = '700 17px Arial'; g.textAlign = 'center'; g.fillText('AXIAL DC', 64, 50); g.font = '600 12px Arial'; g.fillText('48V  1.2A', 64, 70); g.fillText('▲ AIRFLOW', 64, 90); g.strokeStyle = '#20242a'; g.lineWidth = 2; g.beginPath(); g.arc(64, 64, 58, 0, 7); g.stroke(); }) }) };
const hubGeo = (() => { const pr = [[0, 0.03], [0.2, 0.03], [0.27, 0.01], [0.3, -0.04], [0.3, -0.25], [0, -0.25]].map(([r, z]) => new THREE.Vector2(r, z)); const g = new THREE.LatheGeometry(pr, 32); g.rotateX(Math.PI / 2); return g; })();
/**
 * An axial fan. r = blade radius in metres. face = direction the front points.
 * o.frame 'ring' (flared round shroud, default) | 'square' (box fan housing) | 'none';  o.guard wire guard (default on);
 * o.depth housing depth in metres;  o.blades count;  o.metal aluminium blades;  o.guardMat / o.ringMat materials.
 * The returned group's userData.rotor spins about its own z axis.
 */
export function fan(r, parent, x, y, z, face = 'z', o = {}) {
  const g = new THREE.Group(); g.position.set(x, y, z); if (face === 'y') g.rotation.x = -Math.PI / 2; if (face === '-z') g.rotation.y = Math.PI; if (face === 'x') g.rotation.y = Math.PI / 2; if (face === '-x') g.rotation.y = -Math.PI / 2;
  const u = new THREE.Group(); u.scale.setScalar(r); g.add(u); const frame = o.ring === false ? 'none' : (o.frame || 'ring'), D = Math.max(0.3, Math.min(1.2, (o.depth || r * 0.5) / r)), n = o.blades || 7;
  const add = (geo, mat, p = u) => { const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true; p.add(m); return m; };
  const rotor = new THREE.Group(); rotor.position.z = -Math.max(0, D - 0.42) / 2; u.add(rotor); add(bladesGeo(n), o.metal ? fanMat.bladeMetal : fanMat.blade, rotor); add(hubGeo, o.metal ? (o.hubMat || M.greyDark) : fanMat.hub, rotor);
  const st = add(new THREE.CircleGeometry(0.19, 24), fanMat.sticker, rotor); st.position.z = 0.032; st.castShadow = false;
  if (frame !== 'none') { add(housingGeo(frame, D), o.ringMat || fanMat.frame); add(strutGeo(D), fanMat.frame); }
  if (o.guard !== false) add(guardGeo(), o.guardMat || M.chrome);
  rotor.userData.isRotor = true; g.userData.rotor = rotor; parent && parent.add(g); return g;
}
/** Bolt heads around a circle. */
export function boltRing(R, n, r, mat, x, y, z, parent, axis = 'y') { const items = []; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; items.push(axis === 'y' ? [x + Math.cos(a) * R, y, z + Math.sin(a) * R, r, r * 0.8, r] : [x + Math.cos(a) * R, y + Math.sin(a) * R, z, r, r * 0.8, r, Math.PI / 2, 0, 0]); } return inst(G.cyl6, mat, items, parent); }
export function count(obj) { let tris = 0, calls = 0; obj.traverse(o => { if (o.isMesh && o.geometry) { const g = o.geometry, n = (g.index ? g.index.count : g.attributes.position.count) / 3; tris += n * (o.isInstancedMesh ? o.count : 1); calls++; } }); return { tris: Math.round(tris), calls }; }
