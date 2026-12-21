// Crew avatars, first-person hands, and hand tools.
import { THREE, M, LED, G, box, rbox, cyl, sphere, plane, tube, torus, inst, leds, led, glow, label, at, screen, paint, canvasTex, rng, FONT } from './kit.js';
import { server, CABLE } from './it.js';

export const CREW = ['#2ee6ff', '#ff3fb4', '#ffb020', '#5fe07a', '#9d7bff', '#ff7a3d', '#e8ecef', '#ff5767'];
export const ROLES = ['BUILDER', 'NETWORK', 'OPS', 'FINANCE'];
const SKIN = ['#f0c6a2', '#8a5a3a', '#d9a27a', '#5c3b26', '#e8b792', '#b97a50', '#f3d2b3', '#70452c'];
const HAIR = ['#2a1d14', '#101012', '#6b4423', '#0e0e10', '#b88a4a', '#1c1512', '#8c2f1c', '#d9d4cc'];
const cap = (r, len, mat, x, y, z, parent, seg = 12) => { const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 5, seg), mat); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m; };
const grp = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };

/** A crew member. i picks colour, skin, hair and headwear; pose is idle, walk, tablet or carry. */
export function avatar(i = 0, o = {}) {
  const root = new THREE.Group(), col = CREW[i % 8], skin = paint(SKIN[i % 8], { roughness: 0.65 }), hair = paint(HAIR[i % 8], { roughness: 0.8 }), style = [0, 1, 2, 3, 1, 0, 2, 3][i % 8], pose = o.pose || 'idle';
  const vcol = '#' + new THREE.Color(col).multiplyScalar(0.62).getHexString(), pants = paint('#2c3646', { roughness: 0.85 }), shirt = paint('#4a5464', { roughness: 0.8 }), vest = paint(vcol, { roughness: 0.8 }), refl = paint('#dfe4e8', { metalness: 0.6, roughness: 0.25 }), boot = paint('#15161a', { roughness: 0.6 }), glove = paint('#30343a', { roughness: 0.8 });
  const hips = grp(root, 0, 0.94, 0); rbox(0.36, 0.22, 0.23, 0.08, pants, 0, 0, 0, hips);
  // legs
  const legs = [-1, 1].map(s => { const hip = grp(hips, s * 0.1, -0.03, 0); cap(0.09, 0.27, pants, 0, -0.2, 0, hip); const knee = grp(hip, 0, -0.42, 0); rbox(0.12, 0.1, 0.04, 0.02, paint('#1e2530', { roughness: 0.6 }), 0, 0, 0.062, knee); cap(0.07, 0.29, pants, 0, -0.2, 0, knee);
    const foot = grp(knee, 0, -0.43, 0); rbox(0.105, 0.1, 0.27, 0.035, boot, 0, -0.03, 0.045, foot); box(0.11, 0.025, 0.28, M.rubber, 0, -0.078, 0.045, foot); rbox(0.1, 0.06, 0.08, 0.025, paint('#2a2c30', { metalness: 0.3, roughness: 0.4 }), 0, -0.035, 0.145, foot); cyl(0.066, 0.066, 0.05, boot, 0, 0.04, 0, foot, 'y', 12); return { hip, knee, foot }; });
  // torso: lathe profile flattened front to back
  const spine = grp(hips, 0, 0.06, 0); const prof = [[0.152, 0], [0.165, 0.1], [0.185, 0.24], [0.2, 0.36], [0.185, 0.44], [0.11, 0.5], [0.06, 0.52]].map(([r, y]) => new THREE.Vector2(r, y));
  const torso = new THREE.Mesh(new THREE.LatheGeometry(prof, 24), shirt); torso.scale.z = 0.62; torso.castShadow = true; spine.add(torso);
  const vprof = [[0.16, 0.03], [0.172, 0.1], [0.191, 0.24], [0.205, 0.36], [0.192, 0.44], [0.118, 0.502]].map(([r, y]) => new THREE.Vector2(r, y)); const vm = new THREE.Mesh(new THREE.LatheGeometry(vprof, 24), vest); vm.scale.z = 0.64; vm.castShadow = true; spine.add(vm);
  [0.12, 0.2].forEach(y => { const b = new THREE.Mesh(new THREE.TorusGeometry(0.178 + (y - 0.1) * 0.13, 0.009, 6, 28), refl); b.rotation.x = Math.PI / 2; b.scale.set(1, 0.64, 1); b.position.y = y; spine.add(b); });
  [-1, 1].forEach(s => { const st = box(0.03, 0.3, 0.008, refl, s * 0.085, 0.33, 0.118, spine); st.rotation.x = -0.1; box(0.03, 0.3, 0.008, refl, s * 0.085, 0.33, -0.118, spine).rotation.x = 0.1; }); box(0.008, 0.42, 0.006, paint('#1a1d22'), 0, 0.26, 0.127, spine);
  at(label(ROLES[i % 4], 0.22, 0.05, { color: '#10151c', px: 256, size: 0.78, font: '"Chakra Petch",' + FONT }), 0, 0.3, -0.131, spine, Math.PI);
  // belt, pouch, radio
  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.022, 6, 28), paint('#17191c', { roughness: 0.6 })); belt.rotation.x = Math.PI / 2; belt.scale.set(1, 0.66, 1.3); belt.position.y = 0.02; spine.add(belt); rbox(0.04, 0.035, 0.012, 0.004, M.steel, 0, 0.02, 0.112, spine);
  rbox(0.09, 0.12, 0.05, 0.012, paint('#1c1f24', { roughness: 0.8 }), 0.17, -0.04, 0.03, spine); [0.15, 0.175, 0.195].forEach((x, k) => cyl(0.008, 0.008, 0.06, k === 1 ? M.yellow : M.red, x, 0.045, 0.03, spine)); rbox(0.05, 0.1, 0.03, 0.008, M.plastic, -0.175, -0.02, 0.02, spine); cyl(0.004, 0.004, 0.06, M.plastic, -0.19, 0.06, 0.02, spine);
  // lanyard and badge
  tube([[-0.05, 0.5, 0.03], [-0.045, 0.4, 0.112], [0, 0.3, 0.128], [0.045, 0.4, 0.112], [0.05, 0.5, 0.03]], 0.003, paint('#15181c'), spine, 24, 5); rbox(0.055, 0.08, 0.004, 0.004, M.white, 0, 0.25, 0.132, spine); box(0.055, 0.016, 0.005, paint(col), 0, 0.28, 0.1325, spine); box(0.026, 0.03, 0.005, skin, -0.008, 0.25, 0.1325, spine);
  // arms
  const arms = [-1, 1].map(s => { const sh = grp(spine, s * 0.205, 0.44, 0); sphere(0.064, shirt, 0, 0, 0, sh, 1, 1, 1, 14); cap(0.054, 0.2, shirt, 0, -0.16, 0, sh); const el = grp(sh, 0, -0.3, 0); sphere(0.05, shirt, 0, 0, 0, el, 1, 1, 1, 10); cap(0.044, 0.18, shirt, 0, -0.13, 0, el);
    const hand = grp(el, 0, -0.27, 0); cyl(0.046, 0.042, 0.03, paint(vcol), 0, 0.02, 0, hand, 'y', 12); rbox(0.075, 0.1, 0.04, 0.016, glove, 0, -0.045, 0, hand); cap(0.014, 0.035, glove, s * -0.04, -0.035, 0.02, hand, 8).rotation.z = s * -0.6; rbox(0.07, 0.03, 0.045, 0.012, glove, 0, -0.098, 0.004, hand); return { sh, el, hand }; });
  // neck and head
  cyl(0.046, 0.052, 0.09, skin, 0, 0.54, 0, spine, 'y', 14); const head = grp(spine, 0, 0.7, 0.005); head.scale.setScalar(1.07);
  sphere(0.105, skin, 0, 0, 0, head, 0.93, 1.08, 1.0, 24); sphere(0.082, skin, 0, -0.055, 0.012, head, 0.95, 0.9, 0.98, 20); [-1, 1].forEach(s => { sphere(0.022, skin, s * 0.097, -0.01, 0, head, 0.45, 1, 0.75, 10); sphere(0.0125, paint('#f6f6f2', { roughness: 0.2 }), s * 0.037, 0.012, 0.089, head, 1.1, 0.8, 0.6, 10); sphere(0.0072, paint('#2a1c12', { roughness: 0.2 }), s * 0.037, 0.012, 0.095, head, 1, 1, 0.6, 8); const br = box(0.03, 0.006, 0.008, hair, s * 0.038, 0.036, 0.094, head); br.rotation.z = s * -0.12; });
  sphere(0.014, skin, 0, -0.018, 0.103, head, 0.85, 1.2, 1, 10); const mo = box(0.036, 0.005, 0.006, paint('#8a4a42', { roughness: 0.6 }), 0, -0.058, 0.086, head);
  if (i % 8 === 3 || i % 8 === 6) { sphere(0.086, hair, 0, -0.07, 0.008, head, 0.93, 0.62, 1.0, 16); }   // beard
  // hair and headwear
  const dome = (r, mat, sy = 1, y = 0.01, z = -0.004, arc = 0.52) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 12, 0, Math.PI * 2, 0, Math.PI * arc), mat); m.scale.set(0.95, sy, 1.02); m.position.set(0, y, z); m.castShadow = true; head.add(m); return m; };
  if (style === 0) { dome(0.11, hair, 1.05, 0.0, -0.012, 0.62); dome(0.114, paint(vcol, { roughness: 0.8 }), 1.0, 0.03, 0, 0.47); const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.008, 20, 1, false, -Math.PI / 2, Math.PI), paint(vcol, { roughness: 0.8 })); brim.scale.set(1, 1, 1.25); brim.position.set(0, 0.043, 0.06); brim.rotation.x = 0.12; head.add(brim); sphere(0.01, paint(vcol), 0, 0.146, 0, head); at(label('HS', 0.05, 0.03, { color: '#0a1016', px: 64, size: 0.9, font: '"Chakra Petch",' + FONT }), 0, 0.085, 0.104, head, 0, -0.42); }
  else if (style === 1) { dome(0.111, hair, 1.1, 0.0, -0.01, 0.56); sphere(0.06, hair, 0, 0.075, 0.05, head, 1.3, 0.5, 0.9, 12); }
  else if (style === 2) { dome(0.112, hair, 1.1, 0.0, -0.012, 0.6); sphere(0.05, hair, 0, 0.09, -0.1, head, 1, 1, 1, 14); [-1, 1].forEach(s => sphere(0.03, hair, s * 0.085, -0.04, -0.02, head, 0.6, 1.8, 1, 10)); }
  else { dome(0.116, paint('#4a5058', { roughness: 0.95 }), 1.15, 0.01, -0.004, 0.5); const fold = new THREE.Mesh(new THREE.TorusGeometry(0.108, 0.016, 8, 28), paint('#3a4047', { roughness: 0.95 })); fold.rotation.x = Math.PI / 2; fold.position.y = 0.022; fold.scale.set(0.95, 1.02, 1); head.add(fold); }
  // headset with a mic that lights when talking
  const hb = new THREE.Mesh(new THREE.TorusGeometry(0.112, 0.006, 6, 24, Math.PI), M.plastic); hb.position.y = 0.0; hb.rotation.y = 0; head.add(hb); [-1, 1].forEach(s => rbox(0.022, 0.05, 0.045, 0.01, M.plastic, s * 0.108, -0.005, 0, head)); tube([[0.11, -0.02, 0.01], [0.105, -0.05, 0.06], [0.06, -0.066, 0.1]], 0.0035, M.plastic, head, 12, 5); sphere(0.009, M.rubber, 0.055, -0.066, 0.103, head, 1, 1, 1, 8);
  const mic = sphere(0.0045, led(o.talking === false ? LED.off : LED.green), 0.066, -0.06, 0.106, head, 1, 1, 1, 6); mic.castShadow = false; if (o.talking !== false) glow(LED.green, 0.035, 0.066, -0.06, 0.11, head);
  // what they hold
  let held = null;
  if (pose === 'tablet') { held = tablet(col); held.scale.setScalar(1); held.rotation.set(-1.0, 0, 0); held.position.set(0.02, -0.02, 0.03); const hold = grp(arms[0].hand); hold.add(held); held.position.set(0.1, -0.09, 0.03); held.rotation.set(0, 0.2, Math.PI / 2 + 0.2); }
  if (pose === 'carry') { held = server('web1'); const hold = grp(spine, 0, 0.12, 0.3); hold.add(held); held.position.set(0, -0.02, 0.36); }
  const P = { legs, arms, head, spine, hips };
  root.userData.tick = (t) => {
    const br = Math.sin(t * 1.6) * 0.01; spine.scale.y = 1 + br * 0.5; head.rotation.y = Math.sin(t * 0.5) * 0.25; head.rotation.x = Math.sin(t * 0.37) * 0.05;
    if (pose === 'walk') { const w = t * 6.5; hips.position.y = 0.94 + Math.abs(Math.cos(w)) * 0.022 - 0.01; legs.forEach((L, k) => { const a = Math.sin(w + k * Math.PI); L.hip.rotation.x = -a * 0.55; L.knee.rotation.x = Math.max(0, Math.sin(w + k * Math.PI + 1.0)) * 0.9; L.foot.rotation.x = -Math.max(0, -a) * 0.3; }); arms.forEach((A, k) => { const a = Math.sin(w + (k + 1) * Math.PI); A.sh.rotation.x = -a * 0.5; A.el.rotation.x = -0.35 - Math.max(0, a) * 0.4; A.sh.rotation.z = (k ? 1 : -1) * 0.08; }); spine.rotation.y = Math.sin(w) * 0.08; spine.rotation.x = 0.05; }
    else if (pose === 'tablet') { arms[0].sh.rotation.set(-0.5, 0, -0.1); arms[0].el.rotation.set(-1.25, 0, 0.35); arms[1].sh.rotation.set(-0.75, 0, 0.1); arms[1].el.rotation.set(-0.9 + Math.sin(t * 5) * 0.06, 0, -0.55); head.rotation.set(0.32, -0.05, 0); legs[0].hip.rotation.z = -0.04; legs[1].hip.rotation.z = 0.04; }
    else if (pose === 'carry') { arms.forEach((A, k) => { A.sh.rotation.set(-0.35, 0, (k ? 1 : -1) * 0.12); A.el.rotation.set(-1.2, 0, (k ? -1 : 1) * 0.1); }); spine.rotation.x = -0.06; head.rotation.x = 0.05; }
    else { arms.forEach((A, k) => { A.sh.rotation.set(0.06 + Math.sin(t * 1.1 + k) * 0.03, 0, (k ? 1 : -1) * 0.13); A.el.rotation.set(-0.3, 0, (k ? -1 : 1) * 0.1); }); hips.rotation.y = Math.sin(t * 0.4) * 0.05; legs[0].hip.rotation.z = -0.03; legs[1].hip.rotation.z = 0.03; }
  };
  root.userData.tick(0); return root;
}
/** All eight crew looks side by side. */
export function crew() { const g = new THREE.Group(), ticks = []; for (let i = 0; i < 8; i++) { const a = avatar(i, { pose: ['idle', 'tablet', 'idle', 'idle', 'idle', 'idle', 'tablet', 'idle'][i], talking: i % 3 === 0 }); a.position.set((i - 3.5) * 0.62, 0, Math.abs(i - 3.5) * -0.12); a.rotation.y = (3.5 - i) * 0.06; g.add(a); ticks.push(a.userData.tick); } g.userData.tick = (t) => ticks.forEach((f, i) => f(t + i * 1.7)); return g; }

// ---------- first-person hands and tools ----------
function finger(parent, x, z, len, curl, r, mat, pad) { const a = grp(parent, x, 0, z); a.rotation.x = -curl * 1.1; cap(r, len * 0.42, mat, 0, 0, -len * 0.25, a, 8).rotation.x = Math.PI / 2; const b = grp(a, 0, 0, -len * 0.5); b.rotation.x = -curl * 1.3; cap(r * 0.93, len * 0.26, mat, 0, 0, -len * 0.17, b, 8).rotation.x = Math.PI / 2; const c = grp(b, 0, 0, -len * 0.34); c.rotation.x = -curl * 0.9; cap(r * 0.86, len * 0.18, pad, 0, 0, -len * 0.12, c, 8).rotation.x = Math.PI / 2; return a; }
/** A gloved hand and forearm, pointing along -z. side: -1 right, 1 left. curl 0 open .. 1 fist. */
export function hand(side, curl = 0.25, col = CREW[0]) {
  const g = new THREE.Group(), glove = paint('#2b2f35', { roughness: 0.85 }), pad = paint('#16181b', { roughness: 0.6 }), sleeve = paint('#3a4452', { roughness: 0.85 });
  const fa = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.052, 0.34, 16), sleeve); fa.rotation.x = Math.PI / 2; fa.position.z = 0.2; fa.castShadow = true; g.add(fa); cyl(0.043, 0.041, 0.035, paint(col, { emissive: col, emissiveIntensity: 0.15 }), 0, 0, 0.022, g, 'z', 16); cyl(0.04, 0.036, 0.03, glove, 0, 0, -0.006, g, 'z', 16);
  rbox(0.082, 0.032, 0.09, 0.014, glove, 0, 0, -0.062, g); rbox(0.07, 0.008, 0.05, 0.004, pad, 0, 0.017, -0.066, g); for (let k = 0; k < 4; k++) rbox(0.016, 0.01, 0.022, 0.004, paint(col), -0.027 + k * 0.018, 0.018, -0.1, g);
  [0.068, 0.078, 0.072, 0.056].forEach((len, k) => finger(g, side * (0.028 - k * 0.0185), -0.105, len, curl * (1 + k * 0.06), 0.0088 - (k === 3 ? 0.001 : 0), glove, pad));
  const th = grp(g, side * 0.04, -0.004, -0.04); th.rotation.set(-0.3, side * 0.9, side * 0.5); finger(th, 0, 0, 0.062, curl * 0.5, 0.0105, glove, pad);
  at(label('HS', 0.03, 0.016, { color: '#cfd4da', px: 64, size: 0.9, font: '"Chakra Petch",' + FONT }), 0, 0.0216, -0.066, g, 0, -Math.PI / 2);
  return g;
}
function drawTabletUI(c, W, H) { c.fillStyle = '#070b12'; c.fillRect(0, 0, W, H); c.fillStyle = '#0d131d'; c.fillRect(0, 0, W, 44); c.fillStyle = '#2ee6ff'; c.font = `italic 700 24px "Chakra Petch", ${FONT}`; c.fillText('HYPERSCALE', 14, 31); c.font = `600 16px ${FONT}`; c.fillStyle = '#7dffbe'; c.textAlign = 'right'; c.fillText('$48,220   L4', W - 14, 30); c.textAlign = 'left';
  ['Shop', 'Racks', 'Net', 'Power', 'RFPs'].forEach((t, i) => { c.fillStyle = i === 1 ? '#2ee6ff' : '#121a27'; c.fillRect(12 + i * 98, 54, 90, 30); c.fillStyle = i === 1 ? '#041318' : '#8d9bb0'; c.font = `600 15px ${FONT}`; c.fillText(t, 26 + i * 98, 75); });
  [['GA-01', 'Online', '#35ff7a', 0.92], ['GA-02', 'Online', '#35ff7a', 0.64], ['GA-03', 'Hot', '#ffb020', 0.98], ['GA-04', 'Empty', '#8d9bb0', 0]].forEach(([n, s, col, v], i) => { const y = 98 + i * 56; c.fillStyle = '#0d131d'; c.fillRect(12, y, W - 24, 48); c.fillStyle = col; c.fillRect(12, y, 5, 48); c.fillStyle = '#e8eef5'; c.font = `700 18px ${FONT}`; c.fillText(n, 28, y + 22); c.fillStyle = col; c.font = `600 14px ${FONT}`; c.fillText(s, 28, y + 40); c.fillStyle = '#16283a'; c.fillRect(130, y + 18, W - 160, 12); c.fillStyle = col; c.fillRect(130, y + 18, (W - 160) * v, 12); }); }
export function tablet(col = CREW[0]) { const g = new THREE.Group(); rbox(0.27, 0.185, 0.016, 0.012, M.plastic, 0, 0, 0, g); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => rbox(0.04, 0.04, 0.02, 0.012, paint(col, { roughness: 0.7 }), a * 0.122, b * 0.08, 0, g)); box(0.246, 0.158, 0.002, M.blackGloss, 0, 0, 0.0082, g); at(screen(0.236, 0.148, drawTabletUI, 512), 0, 0, 0.0096, g); cyl(0.003, 0.003, 0.002, M.hole, 0, 0.084, 0.009, g, 'z', 8); rbox(0.03, 0.14, 0.008, 0.004, paint('#1c1f24', { roughness: 0.9 }), 0, 0, -0.012, g); return g; }
export function spool(kind = 'cat6') { const g = new THREE.Group(), fl = paint('#d33b2c', { roughness: 0.5 }); [-0.04, 0.04].forEach(x => { cyl(0.085, 0.085, 0.006, fl, x, 0, 0, g, 'x', 32); const holes = []; for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; holes.push([x + Math.sign(x) * 0.0032, Math.cos(a) * 0.052, Math.sin(a) * 0.052, 0.016, 0.0006, 0.016, 0, 0, Math.PI / 2]); } inst(G.cyl, M.hole, holes, g); cyl(0.022, 0.022, 0.008, M.plastic, x, 0, 0, g, 'x', 16); });
  for (let i = 0; i < 16; i++) { const t = torus(0.058 + (i % 2) * 0.0035, 0.0027, paint(CABLE[kind], { roughness: 0.5 }), -0.036 + i * 0.0048, 0, 0, g, 'x', Math.PI * 2, 28); } cyl(0.05, 0.05, 0.074, paint(CABLE[kind], { roughness: 0.6 }), 0, 0, 0, g, 'x', 24);
  tube([[0.03, -0.06, 0.01], [0.03, -0.07, -0.04], [0.035, -0.05, -0.1], [0.04, -0.045, -0.14]], 0.0027, paint(CABLE[kind]), g, 16, 6); box(0.0116, 0.008, 0.021, new THREE.MeshPhysicalMaterial({ color: '#f4f8fa', transparent: true, opacity: 0.7, roughness: 0.1 }), 0.041, -0.045, -0.152, g); return g; }
export function screwdriver() { const g = new THREE.Group(); const h = new THREE.Mesh(new THREE.CapsuleGeometry(0.017, 0.085, 6, 14), paint('#f2c230', { roughness: 0.5 })); h.rotation.x = Math.PI / 2; h.castShadow = true; g.add(h); for (let i = 0; i < 5; i++) torus(0.0172, 0.0022, M.rubber, 0, 0, -0.03 + i * 0.013, g, 'z', Math.PI * 2, 16); cyl(0.011, 0.014, 0.02, M.rubber, 0, 0, -0.064, g, 'z', 12); cyl(0.0038, 0.0038, 0.13, M.chrome, 0, 0, -0.135, g, 'z', 10); cyl(0.0026, 0.0012, 0.012, M.steel, 0, 0, -0.205, g, 'z', 8); cyl(0.017, 0.017, 0.004, M.red, 0, 0, 0.058, g, 'z', 14); return g; }
/** The first-person view: both hands and the tool for the job. mode idle | tablet | cable | fix | carry */
export function handsRig(o = {}) {
  const g = new THREE.Group(), mode = o.mode || 'tablet', col = CREW[o.crew || 0];
  const R = hand(-1, { idle: 0.3, tablet: 0.55, cable: 0.8, fix: 0.9, carry: 0.6 }[mode], col), L = hand(1, { idle: 0.3, tablet: 0.25, cable: 0.7, fix: 0.3, carry: 0.6 }[mode], col); g.add(R, L);
  const set = (h, p, r) => { h.position.set(...p); h.rotation.set(...r); };
  if (mode === 'idle') { set(R, [0.2, -0.05, 0], [0.15, 0.15, 0.1]); set(L, [-0.2, -0.05, 0], [0.15, -0.15, -0.1]); }
  if (mode === 'tablet') { set(L, [-0.15, -0.02, 0.02], [0.5, -0.5, 1.2]); set(R, [0.13, 0.05, 0.06], [0.2, 0.25, -0.5]); const t = tablet(col); t.position.set(-0.02, 0.06, -0.12); t.rotation.set(-0.75, 0, 0); g.add(t); R.children.forEach(() => { }); }
  if (mode === 'cable') { set(L, [-0.13, 0, 0], [0.2, -0.3, 1.3]); set(R, [0.14, 0.03, -0.04], [0.1, 0.3, -1.0]); const s = spool('cat6'); s.position.set(-0.13, 0.0, -0.11); s.rotation.y = 0.3; g.add(s); const pl = new THREE.Group(); g.add(pl); tube([[-0.09, -0.06, -0.12], [0, -0.09, -0.16], [0.1, -0.02, -0.17], [0.13, 0.02, -0.15]], 0.0027, paint(CABLE.cat6), pl, 20, 6); box(0.0116, 0.008, 0.024, new THREE.MeshPhysicalMaterial({ color: '#f4f8fa', transparent: true, opacity: 0.7, roughness: 0.1 }), 0.135, 0.028, -0.165, pl); }
  if (mode === 'fix') { set(R, [0.14, 0, 0], [0.3, 0.2, -1.2]); set(L, [-0.2, -0.06, 0.02], [0.15, -0.2, -0.1]); const d = screwdriver(); d.position.set(0.125, 0.012, -0.085); d.rotation.set(0.3, 0.2, 0); g.add(d); }
  if (mode === 'carry') { set(R, [0.26, -0.03, 0.05], [0.1, 0, -1.4]); set(L, [-0.26, -0.03, 0.05], [0.1, 0, 1.4]); const s = server('web1'); s.position.set(0, -0.03, 0.3); g.add(s); }
  return g;
}
/** Hand tools laid out on a mat. */
export function toolSet() { const g = new THREE.Group(); rbox(0.86, 0.008, 0.4, 0.004, paint('#2a2f36', { roughness: 0.9 }), 0, -0.004, 0, g); const t = tablet(); t.rotation.x = -Math.PI / 2; t.position.set(-0.26, 0.009, 0); g.add(t); const s = spool(); s.rotation.z = Math.PI / 2; s.position.set(0.02, 0.044, -0.02); g.add(s); const d = screwdriver(); d.rotation.y = Math.PI / 2 + 0.3; d.position.set(0.17, 0.018, 0.1); g.add(d);
  // label printer and cable tester
  const p = grp(g, 0.3, 0, -0.03); rbox(0.1, 0.05, 0.17, 0.014, paint('#e8ecef', { roughness: 0.5 }), 0, 0.025, 0, p); rbox(0.07, 0.004, 0.05, 0.002, M.blackGloss, 0, 0.051, -0.04, p); const keys = []; for (let r = 0; r < 4; r++) for (let k = 0; k < 5; k++) keys.push([-0.032 + k * 0.016, 0.052, 0.005 + r * 0.016, 0.012, 0.003, 0.012]); inst(G.box, paint('#4a5058'), keys, p); box(0.03, 0.0006, 0.06, M.white, 0, 0.03, -0.11, p); at(label('GA-01', 0.028, 0.012, { color: '#111', px: 64, size: 0.8 }), 0, 0.0306, -0.12, p, 0, -Math.PI / 2);
  const c = grp(g, -0.03, 0, 0.13); rbox(0.16, 0.03, 0.07, 0.01, M.yellow, 0, 0.015, 0, c); at(screen(0.06, 0.035, (k, W, H) => { k.fillStyle = '#0a1a10'; k.fillRect(0, 0, W, H); k.fillStyle = '#7dffbe'; k.font = `700 ${H * 0.4}px ${FONT}`; k.fillText('PASS 10G', 6, H * 0.6); }, 128), -0.03, 0.0306, 0, c, 0, -Math.PI / 2); leds([[0.03, 0.031, 0, 0.008, 0.001, 0.008, LED.green], [0.05, 0.031, 0, 0.008, 0.001, 0.008, LED.off]], c);
  const names = [['Tablet', -0.26], ['Cable spool', 0.02], ['Screwdriver', 0.17], ['Label printer', 0.32]]; names.forEach(([n, x]) => at(label(n, 0.14, 0.02, { color: '#9fb0c0', px: 256, size: 0.62, weight: 600 }), x, 0.0005, 0.18, g, 0, -Math.PI / 2)); return g; }
