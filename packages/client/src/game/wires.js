// Network cables you run by hand: the hooks they hang on, the path each one takes, the cable end in your hand and the
// coloured balls that show whose traffic a cable carries. The rules engine owns the cables (r.wires); this file only draws them.
// Rack-local space: x to the right seen from the front, y up, the back of the rack at -z.
import * as THREE from 'three';
import { U, RACK, M, box, torus, label, at } from './assets/kit.js';
import { jack } from './assets/it.js';
import { ZREAR, uY } from './assets/rack.js';

const { W, H, RAIL } = RACK;
export const HOOKS = 7, HOLD_Y = 2.5;
const HX = 0.276, HZ = -0.575, SIDE = W / 2 - 0.074, V = (x, y, z) => new THREE.Vector3(x, y, z);
export const isHolder = h => h[0] === 'T';
/** Where a hook on the back of the rack sits. L and R are the left and right post (x < 0 and x > 0), 0 is the lowest. */
export const hookPos = h => V(h[0] === 'L' ? -HX : HX, 0.28 + +h.slice(1) * 0.27, HZ);
export const HOLDER = V(-0.21, HOLD_Y, -0.4);   // the ceiling holder over the back of a rack

export function hooksModel() { const g = new THREE.Group();
  ['L', 'R'].forEach(s => { for (let k = 0; k < HOOKS; k++) { const p = hookPos(s + k); torus(0.022, 0.0034, M.steel, p.x, p.y, p.z, g, 'y', Math.PI * 2, 16); box(0.011, 0.011, 0.034, M.black, p.x, p.y, p.z + 0.036, g); } });
  return g; }
export function holderModel(roomH) { const g = new THREE.Group(), p = HOLDER; torus(0.036, 0.0045, M.steel, p.x, p.y, p.z, g, 'x', Math.PI * 2, 20); box(0.01, roomH - p.y - 0.036, 0.01, M.black, p.x, (roomH + p.y + 0.036) / 2, p.z, g); return g; }

const PAIRS = 12, PH = 2 * U - 0.0015;
const panelPort = i => [-0.1815 + (i % PAIRS) * 0.033, i < PAIRS ? PH * 0.72 : PH * 0.28];
/** 2U patch panel: each port on the top row is joined to the port right under it. */
export function panelModel() { const g = new THREE.Group(); box(RAIL, PH, 0.003, M.black, 0, PH / 2, -0.0015, g); box(0.41, PH - 0.02, 0.05, M.plastic, 0, PH / 2, -0.028, g);
  for (let i = 0; i < PAIRS * 2; i++) { const [x, y] = panelPort(i); jack(g, x, y, 0.001, 0.0165, 0.0145, 1, M.plasticGrey); at(label((i % PAIRS + 1) + (i < PAIRS ? 'a' : 'b'), 0.014, 0.007, { color: '#e8ecef', px: 64, size: 0.95 }), x, y + (i < PAIRS ? 0.0125 : -0.0125), 0.0006, g); }
  return g; }
/** Panel ports in rack-local space (it faces the back). */
export const panelPorts = u => Array.from({ length: PAIRS * 2 }, (_, i) => { const [x, y] = panelPort(i); return V(-x, uY(u) + y, ZREAR - 0.004); });

const sagged = pts => { const out = [pts[0]]; for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i]; if (a.distanceTo(b) > 0.2) { const h = Math.hypot(b.x - a.x, b.z - a.z), s = Math.min(0.4, 0.05 * h * (1 + h * 0.6)); if (s > 0.004) { const m = a.clone().lerp(b, 0.5); m.y = Math.max(0.02, m.y - s); out.push(m); } } out.push(b); } return out; };

export function installWires(C) {
  const { HSx, scene, world } = C;
  const key = k => { const i = k.indexOf(':'), j = k.lastIndexOf(':'); return { t: k.slice(0, i), id: k.slice(i + 1, j), n: +k.slice(j + 1) }; };
  const cWires = r => r.wires.filter(w => w.b && w.b[0] === 'c');
  /** Where a cable to a core leaves through the roof; every one gets its own spot. */
  function roof(r, w) { const i = Math.max(0, w ? cWires(r).indexOf(w) : cWires(r).length); return V(-(0.2 + (i % 8) * 0.006), H + 0.02, -0.335 - Math.floor(i / 8) * 0.008); }
  /** Cables share a hook as a small bundle instead of all sitting on one line. */
  function lane(r, w, h) { const L = r.wires.filter(x => x.h && x.h.includes(h)); let i = L.indexOf(w); if (i < 0) i = L.length; const a = i * 2.4, q = Math.min(0.017, 0.0055 * Math.sqrt(i)); return V(Math.cos(a) * q, 0, Math.sin(a) * q); }
  const out = p => V(p.x, p.y, Math.min(p.z, ZREAR) - 0.042);

  /** Points along a cable inside the rack. from = the end that is plugged in; to = the other end key, 'loose' or 'hand'. */
  function points(r, w, from, to, hooks) {
    const top = from[0] === 'c', R = roof(r, w), P = top ? R : C.endPos(r, from); if (!P) return null;
    const pts = top ? [P] : [P.clone().setZ(P.z - 0.012), out(P)], hk = hooks.map(h => hookPos(h).add(lane(r, w, h))), up = to[0] === 'c';
    const over = x => V(x, H + 0.045, -0.565);
    if (hk.length) { if (top) pts.push(over(hk[0].x)); pts.push(...hk); if (up) pts.push(over(hk[hk.length - 1].x), R); }
    if (to === 'hand') return hk.length ? sagged(pts) : top ? pts : [pts[0], pts[1]];
    if (to === 'loose') { if (top && !hk.length) pts.push(over(P.x)); const l = pts[pts.length - 1]; pts.push(V(l.x + 0.004, l.y - 0.09, l.z - 0.02), V(l.x, l.y - 0.2, l.z - 0.015)); return sagged(pts); }
    if (hk.length) { if (!up) { const Q = C.endPos(r, to); if (!Q) return null; pts.push(out(Q), Q.clone().setZ(Q.z - 0.012)); } return sagged(pts); }
    if (up) { const tx = R.x; pts.push(V(P.x - 0.02, P.y + 0.016, ZREAR - 0.062), V(tx + 0.01, P.y + 0.03, ZREAR - 0.066)); if (H - P.y > 0.3) pts.push(V(tx, P.y + 0.09, ZREAR - 0.066)); pts.push(V(tx, H - 0.03, R.z - 0.005), R); return pts; }
    if (top) return points(r, w, to, from, hooks).reverse();
    // no hooks: the tidy way, along a lane inside the rack post
    const Q = C.endPos(r, to); if (!Q) return null; const n = key(to).n, d = Q.y >= P.y ? 1 : -1, bx = SIDE - (n % 9) * 0.0045, bz = ZREAR - 0.05 - (n % 4) * 0.004;
    if (Math.abs(Q.y - P.y) < 0.14) return [...pts, V((P.x + Q.x) / 2, Math.min(P.y, Q.y) - 0.03 - (n % 5) * 0.004, bz - 0.02), out(Q), Q.clone().setZ(Q.z - 0.012)];
    return [...pts, V(P.x + 0.02, P.y + d * 0.012, pts[1].z - 0.008), V(bx - 0.02, P.y + d * 0.03, bz), V(bx, P.y + d * 0.07, bz), V(bx, Q.y - d * 0.05, bz), V(bx - 0.03, Q.y - d * 0.014, ZREAR - 0.042), V(Q.x + 0.02, Q.y - d * 0.012, ZREAR - 0.038), V(Q.x, Q.y - d * 0.005, ZREAR - 0.04), Q.clone().setZ(Q.z - 0.012)];
  }
  /** The part of one cable that runs inside its rack, a to b. loose = where its hanging plug is, if it has one here. */
  function wirePath(r, w) {
    const hs = w.h || [], rk = hs.filter(h => !isHolder(h)), ceil = hs.some(isHolder); let pts, loose = null;
    if (w.a && w.b) pts = points(r, w, w.a, w.b, rk);
    else if (w.a && ceil) pts = points(r, w, w.a, 'c', rk);                       // it hangs from a ceiling holder, not in here
    else if (w.a) { pts = points(r, w, w.a, 'loose', rk); loose = pts && pts[pts.length - 1]; }
    else { pts = points(r, w, w.b, 'loose', rk.slice().reverse()); loose = pts && pts[pts.length - 1]; if (pts) pts = pts.slice().reverse(); }
    return pts && { pts, loose };
  }
  /** World position of a ceiling holder, T:zone:slot. */
  function holderPos(h) { const [, z, s] = h.split(':'), f = HSx.ROW_FACE[C.zoneOf(z).row], p = HOLDER; return V(C.slotX(+s, z) + (f === 1 ? p.x : -p.x), p.y, C.zZ(z) + (f === 1 ? p.z : -p.z)); }
  /** Hooks for the auto-route key: straight along the rack post nearest the port, carrying on from any hooks already used. */
  function autoHooks(r, from, to, laid = []) {
    const core = to[0] === 'c' || from[0] === 'c', ceil = laid.filter(isHolder), rk = laid.filter(h => !isHolder(h)), last = rk[rk.length - 1];
    const pos = k => (k[0] === 'c' ? V(-0.2, H, ZREAR) : C.endPos(r, k)), A = last ? hookPos(last) : pos(from), B = pos(to); if (!A || !B) return laid;
    const s = last ? last[0] : core || (A.x + B.x) / 2 < 0 ? 'L' : 'R', lo = Math.min(A.y, B.y) - 0.1, hi = Math.max(A.y, B.y) + 0.1; let L = [];
    for (let k = 0; k < HOOKS; k++) { const y = 0.28 + k * 0.27; if (y > lo && y < hi) L.push(s + k); }
    if (!L.length && !last) L.push(s + Math.max(0, Math.min(HOOKS - 1, Math.round(((A.y + B.y) / 2 - 0.28) / 0.27)))); if (A.y > B.y) L.reverse(); L = L.filter(h => !rk.includes(h));
    return from[0] === 'c' ? [...ceil, ...rk, ...L] : [...rk, ...L, ...ceil];
  }

  // ---- the part of the cable you have already laid while the end is in your hand ----
  let held = null, heldSig = '';
  function clearHeld() { if (held) { scene.remove(held); held.geometry.dispose(); held.material.dispose(); held = null; } heldSig = ''; }
  /** Draws the laid part and returns the world point the loose cable leaves from. */
  function drawHeld(cm, color) {
    if (!cm || cm.type !== 'wire') { clearHeld(); return null; } const r = HSx.rack(C.st, cm.rack), w = r && world.racks[r.id]; if (!w) { clearHeld(); return null; }
    const sig = [cm.rack, cm.from, cm.ctype, cm.hooks.join(), w.sig].join('|'); if (sig === heldSig) return cm.at; clearHeld(); heldSig = sig;
    const rk = cm.hooks.filter(h => !isHolder(h)), tk = cm.hooks.filter(isHolder), wire = cm.wid ? r.wires.find(x => x.i === cm.wid) : null;
    let pts; const core = cm.from[0] === 'c';
    if (core) pts = [...tk.map(holderPos), ...(points(r, wire, cm.from, 'hand', rk) || []).map(p => w.g.localToWorld(p.clone()))];
    else pts = [...(points(r, wire, cm.from, tk.length ? 'c' : 'hand', rk) || []).map(p => w.g.localToWorld(p.clone())), ...tk.map(holderPos)];
    if (!pts.length) return null; cm.at = pts[pts.length - 1].clone(); if (pts.length < 2) return cm.at;
    held = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'centripetal'), Math.max(24, pts.length * 10), 0.003, 6, false), new THREE.MeshStandardMaterial({ color, roughness: 0.5 })); held.userData.skip = true; scene.add(held); return cm.at;
  }

  // ---- traffic balls ----
  const MAX = 1400, mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffffff' }), MAX); mesh.material.toneMapped = false; mesh.frustumCulled = false; mesh.count = 0; mesh.userData.skip = true; scene.add(mesh);
  const PAL = ['#2ee6ff', '#ff8a2b', '#7dff6a', '#ff5fd2', '#ffe14a', '#9d8bff', '#ff7a7a', '#5affc8', '#6fb1ff', '#ffc08a'];
  /** Every customer keeps one colour, the same on every screen. */
  const custColor = id => { if (id === 'agent') return '#ffffff'; const own = C.custById && C.custById(id); if (own) return C.brandOf(own).hex; let h = 0; for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return PAL[h % PAL.length]; };
  const m4 = new THREE.Matrix4(), col = new THREE.Color(), pv = V(0, 0, 0); let runs = [], clock = 0, on = true, wait = 0;
  /** Works out which cables carry whose traffic, for the racks near you. */
  function plan() {
    const st = C.st; runs = []; if (!on || !st || !st.sites) return;
    st.racks.forEach(r => { const w = world.racks[r.id]; if (!w || !w.wires || HSx.rackStatus(st, r)) return; const use = new Map(), swc = {}, full = (r.netF ?? 1) < 0.999;
      const mark = (ids, cols) => ids.forEach(i => { if (!use.has(i)) use.set(i, new Set()); cols.forEach(c => use.get(i).add(c)); });
      r.bays.forEach(d => { if (!d || !d.links || d.broken || d.off || d.hung || d.setup === false || d.buildLeft > 0 || !HSx.powered(st, r, d)) return; const T = HSx.targetsOf(d); if (!T.length) return; const net = HSx.netOf(st, r, d); if (!net.up) return;
        const cols = T.map(t => custColor(t === 'agent' ? 'agent' : t.cust));
        d.links.forEach((L, j) => { if (!L || !HSx.swUp(st, r, L.sw)) return; if (st.failover !== 'share' && net.a > 0 && HSx.swSide(r, L.sw) === 'B') return; const t = HSx.wireTrace(r, `j:${d.id}:${j}`); if (!t) return; mark(t.ids, cols); cols.forEach(c => (swc[L.sw] = swc[L.sw] || new Set()).add(c)); }); });
      Object.keys(swc).forEach(k => { const s = HSx.sw(r, k); s.up.forEach((u, n) => { const t = u && HSx.wireTrace(r, `u:${k}:${n}`); if (t) mark(t.ids, [...swc[k]]); }); });
      use.forEach((cs, id) => { const cols = [...cs];
        if (w.near && w.wires[id]) { const q = w.wires[id]; if (!q.sp) { const cv = new THREE.CatmullRomCurve3(q.pts, false, 'centripetal'); q.len = cv.getLength(); q.sp = cv.getSpacedPoints(Math.max(6, Math.ceil(q.len / 0.04))).map(p => w.g.localToWorld(p)); } runs.push({ sp: q.sp, len: q.len, cols, full: full && q.up, r: 0.0058, gap: 0.3 }); }
        const o = world.cables.find(c => c.wire === id && c.rack === r.id); if (o) { if (!o.sp) { o.len = o.path.getLength(); o.sp = o.path.getSpacedPoints(Math.max(8, Math.ceil(o.len / 0.12))); } runs.push({ sp: o.sp, len: o.len, cols, full, r: 0.017, gap: 0.9 }); } }); });
  }
  function tickBalls(dt, calm) {
    if (!on) { mesh.count = 0; return; } if ((wait -= dt) <= 0) { wait = 0.5; plan(); }
    clock += dt * (calm ? 0.3 : 1); let n = 0; const cap = C.gq() === 0 ? 350 : MAX;
    for (let f = 0; f < runs.length && n < cap; f++) { const q = runs[f], k = Math.max(2, Math.round(q.len / (q.full ? q.gap * 0.5 : q.gap))), sp = (q.full ? 0.16 : 0.7) / q.len;
      for (let i = 0; i < k && n < cap; i++) { let u = (clock * sp + (i + f * 0.37) / k) % 1; if (i % 2) u = 1 - u; const x = u * (q.sp.length - 1), j = Math.min(q.sp.length - 2, Math.floor(x)); pv.lerpVectors(q.sp[j], q.sp[j + 1], x - j);
        m4.makeScale(q.r, q.r, q.r).setPosition(pv); mesh.setMatrixAt(n, m4); mesh.setColorAt(n, col.set(q.full ? '#ff5a4a' : q.cols[(i >> 1) % q.cols.length])); n++; } }
    mesh.count = n; mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }
  return { roof, wirePath, holderPos, autoHooks, drawHeld, tickBalls, custColor, replan: () => { wait = 0; }, get balls() { return mesh.count; }, get ballsOn() { return on; }, setBalls(v) { on = !!v; wait = 0; } };
}
