// Racks: the 42U open frame, the sealed cabinet, and the core switch rack. Origin = floor centre, front faces +z.
import { THREE, U, RACK, M, LED, G, box, rbox, cyl, plane, tube, inst, leds, led, glow, label, at, screen, perfMat, paint, fan, canvasTex, torus, FONT } from './kit.js';
import { server, netSwitch, blank, brushPanel, plugs, rearPlugs, portBlock, jack, vent, SERVERS, CABLE, NIC } from './it.js';

const { W, D, H, RAIL, U0, UN, BODY } = RACK;
export const ZFACE = D / 2 - 0.075, ZREAR = ZFACE - 0.74;
const railTex = canvasTex(32, UN * 48, (g, w, h) => { g.fillStyle = '#b8bdc3'; g.fillRect(0, 0, w, h); for (let u = 0; u < UN; u++) { const y = h - (u + 1) * 48; g.fillStyle = '#0a0b0c'; [6, 22, 38].forEach(dy => g.fillRect(7, y + dy - 3 + 2, 9, 9)); g.fillStyle = '#25282c'; g.font = '700 12px Arial'; g.textAlign = 'center'; g.fillText(String(u + 1), 24, y + 30); g.fillStyle = '#8a9097'; g.fillRect(0, y, w, 1); } });
const railMat = new THREE.MeshStandardMaterial({ map: railTex, metalness: 0.8, roughness: 0.45 });
export const uY = u => U0 + (u - 1) * U;   // bottom of rack unit u (1 = lowest)

function pdu(g, side, live = true) { // vertical power strip at the back, A = red caps (left), B = blue caps (right)
  const p = new THREE.Group(); p.position.set(side * (W / 2 - 0.052), 1.04, -D / 2 + 0.105); g.add(p); const col = side < 0 ? '#c62828' : '#1e63d0', hh = 1.72;
  rbox(0.054, hh, 0.048, 0.004, M.black, 0, 0, 0, p); [-1, 1].forEach(s => rbox(0.056, 0.03, 0.05, 0.004, paint(col), 0, s * (hh / 2 - 0.015), 0, p));
  const sur = [], hole = [], L = []; for (let b = 0; b < 3; b++) for (let i = 0; i < 8; i++) { const y = -0.72 + b * 0.47 + i * 0.05; sur.push([0, y, -0.0245, 0.032, 0.024, 0.003]); hole.push([0, y, -0.0262, 0.024, 0.016, 0.0006]); }
  inst(G.box, paint('#3a3e44', { roughness: 0.6 }), sur, p); inst(G.box, M.hole, hole, p); for (let b = 0; b < 3; b++) { box(0.05, 0.006, 0.0008, paint(col), 0, -0.76 + b * 0.47, -0.0245, p); L.push([0.019, -0.76 + b * 0.47 + 0.415, -0.0248, 0.004, 0.004, 0.001, live ? LED.green : LED.off]); }
  const sc = screen(0.036, 0.022, (c, w, h) => { c.fillStyle = '#031018'; c.fillRect(0, 0, w, h); c.fillStyle = live ? '#7dffb0' : '#ff7a7a'; c.font = `700 ${h * 0.5}px ${FONT}`; c.textAlign = 'center'; c.fillText(live ? (side < 0 ? '11.4 A' : '10.9 A') : 'NO FEED', w / 2, h * 0.68); }, 128); at(sc, 0, 0.735, -0.0247, p, Math.PI);
  at(label(side < 0 ? 'A' : 'B', 0.03, 0.03, { color: '#fff', px: 64, size: 0.9 }), 0, 0.845, -0.0255, p, Math.PI); leds(L, p);
  tube([[0, hh / 2, 0], [0, hh / 2 + 0.06, 0.01], [-side * 0.03, H - 1.04 + 0.02, 0.05], [-side * 0.03, H - 1.04 + 0.3, 0.05]], 0.011, side < 0 ? M.rubber : paint('#1f3f8f', { roughness: 0.6 }), p, 20, 8);
  return p;
}
/** The bare cabinet. o.model rack1 (open frame) or rack2 (sealed), o.door 0..1, o.status led colour. */
export function rackFrame(o = {}) {
  const g = new THREE.Group(), sealed = o.model === 'rack2', hr = UN * U, yr = U0 + hr / 2;
  // base, castors, levelling feet
  box(W, 0.045, D, M.black, 0, 0.0775, 0, g);
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => { const x = sx * (W / 2 - 0.07), z = sz * (D / 2 - 0.09); cyl(0.027, 0.027, 0.022, M.rubber, x, 0.027, z, g, 'x', 16); cyl(0.01, 0.01, 0.026, M.steel, x, 0.027, z, g, 'x', 10); box(0.034, 0.02, 0.05, M.steel, x, 0.05, z, g);
    cyl(0.02, 0.022, 0.006, M.steel, sx * (W / 2 - 0.03), 0.003, sz * (D / 2 - 0.03), g, 'y', 12); cyl(0.006, 0.006, 0.055, M.steel, sx * (W / 2 - 0.03), 0.03, sz * (D / 2 - 0.03), g, 'y', 8); box(0.04, H - 0.1, 0.04, M.black, sx * (W / 2 - 0.02), 0.1 + (H - 0.1) / 2, sz * (D / 2 - 0.02), g); });
  // roof with brush cable entries and an exhaust grille
  box(W, 0.03, D, M.black, 0, H - 0.015, 0, g); [ZFACE - 0.05, -D / 2 + 0.12].forEach(z => { box(0.34, 0.004, 0.07, M.rubber, 0, H + 0.001, z, g); const b = []; for (let i = 0; i < 56; i++) b.push([-0.165 + i * 0.006, H + 0.004, z, 0.0016, 0.004, 0.064]); inst(G.box, paint('#2b2d31', { roughness: 0.95 }), b, g); });
  box(0.36, 0.0006, 0.36, M.hole, 0, H + 0.0004, 0.04, g); plane(0.36, 0.36, perfMat('#1d2023', 0.36, 0.36, 0.008), 0, H + 0.002, 0.04, g, 'y');
  // side braces
  [0.35, 1.05, 1.75].forEach(y => [-1, 1].forEach(s => box(0.02, 0.028, D - 0.08, M.black, s * (W / 2 - 0.0125), y, 0, g)));
  // mounting rails with square holes and unit numbers
  [ZFACE, ZREAR].forEach((z, k) => [-1, 1].forEach(s => { box(0.0205, hr, 0.002, railMat, s * (RAIL / 2 - 0.0102), yr, z - (k ? -0.001 : 0.001), g); box(0.002, hr, 0.045, M.steel, s * (RAIL / 2 + 0.0005), yr, z + (k ? 0.0225 : -0.0225), g); }));
  // cable managers down both front sides
  const fing = []; for (let u = 0; u < UN; u++) [-1, 1].forEach(s => fing.push([s * (W / 2 - 0.036), U0 + (u + 0.5) * U - U * 0.42, ZFACE + 0.03, 0.03, 0.005, 0.004])); inst(G.box, M.plastic, fing, g); [-1, 1].forEach(s => box(0.004, hr, 0.06, M.plastic, s * (W / 2 - 0.021), yr, ZFACE + 0.002, g));
  g.userData.pdus = [pdu(g, -1, o.feedA !== false), pdu(g, 1, o.feedB !== false)];
  if (sealed) { // side panels, split rear doors, exhaust collar
    [-1, 1].forEach(s => { [0.56, 1.5].forEach((y, i) => { rbox(0.012, 0.92, D - 0.1, 0.003, M.black, s * (W / 2 - 0.006), y, 0, g); box(0.014, 0.03, 0.06, M.plastic, s * (W / 2 - 0.004), y + (i ? -0.4 : 0.4), D / 2 - 0.18, g); }); });
    [-1, 1].forEach(s => { const dw = W / 2 - 0.022; plane(dw - 0.03, H - 0.22, perfMat('#1b1d20', dw - 0.03, H - 0.22, 0.0055), s * (dw / 2 + 0.002), H / 2 + 0.03, -D / 2 - 0.008, g, '-z'); [[dw, 0.03, 0, H - 0.07 - 0.0], [dw, 0.03, 0, 0.14]].forEach(([w, hh, , y]) => box(w, hh, 0.018, M.black, s * (dw / 2 + 0.002), y, -D / 2 - 0.008, g)); [0.012, dw - 0.008].forEach(x => box(0.022, H - 0.2, 0.018, M.black, s * (x + 0.002), H / 2 + 0.03, -D / 2 - 0.008, g)); });
    rbox(0.02, 0.14, 0.016, 0.004, M.plastic, 0.03, 1.05, -D / 2 - 0.02, g);
    [[W - 0.04, 0.012, 0, -0.06], [W - 0.04, 0.012, 0, -D / 2 + 0.02], [0.012, 0.44, -(W / 2 - 0.026), -D / 4 - 0.02], [0.012, 0.44, W / 2 - 0.026, -D / 4 - 0.02]].forEach(([w, d, x, z]) => box(w, 0.22, d, M.black, x, H + 0.11, z, g));
  }
  // front door on a hinge: frame, perforated mesh, swing handle, status light, ID plate
  const hinge = new THREE.Group(); hinge.position.set(-W / 2 + 0.012, 0, D / 2 + 0.012); g.add(hinge); const dw = W - 0.024, dh = H - 0.14, dy = 0.11 + dh / 2;
  [[0.0175, 0.035, dh], [dw - 0.0175, 0.035, dh]].forEach(([x, w, hh]) => rbox(w, hh, 0.022, 0.004, M.black, x, dy, 0, hinge)); [[dy + dh / 2 - 0.02, 0.04], [dy - dh / 2 + 0.02, 0.04], [dy, 0.02]].forEach(([y, hh]) => box(dw - 0.03, hh, 0.02, M.black, dw / 2, y, 0, hinge));
  plane(dw - 0.06, dh - 0.06, perfMat('#22252a', dw - 0.06, dh - 0.06, 0.0052), dw / 2, dy, 0.004, hinge);
  rbox(0.03, 0.2, 0.018, 0.005, M.plastic, dw - 0.018, dy, 0.018, hinge); cyl(0.007, 0.007, 0.006, M.chrome, dw - 0.018, dy - 0.07, 0.028, hinge, 'z', 12); rbox(0.016, 0.1, 0.01, 0.004, M.plasticGrey, dw - 0.018, dy + 0.03, 0.03, hinge);
  [0.3, 1.0, 1.75].forEach(y => cyl(0.008, 0.008, 0.07, M.steel, 0, y, 0.002, hinge, 'y', 10));
  const st = o.status || LED.green, bar = box(0.2, 0.012, 0.004, led(st), dw / 2, dy + dh / 2 - 0.02, 0.0115, hinge); glow(st, 0.09, dw / 2, dy + dh / 2 - 0.02, 0.02, hinge);
  if (o.label) at(label(o.label, 0.11, 0.035, { bg: '#eef1f3', color: '#15181c', px: 256, size: 0.7 }), dw - 0.1, dy + dh / 2 - 0.07, 0.0112, hinge);
  hinge.userData.skipBounds = true; g.userData.hinge = hinge; const target = -(o.door ?? 0) * 2.0; hinge.rotation.y = o.animate ? (target ? 0 : -2.0) : target;
  if (o.animate) g.userData.tick = (t, dt) => { hinge.rotation.y += (target - hinge.rotation.y) * Math.min(1, dt * 4); };
  return g;
}
const FILLS = {
  full: [['sto1', 1], ['sto1', 5], ['gpu1', 9], ['gpu1', 13], ['db1', 17], ['db1', 19], ['db1', 21], ['web1', 23], ['web1', 24], ['web1', 25], ['web1', 26], ['web1', 27], ['web1', 28], ['web2', 30], ['web2', 31], ['web2', 32], ['web2', 33]],
  ai: [['gpu2', 1], ['gpu2', 5], ['gpu2', 9], ['gpu2', 13], ['gpu2', 17], ['gpu1', 21], ['gpu1', 25], ['sto1', 29], ['db1', 33], ['db1', 35]],
  half: [['db1', 1], ['db1', 3], ['web1', 9], ['web1', 10], ['web1', 11], ['gpu1', 17]],
  empty: [],
};
/** A rack with gear: servers, a top-of-rack switch, patch cables, power cords. o.fill full|ai|half|empty */
export function rack(o = {}) {
  const g = rackFrame(o), fill = FILLS[o.fill || 'full'], sealed = o.model === 'rack2', tor = (o.fill || 'full') !== 'empty';
  const used = new Array(UN + 1).fill(false), cords = [], patches = [], mg = [];
  fill.forEach(([m, u], i) => { const s = server(m, { seed: u, fault: o.fault && i === 2, internals: o.pull === i }); if (o.pull === i) g.userData.pulled = s; s.position.set(0, uY(u), ZFACE); g.add(s); for (let k = 0; k < SERVERS[m].u; k++) used[u + k] = true;
    const zr = ZFACE - SERVERS[m].depth, n = SERVERS[m].gpu ? 4 : 2; for (let p = 0; p < n; p++) cords.push([-0.18 + (p % 2) * 0.078 + 0.018, uY(u) + (SERVERS[m].u === 1 ? U / 2 : 0.024) + Math.floor(p / 2) * 0.044, zr, p % 2]);
    s.userData.nics.forEach((v, p) => patches.push([v.clone().add(s.position), s.userData.nicKind, s.userData.nicSize, p % 2])); mg.push([s.userData.mgmt.clone().add(s.position), 'mgmt', [0.0155, 0.0125]]); });
  if (tor) { // two switches at the top, ports facing the back: A = primary (top), B = backup, with a cable manager between them
    [39, 40, 41, 42].forEach(u => { const b = blank(1); b.position.set(0, uY(u), ZFACE); g.add(b); used[u] = true; });
    const pa = patches.filter(p => !p[3]), pb = patches.filter(p => p[3]), mk = (u, model, list, extra = 0) => { const n = list.length + extra, sw = netSwitch(model, { cables: false, usedList: [...Array(n).keys()], uplinks: model === 'mgmt1' ? [0] : [0, 1] }); sw.rotation.y = Math.PI; sw.position.set(0, uY(u), ZREAR); g.add(sw); const P = sw.userData.ports; plugs(sw, P.acc, [...Array(n).keys()].filter(i => i < P.acc.length), i => i < list.length ? list[i][1] : 'mgmt', 0); plugs(sw, P.up, model === 'mgmt1' ? [0] : [0, 1], model === 'mgmt1' ? 'mgmt' : 'smf', 0); return P; };
    const tm = sealed ? 'tor2' : 'tor1', PA = mk(42, tm, pa), PB = mk(40, tm, pb), PM = mk(39, 'mgmt1', mg), yM = uY(41), zb = ZREAR - 0.001;
    // horizontal manager with fingers and the A / B name plates
    box(RAIL, U - 0.001, 0.002, M.black, 0, yM + U / 2, ZREAR, g); const fg = []; for (let i = 0; i < 17; i++) [0.004, U - 0.005].forEach(y => fg.push([-0.2 + i * 0.025, yM + y, ZREAR - 0.03, 0.004, 0.004, 0.06])); inst(G.box, M.plastic, fg, g);
    at(label('▲  TOR A  ·  PRIMARY', 0.085, 0.011, { color: '#06222a', bg: '#2ee6ff', px: 256, size: 0.6 }), -0.17, yM + U / 2 + 0.008, zb - 0.002, g, Math.PI); at(label('▼  TOR B  ·  BACKUP', 0.085, 0.011, { color: '#2a0620', bg: '#ff3fb4', px: 256, size: 0.6 }), -0.17, yM + U / 2 - 0.008, zb - 0.002, g, Math.PI);
    // patch cables: out of each jack, to the side, up one tidy bundle per switch, across and into a port. Purple = management
    const side = W / 2 - 0.074, heads = [];
    [[pa, PA, 42, 1, yM + U / 2 + 0.006], [pb, PB, 40, -1, yM + U / 2 - 0.006], [mg, PM, 39, 1, uY(39) - 0.022]].forEach(([list, P, u, dir, ymc], si) => list.forEach(([a, kind, sz], i) => { if (i >= P.acc.length) return; const [px, py] = P.acc[i], wx = -px, wy = uY(u) + py, bx = side - si * 0.015 + ((i % 3) - 1) * 0.004, bz = ZREAR - 0.05 - Math.floor(i / 3) * 0.004, ym = ymc + ((i % 3) - 1) * 0.0022, za = Math.min(a.z, ZREAR) - 0.04;
      heads.push([a.x, a.y, a.z, kind, sz[0], sz[1]]);
      tube([[a.x, a.y, a.z - 0.026], [a.x, a.y, za], [a.x + 0.02, a.y + 0.012, za - 0.008], [bx - 0.02, a.y + 0.03, bz], [bx, a.y + 0.07, bz], [bx, ym - 0.08, bz], [bx - 0.02, ym - 0.01, ZREAR - 0.034], [bx - 0.05, ym, ZREAR - 0.03], [wx + 0.03, ym, ZREAR - 0.03], [wx, ym + dir * 0.006, ZREAR - 0.034], [wx, wy - dir * 0.006, ZREAR - 0.04], [wx, wy, ZREAR - 0.018]], kind === 'cat6' || kind === 'mgmt' ? 0.0022 : kind === 'dac' ? 0.0026 : 0.0016, paint(CABLE[kind], { roughness: 0.5 }), g, 64, 5); }));
    rearPlugs(g, heads); for (let y = 0.3; y < uY(39) - 0.12; y += 0.26) rbox(0.06, 0.014, 0.034, 0.004, M.rubber, side - 0.014, y, ZREAR - 0.056, g);
    // uplinks: two from each switch up through the roof to Core A and Core B, and one purple run to the management core
    [[PA, 42], [PB, 40], [PM, 39]].forEach(([P, u], s) => (s === 2 ? [0] : [0, 1]).forEach(k => { const [px, py] = P.up[k], wx = -px, wy = uY(u) + py, tx = 0.2 + s * 0.012 + k * 0.006; tube([[wx, wy, ZREAR - 0.018], [wx, wy + 0.004, ZREAR - 0.045], [wx - 0.03, wy + 0.02, ZREAR - 0.062], [-tx + 0.01, wy + 0.03, ZREAR - 0.066], [-tx, uY(43) + 0.01, ZREAR - 0.06], [-tx, H - 0.02, ZREAR - 0.05], [-tx, H + 0.3, ZREAR - 0.04]], s === 2 ? 0.0022 : 0.0016, paint(s === 2 ? CABLE.mgmt : CABLE.smf), g, 40, 5); }));
  }
  // power cords from every supply to the A and B strips
  cords.forEach(([x, y, z, side], i) => { const s = side ? 1 : -1, px = s * (W / 2 - 0.052), py = Math.max(0.33, Math.min(1.8, y + 0.02 + (i % 3) * 0.012)), pz = -D / 2 + 0.079;
    tube([[x, y, z - 0.002], [x, y, z - 0.035], [x + (px - x) * 0.5, y - 0.02, Math.min(z - 0.05, pz - 0.03)], [px, py, pz - 0.04], [px, py, pz]], 0.0035, s < 0 ? M.rubber : paint('#5d636b', { roughness: 0.6 }), g, 18, 5); });
  // blanking panels close every empty unit in the sealed cabinet
  if (sealed) for (let u = 1; u <= UN; u++) if (!used[u]) { const b = blank(1); b.position.set(0, uY(u), ZFACE); g.add(b); }
  return g;
}

/** The core switch rack: a modular chassis with four line cards of eight numbered ports. */
export function coreRack(o = {}) {
  const g = rackFrame({ model: 'rack1', door: o.door ?? 1, label: o.label || 'CORE A', status: o.fault ? LED.red : LED.cyan, animate: o.animate });
  const c = new THREE.Group(); c.position.set(0, 0.875, ZFACE); g.add(c); const ch = 0.75, L = [], blink = [];
  box(BODY, ch, 0.62, M.sheetDark, 0, ch / 2, -0.322, c); [-1, 1].forEach(s => box(0.0215, ch, 0.003, M.sheetDark, s * (RAIL / 2 - 0.0107), ch / 2, -0.0015, c));
  // supervisors
  [-1, 1].forEach((s, i) => { const x = s * 0.108; rbox(0.21, 0.08, 0.012, 0.002, paint('#3b4047', { metalness: 0.7, roughness: 0.4 }), x, ch - 0.046, -0.004, c); at(label('SUP ' + 'AB'[i], 0.04, 0.012, { color: '#d5dade', px: 128 }), x - 0.075, ch - 0.02, 0.0025, c); jack(c, x - 0.07, ch - 0.055, 0.002, 0.0155, 0.0125); jack(c, x - 0.048, ch - 0.055, 0.002, 0.0155, 0.0125); jack(c, x - 0.025, ch - 0.055, 0.002, 0.006, 0.012, 1, M.plastic);
    for (let k = 0; k < 5; k++) L.push([x + 0.02 + k * 0.012, ch - 0.03, 0.0025, 0.004, 0.0025, 0.001, k === 4 ? (o.fault ? LED.red : LED.off) : k === 3 && i ? LED.amber : LED.green]); vent(c, 0.08, 0.03, x + 0.05, ch - 0.062, 0.0026, '#565b62', 0.004, 'round'); [-1, 1].forEach(e => box(0.008, 0.07, 0.01, paint('#f26a1b'), x + e * 0.098, ch - 0.046, 0.006, c)); });
  // line cards
  const usedP = o.used || [0, 1, 2, 3, 8, 9, 10, 16, 17, 24]; g.userData.ports = [];
  for (let card = 0; card < 4; card++) { const y = ch - 0.1 - card * 0.13 - 0.062; rbox(BODY - 0.006, 0.122, 0.012, 0.002, paint('#2f3338', { metalness: 0.7, roughness: 0.42 }), 0, y, -0.004, c); at(label('LC' + (card + 1), 0.03, 0.012, { color: '#d5dade', px: 128 }), -0.193, y + 0.046, 0.0025, c);
    [-1, 1].forEach(e => { box(0.01, 0.06, 0.012, paint('#f26a1b'), e * 0.205, y - 0.015, 0.006, c); cyl(0.0035, 0.0035, 0.006, M.alu, e * 0.205, y + 0.045, 0.004, c, 'z', 8); });
    vent(c, 0.36, 0.022, 0, y + 0.03, 0.0026, '#565b62', 0.004, 'round');
    for (let k = 0; k < 8; k++) { const i = card * 8 + k, x = -0.154 + k * 0.044, py = y - 0.016; box(0.03, 0.02, 0.008, M.sheetDark, x, py, -0.001, c); const p = portBlock(c, x - 0.0098, x + 0.0098, py - 0.0054, py + 0.0054, 1, 1); at(label(String(i + 1), 0.014, 0.008, { color: '#d5dade', px: 64, size: 0.9 }), x, py - 0.02, 0.0025, c);
      const on = usedP.includes(i); L.push([x, py + 0.0105, 0.0035, 0.006, 0.002, 0.001, on ? LED.green : LED.off]); if (on) { blink.push(L.length - 1); plugs(c, p, [0], i % 3 ? 'smf' : 'mmf', 0);
        tube([[x, py, 0.022], [x, py - 0.006, 0.045], [x + 0.012, py - 0.038, 0.05], [0.235 + (i % 4) * 0.005, py - 0.045, 0.045], [W / 2 - 0.04 + (i % 4) * 0.004, py + 0.2, 0.03 + (i % 3) * 0.005], [W / 2 - 0.04 + (i % 4) * 0.004, H - 0.875 + 0.25, -0.03]], 0.0016, paint(CABLE[i % 3 ? 'smf' : 'mmf']), c, 40, 5); }
      g.userData.ports.push(new THREE.Vector3(x, 0.875 + py, ZFACE)); } }
  // fan tray along the bottom of the chassis
  const fy = 0.062; box(BODY - 0.006, 0.1, 0.004, M.sheetDark, 0, fy, -0.012, c); [-0.15, -0.05, 0.05, 0.15].forEach(x => fan(0.04, c, x, fy, -0.002, 'z', { guard: false, frame: 'square', depth: 0.03, blades: 7 })); plane(BODY - 0.02, 0.092, perfMat('#4a4f56', BODY - 0.02, 0.092, 0.011, 'hex'), 0, fy, 0.003, c);
  const lm = leds(L, c); lm.userData.blink = blink;
  // below: power shelf. above: fibre patch panel and a cable ring bar
  const ps = new THREE.Group(); ps.position.set(0, uY(14), ZFACE); g.add(ps); box(BODY, 2 * U - 0.002, 0.5, M.sheetDark, 0, U, -0.25, ps); [-1, 1].forEach(s => box(0.0215, 2 * U - 0.002, 0.003, M.sheetDark, s * (RAIL / 2 - 0.0107), U, -0.0015, ps)); const PL = [];
  for (let i = 0; i < 4; i++) { const x = -0.162 + i * 0.108; box(0.1, 0.078, 0.004, M.steel, x, U, 0.001, ps); vent(ps, 0.06, 0.066, x - 0.014, U, 0.0034, '#aeb4ba', 0.0045, 'round'); tube([[x + 0.03, U - 0.025, 0.003], [x + 0.03, U - 0.025, 0.026], [x + 0.03, U + 0.025, 0.026], [x + 0.03, U + 0.025, 0.003]], 0.003, paint('#2e9b4f'), ps, 14, 6); PL.push([x + 0.042, U + 0.03, 0.0035, 0.004, 0.004, 0.001, i === 3 && o.fault ? LED.amber : LED.green]); }
  leds(PL, ps);
  const pp = new THREE.Group(); pp.position.set(0, uY(38), ZFACE); g.add(pp); box(RAIL, U - 0.001, 0.003, M.black, 0, U / 2, -0.0015, pp); const lc = portBlock(pp, -0.2, 0.2, U / 2 - 0.006, U / 2 + 0.006, 24, 1, { mat: paint('#2a7bd6') }); plugs(pp, lc, [0, 1, 2, 3, 6, 7, 12, 13], 'smf', 0.0);
  const rb = new THREE.Group(); rb.position.set(0, uY(37), ZFACE); g.add(rb); box(RAIL, U - 0.001, 0.003, M.black, 0, U / 2, -0.0015, rb); [-0.16, -0.08, 0, 0.08, 0.16].forEach(x => torus(0.016, 0.003, M.plastic, x, U / 2, 0.03, rb, 'x', Math.PI * 2, 16));
  [[1, 13], [16, 3], [39, 4]].forEach(([u0, n]) => { for (let u = u0; u < u0 + n; u++) { const b = blank(1); b.position.set(0, uY(u), ZFACE); g.add(b); } });
  return g;
}
