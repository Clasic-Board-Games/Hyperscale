// The outside yard: cooling towers, chillers, fuel, transformer, switchgear, and the power path into the building.
// Origin = ground centre, metres. Generators and UPS come from plant.js, racks from rack.js.
import { THREE, M, LED, G, box, rbox, cyl, plane, tube, pipe, torus, inst, leds, led, glow, label, at, hazard, louvres, fan, perfMat, paint, rng } from './kit.js';
import { generator, ups } from './plant.js';
import { rack } from './rack.js';
import { avatar } from './people.js';

const tag = (g, text, w, h, x, y, z, o = {}) => at(label(text, w, h, { bg: '#16191d', color: '#e8ecef', border: '#8f969e', px: 384, size: 0.5, ...o }), x, y, z, g, o.ry || 0, o.rx || 0);
const pad = (g, w, d, x, z, h = 0.12) => rbox(w, h, d, 0.01, M.concrete, x, h / 2, z, g);
const cream = paint('#d9d6cc', { roughness: 0.6, metalness: 0.1 }), green = paint('#3f6b4f', { roughness: 0.55, metalness: 0.2 }), swGrey = paint('#b9bec4', { roughness: 0.5, metalness: 0.3 });
const blue = paint('#1e63d0', { roughness: 0.45, metalness: 0.3 }), red = paint('#c62828', { roughness: 0.45, metalness: 0.3 });

/** Evaporative cooling tower with a big top fan. */
export function coolingTower(o = {}) {
  const g = new THREE.Group(), w = 2.2, d = 2.2, h = 2.6, y0 = 0.12; pad(g, w + 0.5, d + 0.5, 0, 0);
  box(w, 0.35, d, M.greyDark, 0, y0 + 0.175, 0, g);                                  // water basin
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => box(0.1, h, 0.1, M.steel, a * (w / 2 - 0.05), y0 + h / 2, b * (d / 2 - 0.05), g));
  rbox(w, 1.0, d, 0.02, cream, 0, y0 + h - 0.5, 0, g);                               // upper casing
  [0, 1, 2, 3].forEach(k => { const s = new THREE.Group(); s.rotation.y = k * Math.PI / 2; s.position.y = y0; g.add(s); box(w - 0.2, 1.2, 0.02, M.hole, 0, 0.95, d / 2 - 0.08, s); louvres(w - 0.2, 1.22, 13, cream, 0, 0.95, d / 2 - 0.02, s, 0.7, 0.11); box(w - 0.1, 0.05, 0.06, M.steel, 0, 1.58, d / 2 - 0.02, s); });
  cyl(0.98, 0.98, 0.5, cream, 0, y0 + h + 0.25, 0, g, 'y', 40, true); cyl(1.0, 1.0, 0.04, M.steel, 0, y0 + h + 0.5, 0, g, 'y', 40, true); cyl(0.96, 0.96, 0.01, M.hole, 0, y0 + h + 0.02, 0, g, 'y', 32);
  const f = fan(0.9, g, 0, y0 + h + 0.34, 0, 'y', { frame: 'none', guard: true, blades: 6, metal: true, depth: 0.2 }); f.userData.rotor.userData.speed = o.state === 'off' ? 0 : 9;
  // ladder, pipes, motor box, name plate
  [-1, 1].forEach(a => box(0.03, h + 0.5, 0.03, M.yellow, w / 2 + 0.06, y0 + (h + 0.5) / 2, a * 0.2, g)); for (let y = 0.4; y < h + 0.4; y += 0.3) box(0.025, 0.025, 0.4, M.yellow, w / 2 + 0.06, y0 + y, 0, g);
  pipe([[-0.4, y0 + 0.2, d / 2], [-0.4, y0 + 0.2, d / 2 + 0.5]], 0.09, blue, g); pipe([[0.4, y0 + 1.9, d / 2], [0.4, y0 + 1.9, d / 2 + 0.3], [0.4, y0 + 0.2, d / 2 + 0.3], [0.4, y0 + 0.2, d / 2 + 0.5]], 0.09, red, g, 0.15);
  rbox(0.3, 0.4, 0.16, 0.01, M.grey, -w / 2 - 0.09, y0 + 1.0, 0.6, g); tag(g, o.label || 'CT-01  COOLING TOWER 400 kW', 0.8, 0.09, 0, y0 + h - 0.3, d / 2 + 0.012);
  return g;
}

/** Air-cooled chiller: long frame, coil walls, a row of top fans, compressors underneath. */
export function chiller(o = {}) {
  const g = new THREE.Group(), L = 3.6, d = 1.3, h = 2.0, y0 = 0.12, n = 4; pad(g, L + 0.4, d + 0.5, 0, 0);
  box(L, 0.12, d, M.black, 0, y0 + 0.06, 0, g); [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [0, 1]].forEach(([a, b]) => box(0.08, h, 0.08, M.greyDark, a * (L / 2 - 0.04), y0 + h / 2, b * (d / 2 - 0.04), g));
  [-1, 1].forEach(b => { box(L - 0.16, 1.05, 0.03, paint('#7d848c', { metalness: 0.8, roughness: 0.4 }), 0, y0 + h - 0.6, b * (d / 2 - 0.07), g); plane(L - 0.16, 1.05, perfMat('#2b2f34', L - 0.16, 1.05, 0.02, 'slot'), 0, y0 + h - 0.6, b * (d / 2 - 0.045), g, b > 0 ? 'z' : '-z'); });
  rbox(L, 0.14, d, 0.01, M.white, 0, y0 + h, 0, g);
  for (let i = 0; i < n; i++) { const x = -L / 2 + (i + 0.5) * L / n; cyl(0.4, 0.4, 0.004, M.hole, x, y0 + h + 0.071, 0, g, 'y', 28); const f = fan(0.38, g, x, y0 + h + 0.15, 0, 'y', { blades: 7, depth: 0.1, metal: true, ringMat: M.grey }); f.userData.rotor.userData.speed = 14; }
  // compressors, receiver, control cabinet, pipes
  [-0.9, 0.3].forEach(x => { cyl(0.2, 0.2, 0.75, M.black, x, y0 + 0.5, 0, g, 'x', 20); cyl(0.12, 0.12, 0.3, M.greyDark, x + 0.5, y0 + 0.5, 0, g, 'x', 16); });
  rbox(0.5, 0.8, 0.9, 0.01, M.white, L / 2 - 0.3, y0 + 0.55, 0, g); tag(g, 'RUN 7°C / 13°C', 0.3, 0.1, L / 2 - 0.045, y0 + 0.75, 0, { ry: Math.PI / 2, bg: '#04121a', color: '#5fe9ff' });
  pipe([[-L / 2 + 0.3, y0 + 0.35, d / 2], [-L / 2 + 0.3, y0 + 0.35, d / 2 + 0.4]], 0.07, blue, g); pipe([[-L / 2 + 0.6, y0 + 0.35, d / 2], [-L / 2 + 0.6, y0 + 0.35, d / 2 + 0.4]], 0.07, red, g);
  tag(g, o.label || 'CH-01  CHILLER 250 kW', 0.9, 0.09, 0.3, y0 + h, d / 2 + 0.012);
  return g;
}

/** Diesel tank on saddles inside a spill tray. */
export function fuelTank(o = {}) {
  const g = new THREE.Group(), L = 2.6, r = 0.62; pad(g, L + 1.0, 2.2, 0, 0);
  box(L + 0.6, 0.3, 1.7, M.yellow, 0, 0.27, 0, g); box(L + 0.5, 0.02, 1.6, M.hole, 0, 0.422, 0, g);
  [-0.8, 0.8].forEach(x => box(0.14, 0.5, 1.1, M.greyDark, x, 0.55, 0, g));
  cyl(r, r, L, M.white, 0, 0.8 + r, 0, g, 'x', 36); [-1, 1].forEach(s => { const c = new THREE.Mesh(new THREE.SphereGeometry(r, 28, 16), M.white); c.scale.x = 0.3; c.position.set(s * L / 2, 0.8 + r, 0); c.castShadow = true; g.add(c); });
  [-0.6, 0.6].forEach(x => torus(r + 0.006, 0.02, M.steel, x, 0.8 + r, 0, g, 'x'));
  cyl(0.06, 0.06, 0.25, M.steel, -0.7, 0.8 + 2 * r + 0.1, 0, g); cyl(0.09, 0.09, 0.05, red, -0.7, 0.8 + 2 * r + 0.24, 0, g); cyl(0.03, 0.03, 0.6, M.steel, 0.6, 0.8 + 2 * r + 0.28, 0, g); torus(0.05, 0.03, M.steel, 0.65, 0.8 + 2 * r + 0.58, 0, g, 'z', Math.PI);
  tag(g, 'DIESEL  5,000 L', 0.8, 0.16, 0, 0.8 + r, r + 0.004, { bg: '#f0b400', color: '#111', border: '#111' }); at(hazard(0.22, '!'), 0.75, 0.8 + r, r * 0.97, g);
  pipe([[L / 2 - 0.2, 0.85, 0], [L / 2 - 0.2, 0.5, 0.5], [L / 2 - 0.2, 0.5, 1.2]], 0.03, M.copper, g, 0.1);
  const fl = o.fuel ?? 0.7; box(0.05, 0.9, 0.02, M.hole, -L / 2 + 0.3, 0.8 + r, r * 0.94, g); box(0.036, 0.86 * fl, 0.022, paint('#3d9b47'), -L / 2 + 0.3, 0.8 + r - 0.43 + 0.43 * fl, r * 0.945, g);
  return g;
}

/** Pad-mount utility transformer: the green box where grid power arrives. */
export function transformer(o = {}) {
  const g = new THREE.Group(), w = 1.7, h = 1.5, d = 1.3; pad(g, w + 0.6, d + 0.9, 0, 0, 0.15);
  rbox(w, h, d, 0.02, green, 0, 0.15 + h / 2, 0, g); box(w + 0.04, 0.05, d + 0.04, green, 0, 0.15 + h + 0.01, 0, g);
  [-1, 1].forEach(s => { rbox(w / 2 - 0.03, h - 0.14, 0.02, 0.006, green, s * (w / 4), 0.15 + h / 2, d / 2 + 0.01, g); rbox(0.03, 0.16, 0.03, 0.008, M.steel, s * 0.08, 0.15 + h / 2, d / 2 + 0.03, g); });
  const fins = []; for (let i = 0; i < 16; i++) fins.push([-w / 2 + 0.12 + i * (w - 0.24) / 15, 0.15 + h / 2, -d / 2 - 0.09, 0.02, h - 0.3, 0.18]); inst(G.box, green, fins, g);
  at(hazard(0.2), -0.5, 0.15 + h - 0.3, d / 2 + 0.022, g); tag(g, o.label || 'TX-A  UTILITY 500 kVA', 0.6, 0.08, 0.32, 0.15 + h - 0.3, d / 2 + 0.022); tag(g, 'DANGER  HIGH VOLTAGE', 0.5, 0.07, 0.32, 0.15 + h - 0.45, d / 2 + 0.022, { bg: '#c62828', color: '#fff', border: '#fff' });
  [-0.5, 0, 0.5].forEach(x => cyl(0.045, 0.045, 0.5, M.grey, x, 0.25, d / 2 + 0.3, g));
  return g;
}

/** Switchgear line-up: where grid and generator power meet. Sections with sized, labelled breakers and a transfer lever. */
export function switchgear(o = {}) {
  const side = o.side || 'A', secs = o.sections || [['UTILITY ' + side, '800 A'], ['GENERATOR', '800 A'], ['TRANSFER', o.auto ? 'AUTO' : 'MANUAL'], ['UPS ' + side, '400 A'], ['COOLING', '250 A'], ['SPARE', 'OFF']];
  const g = new THREE.Group(), cw = 0.7, h = 2.1, d = 0.7, n = secs.length, L = [], stripe = side === 'A' ? red : blue;
  box(n * cw + 0.06, 0.1, d + 0.04, M.black, 0, 0.05, 0, g);
  secs.forEach(([name, amp], i) => { const x = (i - (n - 1) / 2) * cw; rbox(cw - 0.01, h, d, 0.008, swGrey, x, 0.1 + h / 2, 0, g); rbox(cw - 0.07, h - 0.12, 0.014, 0.004, swGrey, x, 0.1 + h / 2, d / 2 + 0.004, g); box(cw - 0.01, 0.05, 0.006, stripe, x, 0.1 + h - 0.05, d / 2 + 0.012, g);
    tag(g, name, cw - 0.14, 0.07, x, 0.1 + h - 0.17, d / 2 + 0.013, { size: 0.55 }); rbox(0.022, 0.2, 0.03, 0.006, M.steel, x + cw / 2 - 0.08, 1.1, d / 2 + 0.025, g);
    if (name === 'TRANSFER') { // big two-position lever (or the automatic controller)
      rbox(0.36, 0.5, 0.03, 0.01, M.plastic, x, 1.35, d / 2 + 0.02, g); tag(g, 'GRID', 0.14, 0.05, x - 0.09, 1.55, d / 2 + 0.037, { bg: '#1f7a3c', color: '#fff' }); tag(g, 'GEN', 0.14, 0.05, x + 0.09, 1.55, d / 2 + 0.037, { bg: '#f0b400', color: '#111' });
      const lv = new THREE.Group(); lv.position.set(x, 1.25, d / 2 + 0.04); lv.rotation.z = o.onGen ? -0.6 : 0.6; g.add(lv); cyl(0.03, 0.03, 0.05, M.steel, 0, 0, 0, lv, 'z', 16); box(0.035, 0.32, 0.03, red, 0, 0.16, 0.03, lv); cyl(0.03, 0.03, 0.14, M.rubber, 0, 0.32, 0.03, lv, 'x', 14);
      tag(g, amp === 'AUTO' ? 'AUTO TRANSFER' : 'PULL TO SWITCH', 0.34, 0.05, x, 0.98, d / 2 + 0.037, { bg: amp === 'AUTO' ? '#04121a' : '#c62828', color: amp === 'AUTO' ? '#5fe9ff' : '#fff' });
    } else { // breaker window with handle, rating plate, status lights
      rbox(0.3, 0.36, 0.03, 0.008, M.plastic, x - 0.04, 1.4, d / 2 + 0.02, g); const off = amp === 'OFF'; box(0.07, 0.14, 0.05, off ? M.grey : paint('#16191d'), x - 0.04, off ? 1.34 : 1.46, d / 2 + 0.05, g);
      tag(g, amp, 0.2, 0.06, x - 0.04, 1.14, d / 2 + 0.013, { bg: '#f1f3f5', color: '#15181c', size: 0.62 }); L.push([x - 0.12, 1.72, d / 2 + 0.014, 0.03, 0.03, 0.008, off ? LED.off : LED.green]); L.push([x - 0.04, 1.72, d / 2 + 0.014, 0.03, 0.03, 0.008, LED.off]);
      const m = at(label(off ? '0 A' : Math.round(parseInt(amp) * (0.35 + i * 0.07)) + ' A', 0.16, 0.06, { bg: '#04121a', color: '#5fe9ff', px: 128, size: 0.6 }), x + 0.08, 1.72, d / 2 + 0.014, g); m.material.emissive = new THREE.Color('#2a6c7a'); m.material.emissiveMap = m.material.map; }
    box(cw - 0.2, 0.3, 0.004, M.hole, x, 0.4, d / 2 + 0.012, g); louvres(cw - 0.2, 0.3, 7, swGrey, x, 0.4, d / 2 + 0.02, g, 0.6, 0.02); });
  leds(L, g); at(hazard(0.14), -(n * cw) / 2 + 0.12, 0.75, d / 2 + 0.013, g); tag(g, 'SWITCHGEAR ' + side, 0.5, 0.09, 0, 0.1 + h + 0.07, d / 2 - 0.02, { bg: side === 'A' ? '#c62828' : '#1e63d0', color: '#fff', border: '#fff' });
  return g;
}

/** Overhead busway: a power rail above the row with clip-on tap boxes. whips = x positions to drop a cord at. */
export function busway(len = 2.4, o = {}) {
  const g = new THREE.Group(), side = o.side || 'A', col = side === 'A' ? red : blue, taps = o.taps || [];
  rbox(len, 0.14, 0.1, 0.01, M.alu, 0, 0, 0, g); box(len, 0.02, 0.104, col, 0, 0.05, 0, g); box(len - 0.04, 0.012, 0.03, M.hole, 0, -0.068, 0, g);
  for (let x = -len / 2 + 0.3; x < len / 2; x += 0.9) { cyl(0.006, 0.006, 0.5, M.steel, x, 0.32, 0, g); box(0.05, 0.03, 0.14, M.steel, x, 0.08, 0, g); }
  rbox(0.06, 0.2, 0.16, 0.01, M.greyDark, -len / 2 - 0.03, 0, 0, g); tag(g, 'BUSWAY ' + side + '  250 A', 0.36, 0.05, -len / 2 + 0.3, 0, 0.052, { bg: side === 'A' ? '#c62828' : '#1e63d0', color: '#fff', border: '#fff' });
  const L = []; taps.forEach(([x, amp = '32 A']) => { rbox(0.2, 0.26, 0.15, 0.012, M.white, x, -0.2, 0, g); box(0.04, 0.07, 0.03, M.plastic, x - 0.04, -0.16, 0.08, g); tag(g, amp, 0.09, 0.04, x + 0.035, -0.15, 0.077, { bg: '#f1f3f5', color: '#15181c', size: 0.65 }); L.push([x + 0.06, -0.26, 0.077, 0.014, 0.014, 0.004, LED.green]); box(0.2, 0.02, 0.152, col, x, -0.08, 0, g); });
  leds(L, g); return g;
}

const fence = (g, x0, z0, x1, z1, h = 2.2) => { const dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz), ry = -Math.atan2(dz, dx), s = new THREE.Group(); s.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2); s.rotation.y = ry; g.add(s);
  const m = plane(len, h - 0.1, perfMat('#aab0b6', len, h - 0.1, 0.07, 'hex'), 0, h / 2 + 0.05, 0, s); m.material.side = THREE.DoubleSide; m.castShadow = false; cyl(0.02, 0.02, len, M.steel, 0, h, 0, s, 'x', 8); const n = Math.max(1, Math.round(len / 2.4)); for (let i = 0; i <= n; i++) cyl(0.03, 0.03, h, M.steel, -len / 2 + i * len / n, h / 2, 0, s, 'y', 8); };

/** The whole yard behind the building: grid transformer, switchgear, generators, fuel, chiller and towers, with power and pipes going inside. */
export function yard(o = {}) {
  const g = new THREE.Group(), W = 17, Dp = 10.5, zw = -Dp / 2, ticks = [];
  rbox(W, 0.1, Dp, 0.01, paint('#6f7378', { roughness: 0.95 }), 0, -0.05, 0, g); box(W + 6, 0.06, Dp + 6, paint('#3f5a3a', { roughness: 1 }), 0, -0.09, 1, g);
  // back wall of the building with a door, a wall louvre and lights
  const wall = paint('#8e959c', { roughness: 0.7, metalness: 0.3 }); box(W, 5, 0.3, wall, 0, 2.5, zw - 0.15, g); const ribs = []; for (let x = -W / 2 + 0.2; x < W / 2; x += 0.4) ribs.push([x, 2.5, zw + 0.02, 0.06, 5, 0.04]); inst(G.box, wall, ribs, g); box(W + 0.2, 0.2, 0.5, M.greyDark, 0, 5.05, zw - 0.1, g);
  rbox(1.0, 2.1, 0.06, 0.01, paint('#2d5fa8'), -1.2, 1.05, zw + 0.05, g); rbox(0.03, 0.14, 0.05, 0.01, M.steel, -0.85, 1.05, zw + 0.1, g); tag(g, 'POWER ROOM', 0.7, 0.12, -1.2, 2.3, zw + 0.06, { bg: '#f0b400', color: '#111', border: '#111' });
  box(2.2, 1.2, 0.04, M.hole, 4.6, 3.2, zw + 0.03, g); louvres(2.2, 1.2, 14, wall, 4.6, 3.2, zw + 0.07, g, 0.6, 0.08);
  [-6, -1.2, 4.6].forEach(x => { rbox(0.3, 0.1, 0.2, 0.02, M.black, x, 3.9 + (x === 4.6 ? 0.4 : 0), zw + 0.15, g); box(0.24, 0.02, 0.14, led('#fff3d6'), x, 3.84 + (x === 4.6 ? 0.4 : 0), zw + 0.16, g); });
  at(label('HYPERSCALE  ·  SITE 2 YARD', 3.2, 0.36, { color: '#e8ecef', px: 1024, size: 0.6 }), -5.2, 4.3, zw + 0.06, g);
  // 1. grid transformers A and B in the corner
  const tA = transformer({ label: 'TX-A  UTILITY 500 kVA' }); tA.position.set(-7, 0, -2.6); tA.rotation.y = Math.PI / 2; g.add(tA); const tB = transformer({ label: 'TX-B  UTILITY 500 kVA' }); tB.position.set(-7, 0, 0.6); tB.rotation.y = Math.PI / 2; g.add(tB);
  cyl(0.11, 0.14, 7, paint('#5b4a3a', { roughness: 0.9 }), -8.1, 3.5, 3.6, g, 'y', 10); box(1.6, 0.1, 0.1, paint('#5b4a3a'), -8.1, 6.6, 3.6, g); [-0.6, 0, 0.6].forEach(dx => { cyl(0.04, 0.05, 0.16, M.white, -8.1 + dx, 6.73, 3.6, g); tube([[-8.1 + dx, 6.8, 3.6], [-8.1 + dx, 6.3, 7], [-8.1 + dx, 6.6, 10]], 0.012, M.rubber, g, 16, 5); });
  pipe([[-8.0, 6.2, 3.55], [-8.0, 0.3, 3.55], [-8.0, 0.3, 0.6], [-7.6, 0.3, 0.6]], 0.05, M.grey, g, 0.15); pipe([[-8.2, 0.3, 3.55], [-8.2, 0.3, -2.6], [-7.6, 0.3, -2.6]], 0.05, M.grey, g, 0.15);
  // 2. switchgear A and B under a canopy by the power room door
  const sA = switchgear({ side: 'A' }); sA.position.set(-4.3, 0, zw + 0.6); g.add(sA); const sB = switchgear({ side: 'B', onGen: false }); sB.position.set(1.9, 0, zw + 0.6); g.add(sB);
  [[-4.3, 4.6], [1.9, 4.6]].forEach(([x, w]) => { box(w, 0.06, 1.5, M.greyDark, x, 2.6, zw + 0.75, g); [-1, 1].forEach(s => cyl(0.035, 0.035, 2.6, M.steel, x + s * (w / 2 - 0.1), 1.3, zw + 1.4, g)); });
  // feeds: transformers to switchgear, switchgear into the building
  pipe([[-6.3, 0.35, -2.6], [-5.9, 0.35, -2.6], [-5.9, 0.35, zw + 0.5], [-5.6, 0.35, zw + 0.5]], 0.06, M.grey, g, 0.15); pipe([[-6.3, 0.2, 0.6], [-5.4, 0.2, 0.6], [-5.4, 0.2, -2.9], [0.2, 0.2, -2.9], [0.2, 0.2, zw + 0.6]], 0.06, M.grey, g, 0.15);
  [[-4.3, 'A'], [1.9, 'B']].forEach(([x, s]) => { pipe([[x + 1.2, 2.25, zw + 0.5], [x + 1.2, 3.0, zw + 0.5], [x + 1.2, 3.0, zw + 0.02]], 0.07, s === 'A' ? red : blue, g, 0.12); tag(g, 'FEED ' + s + ' TO UPS ' + s, 0.7, 0.1, x + 1.2, 3.25, zw + 0.06, { bg: s === 'A' ? '#c62828' : '#1e63d0', color: '#fff', border: '#fff' }); });
  // 3. generators outside, with the fuel tank behind a kerb
  const gens = [['gen1', -3.4, 0.9, 'run'], ['gen1', -0.4, 0.9, 'ready'], ['gen2', 2.9, 0.9, 'ready']]; gens.forEach(([m, x, z, st], i) => { pad(g, 2.9, 1.7, x, z); const q = generator(m, { state: st }); q.position.set(x, 0.12, z); g.add(q); tag(g, 'G' + (i + 1), 0.3, 0.2, x - 0.6, 0.02, z + 1.2, { rx: -Math.PI / 2, bg: '#f0b400', color: '#111', border: '#111' });
    pipe([[x - 0.7, 0.3, z - 0.55], [x - 0.7, 0.3, -2.6 - i * 0.14], [i < 2 ? -3.3 : 2.3, 0.3, -2.6 - i * 0.14], [i < 2 ? -3.3 : 2.3, 0.3, zw + 0.95]], 0.045, paint('#e06a1a', { roughness: 0.5 }), g, 0.12); });
  const ft = fuelTank(); ft.position.set(-0.3, 0, 3.6); g.add(ft); pipe([[1.0, 0.5, 4.8], [1.9, 0.12, 4.8], [1.9, 0.12, 2.0], [-3.4, 0.12, 2.0], [-3.4, 0.12, 1.5]], 0.03, M.copper, g, 0.1);
  for (let x = -2.6; x <= 2.0; x += 1.15) { cyl(0.07, 0.07, 1.0, M.yellow, x, 0.5, 5.0, g, 'y', 12); }
  // 4. cooling: chiller and two towers on the right, supply and return headers into the wall
  const ch = chiller(); ch.position.set(6.1, 0, 2.9); g.add(ch); const c1 = coolingTower({ label: 'CT-01  COOLING TOWER 400 kW' }); c1.position.set(4.9, 0, -1.8); g.add(c1); const c2 = coolingTower({ label: 'CT-02  COOLING TOWER 400 kW' }); c2.position.set(7.2, 0, -1.8); c2.children.forEach(() => 0); g.add(c2);
  [[blue, 0.55, 3.55], [red, 0.85, 3.25]].forEach(([m, y, zx], k) => { pipe([[8.3, y, 4.2], [8.3, y, zw + 1.0 + k * 0.3], [3.7, y, zw + 1.0 + k * 0.3], [3.7 + k * 0.3, y, zw + 0.02]], 0.1, m, g, 0.25); [4.5, 6.8].forEach(x => pipe([[x + (k ? 0.4 : -0.4), 0.32, -0.2], [x + (k ? 0.4 : -0.4), y, -0.2 + 0.3], [x + (k ? 0.4 : -0.4), y, 0.5], [8.3, y, 0.5 + k * 0.3]], 0.07, m, g, 0.15)); pipe([[4.6 + k * 0.3, 0.47, 3.95], [4.6 + k * 0.3, y, 4.4], [8.3, y, 4.4 - k * 0.2]], 0.07, m, g, 0.15); });
  for (let z = zw + 1.6; z < 4; z += 1.6) box(0.5, 0.5, 0.08, M.steel, 8.3, 0.4, z, g);
  tag(g, 'CHILLED WATER  SUPPLY / RETURN', 1.6, 0.12, 3.85, 1.4, zw + 0.06, { bg: '#04121a', color: '#5fe9ff' });
  // fence, gate, bollards, lights, walkway, a crew member at the transfer lever for scale
  fence(g, -W / 2, Dp / 2, -1.6, Dp / 2); fence(g, 1.6, Dp / 2, W / 2, Dp / 2); fence(g, W / 2, Dp / 2, W / 2, zw); fence(g, -W / 2, Dp / 2, -W / 2, zw);
  [-1.6, 1.6].forEach(x => cyl(0.05, 0.05, 2.4, M.steel, x, 1.2, Dp / 2, g)); { const s = new THREE.Group(); s.position.set(1.6, 0, Dp / 2); s.rotation.y = 0.9; g.add(s); const m = plane(3.2, 2.1, perfMat('#aab0b6', 3.2, 2.1, 0.07, 'hex'), -1.6, 1.1, 0, s); m.material.side = THREE.DoubleSide; m.castShadow = false; cyl(0.02, 0.02, 3.2, M.steel, -1.6, 2.15, 0, s, 'x', 8); cyl(0.02, 0.02, 3.2, M.steel, -1.6, 0.06, 0, s, 'x', 8); }
  [[-5, 4.4], [5.6, 4.9]].forEach(([x, z]) => { cyl(0.05, 0.07, 5, M.steel, x, 2.5, z, g, 'y', 10); box(0.5, 0.06, 0.2, M.black, x, 5.0, z - 0.2, g); box(0.4, 0.02, 0.14, led('#fff3d6'), x, 4.96, z - 0.2, g); glow('#fff1d0', 1.6, x, 4.9, z - 0.2, g); });
  const wl = paint('#f0b400', { roughness: 0.8 }); [[-1.2, 0.004, -3.3, 0.1, 1.8], [-1.2, 0.004, 6 - 3.3, 0.1, 0]].forEach(() => 0); box(0.08, 0.004, 3.0, wl, -1.9, 0.003, -3.6, g); box(0.08, 0.004, 3.0, wl, -0.5, 0.003, -3.6, g); box(13.5, 0.004, 0.08, wl, 0, 0.003, -2.1, g); box(13.5, 0.004, 0.08, wl, 0, 0.003, -0.75, g);
  const p = avatar(1, { pose: 'idle' }); p.position.set(-4.6, 0, zw + 1.6); p.rotation.y = Math.PI; g.add(p); if (p.userData.tick) ticks.push(p.userData.tick);
  g.userData.tick = (t, dt) => ticks.forEach(f => f(t, dt)); return g;
}

/** Cutaway of the full power path, A and B: transformer, switchgear, UPS, busway with tap boxes, rack strips. */
export function powerPath(o = {}) {
  const g = new THREE.Group(); rbox(13.4, 0.08, 4.6, 0.01, paint('#c9ccd0', { roughness: 0.4 }), 1.5, -0.04, 0, g); box(3.4, 0.082, 4.6, paint('#6f7378', { roughness: 0.95 }), -3.5, -0.04, 0, g);
  box(0.25, 3.2, 4.6, paint('#8e959c', { roughness: 0.7, metalness: 0.3 }), -1.7, 1.6, 0, g);                                    // slice of the outside wall
  [['A', -1.3, red], ['B', 1.3, blue]].forEach(([s, z, col]) => {
    const t = transformer({ label: 'TX-' + s + '  UTILITY 500 kVA' }); t.scale.setScalar(0.8); t.position.set(-3.7, 0, z); t.rotation.y = Math.PI / 2; g.add(t);
    const sw = switchgear({ side: s, sections: [['UTILITY ' + s, '800 A'], ['GENERATOR', '800 A'], ['TRANSFER', 'MANUAL'], ['UPS ' + s, '400 A']] }); sw.position.set(0.2, 0, z); g.add(sw);
    const u = ups('ups1'); u.position.set(3.1, 0, z); g.add(u);
    const zo = z; pipe([[-3.1, 0.3, z], [-2.2, 0.3, z], [-2.2, 2.5, z], [-1.2, 2.5, zo], [-1.0, 2.5, zo], [-1.0, 2.2, zo]], 0.05, M.grey, g, 0.12);
    pipe([[1.3, 2.2, zo], [1.3, 2.6, zo], [2.9, 2.6, zo], [2.9, 2.05, zo]], 0.05, col, g, 0.12); pipe([[3.4, 2.05, zo], [3.4, 2.75, zo], [4.6, 2.75, s === 'A' ? -0.46 : -0.2], [5.0, 2.75, s === 'A' ? -0.46 : -0.2]], 0.05, col, g, 0.12);
  });
  // rack row with A and B busways overhead, a tap box and whip per rack per side
  const xs = [5.6, 6.2, 6.8]; xs.forEach((x, i) => { const r = rack({ model: 'rack1', fill: i === 1 ? 'half' : 'full', door: 0, label: 'WA-0' + (i + 1) }); r.position.set(x, 0, 0.1); g.add(r); });
  [['A', -0.46, -1], ['B', -0.2, 1]].forEach(([s, z, sx]) => { const b = busway(2.6, { side: s, taps: xs.map(x => [x - 6.2 + sx * 0.1, '32 A', null]) }); b.position.set(6.2, 2.75, z); g.add(b);
    xs.forEach(x => tube([[x + sx * 0.1, 2.42, z], [x + sx * 0.1, 2.3, z], [x + sx * 0.2, 2.12, (z - 0.356) / 2], [x + sx * 0.248, 2.02, -0.356], [x + sx * 0.248, 1.9, -0.356]], 0.012, s === 'A' ? M.rubber : paint('#5d636b', { roughness: 0.6 }), g, 24, 7)); });
  // numbered floor plates
  [['1  GRID TRANSFORMER', -3.5], ['2  SWITCHGEAR + BREAKERS', 0.2], ['3  UPS', 3.1], ['4  BUSWAY + TAP BOX', 5.1], ['5  RACK STRIPS A + B', 6.9]].forEach(([t, x], i) => tag(g, t, 1.5, 0.2, x + (i > 2 ? 0.2 : 0), 0.004, 2.0 - (i === 3 ? 0.3 : 0) + (i === 4 ? 0.0 : 0), { rx: -Math.PI / 2, bg: '#101317', color: '#2ee6ff', border: '#2ee6ff' }));
  tag(g, 'OUTSIDE', 0.9, 0.2, -3.5, 0.004, -2.0, { rx: -Math.PI / 2, bg: '#f0b400', color: '#111', border: '#111' }); tag(g, 'INSIDE', 0.9, 0.2, 0.2, 0.004, -2.0, { rx: -Math.PI / 2, bg: '#f0b400', color: '#111', border: '#111' });
  return g;
}
