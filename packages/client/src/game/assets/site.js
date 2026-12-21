// Room pieces, the loading dock, vehicles and the world outside. Origin = floor centre, front faces +z.
import { THREE, M, LED, G, box, rbox, cyl, sphere, plane, tube, pipe, torus, inst, leds, led, glow, label, at, screen, hazard, stripe, louvres, fan, perfMat, paint, canvasTex, rng, FONT } from './kit.js';
import { server, CABLE } from './it.js';

const txt = (c, s, x, y, px, col = '#dfe9f0', w = 700, al = 'left') => { c.fillStyle = col; c.font = `${w} ${px}px ${FONT}`; c.textAlign = al; c.fillText(s, x, y); };
const tileTex = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#c9ccd0'; c.fillRect(0, 0, w, h); const r = rng(3); for (let i = 0; i < 2600; i++) { c.fillStyle = r() > 0.5 ? 'rgba(90,95,104,.35)' : 'rgba(255,255,255,.5)'; c.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2); } c.strokeStyle = '#6a7078'; c.lineWidth = 5; c.strokeRect(0, 0, w, h); });
const tileMat = new THREE.MeshStandardMaterial({ map: tileTex, roughness: 0.35, metalness: 0.05 });

/** Raised floor: pedestals, stringers, solid and perforated tiles, one tile lifted to show the void. */
export function raisedFloor() {
  const g = new THREE.Group(), nx = 4, nz = 3, P = 0.6, hgt = 0.35; rbox(nx * P + 0.3, 0.06, nz * P + 0.3, 0.005, M.concrete, 0, -0.03, 0, g);
  const ped = [], head = [], base = [], str = []; for (let i = 0; i <= nx; i++) for (let k = 0; k <= nz; k++) { const x = (i - nx / 2) * P, z = (k - nz / 2) * P; ped.push([x, hgt / 2, z, 0.014, hgt - 0.04, 0.014]); head.push([x, hgt - 0.045, z, 0.09, 0.008, 0.09]); base.push([x, 0.004, z, 0.1, 0.008, 0.1]); if (i < nx) str.push([x + P / 2, hgt - 0.05, z, P - 0.09, 0.022, 0.022]); if (k < nz) str.push([x, hgt - 0.05, z + P / 2, 0.022, 0.022, P - 0.09]); }
  inst(G.cyl, M.steel, ped, g); inst(G.box, M.steel, head, g); inst(G.box, M.steel, base, g); inst(G.box, M.steel, str, g);
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) { const x = (i - nx / 2 + 0.5) * P, z = (k - nz / 2 + 0.5) * P, lifted = i === 3 && k === 2, perf = k === 1 && i > 0 && i < 3; const t = new THREE.Group(); t.position.set(x, hgt - 0.038, z); g.add(t);
    if (lifted) { t.position.set(x + 0.18, hgt + 0.16, z - 0.05); t.rotation.z = 0.9; }
    box(P - 0.004, 0.034, P - 0.004, M.steel, 0, 0.017, 0, t);
    if (perf) { box(P - 0.05, 0.002, P - 0.05, M.hole, 0, 0.0345, 0, t); plane(P - 0.05, P - 0.05, perfMat('#aeb3b8', P - 0.05, P - 0.05, 0.016, 'round'), 0, 0.037, 0, t, 'y'); [[P - 0.01, 0.025, 0, P / 2 - 0.0125], [P - 0.01, 0.025, 0, -P / 2 + 0.0125], [0.025, P - 0.01, P / 2 - 0.0125, 0], [0.025, P - 0.01, -P / 2 + 0.0125, 0]].forEach(([a, b, dx, dz]) => box(a, 0.004, b, M.steel, dx, 0.036, dz, t)); }
    else plane(P - 0.006, P - 0.006, tileMat, 0, 0.0345, 0, t, 'y').receiveShadow = true; }
  // in the void: chilled water pipe and a power whip
  pipe([[-nx * P / 2, 0.12, 0.35], [nx * P / 2, 0.12, 0.35]], 0.05, M.rubber, g); cyl(0.052, 0.052, 0.06, M.blue, 0.75, 0.12, 0.35, g, 'x', 16); tube([[-nx * P / 2, 0.03, 0.6], [0, 0.03, 0.66], [0.9, 0.03, 0.6], [nx * P / 2, 0.03, 0.72]], 0.016, paint('#1f3f8f'), g, 30, 8);
  // suction lifter left on the lifted tile's neighbour
  const l = new THREE.Group(); l.position.set(0.3, hgt, 0.6); g.add(l); [-0.07, 0.07].forEach(x => { cyl(0.05, 0.055, 0.02, M.rubber, x, 0.01, 0, l, 'y', 18); }); tube([[-0.07, 0.02, 0], [-0.07, 0.07, 0], [0.07, 0.07, 0], [0.07, 0.02, 0]], 0.01, M.red, l, 20, 8);
  return g;
}
/** Overhead ladder tray with power and data bundles, plus the yellow fibre duct. */
export function cableTray() {
  const g = new THREE.Group(), L = 3.0, W = 0.45, y = 2.55; [-1, 1].forEach(s => { box(L, 0.1, 0.012, M.steel, 0, y + 0.05, s * W / 2, g); box(L, 0.012, 0.03, M.steel, 0, y, s * (W / 2 - 0.012), g); });
  const rungs = []; for (let x = -L / 2 + 0.12; x < L / 2; x += 0.23) rungs.push([x, y + 0.012, 0, 0.03, 0.016, W]); inst(G.box, M.steel, rungs, g);
  [-1.0, 1.0].forEach(x => { [-1, 1].forEach(s => { cyl(0.006, 0.006, 0.75, M.steel, x, y + 0.34, s * (W / 2 + 0.04), g); cyl(0.012, 0.012, 0.012, M.steel, x, y - 0.03, s * (W / 2 + 0.04), g, 'y', 6); }); box(0.04, 0.035, W + 0.14, M.steel, x, y - 0.02, 0, g); box(0.08, 0.008, 0.08, M.steel, x, y + 0.715, -(W / 2 + 0.04), g); box(0.08, 0.008, 0.08, M.steel, x, y + 0.715, W / 2 + 0.04, g); });
  // bundles: black A power, blue B power, data
  const r = rng(9); [['#1b1c1f', -0.15, 0.016, 5], ['#1f3f8f', -0.04, 0.016, 5], [CABLE.cat6, 0.07, 0.006, 14], [CABLE.mmf, 0.14, 0.004, 10]].forEach(([c, z0, rad, n]) => { for (let i = 0; i < n; i++) { const z = z0 + (i % 4) * rad * 2.1 - rad * 3, yy = y + 0.022 + rad + Math.floor(i / 4) * rad * 1.9; tube([[-L / 2, yy, z], [-L / 4, yy - 0.004, z + (r() - 0.5) * 0.004], [L / 4, yy - 0.003, z], [L / 2, yy, z]], rad, paint(c, { roughness: 0.6 }), g, 16, 6); } });
  [-0.6, 0.5].forEach(x => rbox(0.03, 0.012, 0.2, 0.004, M.rubber, x, y + 0.07, 0.09, g));
  // a drop into a rack
  [0, 1, 2].forEach(i => tube([[0.2 + i * 0.012, y + 0.03, 0.07], [0.3 + i * 0.012, y + 0.03, -0.05], [0.36 + i * 0.012, y + 0.02, -0.2], [0.36 + i * 0.012, y - 0.1, -0.26], [0.36 + i * 0.012, y - 0.5, -0.27]], 0.006, paint(CABLE.cat6), g, 20, 6));
  // fibre duct beside it with a waterfall outlet
  const fy = y + 0.25, fz = -0.17, ym = paint('#f2c200', { roughness: 0.5 }); box(L, 0.01, 0.12, ym, 0, fy, fz, g); [-1, 1].forEach(s => box(L, 0.1, 0.008, ym, 0, fy + 0.05, fz + s * 0.06, g)); [-1.0, 1.0].forEach(x => cyl(0.005, 0.005, 0.5, M.steel, x, fy + 0.3, fz, g));
  const wf = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.12, 20, 1, true, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#f2c200', roughness: 0.5, side: THREE.DoubleSide })); wf.rotation.z = Math.PI / 2; wf.position.set(-0.4, fy - 0.085, fz - 0.065); wf.rotation.set(0, -Math.PI / 2, Math.PI / 2); g.add(wf);
  for (let i = 0; i < 6; i++) tube([[-L / 2, fy + 0.012 + (i % 2) * 0.004, fz - 0.03 + i * 0.012], [L / 2, fy + 0.012 + (i % 2) * 0.004, fz - 0.03 + i * 0.012]], 0.0025, paint(CABLE.smf), g, 2, 5);
  [0, 1, 2].forEach(i => tube([[-0.7, fy + 0.014, fz - 0.02], [-0.45 + i * 0.012, fy + 0.014, fz - 0.04], [-0.4 + i * 0.012, fy - 0.02, fz - 0.1], [-0.4 + i * 0.012, fy - 0.3, fz - 0.12], [-0.4 + i * 0.012, fy - 0.75, fz - 0.12]], 0.0025, paint(CABLE.smf), g, 24, 5));
  return g;
}
/** Cold aisle containment: glass roof and sliding end doors between two rows. */
export function containment() {
  const g = new THREE.Group(), L = 2.48, A = 1.2, H = 2.0, D = 1.07; [-1, 1].forEach(s => { for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 0.62, z = s * (A / 2 + D / 2); rbox(0.6, H, D, 0.008, M.black, x, H / 2, z, g); plane(0.5, H - 0.2, perfMat('#2a2d32', 0.5, H - 0.2, 0.01), x, H / 2, z - s * (D / 2 + 0.003), g, s > 0 ? '-z' : 'z'); box(0.2, 0.012, 0.004, led(i === 2 && s > 0 ? LED.amber : LED.green), x, H - 0.06, z - s * (D / 2 + 0.004), g); } });
  // floor: perforated tiles down the aisle
  box(L, 0.004, A, M.hole, 0, 0.002, 0, g); plane(L, A, perfMat('#b4b9be', L, A, 0.03), 0, 0.006, 0, g, 'y');
  // roof panels
  for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 0.62; plane(0.58, A - 0.06, M.glass, x, H + 0.03, 0, g, 'y'); [[0.6, 0.03, 0, A / 2 - 0.015], [0.6, 0.03, 0, -A / 2 + 0.015]].forEach(([a, b, dx, dz]) => box(a, 0.04, b, M.alu, x + dx, H + 0.03, dz, g)); box(0.03, 0.04, A, M.alu, x - 0.3, H + 0.03, 0, g); } box(0.03, 0.04, A, M.alu, L / 2 - 0.005, H + 0.03, 0, g);
  // sliding doors at one end, slightly open
  const x0 = -L / 2 - 0.03; box(0.05, 0.1, A + 1.0, M.alu, x0, H + 0.05, 0, g); [-1, 1].forEach(s => { const z = s * (A / 4 + 0.07); box(0.03, H - 0.02, 0.05, M.alu, x0, H / 2, z - A / 4 + 0.025, g); box(0.03, H - 0.02, 0.05, M.alu, x0, H / 2, z + A / 4 - 0.025, g); [0.03, H - 0.03, 1.0].forEach(y => box(0.03, y === 1.0 ? 0.04 : 0.06, A / 2, M.alu, x0, y, z, g)); plane(A / 2 - 0.08, H - 0.1, M.glass, x0, H / 2, z, g, 'x'); rbox(0.03, 0.3, 0.02, 0.006, M.stainless, x0 - 0.03, 1.05, z - s * (A / 4 - 0.06), g); });
  at(label('COLD AISLE  ·  KEEP DOORS CLOSED', 0.9, 0.07, { bg: '#1e63d0', color: '#fff', px: 512, size: 0.5 }), x0 - 0.027, H + 0.05, 0, g, -Math.PI / 2);
  return g;
}
function drawWall(c, W, H) {
  c.fillStyle = '#060b12'; c.fillRect(0, 0, W, H); txt(c, 'CUSTOMERS', 30, 54, 34, '#2ee6ff'); txt(c, 'GARAGE BAY  ·  UPTIME 99.94%', W - 30, 54, 26, '#9fb4c4', 600, 'right');
  const cust = [['Pixel Pantry', '#2ee6ff', 100, 0], ['Northwind Bank', '#ffb020', 86, 1], ['Lumen AI', '#ff3fb4', 100, 2], ['Trailhead Maps', '#7dffbe', 62, 3], ['Copperline Games', '#2ee6ff', 100, 0], ['Open Ledger', '#ffb020', 100, 1]];
  cust.forEach(([n, col, pct, shape], i) => { const x = 30 + (i % 3) * ((W - 60) / 3), y = 90 + Math.floor(i / 3) * ((H - 120) / 2), w = (W - 60) / 3 - 20, h = (H - 120) / 2 - 20; c.fillStyle = '#0d1622'; c.fillRect(x, y, w, h); c.strokeStyle = '#1f2e42'; c.lineWidth = 3; c.strokeRect(x, y, w, h);
    c.fillStyle = col; c.beginPath(); const cx = x + 44, cy = y + 48; if (shape === 1) c.arc(cx, cy, 22, 0, 7); else if (shape === 3) c.rect(cx - 20, cy - 20, 40, 40); else { const k = shape === 2 ? 3 : 6; for (let j = 0; j < k; j++) { const a = -Math.PI / 2 + j * Math.PI * 2 / k; c[j ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * 24, cy + Math.sin(a) * 24); } } c.fill();
    txt(c, n, x + 82, y + 44, 26); txt(c, ['Web', 'Database', 'AI', 'Storage'][shape] + '  ·  SLA 99.9%', x + 82, y + 72, 18, '#9fb4c4', 500);
    c.fillStyle = '#16283a'; c.fillRect(x + 20, y + 100, w - 40, 22); c.fillStyle = pct < 100 ? '#ffb020' : '#35ff7a'; c.fillRect(x + 20, y + 100, (w - 40) * pct / 100, 22); txt(c, pct + '% served', x + 20, y + 156, 22, pct < 100 ? '#ffcf73' : '#bfffd8', 600);
    c.strokeStyle = col; c.lineWidth = 3; c.beginPath(); for (let k = 0; k < 24; k++) { const yy = y + h - 30 - (Math.sin(k * 0.7 + i) * 0.5 + 0.5) * 50 - (k === 17 && i === 3 ? 40 : 0); c[k ? 'lineTo' : 'moveTo'](x + 20 + k * (w - 40) / 23, yy); } c.stroke(); });
}
/** The customer wall: six thin-bezel panels on a wall mount. */
export function customerWall() {
  const g = new THREE.Group(), W = 3.6, H = 1.35, y = 1.75; rbox(W + 0.6, 2.9, 0.12, 0.01, paint('#aeb4ba', { roughness: 0.9 }), 0, 1.45, -0.1, g); box(W + 0.6, 0.1, 0.02, M.greyDark, 0, 0.05, -0.03, g);
  rbox(W + 0.04, H + 0.04, 0.05, 0.006, M.plastic, 0, y, -0.012, g); const s = screen(W, H, drawWall, 1536); at(s, 0, y, 0.0145, g); [-W / 6, W / 6].forEach(x => box(0.006, H, 0.004, M.blackGloss, x, y, 0.015, g)); box(W, 0.006, 0.004, M.blackGloss, 0, y, 0.015, g);
  [-1.2, 0, 1.2].forEach(x => box(0.08, 0.3, 0.03, M.steel, x, y, -0.035, g)); rbox(1.4, 0.04, 0.3, 0.008, M.greyDark, 0, 0.9, 0.12, g); [-0.6, 0.6].forEach(x => box(0.04, 0.9, 0.04, M.steel, x, 0.45, 0.06, g));
  at(label('LIVE', 0.14, 0.05, { bg: '#c62828', color: '#fff', px: 128, size: 0.7 }), W / 2 - 0.12, y + H / 2 + 0.07, 0.016, g); return g;
}
function monitor(g, x, y, z, w, h, ry, draw) { const m = new THREE.Group(); m.position.set(x, y, z); m.rotation.y = ry; g.add(m); rbox(w + 0.016, h + 0.016, 0.02, 0.004, M.plastic, 0, 0, 0, m); at(screen(w, h, draw, 384), 0, 0, 0.0105, m); box(0.05, 0.14, 0.03, M.plastic, 0, -h / 2 - 0.03, -0.03, m); return m; }
/** Operations desk: three monitors, keyboard, chair. */
export function nocDesk() {
  const g = new THREE.Group(); rbox(1.8, 0.035, 0.8, 0.008, paint('#d9dcdf', { roughness: 0.5 }), 0, 0.74, 0, g); [[-0.82, 0.3], [0.82, 0.3], [-0.82, -0.3], [0.82, -0.3]].forEach(([x, z]) => box(0.05, 0.72, 0.05, M.black, x, 0.36, z, g)); box(1.64, 0.3, 0.02, M.black, 0, 0.52, -0.36, g); box(1.7, 0.05, 0.04, M.black, 0, 0.7, 0.3, g);
  const bar = (c, W, H, t, col) => { c.fillStyle = '#060b12'; c.fillRect(0, 0, W, H); txt(c, t, 14, 30, 22, col); };
  monitor(g, -0.56, 1.1, -0.2, 0.52, 0.3, 0.32, (c, W, H) => { bar(c, W, H, 'POWER', '#ffc928'); for (let i = 0; i < 6; i++) { c.fillStyle = '#12303f'; c.fillRect(14, 50 + i * 26, W - 28, 16); c.fillStyle = i === 4 ? '#ffb020' : '#35ff7a'; c.fillRect(14, 50 + i * 26, (W - 28) * (0.35 + ((i * 37) % 50) / 100), 16); } });
  monitor(g, 0, 1.1, -0.28, 0.52, 0.3, 0, (c, W, H) => { bar(c, W, H, 'NETWORK', '#2ee6ff'); c.strokeStyle = '#2ee6ff'; c.lineWidth = 2; const n = [[60, 90], [190, 60], [320, 90], [120, 170], [260, 170]]; [[0, 1], [1, 2], [0, 3], [1, 3], [1, 4], [2, 4]].forEach(([a, b]) => { c.beginPath(); c.moveTo(...n[a]); c.lineTo(...n[b]); c.stroke(); }); n.forEach(([x, y], i) => { c.fillStyle = i === 4 ? '#ffb020' : '#35ff7a'; c.beginPath(); c.arc(x, y, 12, 0, 7); c.fill(); }); });
  monitor(g, 0.56, 1.1, -0.2, 0.52, 0.3, -0.32, (c, W, H) => { bar(c, W, H, 'PAGER  ·  2 OPEN', '#ff3fb4'); [['Rack GA-03 hot', '#ffb020'], ['Drive failed GA-01', '#ff5767'], ['Filter due CRAC-1', '#9fb4c4']].forEach(([t, col], i) => { c.fillStyle = '#0d1622'; c.fillRect(14, 48 + i * 52, W - 28, 44); c.fillStyle = col; c.fillRect(14, 48 + i * 52, 6, 44); txt(c, t, 30, 77 + i * 52, 20, '#dfe9f0', 600); }); });
  cyl(0.025, 0.025, 0.36, M.plastic, 0, 0.93, -0.33, g); box(1.2, 0.03, 0.04, M.plastic, 0, 1.0, -0.33, g); rbox(0.26, 0.012, 0.2, 0.004, M.plastic, 0, 0.762, -0.3, g);
  rbox(0.44, 0.018, 0.14, 0.004, M.plastic, 0, 0.766, 0.12, g); const keys = []; for (let r = 0; r < 4; r++) for (let k = 0; k < 14; k++) keys.push([-0.195 + k * 0.03, 0.777, 0.075 + r * 0.03, 0.024, 0.004, 0.024]); inst(G.box, paint('#2c2f33'), keys, g); rbox(0.06, 0.03, 0.1, 0.012, M.plastic, 0.34, 0.77, 0.12, g);
  cyl(0.04, 0.035, 0.09, paint('#2ee6ff', { roughness: 0.3 }), -0.5, 0.8, 0.15, g, 'y', 18); torus(0.028, 0.006, paint('#2ee6ff', { roughness: 0.3 }), -0.455, 0.8, 0.15, g, 'z', Math.PI * 2, 14);
  // chair
  const ch = new THREE.Group(); ch.position.set(0.1, 0, 0.75); ch.rotation.y = 2.8; g.add(ch); for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2, leg = box(0.3, 0.025, 0.04, M.plastic, Math.cos(a) * 0.15, 0.06, Math.sin(a) * 0.15, ch); leg.rotation.y = -a; sphere(0.028, M.rubber, Math.cos(a) * 0.3, 0.028, Math.sin(a) * 0.3, ch, 1, 1, 1, 10); }
  cyl(0.025, 0.025, 0.36, M.chrome, 0, 0.25, 0, ch); rbox(0.48, 0.07, 0.46, 0.03, paint('#22262b', { roughness: 0.9 }), 0, 0.47, 0, ch); const bk = rbox(0.44, 0.56, 0.06, 0.03, paint('#22262b', { roughness: 0.9 }), 0, 0.86, -0.22, ch); bk.rotation.x = -0.12; box(0.05, 0.3, 0.03, M.plastic, 0, 0.58, -0.22, ch); [-1, 1].forEach(s => { box(0.03, 0.2, 0.03, M.plastic, s * 0.26, 0.58, 0, ch); rbox(0.06, 0.025, 0.26, 0.01, M.plastic, s * 0.26, 0.69, 0, ch); });
  return g;
}
/** ISP demarc: provider boxes on a backboard with yellow conduit. */
export function demarc(o = {}) {
  const g = new THREE.Group(), up = o.state !== 'down'; rbox(2.2, 2.8, 0.12, 0.01, paint('#aeb4ba', { roughness: 0.9 }), 0, 1.4, -0.08, g); rbox(1.8, 1.3, 0.02, 0.004, M.wood, 0, 1.5, -0.01, g);
  [['SUMMIT FIBER', '10G', '#1e63d0', -0.5, true], ['PRAIRIE BROADBAND', '1G', '#3d9b47', 0.35, up]].forEach(([n, sp, c, x, ok]) => { rbox(0.6, 0.8, 0.2, 0.012, M.grey, x, 1.55, 0.1, g); rbox(0.56, 0.76, 0.012, 0.008, M.grey, x, 1.55, 0.206, g); [-0.25, 0.25].forEach(k => cyl(0.008, 0.008, 0.05, M.steel, x - 0.3, 1.55 + k, 0.2, g)); cyl(0.014, 0.014, 0.012, M.chrome, x + 0.22, 1.55, 0.216, g, 'z', 12);
    at(label(n, 0.46, 0.07, { bg: c, color: '#fff', px: 384, size: 0.5 }), x, 1.82, 0.2125, g); at(label(sp + (ok ? '  ·  LINK UP' : '  ·  NO LIGHT'), 0.4, 0.05, { color: '#20242a', px: 384, size: 0.6 }), x, 1.72, 0.2125, g);
    leds([[x - 0.18, 1.3, 0.213, 0.03, 0.012, 0.001, ok ? LED.green : LED.red], [x - 0.13, 1.3, 0.213, 0.03, 0.012, 0.001, ok ? LED.green : LED.off], [x - 0.08, 1.3, 0.213, 0.03, 0.012, 0.001, LED.blue]], g); glow(ok ? LED.green : LED.red, 0.1, x - 0.18, 1.3, 0.23, g);
    pipe([[x - 0.1, 1.95, 0.1], [x - 0.1, 2.6, 0.1], [x - 0.1, 2.6, -0.02]], 0.022, paint('#f2c200'), g, 0.06); pipe([[x + 0.1, 1.15, 0.1], [x + 0.1, 0.95, 0.1], [x + 0.1 + 0.3, 0.95, 0.04]], 0.012, paint(CABLE.smf), g, 0.04); });
  // slack coil, ground bar, splice tray
  torus(0.11, 0.008, paint(CABLE.smf), -0.05, 1.05, 0.012, g, 'z', Math.PI * 2, 30); torus(0.1, 0.008, paint(CABLE.smf), -0.05, 1.05, 0.024, g, 'z', Math.PI * 2, 30); box(0.5, 0.04, 0.008, M.copper, 0.45, 0.95, 0.008, g); for (let i = 0; i < 6; i++) cyl(0.008, 0.008, 0.01, M.steel, 0.26 + i * 0.075, 0.95, 0.016, g, 'z', 6);
  tube([[0.45, 0.93, 0.01], [0.5, 0.7, 0.01], [0.5, 0.1, 0.0]], 0.006, M.green, g, 12, 6); at(label('DEMARC  ·  PROVIDER HANDOFF', 0.7, 0.06, { bg: '#16191d', color: '#e8ecef', border: '#8f969e', px: 512, size: 0.5 }), 0, 2.25, 0.001, g);
  return g;
}
/** Floor space you can buy: taped-off strip with belt barriers and a sign. */
export function floorBuy() {
  const g = new THREE.Group(), L = 1.26, Dp = 1.3; rbox(L + 0.8, 0.04, Dp + 0.8, 0.004, paint('#b9bcc0', { roughness: 0.7 }), 0, -0.02, 0, g); box(L, 0.002, Dp, paint('#d6c06a', { roughness: 0.8, transparent: true, opacity: 0.35 }), 0, 0.001, 0, g).castShadow = false;
  [[L, 0.06, 0, Dp / 2], [L, 0.06, 0, -Dp / 2]].forEach(([a, b, x, z]) => { const m = box(a, 0.003, b, stripe, x, 0.002, z, g); }); [-1, 1].forEach(s => { const m = box(0.06, 0.003, Dp, stripe.clone(), s * L / 2, 0.002, 0, g); m.material.map = stripe.map.clone(); m.material.map.rotation = Math.PI / 2; m.material.map.needsUpdate = true; });
  const posts = [[-L / 2, Dp / 2], [L / 2, Dp / 2], [L / 2, -Dp / 2], [-L / 2, -Dp / 2]]; posts.forEach(([x, z]) => { cyl(0.16, 0.17, 0.03, M.rubber, x, 0.015, z, g, 'y', 24); cyl(0.03, 0.03, 0.92, M.yellow, x, 0.49, z, g, 'y', 14); cyl(0.045, 0.045, 0.09, M.plastic, x, 0.95, z, g, 'y', 14); });
  posts.forEach(([x, z], i) => { const [x2, z2] = posts[(i + 1) % 4]; const b = box(Math.hypot(x2 - x, z2 - z) - 0.08, 0.05, 0.003, stripe, (x + x2) / 2, 0.93, (z + z2) / 2, g); b.rotation.y = Math.atan2(-(z2 - z), x2 - x); });
  const sg = new THREE.Group(); sg.position.set(0, 0, Dp / 2 + 0.2); g.add(sg); cyl(0.14, 0.15, 0.02, M.rubber, 0, 0.01, 0, sg, 'y', 20); cyl(0.012, 0.012, 1.1, M.steel, 0, 0.56, 0, sg); rbox(0.5, 0.34, 0.012, 0.006, M.white, 0, 1.24, 0, sg); at(label('FLOOR SPACE\n+2 RACK SLOTS\n$2,500', 0.46, 0.3, { color: '#15181c', px: 512, size: 0.2 }), 0, 1.24, 0.0065, sg);
  return g;
}
/** Small room props: crash cart, step ladder, fire extinguisher. */
export function props() {
  const g = new THREE.Group();
  // crash cart with monitor and keyboard
  const c = new THREE.Group(); c.position.set(-0.7, 0, 0); g.add(c); [[-0.25, -0.2], [0.25, -0.2], [-0.25, 0.2], [0.25, 0.2]].forEach(([x, z]) => { cyl(0.035, 0.035, 0.025, M.rubber, x, 0.035, z, c, 'x', 14); box(0.03, 0.92, 0.03, M.steel, x, 0.53, z, c); }); [0.14, 0.55, 0.98].forEach(y => rbox(0.56, 0.025, 0.46, 0.006, M.greyDark, 0, y, 0, c)); box(0.02, 0.04, 0.5, M.steel, 0.3, 1.02, 0, c);
  monitor(c, 0, 1.25, -0.1, 0.4, 0.24, 0, (k, W, H) => { k.fillStyle = '#04080c'; k.fillRect(0, 0, W, H); ['$ ipmitool chassis status', 'System Power : on', 'Drive Fault  : true', 'Cooling Fault: false', '$ _'].forEach((s, i) => { k.fillStyle = i === 2 ? '#ffb020' : '#7dffbe'; k.font = '500 15px monospace'; k.fillText(s, 10, 26 + i * 22); }); });
  rbox(0.4, 0.016, 0.14, 0.004, M.plastic, 0, 1.0, 0.1, c); rbox(0.36, 0.09, 0.3, 0.01, paint('#c62828'), 0, 0.61, 0, c); box(0.12, 0.02, 0.03, M.plastic, 0, 0.665, 0, c); tube([[0.2, 1.0, 0.1], [0.3, 0.8, 0.2], [0.26, 0.5, 0.22], [0.3, 0.2, 0.2]], 0.005, paint(CABLE.cat6), c, 20, 6);
  // step ladder
  const l = new THREE.Group(); l.position.set(0.25, 0, 0); g.add(l); [-1, 1].forEach(s => { const a = box(0.03, 1.5, 0.06, M.alu, s * 0.2, 0.72, 0.2, l); a.rotation.x = -0.27; const b = box(0.03, 1.5, 0.03, M.alu, s * 0.2, 0.72, -0.2, l); b.rotation.x = 0.27; rbox(0.04, 0.03, 0.08, 0.008, M.rubber, s * 0.2, 0.015, 0.4, l); rbox(0.04, 0.03, 0.06, 0.008, M.rubber, s * 0.2, 0.015, -0.4, l); });
  for (let i = 0; i < 4; i++) box(0.4, 0.025, 0.09, M.alu, 0, 0.28 + i * 0.3, 0.33 - i * 0.082, l); rbox(0.46, 0.04, 0.24, 0.008, M.orange, 0, 1.43, 0, l); at(hazard(0.07, '!'), 0.202 + 0.016, 0.9, 0.16, l, Math.PI / 2);
  // fire extinguisher on a stand
  const e = new THREE.Group(); e.position.set(0.95, 0, 0); g.add(e); rbox(0.26, 0.03, 0.26, 0.006, M.red, 0, 0.015, 0, e); box(0.03, 0.9, 0.03, M.red, 0, 0.45, -0.1, e); cyl(0.075, 0.075, 0.42, paint('#c8171c', { metalness: 0.4, roughness: 0.3 }), 0, 0.27, 0, e, 'y', 24); sphere(0.075, paint('#c8171c', { metalness: 0.4, roughness: 0.3 }), 0, 0.48, 0, e, 1, 0.6, 1); cyl(0.02, 0.025, 0.06, M.steel, 0, 0.54, 0, e); box(0.02, 0.012, 0.12, M.plastic, 0, 0.58, 0.03, e); box(0.02, 0.012, 0.1, M.plastic, 0, 0.555, 0.04, e).rotation.x = 0.3;
  tube([[0, 0.54, -0.02], [0.05, 0.5, -0.06], [0.085, 0.3, -0.03], [0.085, 0.14, 0]], 0.009, M.rubber, e, 16, 7); cyl(0.018, 0.012, 0.1, M.plastic, 0.085, 0.1, 0, e); at(label('CLEAN AGENT\nSAFE FOR SERVERS', 0.12, 0.09, { bg: '#fff', color: '#111', px: 256, size: 0.24 }), 0, 0.3, 0.0755, e); rbox(0.22, 0.22, 0.008, 0.006, M.red, 0, 1.0, -0.1, e); at(label('FIRE', 0.18, 0.08, { color: '#fff', px: 128, size: 0.8 }), 0, 1.0, -0.095, e);
  return g;
}

// ---------- dock ----------
function profileSolid(pts, width, mat, bevel = 0.04) { const s = new THREE.Shape(); pts.forEach(([z, y], i) => s[i ? 'lineTo' : 'moveTo'](z, y)); s.closePath(); const geo = new THREE.ExtrudeGeometry(s, { depth: width - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 6 }); geo.translate(0, 0, -(width - bevel * 2) / 2); geo.rotateY(Math.PI / 2); const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; return m; }
function wheel(g, x, y, z, r = 0.36, w = 0.26) { const t = new THREE.Group(); t.position.set(x, y, z); g.add(t); const tire = new THREE.Mesh(new THREE.TorusGeometry(r - 0.11, 0.11, 12, 28), M.rubber); tire.rotation.y = Math.PI / 2; tire.scale.z = w / 0.22; tire.castShadow = true; t.add(tire); cyl(r - 0.12, r - 0.12, w * 0.7, paint('#b9bec4', { metalness: 0.9, roughness: 0.3 }), 0, 0, 0, t, 'x', 20); cyl(0.06, 0.06, w * 0.75, M.steel, 0, 0, 0, t, 'x', 12); const nuts = []; for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283; nuts.push([Math.sign(x) * w * 0.37, Math.cos(a) * 0.1, Math.sin(a) * 0.1, 0.02, 0.015, 0.02, 0, 0, Math.PI / 2]); } inst(G.cyl6, M.steel, nuts, t); return t; }
/** The service van: the fast-travel vehicle parked at the dock. Front faces -z. */
export function van() {
  const g = new THREE.Group(), W = 1.95, body = paint('#f1f3f5', { metalness: 0.5, roughness: 0.25 }), dark = M.plastic;
  const b = profileSolid([[2.45, 0.42], [2.45, 2.2], [2.38, 2.3], [-0.85, 2.3], [-1.3, 2.18], [-1.92, 1.38], [-2.38, 1.22], [-2.48, 0.9], [-2.48, 0.42]].map(([z, y]) => [-z, y]), W, body, 0.03); g.add(b);
  // glass
  const ws = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.26, 1.0), M.glassDark); ws.rotation.order = 'YXZ'; ws.rotation.set(0.66, Math.PI, 0); ws.position.set(0, 1.78 + 0.613 * 0.036, -1.61 - 0.79 * 0.036); g.add(ws);
  [-1, 1].forEach(s => { const sh = new THREE.Shape(); [[-1.2, 2.1], [-0.72, 2.1], [-0.72, 1.42], [-1.72, 1.42]].forEach(([z, y], i) => sh[i ? 'lineTo' : 'moveTo'](-z, y)); const m = new THREE.Mesh(new THREE.ShapeGeometry(sh), M.glassDark); m.rotation.y = Math.PI / 2; m.scale.z = 1; m.position.x = s * (W / 2 + 0.002); if (s < 0) { m.rotation.y = -Math.PI / 2; m.scale.x = -1; } g.add(m);
    // door seams, handles, mirrors, trim
    [[-0.66, 1.5], [0.55, 1.75]].forEach(([z, hh]) => box(0.004, hh, 0.012, paint('#9aa0a6'), s * (W / 2 + 0.002), 0.5 + hh / 2, z, g)); box(0.004, 0.012, 1.2, paint('#9aa0a6'), s * (W / 2 + 0.002), 2.14, -0.05, g); rbox(0.03, 0.03, 0.14, 0.01, dark, s * (W / 2 + 0.015), 1.25, -0.8, g); rbox(0.03, 0.03, 0.14, 0.01, dark, s * (W / 2 + 0.015), 1.25, 0.4, g);
    rbox(0.12, 0.22, 0.08, 0.03, dark, s * (W / 2 + 0.13), 1.55, -1.62, g); box(0.14, 0.03, 0.03, dark, s * (W / 2 + 0.06), 1.5, -1.6, g); box(0.02, 0.14, 4.7, dark, s * (W / 2 + 0.004), 0.55, 0, g);
    // company stripe
    at(label('HYPERSCALE   FIELD SERVICE', 2.2, 0.26, { bg: '#0a1626', color: '#2ee6ff', px: 1024, size: 0.46, font: '"Chakra Petch",' + FONT }), s * (W / 2 + 0.004), 1.25, 1.2, g, s * Math.PI / 2); box(0.003, 0.04, 2.2, paint('#ff3fb4', { emissive: '#40102c' }), s * (W / 2 + 0.005), 1.08, 1.2, g);
    [[-1.55], [1.55]].forEach(([z]) => { wheel(g, s * (W / 2 - 0.13), 0.36, z); const arch = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.04, 8, 20, Math.PI), dark); arch.rotation.y = Math.PI / 2; arch.position.set(s * (W / 2 + 0.005), 0.4, z); g.add(arch); }); });
  // front: grille, lights, bumper, plate
  rbox(W - 0.06, 0.3, 0.14, 0.04, dark, 0, 0.58, -2.5, g); rbox(1.0, 0.22, 0.04, 0.01, dark, 0, 1.0, -2.5, g); for (let i = 0; i < 4; i++) box(0.96, 0.012, 0.01, M.chrome, 0, 0.93 + i * 0.045, -2.522, g); rbox(0.16, 0.05, 0.02, 0.01, M.chrome, 0, 1.16, -2.48, g);
  [-1, 1].forEach(s => { rbox(0.3, 0.16, 0.06, 0.03, led('#fdfbf0'), s * 0.75, 1.03, -2.49, g).castShadow = false; rbox(0.3, 0.05, 0.05, 0.02, led('#ffb020'), s * 0.75, 0.9, -2.5, g); rbox(0.1, 0.5, 0.04, 0.02, led('#d81f2a'), s * (W / 2 - 0.1), 1.5, 2.475, g); });
  at(label('HS-2210', 0.36, 0.11, { bg: '#f4f4f0', color: '#15181c', border: '#15181c', px: 256, size: 0.7 }), 0, 0.6, -2.572, g, Math.PI); rbox(W - 0.06, 0.24, 0.14, 0.04, dark, 0, 0.52, 2.47, g); at(label('HS-2210', 0.36, 0.11, { bg: '#f4f4f0', color: '#15181c', border: '#15181c', px: 256, size: 0.7 }), 0, 0.85, 2.483, g);
  // rear doors
  box(0.012, 1.6, 0.004, paint('#9aa0a6'), 0, 1.35, 2.482, g); [-1, 1].forEach(s => { rbox(0.03, 0.14, 0.03, 0.01, dark, s * 0.08, 1.25, 2.49, g); plane(0.62, 0.5, M.glassDark, s * 0.44, 1.8, 2.483, g); });
  // roof rack with a ladder, amber beacon
  [-0.2, 1.6].forEach(z => { box(W - 0.1, 0.03, 0.04, M.alu, 0, 2.42, z, g); [-1, 1].forEach(s => box(0.03, 0.12, 0.04, M.alu, s * (W / 2 - 0.12), 2.36, z, g)); }); [-0.2, 0.2].forEach(x => box(0.04, 0.025, 2.4, M.alu, x - 0.4, 2.45, 0.7, g)); for (let i = 0; i < 8; i++) box(0.4, 0.02, 0.03, M.alu, -0.4, 2.45, -0.35 + i * 0.3, g);
  cyl(0.07, 0.08, 0.08, led('#ffb020'), 0.5, 2.35, -0.6, g, 'y', 16).castShadow = false; glow('#ffb020', 0.3, 0.5, 2.4, -0.6, g);
  box(W - 0.4, 0.2, 4.0, M.plastic, 0, 0.36, 0, g);
  return g;
}
/** Hand pallet jack. */
export function palletJack() {
  const g = new THREE.Group(), ym = paint('#f0b400', { metalness: 0.3, roughness: 0.45 }); [-1, 1].forEach(s => { rbox(0.16, 0.05, 1.15, 0.012, ym, s * 0.19, 0.085, 0.1, g); const tip = rbox(0.16, 0.03, 0.14, 0.012, ym, s * 0.19, 0.07, 0.72, g); tip.rotation.x = 0.15; cyl(0.04, 0.04, 0.09, paint('#d8d2c0'), s * 0.19, 0.04, 0.55, g, 'x', 14); });
  rbox(0.54, 0.1, 0.16, 0.015, ym, 0, 0.11, -0.5, g); rbox(0.26, 0.32, 0.16, 0.02, ym, 0, 0.3, -0.54, g); cyl(0.045, 0.045, 0.3, M.chrome, 0, 0.36, -0.62, g, 'y', 16); cyl(0.06, 0.06, 0.1, M.steel, 0, 0.18, -0.62, g, 'y', 16);
  [-1, 1].forEach(s => cyl(0.09, 0.09, 0.05, paint('#2a2c30'), s * 0.07, 0.09, -0.66, g, 'x', 20)); cyl(0.015, 0.015, 0.2, M.steel, 0, 0.09, -0.66, g, 'x', 8);
  // tiller
  const t = new THREE.Group(); t.position.set(0, 0.48, -0.64); t.rotation.x = -0.35; g.add(t); cyl(0.022, 0.022, 0.75, M.plastic, 0, 0.375, 0, t, 'y', 12); tube([[0, 0.75, 0], [-0.16, 0.78, 0], [-0.18, 0.92, 0], [0, 0.96, 0], [0.18, 0.92, 0], [0.16, 0.78, 0], [0, 0.75, 0]], 0.016, M.plastic, t, 40, 8); rbox(0.03, 0.1, 0.012, 0.004, M.red, 0, 0.86, 0.02, t);
  at(hazard(0.07, '!'), 0, 0.33, -0.459, g); at(label('2500 kg', 0.16, 0.04, { color: '#15181c', px: 128, size: 0.8 }), 0, 0.22, -0.459, g); return g;
}
function pallet(g, y = 0) { const top = [], bot = []; for (let i = 0; i < 7; i++) top.push([0, y + 0.132, -0.555 + i * 0.185, 1.0, 0.022, 0.1]); for (let i = 0; i < 3; i++) { bot.push([0, y + 0.011, -0.55 + i * 0.55, 1.0, 0.022, 0.1]); top.push([-0.45 + i * 0.45, y + 0.072, 0, 0.09, 0.1, 1.2]); } inst(G.box, M.wood, top, g); inst(G.box, M.wood, bot, g); }
/** A rack kit as delivered: on a pallet, wrapped, with corner guards and labels. */
export function palletKit() {
  const g = new THREE.Group(); pallet(g); rbox(0.6, 2.0, 1.07, 0.01, M.black, 0, 1.145, 0, g); rbox(0.66, 2.04, 1.13, 0.03, M.wrap, 0, 1.165, 0, g).castShadow = false;
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => { box(0.07, 2.0, 0.012, M.card, a * 0.3, 1.16, b * 0.573, g); box(0.012, 2.0, 0.07, M.card, a * 0.337, 1.16, b * 0.535, g); }); rbox(0.7, 0.05, 1.17, 0.008, M.card, 0, 2.19, 0, g); [0.6, 1.7].forEach(y => { box(0.685, 0.02, 1.155, M.rubber, 0, y, 0, g); });
  at(label('RACK KIT  ·  42U\nSHIP TO: GARAGE BAY\nPO 2210-0418', 0.36, 0.24, { bg: '#fff', color: '#111', px: 512, size: 0.2 }), 0, 1.4, 0.582, g); at(label('FRAGILE\nTHIS SIDE UP', 0.26, 0.14, { bg: '#d8422b', color: '#fff', px: 256, size: 0.3 }), 0, 1.02, 0.582, g); at(hazard(0.12, '!'), 0.2, 0.75, 0.582, g);
  // cartons of servers stacked beside it
  const c = new THREE.Group(); c.position.set(1.15, 0, 0); g.add(c); pallet(c); [[0, 0.145, 0], [0, 0.365, 0], [0, 0.585, 0], [0.0, 0.805, 0.2]].forEach(([x, y, z], i) => carton(c, x, y, z + (i < 3 ? -0.15 : 0), 0.62, 0.2, 0.86, i === 3 ? 0.3 : (i % 2 ? 0.03 : -0.02))); carton(c, 0, 0.145, 0.42, 0.62, 0.42, 0.3, 0);
  return g;
}
function carton(g, x, y, z, w, h, d, ry = 0, open = false) { const c = new THREE.Group(); c.position.set(x, y, z); c.rotation.y = ry; g.add(c); if (!open) rbox(w, h, d, 0.004, M.card, 0, h / 2, 0, c); box(0.05, 0.001, d + 0.002, paint('#d9c9a0', { roughness: 0.3 }), 0, h + 0.0006, 0, c); box(0.05, h * 0.3, 0.001, paint('#d9c9a0', { roughness: 0.3 }), 0, h * 0.85, d / 2 + 0.0006, c);
  at(label('EDGE WEB 1U', w * 0.5, h * 0.3, { color: '#3a2a16', px: 256, size: 0.6 }), -w * 0.2, h * 0.5, d / 2 + 0.001, c); const ar = at(label('↑↑', h * 0.3, h * 0.3, { color: '#3a2a16', px: 64, size: 0.8 }), w * 0.36, h * 0.5, d / 2 + 0.001, c); return c; }
/** A server being unboxed: open carton, foam end caps, the server lifted half out. */
export function unboxing() {
  const g = new THREE.Group(), w = 0.62, h = 0.2, d = 0.9; [[w, 0.004, d, 0, 0.002, 0], [w, h, 0.004, 0, h / 2, d / 2], [w, h, 0.004, 0, h / 2, -d / 2], [0.004, h, d, w / 2, h / 2, 0], [0.004, h, d, -w / 2, h / 2, 0]].forEach(([a, b, c, x, y, z]) => box(a, b, c, M.card, x, y, z, g));
  [[w, d / 2, 0, d / 2, 2.2, 'x'], [w, d / 2, 0, -d / 2, -2.2, 'x']].forEach(([a, b, x, z, r]) => { const f = new THREE.Group(); f.position.set(x, h, z); f.rotation.x = r > 0 ? -2.3 : 2.3; g.add(f); box(a, 0.004, b, M.card, 0, 0, r > 0 ? -b / 2 : b / 2, f); });
  [-1, 1].forEach(s => { const f = new THREE.Group(); f.position.set(s * w / 2, h, 0); f.rotation.z = s * 2.1; g.add(f); box(0.2, 0.004, d, M.card, s * -0.1, 0, 0, f); });
  const foam = paint('#f4f4f1', { roughness: 0.95 }); [-1, 1].forEach(s => { rbox(w - 0.02, h - 0.03, 0.09, 0.01, foam, 0, h / 2, s * (d / 2 - 0.05), g); });
  const sv = server('web1'); sv.position.set(0, 0.12, 0.36); sv.rotation.x = 0.16; g.add(sv); rbox(0.5, 0.004, 0.76, 0.002, M.wrap, 0, 0.17, 0, g).castShadow = false;
  rbox(0.3, 0.03, 0.2, 0.004, M.card, 0.55, 0.015, 0.1, g); at(label('RAIL KIT', 0.2, 0.05, { color: '#3a2a16', px: 128, size: 0.7 }), 0.55, 0.031, 0.1, g, 0, -Math.PI / 2);
  [-1, 1].forEach(s => box(0.012, 0.03, 0.7, M.steel, 0.95 + s * 0.05, 0.015, 0, g)); tube([[0.4, 0.004, -0.3], [0.5, 0.006, -0.38], [0.62, 0.004, -0.3], [0.7, 0.006, -0.36]], 0.004, M.rubber, g, 20, 6);
  return g;
}
/** Roll-up dock door, half open, with bollards and a control box. */
export function dockDoor() {
  const g = new THREE.Group(), W = 4.2, H = 3.4, wall = paint('#b9bdc2', { roughness: 0.9 }); [-1, 1].forEach(s => rbox(0.9, H + 0.6, 0.2, 0.01, wall, s * (W / 2 + 0.45), (H + 0.6) / 2, 0, g)); rbox(W + 1.8, 0.6, 0.2, 0.01, wall, 0, H + 0.3, 0, g); rbox(W + 2.2, 0.06, 2.4, 0.005, M.concrete, 0, -0.03, 0.6, g);
  [-1, 1].forEach(s => box(0.09, H, 0.14, M.steel, s * (W / 2 - 0.02), H / 2, 0.14, g)); cyl(0.26, 0.26, W, M.steel, 0, H + 0.02, 0.2, g, 'x', 24); box(W + 0.2, 0.6, 0.02, M.grey, 0, H + 0.05, 0.47, g); box(W + 0.2, 0.02, 0.5, M.grey, 0, H + 0.34, 0.22, g);
  const slats = [], open = 1.5; for (let y = open; y < H - 0.15; y += 0.09) slats.push([0, y + 0.045, 0.14, W - 0.1, 0.082, 0.022]); inst(G.box, paint('#8d949b', { metalness: 0.7, roughness: 0.4 }), slats, g); box(W - 0.08, 0.08, 0.05, M.rubber, 0, open, 0.14, g); const hz = box(W - 0.1, 0.06, 0.004, stripe.clone(), 0, open + 0.07, 0.154, g); hz.material.map = stripe.map.clone(); hz.material.map.repeat.set(24, 1); hz.material.map.needsUpdate = true;
  for (let i = 0; i < 2; i++) { const s = i ? 1 : -1; cyl(0.1, 0.1, 1.0, M.yellow, s * (W / 2 + 0.25), 0.5, 0.75, g, 'y', 20); sphere(0.1, M.yellow, s * (W / 2 + 0.25), 1.0, 0.75, g, 1, 0.5, 1); [0.55, 0.8].forEach(y => cyl(0.102, 0.102, 0.08, M.plastic, s * (W / 2 + 0.25), y, 0.75, g, 'y', 20)); rbox(0.25, 0.5, 0.12, 0.02, M.rubber, s * (W / 2 - 0.3), 0.3, -0.16, g); }
  const fz = box(W, 0.004, 0.3, stripe.clone(), 0, 0.003, 0.4, g); fz.material.map = stripe.map.clone(); fz.material.map.repeat.set(20, 1); fz.material.map.needsUpdate = true;
  rbox(0.16, 0.3, 0.09, 0.01, M.yellow, W / 2 + 0.5, 1.4, 0.145, g); [['#3d9b47', 0.09], ['#c62828', 0], ['#111', -0.09]].forEach(([c, dy]) => cyl(0.03, 0.03, 0.02, paint(c), W / 2 + 0.5, 1.4 + dy, 0.2, g, 'z', 14)); pipe([[W / 2 + 0.5, 1.55, 0.13], [W / 2 + 0.5, H + 0.1, 0.13]], 0.012, M.steel, g);
  at(label('DOCK 1', 0.9, 0.28, { bg: '#16191d', color: '#e8ecef', border: '#8f969e', px: 512, size: 0.7, font: '"Chakra Petch",' + FONT }), 0, H + 0.33, 0.482, g); rbox(0.3, 0.14, 0.2, 0.03, M.plastic, -W / 2 - 0.4, H - 0.2, 0.22, g); box(0.26, 0.1, 0.004, led('#fff6dc'), -W / 2 - 0.4, H - 0.27, 0.22, g).rotation.x = Math.PI / 2; glow('#fff0c8', 0.6, -W / 2 - 0.4, H - 0.3, 0.26, g);
  return g;
}
/** Outside the dock: car, street light, power pole, fence. */
export function outside() {
  const g = new THREE.Group(); rbox(9, 0.08, 6.4, 0.01, paint('#3b3e43', { roughness: 0.95 }), 0, -0.04, 0, g); [-2.9, -0.3, 2.3].forEach(x => box(0.1, 0.002, 4.4, paint('#e8e8e2', { roughness: 0.8 }), x, 0.002, 0.6, g));
  // sedan
  const car = new THREE.Group(); car.position.set(-1.6, 0, 0.5); g.add(car); const cp = paint('#27507a', { metalness: 0.7, roughness: 0.22 }); car.add(profileSolid([[2.2, 0.35], [2.25, 0.75], [1.9, 0.92], [1.1, 0.98], [0.55, 1.42], [-0.75, 1.42], [-1.35, 0.95], [-2.15, 0.82], [-2.25, 0.6], [-2.2, 0.35]].map(([z, y]) => [-z, y]), 1.8, cp, 0.07));
  [-1, 1].forEach(s => { const sh = new THREE.Shape(); [[1.0, 0.98], [0.52, 1.36], [-0.7, 1.36], [-1.22, 0.96]].forEach(([z, y], i) => sh[i ? 'lineTo' : 'moveTo'](-z, y)); const m = new THREE.Mesh(new THREE.ShapeGeometry(sh), M.glassDark); m.rotation.y = s > 0 ? Math.PI / 2 : -Math.PI / 2; if (s < 0) m.scale.x = -1; m.position.x = s * 0.903; car.add(m); [-1.4, 1.35].forEach(z => wheel(car, s * 0.8, 0.32, z, 0.32, 0.22)); rbox(0.3, 0.1, 0.05, 0.02, led('#fdfbf0'), s * 0.6, 0.72, -2.2, car); rbox(0.3, 0.08, 0.05, 0.02, led('#d81f2a'), s * 0.6, 0.8, 2.22, car); box(0.003, 0.5, 0.01, paint('#16324e'), s * 0.902, 0.7, 0.0, car); });
  rbox(1.7, 0.2, 0.1, 0.04, M.plastic, 0, 0.42, -2.2, car); rbox(1.7, 0.2, 0.1, 0.04, M.plastic, 0, 0.42, 2.2, car);
  // street light
  const sl = new THREE.Group(); sl.position.set(2.9, 0, -2.2); g.add(sl); cyl(0.16, 0.2, 0.3, M.concrete, 0, 0.15, 0, sl, 'y', 16); cyl(0.05, 0.08, 5.6, M.steel, 0, 3.1, 0, sl, 'y', 14); pipe([[0, 5.8, 0], [0, 6.1, 0], [-1.2, 6.2, 0]], 0.04, M.steel, sl, 0.25); rbox(0.6, 0.08, 0.26, 0.03, M.greyDark, -1.4, 6.18, 0, sl); box(0.5, 0.01, 0.2, led('#fff3d6'), -1.4, 6.135, 0, sl); glow('#fff0c8', 1.6, -1.4, 6.1, 0, sl);
  // utility pole with transformer and lines
  const up = new THREE.Group(); up.position.set(-3.6, 0, -2.6); g.add(up); cyl(0.11, 0.15, 7.5, paint('#5a4632', { roughness: 0.95 }), 0, 3.75, 0, up, 'y', 12); box(2.0, 0.1, 0.12, paint('#5a4632', { roughness: 0.95 }), 0, 7.0, 0, up); [-0.85, 0, 0.85].forEach(x => { cyl(0.04, 0.05, 0.16, paint('#7a8a96', { roughness: 0.3 }), x, 7.13, 0, up, 'y', 10); tube([[x, 7.2, 0], [x + 0.3, 6.9, 2.5], [x + 0.6, 7.0, 5.0]], 0.012, M.rubber, up, 16, 5); });
  cyl(0.26, 0.26, 0.7, M.grey, 0.32, 5.9, 0, up, 'y', 18); cyl(0.27, 0.27, 0.04, M.greyDark, 0.32, 6.26, 0, up, 'y', 18); [-0.1, 0.1].forEach(dx => cyl(0.03, 0.04, 0.18, paint('#7a8a96'), 0.32 + dx, 6.36, 0, up)); tube([[0.32, 5.55, 0.2], [0.2, 4.5, 0.16], [0.14, 0.3, 0.16]], 0.025, M.rubber, up, 12, 6); at(hazard(0.22), 0, 1.7, 0.152, up);
  // chain-link fence
  const fz = -3.0; for (let x = -4.4; x <= 4.41; x += 2.2) { cyl(0.035, 0.035, 2.2, M.steel, x, 1.1, fz, g, 'y', 10); sphere(0.045, M.steel, x, 2.2, fz, g, 1, 0.6, 1, 8); } cyl(0.02, 0.02, 8.8, M.steel, 0, 2.1, fz, g, 'x', 8); cyl(0.02, 0.02, 8.8, M.steel, 0, 0.12, fz, g, 'x', 8);
  const fm = new THREE.MeshStandardMaterial({ color: '#b9bec4', metalness: 0.9, roughness: 0.4, transparent: true, alphaTest: 0.2, side: THREE.DoubleSide, alphaMap: canvasTex(64, 64, (c) => { c.fillStyle = '#000'; c.fillRect(0, 0, 64, 64); c.strokeStyle = '#fff'; c.lineWidth = 5; c.beginPath(); c.moveTo(0, 32); c.lineTo(32, 0); c.lineTo(64, 32); c.lineTo(32, 64); c.closePath(); c.stroke(); }, { data: true, repeat: [130, 30] }) }); plane(8.8, 2.0, fm, 0, 1.1, fz, g);
  at(label('PRIVATE PROPERTY\nHYPERSCALE DATA CENTER', 0.9, 0.36, { bg: '#fff', color: '#c62828', border: '#c62828', px: 512, size: 0.24 }), 1.1, 1.4, fz + 0.03, g);
  return g;
}

/** Workbench with spare-parts shelves: where ordered parts from the dock are stocked and servers get built. */
export function partsBench() {
  const g = new THREE.Group(), wood = paint('#b58a58', { roughness: 0.7 }), card = paint('#b08a5a', { roughness: 0.85 }), bag = paint('#c5c9d4', { metalness: 0.7, roughness: 0.35 });
  // bench: top, anti-static mat, legs, lower shelf, back board with a light and tools
  const bw = 1.7, bd = 0.75, by = 0.9; rbox(bw, 0.045, bd, 0.008, wood, 0, by, 0, g); rbox(1.1, 0.005, 0.56, 0.002, paint('#2d6fb3', { roughness: 0.8 }), -0.15, by + 0.025, 0.04, g);
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => { box(0.045, by - 0.02, 0.045, M.steel, a * (bw / 2 - 0.05), (by - 0.02) / 2, b * (bd / 2 - 0.05), g); cyl(0.03, 0.03, 0.012, M.rubber, a * (bw / 2 - 0.05), 0.006, b * (bd / 2 - 0.05), g, 'y', 10); });
  box(bw - 0.1, 0.025, bd - 0.12, M.greyDark, 0, 0.22, 0, g); [-1, 1].forEach(a => box(0.04, 0.04, bd - 0.1, M.steel, a * (bw / 2 - 0.05), 0.6, 0, g));
  [-1, 1].forEach(a => box(0.04, 0.85, 0.04, M.steel, a * (bw / 2 - 0.03), by + 0.44, -bd / 2 + 0.02, g)); box(bw - 0.02, 0.6, 0.012, paint('#d9d5c8', { roughness: 0.8 }), 0, by + 0.42, -bd / 2 + 0.02, g);
  const pegs = []; for (let x = -0.78; x <= 0.78; x += 0.06) for (let y = 0.18; y <= 0.66; y += 0.06) pegs.push([x, by + y, -bd / 2 + 0.027, 0.008, 0.008, 0.002]); inst(G.box, M.hole, pegs, g);
  rbox(bw, 0.03, 0.26, 0.006, M.greyDark, 0, by + 0.86, -bd / 2 + 0.13, g); box(bw - 0.2, 0.012, 0.03, led('#fff3d6'), 0, by + 0.838, -bd / 2 + 0.2, g); const lamp = new THREE.PointLight('#fff1d0', 0.9, 2.2, 2); lamp.position.set(0, by + 0.7, 0); g.add(lamp);
  [[-0.6, '#d13b2e', 0.2], [-0.52, '#2e7bd1', 0.16], [-0.44, '#e0a020', 0.18], [-0.36, '#2aa860', 0.14]].forEach(([x, c, l]) => { cyl(0.011, 0.011, 0.085, paint(c), x, by + 0.6, -bd / 2 + 0.045, g, 'y', 10); cyl(0.003, 0.003, l, M.steel, x, by + 0.6 - 0.04 - l / 2, -bd / 2 + 0.045, g, 'y', 6); });
  torus(0.07, 0.007, paint('#9b5cf0'), 0.3, by + 0.5, -bd / 2 + 0.04, g, 'z', Math.PI * 2, 24); torus(0.07, 0.007, paint('#2f6fd6'), 0.5, by + 0.5, -bd / 2 + 0.04, g, 'z', Math.PI * 2, 24); torus(0.06, 0.006, paint('#f2c200'), 0.68, by + 0.5, -bd / 2 + 0.04, g, 'z', Math.PI * 2, 24);
  // on the bench: label printer, parts tray, a boxed part
  rbox(0.16, 0.09, 0.14, 0.012, M.plastic, 0.66, by + 0.07, -0.18, g); box(0.1, 0.002, 0.06, M.white, 0.66, by + 0.03, -0.08, g); rbox(0.26, 0.03, 0.18, 0.006, paint('#30343a'), 0.6, by + 0.04, 0.2, g);
  const sticks = []; for (let i = 0; i < 6; i++) sticks.push([0.5 + i * 0.036, by + 0.062, 0.2, 0.006, 0.03, 0.13, 0, 0, 0, '#1f8a4c']); inst(G.box, new THREE.MeshStandardMaterial({ color: '#fff', roughness: 0.5 }), sticks, g);
  at(label('BUILD + UPGRADE BENCH', 0.5, 0.05, { bg: '#101317', color: '#2ee6ff', px: 512, size: 0.55 }), 0, by + 0.775, -bd / 2 + 0.03, g);
  // shelving units with labelled bins, bagged cards and boxed spares
  const BIN = [['GPU', '#ff3fb4'], ['MEMORY', '#2aa860'], ['DRIVES', '#f26a1b'], ['NETWORK', '#2ee6ff'], ['CPU', '#2e7bd1'], ['POWER', '#8a9097'], ['FANS', '#e0b020'], ['CABLES', '#9b5cf0']];
  const unit = (x0, rows) => { const s = new THREE.Group(); s.position.set(x0, 0, -0.12); g.add(s); const w = 1.0, d = 0.46, h = 1.95;
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => box(0.035, h, 0.035, paint('#2d5fa8', { metalness: 0.4, roughness: 0.5 }), a * (w / 2 - 0.018), h / 2, b * (d / 2 - 0.018), s));
    [0.14, 0.56, 0.98, 1.4, 1.82].forEach((y, r) => { box(w - 0.03, 0.022, d - 0.02, paint('#c9a26b', { roughness: 0.8 }), 0, y, 0, s); [-1, 1].forEach(b => box(w, 0.05, 0.012, paint('#e06a1a', { metalness: 0.3, roughness: 0.5 }), 0, y - 0.012, b * (d / 2 - 0.006), s)); const kind = rows[r]; if (!kind) return; const y0 = y + 0.011;
      if (kind[0] === 'bins') kind[1].forEach((bi, i) => { const [name, col] = BIN[bi], x = -w / 2 + 0.13 + i * 0.245; rbox(0.22, 0.15, 0.38, 0.012, paint(col, { roughness: 0.55 }), x, y0 + 0.075, 0, s); box(0.19, 0.004, 0.34, M.hole, x, y0 + 0.151, 0, s); at(label(name, 0.16, 0.05, { bg: '#f1f3f5', color: '#15181c', px: 256, size: 0.6 }), x, y0 + 0.07, 0.192, s);
        const r2 = rng(bi * 7 + r); for (let k = 0; k < 4; k++) box(0.05 + r2() * 0.08, 0.03, 0.08 + r2() * 0.1, k % 2 ? bag : card, x - 0.05 + r2() * 0.1, y0 + 0.15, -0.1 + k * 0.07, s).rotation.y = (r2() - 0.5) * 0.6; });
      if (kind[0] === 'cards') for (let i = 0; i < kind[1]; i++) { const x = -w / 2 + 0.1 + i * 0.075; rbox(0.045, 0.125, 0.29, 0.006, i % 3 === 2 ? bag : paint('#1c1e22', { metalness: 0.5, roughness: 0.4 }), x, y0 + 0.063, 0, s); box(0.047, 0.11, 0.004, M.steel, x, y0 + 0.058, 0.147, s); box(0.012, 0.012, 0.2, led('#7ad943'), x + 0.0235, y0 + 0.1, 0, s); }
      if (kind[0] === 'boxes') { const r2 = rng(r * 13 + x0 * 10); let x = -w / 2 + 0.06; while (x < w / 2 - 0.2) { const bw2 = 0.14 + r2() * 0.14, bh = 0.1 + r2() * 0.16, n = r2() > 0.6 ? 2 : 1; for (let k = 0; k < n; k++) { rbox(bw2, bh, 0.34, 0.004, card, x + bw2 / 2, y0 + bh / 2 + k * bh, 0, s); box(bw2 * 0.5, bh * 0.35, 0.002, M.white, x + bw2 / 2, y0 + bh * 0.55 + k * bh, 0.171, s); box(0.04, 0.003, 0.341, paint('#c9b48a'), x + bw2 / 2, y0 + bh + k * bh, 0, s); } x += bw2 + 0.02; } }
      if (kind[0] === 'psu') for (let i = 0; i < 9; i++) { const x = -w / 2 + 0.1 + (i % 5) * 0.09 + (i > 4 ? 0.04 : 0), yy = y0 + 0.022 + (i > 4 ? 0.042 : 0); box(0.076, 0.04, 0.24, M.steel, x, yy, 0, s); box(0.03, 0.03, 0.004, M.hole, x - 0.014, yy, 0.121, s); box(0.008, 0.03, 0.012, paint('#2aa860'), x + 0.028, yy, 0.124, s); } });
    return s; };
  const u1 = unit(1.5, [['boxes'], ['bins', [4, 5, 6, 7]], ['bins', [0, 1, 2, 3]], ['cards', 9], ['boxes']]); unit(2.56, [['boxes'], ['psu'], ['bins', [2, 3, 0, 1]], ['boxes'], null]);
  at(label('SPARE PARTS', 0.7, 0.09, { bg: '#101317', color: '#ff3fb4', px: 512, size: 0.6 }), 2.03, 2.08, 0.12, g); box(0.74, 0.11, 0.012, M.black, 2.03, 2.08, 0.112, g);
  // tote that just came from the dock
  const t = new THREE.Group(); t.position.set(0.95, 0, 0.75); t.rotation.y = -0.3; g.add(t); rbox(0.6, 0.3, 0.4, 0.02, paint('#2460a8', { roughness: 0.5 }), 0, 0.15, 0, t); box(0.55, 0.004, 0.35, M.hole, 0, 0.301, 0, t); [[-0.14, 0.24, 0.12], [0.1, 0.2, 0.16], [0.16, 0.14, 0.1]].forEach(([x, w2, h2], i) => rbox(w2, h2, 0.2, 0.004, i === 1 ? bag : card, x, 0.3 + h2 / 2 - 0.06, (i - 1) * 0.06, t));
  at(label('FROM DOCK', 0.3, 0.07, { bg: '#f5c400', color: '#111', px: 256, size: 0.6 }), 0, 0.16, 0.202, t);
  return g;
}
