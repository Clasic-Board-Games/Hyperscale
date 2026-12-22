// Power and cooling plant. Origin = floor centre, front faces +z.
import { THREE, M, LED, G, box, rbox, cyl, sphere, plane, tube, pipe, torus, inst, leds, led, glow, label, at, screen, hazard, stripe, louvres, fan, boltRing, perfMat, paint, canvasTex, FONT } from './kit.js';

const txt = (c, s, x, y, px, col = '#dfe9f0', w = 700, al = 'left') => { c.fillStyle = col; c.font = `${w} ${px}px ${FONT}`; c.textAlign = al; c.fillText(s, x, y); };
/** A painted steel cabinet shell with a recessed plinth. Returns its front z. */
function shell(g, w, h, d, mat, x = 0, o = {}) { const pl = o.plinth ?? 0.08; box(w - 0.03, pl, d - 0.05, M.greyDark, x, pl / 2, 0, g); rbox(w, h - pl, d, 0.012, mat, x, pl + (h - pl) / 2, 0, g); return d / 2; }
function door(g, w, h, x, y, z, mat, o = {}) { // a door leaf standing proud of the shell, with hinges and a handle
  rbox(w, h, 0.014, 0.006, mat, x, y, z + 0.006, g); const hs = o.hinge ?? -1; [-0.35, 0.35].forEach(k => cyl(0.007, 0.007, 0.06, M.steel, x + hs * (w / 2 + 0.002), y + k * h, z + 0.008, g, 'y', 8));
  if (o.handle !== false) { rbox(0.022, 0.15, 0.016, 0.005, M.plastic, x - hs * (w / 2 - 0.035), y + (o.handleY || 0), z + 0.02, g); cyl(0.006, 0.006, 0.004, M.chrome, x - hs * (w / 2 - 0.035), y + (o.handleY || 0) - 0.05, z + 0.029, g, 'z', 10); } }
function grille(g, w, h, x, y, z, color = '#3a3e44', pitch = 0.007, kind = 'round') { box(w, h, 0.002, M.hole, x, y, z - 0.004, g); plane(w, h, perfMat(color, w, h, pitch, kind), x, y, z + 0.0142, g); [[w + 0.012, 0.008, 0, h / 2], [w + 0.012, 0.008, 0, -h / 2], [0.008, h, -w / 2, 0], [0.008, h, w / 2, 0]].forEach(([a, b, dx, dy]) => box(a, b, 0.004, M.greyDark, x + dx, y + dy, z + 0.015, g)); }
function estop(g, x, y, z) { cyl(0.028, 0.028, 0.006, M.yellow, x, y, z + 0.003, g, 'z', 20); cyl(0.012, 0.012, 0.02, M.steel, x, y, z + 0.012, g, 'z', 12); cyl(0.02, 0.016, 0.014, M.red, x, y, z + 0.028, g, 'z', 20); }
function plate(g, text, w, h, x, y, z, o = {}) { return at(label(text, w, h, { bg: '#16191d', color: '#e8ecef', border: '#8f969e', px: 384, size: 0.5, ...o }), x, y, z, g, o.ry || 0); }
function gauge(g, x, y, z, r, val = 0.6, col = '#1e63d0') { cyl(r, r, 0.016, M.stainless, x, y, z + 0.008, g, 'z', 24); const s = screen(r * 1.8, r * 1.8, (c, w, h) => { c.fillStyle = '#f4f6f8'; c.beginPath(); c.arc(w / 2, h / 2, w / 2, 0, 7); c.fill(); c.strokeStyle = '#222'; c.lineWidth = w * 0.02; for (let i = 0; i <= 10; i++) { const a = Math.PI * 0.75 + i / 10 * Math.PI * 1.5; c.beginPath(); c.moveTo(w / 2 + Math.cos(a) * w * 0.4, h / 2 + Math.sin(a) * w * 0.4); c.lineTo(w / 2 + Math.cos(a) * w * 0.46, h / 2 + Math.sin(a) * w * 0.46); c.stroke(); }
    c.strokeStyle = col; c.lineWidth = w * 0.05; c.beginPath(); c.arc(w / 2, h / 2, w * 0.33, Math.PI * 0.75, Math.PI * 0.75 + val * Math.PI * 1.5); c.stroke(); const a = Math.PI * 0.75 + val * Math.PI * 1.5; c.strokeStyle = '#d02020'; c.lineWidth = w * 0.03; c.beginPath(); c.moveTo(w / 2, h / 2); c.lineTo(w / 2 + Math.cos(a) * w * 0.38, h / 2 + Math.sin(a) * w * 0.38); c.stroke(); }, 128); at(s, x, y, z + 0.0165, g); }
function valve(g, x, y, z, r, col = M.red, axis = 'z') { const v = new THREE.Group(); v.position.set(x, y, z); g.add(v); sphere(r * 1.5, M.steel, 0, 0, 0, v, 1, 1, 1, 12); cyl(r * 0.3, r * 0.3, r * 3, M.steel, 0, 0, r * 1.6, v, 'z', 8); torus(r * 1.9, r * 0.28, col, 0, 0, r * 3.1, v, 'z', Math.PI * 2, 18); [0, 1, 2].forEach(i => { const s = box(r * 3.6, r * 0.3, r * 0.2, col, 0, 0, r * 3.1, v); s.rotation.z = i * Math.PI / 3; }); if (axis === 'y') v.rotation.x = -Math.PI / 2; if (axis === 'x') v.rotation.y = Math.PI / 2; return v; }
const flange = (g, x, y, z, r, axis = 'y') => cyl(r * 1.5, r * 1.5, r * 0.5, M.steel, x, y, z, g, axis, 16);

// ---------- UPS ----------
export function ups(model = 'ups1', o = {}) {
  const g = new THREE.Group(), big = model !== 'ups1', n = model === 'ups3' ? 4 : big ? 3 : 2, w = 0.6, h = 2.0, d = 0.85, st = o.state === 'on' ? 'ok' : o.state || 'ok', L = [];
  // the front screen shows what the game passes in: battery and load as 0..1, minutes left on battery, and the unit's size in kW
  const bat = Math.max(0, Math.min(1, o.batt ?? 1)), load = Math.max(0, o.load ?? 0), pc = v => Math.round(v * 100) + '%', title = { ok: 'ONLINE', batt: 'ON BATTERY', overload: 'OVERLOAD', empty: 'BATTERY EMPTY', fault: 'FAULT' }[st] || 'ONLINE';
  for (let k = 0; k < n; k++) { const x = (k - (n - 1) / 2) * 0.62, z = shell(g, w, h, d, M.white, x), kind = big ? ['io', 'power', 'batt'][k] : ['power', 'batt'][k];
    plane(w - 0.1, d - 0.2, perfMat('#b9bfc5', w - 0.1, d - 0.2, 0.008), x, h + 0.002, 0, g, 'y'); box(w - 0.1, 0.001, d - 0.2, M.hole, x, h + 0.0005, 0, g);
    if (kind === 'power') { door(g, w - 0.04, 1.84, x, 1.02, z, M.white, { handleY: -0.1 }); box(w - 0.04, 0.34, 0.004, M.blackGloss, x, 1.62, z + 0.0135, g);
      const sc = screen(0.24, 0.15, (c, W, H) => { c.fillStyle = '#06121c'; c.fillRect(0, 0, W, H); const col = st === 'ok' ? '#4dff88' : st === 'batt' ? '#ffb020' : '#ff5767'; txt(c, title, 12, 34, st === 'empty' ? 20 : 26, col); txt(c, (o.kw || (big ? 80 : 20)) + ' kW', W - 12, 34, 22, '#9fb4c4', 600, 'right');
        c.strokeStyle = '#3d5567'; c.lineWidth = 3; c.strokeRect(14, 56, 60, 34); c.strokeRect(98, 56, 60, 34); c.strokeRect(182, 56, 60, 34); c.beginPath(); c.moveTo(74, 73); c.lineTo(98, 73); c.moveTo(158, 73); c.lineTo(182, 73); c.stroke(); txt(c, 'GRID', 44, 78, 13, '#9fb4c4', 600, 'center'); txt(c, 'UPS', 128, 78, 13, col, 700, 'center'); txt(c, 'LOAD', 212, 78, 13, '#9fb4c4', 600, 'center');
        c.fillStyle = '#12303f'; c.fillRect(14, 108, W - 28, 16); c.fillStyle = col; c.fillRect(14, 108, (W - 28) * bat, 16); txt(c, st === 'batt' && o.mins != null ? `BATTERY ${pc(bat)}   ${o.mins} MIN LEFT` : `BATTERY ${pc(bat)}   LOAD ${pc(load)}`, 14, 148, 14, '#dfe9f0', 600); }, 256); at(sc, x, 1.64, z + 0.0162, g);
      for (let i = 0; i < 4; i++) L.push([x - 0.2 + i * 0.03, 1.5, z + 0.0162, 0.018, 0.006, 0.001, i === 3 ? (st === 'ok' ? LED.off : LED.red) : i === 2 && st === 'batt' ? LED.amber : LED.green]);
      if (big) { for (let r = 0; r < 4; r++) { const y = 0.42 + r * 0.24; rbox(w - 0.14, 0.2, 0.012, 0.004, M.grey, x, y, z + 0.018, g); grille(g, 0.26, 0.14, x - 0.06, y, z + 0.012, '#565b62', 0.005); tube([[x + 0.16, y - 0.06, z + 0.024], [x + 0.16, y - 0.06, z + 0.05], [x + 0.16, y + 0.06, z + 0.05], [x + 0.16, y + 0.06, z + 0.024]], 0.005, M.plastic, g, 16, 6); L.push([x + 0.19, y + 0.07, z + 0.0245, 0.008, 0.008, 0.001, r === 3 && st === 'fault' ? LED.red : LED.green]); } }
      else grille(g, w - 0.16, 0.9, x, 0.75, z, '#aab0b6', 0.008);
      plate(g, big ? 'VOLTKEEP  UPS-80' : 'VOLTKEEP  UPS-20', 0.22, 0.03, x + 0.12, 1.88, z + 0.0142, { bg: null, border: null, color: '#3a4047' });
    } else if (kind === 'batt') { door(g, w - 0.04, 1.84, x, 1.02, z, M.white); plate(g, 'BATTERY', 0.2, 0.035, x, 1.82, z + 0.0142, { bg: null, border: null, color: '#3a4047', size: 0.7 }); at(hazard(0.1), x, 1.62, z + 0.0142, g);
      box(0.3, 0.16, 0.006, M.greyDark, x, 1.3, z + 0.014, g); for (let i = 0; i < 3; i++) { box(0.05, 0.1, 0.012, M.plastic, x - 0.09 + i * 0.09, 1.3, z + 0.02, g); box(0.02, 0.04, 0.02, i === 1 && st === 'fault' ? M.red : M.plasticGrey, x - 0.09 + i * 0.09, 1.32, z + 0.03, g); }
      louvres(w - 0.16, 0.5, 14, M.white, x, 0.5, z + 0.016, g, 0.6, 0.026); box(w - 0.16, 0.5, 0.002, M.hole, x, 0.5, z + 0.0135, g);
    } else { door(g, w - 0.04, 1.84, x, 1.02, z, M.white); plate(g, 'INPUT · BYPASS', 0.24, 0.03, x, 1.82, z + 0.0142, { bg: null, border: null, color: '#3a4047', size: 0.6 }); at(hazard(0.1), x, 1.6, z + 0.0142, g);
      [1.25, 0.95].forEach((y, i) => { box(0.26, 0.22, 0.006, M.greyDark, x, y, z + 0.014, g); cyl(0.05, 0.05, 0.012, M.plastic, x, y, z + 0.022, g, 'z', 24); const hd = box(0.03, 0.11, 0.022, i ? M.yellow : M.red, x, y, z + 0.038, g); hd.rotation.z = i ? 0 : 0.8; });
      grille(g, w - 0.16, 0.5, x, 0.45, z, '#aab0b6', 0.008); }
  }
  leds(L, g); return g;
}

// ---------- generators ----------
function controlPanel(g, x, y, z, lines, col) { box(0.44, 0.34, 0.004, M.plastic, x, y, z, g); box(0.46, 0.36, 0.012, M.greyDark, x, y, z - 0.006, g);
  const sc = screen(0.2, 0.12, (c, W, H) => { c.fillStyle = '#081a10'; c.fillRect(0, 0, W, H); txt(c, lines[0], 10, 34, 26, col); txt(c, lines[1], 10, 70, 18, '#bfe9cf', 600); txt(c, lines[2], 10, 100, 18, '#bfe9cf', 600); txt(c, lines[3] || '', 10, 130, 18, '#bfe9cf', 600); }, 256); at(sc, x - 0.1, y + 0.08, z + 0.0025, g);
  estop(g, x + 0.14, y + 0.09, z + 0.002); cyl(0.016, 0.016, 0.012, M.steel, x + 0.14, y - 0.06, z + 0.008, g, 'z', 14); box(0.006, 0.026, 0.008, M.plastic, x + 0.14, y - 0.06, z + 0.018, g);
  const L = []; ['#35ff7a', LED.amber, LED.red].forEach((c, i) => { cyl(0.012, 0.012, 0.008, M.steel, x - 0.17 + i * 0.045, y - 0.06, z + 0.006, g, 'z', 12); L.push([x - 0.17 + i * 0.045, y - 0.06, z + 0.011, 0.014, 0.014, 0.002, (i === 0 && col === '#4dff88') || (i === 1 && col === LED.amber) || (i === 2 && col === '#ff5767') ? c : LED.off]); }); leds(L, g);
  for (let i = 0; i < 4; i++) box(0.03, 0.02, 0.006, M.plasticGrey, x - 0.17 + i * 0.04, y - 0.12, z + 0.005, g); }
export function generator(model = 'gen1', o = {}) {
  if (model === 'gen3') return reactor(o);
  const g = new THREE.Group(), turbine = model === 'gen2', L = turbine ? 2.3 : 1.9, H = 1.5, D = 1.05, st = o.state || 'ready', body = turbine ? paint('#d9dde1', { metalness: 0.2, roughness: 0.5 }) : paint('#e9e6dc', { metalness: 0.15, roughness: 0.5 });
  const col = st === 'run' ? '#4dff88' : st === 'fault' ? '#ff5767' : st === 'start' ? LED.amber : '#4dff88';
  // skid and fuel tank base
  rbox(L + 0.12, 0.26, D, 0.01, M.greyDark, 0, 0.17, 0, g); [-1, 1].forEach(s => { box(0.12, 0.04, D + 0.02, M.black, s * (L / 2 - 0.2), 0.02, 0, g); box(0.2, 0.09, 0.004, M.hole, s * 0.4, 0.13, D / 2 + 0.001, g); });
  if (!turbine) { cyl(0.035, 0.035, 0.03, M.yellow, -L / 2 + 0.2, 0.2, D / 2 + 0.012, g, 'z', 14); plate(g, 'DIESEL', 0.16, 0.04, -L / 2 + 0.42, 0.2, D / 2 + 0.002, { bg: '#f0b400', color: '#111', border: '#111' }); gauge(g, -L / 2 + 0.64, 0.2, D / 2 - 0.006, 0.028, o.fuel ?? 0.7, '#3d9b47'); }
  // sound enclosure with access doors
  const y0 = 0.3, eh = H - y0; rbox(L, eh, D - 0.06, 0.025, body, 0, y0 + eh / 2, 0, g); box(L - 0.04, 0.05, D - 0.02, M.greyDark, 0, H - 0.01, 0, g);
  const zf = (D - 0.06) / 2; [-0.52, 0.02].forEach((x, i) => { door(g, 0.5, eh - 0.16, x - (turbine ? 0.2 : 0), y0 + eh / 2, zf - 0.004, body, { hinge: i ? 1 : -1 }); });
  controlPanel(g, L / 2 - 0.32, y0 + eh / 2 + 0.12, zf + 0.012, [st === 'run' ? 'RUNNING' : st === 'start' ? 'STARTING' : st === 'fault' ? 'FAULT' : 'READY', `${o.kw ?? (turbine ? 120 : 30)} kW  ${st === 'run' ? '60.0' : '0.0'} Hz`, st === 'run' ? `480 V   ${Math.round((o.load ?? 0) * 1000 / 831)} A` : '0 V   0 A', turbine ? (st === 'run' ? 'GAS VALVE OPEN' : 'GAS VALVE SHUT') : `FUEL ${Math.round((o.fuel ?? 1) * 100)}%`], col);
  plate(g, turbine ? 'GEN-02  GAS TURBINE 120 kW' : 'GEN-01  DIESEL 30 kW', 0.42, 0.045, L / 2 - 0.32, y0 + 0.12, zf + 0.002); at(hazard(0.09), -L / 2 + 0.12, y0 + eh - 0.14, zf + 0.002, g); at(hazard(0.09, '!'), -L / 2 + 0.24, y0 + eh - 0.14, zf + 0.002, g);
  // air intake louvres on one end, radiator and fan on the other
  box(0.004, eh - 0.25, D - 0.3, M.hole, -L / 2 - 0.001, y0 + eh / 2, 0, g); { const lv = louvres(D - 0.3, eh - 0.25, 16, body, 0, 0, 0, null, 0.6, 0.04), h = new THREE.Group(); h.add(lv); h.rotation.y = -Math.PI / 2; h.position.set(-L / 2 - 0.014, y0 + eh / 2, 0); g.add(h); }
  cyl(0.36, 0.36, 0.004, M.hole, L / 2 + 0.002, y0 + eh / 2, 0, g, 'x', 40); const f = fan(0.33, g, L / 2 + 0.07, y0 + eh / 2, 0, 'x', { guard: true, frame: 'ring', blades: 8, metal: true, depth: 0.13, ringMat: M.grey }); f.userData.rotor.userData.speed = st === 'run' ? 22 : 0;
  // lifting eyes
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => torus(0.03, 0.008, M.steel, a * (L / 2 - 0.15), H + 0.04, b * (D / 2 - 0.15), g, 'x', Math.PI * 2, 14));
  if (turbine) { // filter house, tall exhaust stack, gas train
    rbox(0.8, 0.5, D - 0.2, 0.015, body, -L / 2 + 0.5, H + 0.26, 0, g); [-1, 1].forEach(s => { box(0.7, 0.4, 0.004, M.hole, -L / 2 + 0.5, H + 0.26, s * ((D - 0.2) / 2 + 0.001), g); const lv = louvres(0.7, 0.4, 10, body, -L / 2 + 0.5, H + 0.26, s * ((D - 0.2) / 2 + 0.012), g, s * 0.6, 0.03); });
    cyl(0.2, 0.26, 0.3, paint('#8b9097', { metalness: 0.8, roughness: 0.4 }), L / 2 - 0.5, H + 0.15, 0, g, 'y', 24); cyl(0.2, 0.2, 1.1, M.stainless, L / 2 - 0.5, H + 0.85, 0, g, 'y', 24); [0.5, 0.9, 1.3].forEach(y => torus(0.204, 0.012, M.steel, L / 2 - 0.5, H + y, 0, g, 'y', Math.PI * 2, 24)); cyl(0.26, 0.18, 0.06, M.steel, L / 2 - 0.5, H + 1.46, 0, g, 'y', 24); [0, 1, 2].forEach(i => cyl(0.008, 0.008, 0.1, M.steel, L / 2 - 0.5 + Math.cos(i * 2.1) * 0.18, H + 1.42, Math.sin(i * 2.1) * 0.18, g));
    const zy = D / 2 + 0.09; pipe([[-L / 2 - 0.05, 0.12, zy], [-L / 2 + 0.3, 0.12, zy], [-L / 2 + 0.3, 0.42, zy], [0.1, 0.42, zy], [0.1, 0.42, zf - 0.02]], 0.022, M.yellow, g); valve(g, -L / 2 + 0.7, 0.42, zy, 0.022); gauge(g, -L / 2 + 1.0, 0.5, zy - 0.01, 0.035, 0.55); cyl(0.006, 0.006, 0.05, M.steel, -L / 2 + 1.0, 0.455, zy, g); flange(g, -L / 2 + 0.3, 0.3, zy, 0.022); flange(g, -L / 2 + 0.5, 0.42, zy, 0.022, 'x'); plate(g, 'NATURAL GAS', 0.2, 0.035, -L / 2 + 0.55, 0.3, zy + 0.001, { bg: '#f0b400', color: '#111', border: '#111' });
  } else { // silencer along the roof with a flapper cap
    cyl(0.1, 0.1, 0.8, paint('#5a5550', { metalness: 0.9, roughness: 0.5 }), 0.1, H + 0.13, -0.2, g, 'x', 20); [-0.3, 0.5].forEach(x => torus(0.102, 0.01, M.steel, x, H + 0.13, -0.2, g, 'x', Math.PI * 2, 20)); [-0.2, 0.4].forEach(x => box(0.04, 0.06, 0.2, M.steel, x, H + 0.03, -0.2, g));
    pipe([[0.5, H + 0.13, -0.2], [0.7, H + 0.13, -0.2], [0.7, H + 0.62, -0.2]], 0.045, paint('#5a5550', { metalness: 0.9, roughness: 0.5 }), g, 0.1); const cap = cyl(0.055, 0.055, 0.006, M.steel, 0.7, H + 0.64, -0.2 - 0.03, g, 'y', 16); cap.rotation.x = st === 'run' ? 0.9 : 0.15; pipe([[-0.3, H + 0.13, -0.2], [-0.5, H + 0.13, -0.2], [-0.5, H - 0.02, -0.2]], 0.04, paint('#5a5550', { metalness: 0.9, roughness: 0.5 }), g, 0.08); }
  return g;
}
function reactor(o = {}) {
  const g = new THREE.Group(), R = 0.75, st = o.state || 'run', shellM = paint('#dfe3e6', { metalness: 0.35, roughness: 0.4 }), band = paint('#9aa1a8', { metalness: 0.8, roughness: 0.35 });
  cyl(R + 0.2, R + 0.25, 0.14, M.concrete, 0, 0.07, 0, g, 'y', 40); cyl(R + 0.06, R + 0.06, 0.1, M.greyDark, 0, 0.19, 0, g, 'y', 40); boltRing(R + 0.13, 20, 0.022, M.steel, 0, 0.15, 0, g);
  cyl(R, R, 1.9, shellM, 0, 1.19, 0, g, 'y', 48); [0.5, 1.1, 1.7].forEach(y => { cyl(R + 0.02, R + 0.02, 0.07, band, 0, y, 0, g, 'y', 48); boltRing(R + 0.025, 28, 0.012, M.steel, 0, y, 0, g); });
  cyl(R + 0.07, R + 0.07, 0.08, band, 0, 2.16, 0, g, 'y', 48); boltRing(R + 0.03, 32, 0.02, M.steel, 0, 2.21, 0, g); const dome = new THREE.Mesh(new THREE.SphereGeometry(R, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2), shellM); dome.scale.y = 0.55; dome.position.y = 2.2; dome.castShadow = true; g.add(dome);
  // control drive housings on the head
  [[0, 0], [0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]].forEach(([x, z]) => { cyl(0.06, 0.07, 0.34, band, x, 2.68 - (x || z ? 0.05 : 0), z, g, 'y', 16); cyl(0.035, 0.035, 0.12, M.plastic, x, 2.9 - (x || z ? 0.05 : 0), z, g, 'y', 12); });
  // glowing inspection port
  const pz = R + 0.001; cyl(0.15, 0.15, 0.05, band, 0, 1.38, pz, g, 'z', 28); boltRing(0.13, 12, 0.01, M.steel, 0, 1.38, pz + 0.027, g, 'z'); const core = cyl(0.1, 0.1, 0.002, led(st === 'fault' ? '#ff5767' : '#4fd8ff'), 0, 1.38, pz + 0.027, g, 'z', 28); core.castShadow = false; glow(st === 'fault' ? '#ff5767' : '#4fd8ff', 0.6, 0, 1.38, pz + 0.06, g);
  plate(g, 'MICRO REACTOR  400 kW', 0.42, 0.05, 0, 0.92, pz + 0.021, {}); box(0.44, 0.07, 0.02, M.greyDark, 0, 0.92, pz + 0.01, g);
  const tre = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.16), new THREE.MeshStandardMaterial({ transparent: true, roughness: 0.6, map: canvasTex(128, 128, (c) => { c.fillStyle = '#f5c400'; c.beginPath(); c.arc(64, 64, 62, 0, 7); c.fill(); c.fillStyle = '#111'; for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + i * Math.PI * 2 / 3; c.beginPath(); c.moveTo(64, 64); c.arc(64, 64, 50, a - 0.52, a + 0.52); c.closePath(); c.fill(); } c.fillStyle = '#f5c400'; c.beginPath(); c.arc(64, 64, 16, 0, 7); c.fill(); c.fillStyle = '#111'; c.beginPath(); c.arc(64, 64, 9, 0, 7); c.fill(); }) })); at(tre, 0.34, 1.75, Math.sqrt(R * R - 0.34 * 0.34) + 0.004, g, 0.47);
  // two coolant loops out to a heat exchanger with fans on top
  const hx = new THREE.Group(); hx.position.set(R + 0.85, 0, -0.1); g.add(hx); rbox(0.8, 1.1, 0.9, 0.015, M.white, 0, 0.67, 0, hx); box(0.74, 0.12, 0.84, M.greyDark, 0, 0.06, 0, hx); grille(hx, 0.6, 0.7, 0, 0.7, 0.45, '#6a7077', 0.01); [-0.2, 0.2].forEach(z => { cyl(0.17, 0.17, 0.004, M.hole, 0, 1.222, z, hx, 'y', 28); fan(0.16, hx, 0, 1.3, z, 'y', { blades: 7, depth: 0.08, metal: true, ringMat: M.grey }); });
  const sc = screen(0.2, 0.1, (c, W, H) => { c.fillStyle = '#06121c'; c.fillRect(0, 0, W, H); txt(c, st === 'fault' ? 'SCRAM' : 'CRITICAL · STABLE', 10, 34, 22, st === 'fault' ? '#ff5767' : '#4dff88'); txt(c, st === 'fault' ? 'OUTPUT 0 kW' : `OUTPUT ${Math.round(o.load ?? o.kw ?? 400)} of ${o.kw ?? 400} kW`, 10, 70, 16); txt(c, st === 'fault' ? 'RODS IN' : 'COOLANT FLOW NORMAL', 10, 100, 16); }, 256); box(0.24, 0.14, 0.02, M.plastic, -0.401, 1.0, 0.2, hx); at(sc, -0.412, 1.0, 0.2, hx, -Math.PI / 2);
  [['#c62828', 1.75, 0.22], ['#1e63d0', 0.55, -0.22]].forEach(([c, y, z]) => { const m = paint('#cfd4d8', { metalness: 0.9, roughness: 0.25 }); pipe([[R - 0.02, y, z], [R + 0.3, y, z], [R + 0.3, y > 1 ? 1.0 : 0.4, z - 0.1], [R + 0.47, y > 1 ? 1.0 : 0.4, z - 0.1]], 0.055, m, g, 0.12); cyl(0.062, 0.062, 0.05, paint(c), R + 0.18, y, z, g, 'x', 16); flange(g, R + 0.03, y, z, 0.05, 'x'); flange(g, R + 0.44, y > 1 ? 1.0 : 0.4, z - 0.1, 0.05, 'x'); valve(g, R + 0.3, y > 1 ? 1.4 : 0.47, z - 0.05, 0.03, M.red, 'x'); });
  // guard rail round the base
  const posts = []; for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2 + 0.26; if (Math.cos(a) > 0.75) continue; posts.push([Math.cos(a) * (R + 0.42), 0.5, Math.sin(a) * (R + 0.42), 0.018, 1.0, 0.018]); } inst(G.cyl, M.yellow, posts, g); [0.55, 1.0].forEach(y => torus(R + 0.42, 0.016, M.yellow, 0, y, 0, g, 'y', Math.PI * 1.55, 60).rotation.z = Math.PI * 0.225);
  const beacon = cyl(0.04, 0.04, 0.06, led(st === 'fault' ? '#ff5767' : '#35ff7a'), 0, 3.02, 0, g, 'y', 14); glow(st === 'fault' ? '#ff5767' : '#35ff7a', 0.3, 0, 3.05, 0, g);
  return g;
}

// ---------- solar and battery ----------
const pvTex = canvasTex(256, 432, (c, w, h) => { c.fillStyle = '#0c1a3a'; c.fillRect(0, 0, w, h); for (let y = 0; y < 10; y++) for (let x = 0; x < 6; x++) { c.fillStyle = (x + y) % 2 ? '#14285a' : '#122452'; c.fillRect(6 + x * 41, 6 + y * 42, 38, 39); } c.strokeStyle = '#aeb9c8'; c.lineWidth = 1; for (let x = 0; x < 6; x++) [14, 27].forEach(dx => { c.beginPath(); c.moveTo(6 + x * 41 + dx, 4); c.lineTo(6 + x * 41 + dx, h - 4); c.stroke(); }); });
const pvMat = new THREE.MeshPhysicalMaterial({ map: pvTex, metalness: 0.3, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.5 });
export function solar(o = {}) {
  const g = new THREE.Group(), st = o.state || 'ok';
  // inverter cabinet
  const z = shell(g, 0.9, 1.6, 0.6, M.white, -1.2); door(g, 0.84, 1.42, -1.2, 0.85, z, M.white, { handleY: -0.2 }); const fins = []; for (let i = 0; i < 18; i++) fins.push([-1.2 - 0.4 + i * 0.047, 1.66, 0, 0.006, 0.12, 0.5]); inst(G.box, M.alu, fins, g);
  const sc = screen(0.26, 0.16, (c, W, H) => { c.fillStyle = '#06121c'; c.fillRect(0, 0, W, H); c.fillStyle = '#ffc928'; c.beginPath(); c.arc(40, 44, 20, 0, 7); c.fill(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; c.fillRect(40 + Math.cos(a) * 28 - 2, 44 + Math.sin(a) * 28 - 2, 4, 4); } txt(c, st === 'ok' ? (o.out ?? 0).toFixed(0) + ' kW' : 'FAULT', 82, 54, 34, st === 'ok' ? '#ffe17a' : '#ff5767'); txt(c, (o.out ?? 0) > 0.5 ? `SUN ${Math.round((o.out ?? 0) / (o.kw ?? 60) * 100)}%` : 'NO SUN', 14, 104, 18); txt(c, `ARRAY ${o.kw ?? 60} kW   GRID TIE`, 14, 134, 16, '#9fb4c4', 600); }, 256); box(0.3, 0.2, 0.006, M.blackGloss, -1.2, 1.25, z + 0.014, g); at(sc, -1.2, 1.25, z + 0.0175, g);
  box(0.2, 0.26, 0.05, M.grey, -1.2 + 0.25, 0.75, z + 0.03, g); cyl(0.045, 0.045, 0.012, M.yellow, -1.2 + 0.25, 0.75, z + 0.06, g, 'z', 20); const hd = box(0.028, 0.1, 0.022, M.red, -1.2 + 0.25, 0.75, z + 0.076, g); hd.rotation.z = st === 'ok' ? 0 : 1.2; plate(g, 'DC DISCONNECT', 0.16, 0.026, -1.2 + 0.25, 0.92, z + 0.0142, { size: 0.55 }); at(hazard(0.1), -1.2 - 0.22, 0.75, z + 0.0142, g);
  plate(g, 'SUNLINE  INVERTER 60 kW', 0.36, 0.035, -1.2, 1.48, z + 0.0142, { bg: null, border: null, color: '#3a4047' }); grille(g, 0.6, 0.22, -1.2, 0.28, z, '#aab0b6', 0.008);
  [-0.1, 0.05].forEach((dx, i) => pipe([[-1.2 + dx, 1.6, -0.2], [-1.2 + dx, 2.1, -0.2], [-0.4, 2.1 - i * 0.08, -0.2], [-0.4, 0.5, -0.2 - i * 0.06]], 0.018, M.steel, g, 0.06));
  // roof section with six panels on tilted racking
  const roof = new THREE.Group(); roof.position.set(0.75, 0, 0); g.add(roof); rbox(2.5, 0.12, 2.3, 0.01, paint('#5c6168', { roughness: 0.95 }), 0, 0.06, 0, roof);
  const tilt = 0.38, arr = new THREE.Group(); arr.position.set(0, 0.55, 0.05); arr.rotation.x = -Math.PI / 2 + tilt; roof.add(arr);
  for (let c = 0; c < 3; c++) for (let r = 0; r < 1; r++) { const x = (c - 1) * 0.78; box(0.76, 1.76, 0.035, M.alu, x, 0, 0, arr); const p = plane(0.72, 1.72, pvMat, x, 0, 0.0185, arr); }
  [-0.9, 0.9].forEach(k => box(2.36, 0.04, 0.04, M.alu, 0, k * 0.6, -0.04, arr));
  [-1, 0, 1].forEach(c => { const x = c * 1.05; box(0.04, 0.9, 0.04, M.alu, x, 0.55, -0.62, roof); box(0.04, 0.22, 0.04, M.alu, x, 0.21, 0.8, roof); const br = box(0.03, 0.03, 1.2, M.alu, x, 0.38, 0.05, roof); br.rotation.x = 0.33; rbox(0.3, 0.1, 0.3, 0.01, M.concrete, x, 0.17, -0.62, roof); rbox(0.3, 0.1, 0.3, 0.01, M.concrete, x, 0.17, 0.8, roof); });
  return g;
}
export function batteryBank(o = {}) {
  const g = new THREE.Group(), ch = o.charge ?? 0.72, L = [], lit = Math.round(ch * 10);
  for (let k = 0; k < 3; k++) { const x = (k - 1) * 0.62, z = shell(g, 0.6, 2.0, 0.8, M.white, x); door(g, 0.56, 1.84, x, 1.02, z, M.white); box(0.11, 0.6, 0.006, M.blackGloss, x - 0.14, 1.3, z + 0.014, g);
    for (let i = 0; i < 10; i++) L.push([x - 0.14, 1.04 + i * 0.058, z + 0.0178, 0.08, 0.04, 0.001, i < lit ? (ch < 0.25 ? LED.amber : '#2fe08a') : '#1c242c']);
    plate(g, 'LFP  ' + (k + 1), 0.14, 0.03, x + 0.1, 1.82, z + 0.0142, { bg: null, border: null, color: '#3a4047', size: 0.7 }); at(hazard(0.09), x + 0.1, 1.5, z + 0.0142, g);
    louvres(0.42, 0.42, 12, M.white, x, 0.42, z + 0.016, g, 0.6, 0.026); box(0.42, 0.42, 0.002, M.hole, x, 0.42, z + 0.0135, g); box(0.5, 0.06, 0.5, M.grey, x, 2.03, -0.05, g); }
  box(1.9, 0.1, 0.2, M.steel, 0, 2.11, -0.05, g); pipe([[0.9, 2.11, -0.05], [1.05, 2.11, -0.05], [1.05, 2.6, -0.05]], 0.04, M.steel, g, 0.08);
  // thermal unit on the end
  const hv = new THREE.Group(); hv.position.set(-1.08, 0, 0); g.add(hv); rbox(0.28, 1.0, 0.7, 0.01, M.grey, 0, 1.3, 0, hv); [1.52, 1.12].forEach(y => { box(0.004, 0.26, 0.26, M.hole, -0.139, y, 0, hv); fan(0.115, hv, -0.142, y, 0, '-x', { frame: 'square', depth: 0.05, blades: 7, guardMat: M.plastic }); }); box(0.2, 0.8, 0.5, M.greyDark, 0.02, 0.4, 0, hv);
  estop(g, 0.62 + 0.2, 1.3, 0.414); const sc = screen(0.14, 0.08, (c, W, H) => { c.fillStyle = '#06121c'; c.fillRect(0, 0, W, H); txt(c, Math.round(ch * 100) + '%', 10, 40, 34, '#7dffbe'); txt(c, `${o.kwh ?? 200} kWh · ${o.kw ?? 50} kW`, 10, 72, 15); }, 200); box(0.17, 0.11, 0.006, M.blackGloss, 0.62 + 0.12, 1.62, 0.414, g); at(sc, 0.62 + 0.12, 1.62, 0.4175, g);
  leds(L, g); return g;
}

// ---------- cooling ----------
function chilledPipes(g, x, z, top, n = 2, r = 0.04) { for (let i = 0; i < n; i++) { const c = i % 2 ? '#c62828' : '#1e63d0', px = x + i * (r * 3.2); cyl(r, r, 0.7, M.rubber, px, top + 0.35, z, g, 'y', 16); cyl(r + 0.002, r + 0.002, 0.05, paint(c), px, top + 0.2, z, g, 'y', 16); flange(g, px, top + 0.02, z, r * 0.85); valve(g, px, top + 0.42, z, r * 0.55, i % 2 ? M.red : M.blue); } }
export function airHandler(model = 'air1', o = {}) {
  const g = new THREE.Group(), big = model === 'air2', w = big ? 1.8 : 1.4, h = big ? 2.0 : 1.95, d = 0.9, n = big ? 3 : 2, st = o.state || 'ok', ld = o.load ?? 0;
  // floor stand, then the cabinet
  const leg = 0.3; [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [0, 1]].forEach(([a, b]) => { box(0.05, leg, 0.05, M.steel, a * (w / 2 - 0.04), leg / 2, b * (d / 2 - 0.04), g); cyl(0.04, 0.045, 0.012, M.steel, a * (w / 2 - 0.04), 0.006, b * (d / 2 - 0.04), g); }); [-1, 1].forEach(b => box(w, 0.05, 0.05, M.steel, 0, leg - 0.025, b * (d / 2 - 0.04), g));
  rbox(w, h - leg, d, 0.012, M.white, 0, leg + (h - leg) / 2, 0, g); const z = d / 2, dw = (w - 0.04) / n, bh = h - leg;
  for (let i = 0; i < n; i++) { const x = -w / 2 + 0.02 + (i + 0.5) * dw; door(g, dw - 0.012, bh - 0.06, x, leg + bh / 2, z, M.white, { hinge: i === n - 1 ? 1 : -1, handleY: -0.2 });
    box(dw - 0.14, 0.62, 0.002, paint('#d8d2bd'), x, h - 0.5, z + 0.012, g); louvres(dw - 0.14, 0.62, 18, M.white, x, h - 0.5, z + 0.02, g, 0.55, 0.028); }
  const sc = screen(0.2, 0.13, (c, W, H) => { c.fillStyle = '#06121c'; c.fillRect(0, 0, W, H); txt(c, st === 'ok' ? 'COOLING' : st === 'filter' ? 'FILTER DIRTY' : 'ALARM', 10, 34, 24, st === 'ok' ? '#7fd3ff' : st === 'filter' ? LED.amber : '#ff5767'); txt(c, 'SUPPLY 18.0°C', 10, 74, 18); txt(c, `RETURN ${(18 + 14 * ld).toFixed(1)}°C`, 10, 102, 18); txt(c, `${o.kw ?? (big ? 35 : 10)} kW   FAN ${Math.round(30 + 70 * Math.min(1, ld))}%`, 10, 136, 16, '#9fb4c4', 600); }, 256);
  const sx = w / 2 - 0.02 - dw / 2; box(0.24, 0.17, 0.006, M.blackGloss, sx, leg + 0.75, z + 0.015, g); at(sc, sx, leg + 0.75, z + 0.0185, g); plate(g, big ? 'POLARFLOW  CRAH-35' : 'POLARFLOW  CRAC-10', 0.3, 0.032, -w / 2 + 0.02 + dw / 2, leg + 0.2, z + 0.0142, { bg: null, border: null, color: '#3a4047' });
  leds([[sx - 0.09, leg + 0.62, z + 0.0185, 0.02, 0.008, 0.001, st === 'ok' ? LED.green : st === 'filter' ? LED.amber : LED.red]], g);
  // fan section on top
  box(w - 0.06, 0.1, d - 0.06, M.grey, 0, h + 0.05, 0, g); for (let i = 0; i < n; i++) { const x = -w / 2 + 0.02 + (i + 0.5) * dw; cyl(0.26, 0.26, 0.002, M.hole, x, h + 0.101, 0, g, 'y', 32); const f = fan(0.24, g, x, h + 0.2, 0, 'y', { blades: 7, depth: 0.1, metal: true, ringMat: M.grey }); f.userData.rotor.userData.speed = st === 'alarm' ? 0 : 16; }
  chilledPipes(g, w / 2 - 0.25, -d / 2 + 0.1, h + 0.1, 2, big ? 0.05 : 0.038); pipe([[-w / 2 + 0.1, leg + 0.05, -d / 2], [-w / 2 + 0.1, leg + 0.05, -d / 2 - 0.08], [-w / 2 + 0.1, 0.02, -d / 2 - 0.08]], 0.012, paint('#e9e9e2'), g, 0.03);
  return g;
}
export function inRow(o = {}) {
  const g = new THREE.Group(), w = 0.6, h = 2.0, d = 1.1, st = o.state || 'ok'; box(w - 0.04, 0.08, d - 0.06, M.black, 0, 0.04, 0, g); rbox(w, h - 0.08, d, 0.01, M.black, 0, 0.08 + (h - 0.08) / 2, 0, g);
  // cold-aisle face: a stack of fans behind a perforated door
  box(w - 0.1, h - 0.5, 0.002, M.hole, 0, 0.95, d / 2 + 0.001, g); for (let i = 0; i < 5; i++) fan(0.135, g, 0, 0.35 + i * 0.3, d / 2 + 0.024, 'z', { guard: false, frame: 'square', depth: 0.08, blades: 7 }); box(w - 0.1, h - 0.5, 0.004, M.plastic, 0, 0.95, d / 2 - 0.05, g);
  plane(w - 0.1, h - 0.5, perfMat('#34383e', w - 0.1, h - 0.5, 0.018, 'hex'), 0, 0.95, d / 2 + 0.03, g); [[w - 0.06, 0.03, 0, 0.95 + (h - 0.5) / 2 + 0.01], [w - 0.06, 0.03, 0, 0.95 - (h - 0.5) / 2 - 0.01]].forEach(([a, b, x, y]) => box(a, b, 0.036, M.black, x, y, d / 2 + 0.016, g)); [-1, 1].forEach(s => box(0.035, h - 0.44, 0.036, M.black, s * (w / 2 - 0.03), 0.95, d / 2 + 0.016, g));
  const sc = screen(0.2, 0.1, (c, W, H) => { c.fillStyle = '#06121c'; c.fillRect(0, 0, W, H); txt(c, st === 'ok' ? `IN-ROW ${o.kw ?? 25} kW` : st === 'filter' ? 'FILTER DIRTY' : 'ALARM', 10, 32, 22, st === 'ok' ? '#7fd3ff' : st === 'filter' ? LED.amber : '#ff5767'); txt(c, `COLD 19°C  HOT ${Math.round(19 + 18 * (o.load ?? 0))}°C`, 10, 66, 16); txt(c, `LOAD ${Math.round((o.load ?? 0) * 100)}%`, 10, 96, 16, '#9fb4c4', 600); }, 256); box(0.24, 0.14, 0.006, M.blackGloss, 0, h - 0.14, d / 2 + 0.003, g); at(sc, 0, h - 0.14, d / 2 + 0.0065, g);
  rbox(0.02, 0.16, 0.016, 0.004, M.plastic, w / 2 - 0.03, 1.0, d / 2 + 0.04, g);
  // hot-aisle face: the coil behind slots, and pipes out of the roof
  box(w - 0.1, h - 0.3, 0.002, paint('#8a6a3c', { metalness: 0.8, roughness: 0.4 }), 0, 1.0, -d / 2 - 0.001, g); plane(w - 0.1, h - 0.3, perfMat('#22252a', w - 0.1, h - 0.3, 0.014, 'slot'), 0, 1.0, -d / 2 - 0.006, g, '-z');
  chilledPipes(g, -0.08, -d / 2 + 0.2, h, 2, 0.03); plate(g, 'ROWCHILL  25 kW', 0.24, 0.03, 0, 0.14, d / 2 + 0.002, { size: 0.6 });
  return g;
}
export function cdu(o = {}) {
  const g = new THREE.Group(), w = 0.8, h = 2.0, d = 1.0, st = o.state || 'ok', body = paint('#2c3036', { metalness: 0.4, roughness: 0.5 }), z = shell(g, w, h, d, body);
  door(g, w - 0.04, 0.9, 0, 1.5, z, body, { handleY: -0.2 }); door(g, w - 0.04, 0.88, 0, 0.56, z, body, { handleY: 0.2 });
  const sc = screen(0.26, 0.16, (c, W, H) => { c.fillStyle = '#06121c'; c.fillRect(0, 0, W, H); txt(c, st === 'ok' ? 'LIQUID LOOP OK' : st === 'filter' ? 'FILTER DIRTY' : 'ALARM', 10, 34, 22, st === 'ok' ? '#7fd3ff' : st === 'filter' ? LED.amber : '#ff5767'); txt(c, 'SUPPLY 32°C', 10, 72, 17); txt(c, `RETURN ${Math.round(32 + 14 * (o.load ?? 0))}°C`, 10, 100, 17); txt(c, `${o.kw ?? 80} kW   LOAD ${Math.round((o.load ?? 0) * 100)}%`, 10, 134, 16, '#9fb4c4', 600); }, 256); box(0.3, 0.2, 0.006, M.blackGloss, -0.16, 1.66, z + 0.014, g); at(sc, -0.16, 1.66, z + 0.0175, g);
  gauge(g, 0.14, 1.72, z + 0.012, 0.055, 0.62, '#1e63d0'); gauge(g, 0.28, 1.72, z + 0.012, 0.055, 0.3, '#c62828'); plate(g, 'SUPPLY', 0.09, 0.022, 0.14, 1.63, z + 0.0142, { size: 0.6 }); plate(g, 'RETURN', 0.09, 0.022, 0.28, 1.63, z + 0.0142, { size: 0.6 });
  // sight window onto the pumps
  box(0.5, 0.36, 0.004, M.hole, -0.02, 1.32, z + 0.013, g); [-0.14, 0.1].forEach((x, i) => { cyl(0.07, 0.07, 0.03, paint('#1e63d0'), x, 1.3, z + 0.004, g, 'z', 20); cyl(0.045, 0.045, 0.02, M.steel, x, 1.3, z + 0.012, g, 'z', 16); box(0.16, 0.04, 0.012, M.stainless, x, 1.42, z + 0.008, g); }); plane(0.5, 0.36, M.glassDark, -0.02, 1.32, z + 0.0162, g); [[0.52, 0.012, 0, 0.186], [0.52, 0.012, 0, -0.186], [0.012, 0.37, -0.256, 0], [0.012, 0.37, 0.256, 0]].forEach(([a, b, x, y]) => box(a, b, 0.006, M.steel, -0.02 + x, 1.32 + y, z + 0.016, g));
  grille(g, w - 0.24, 0.6, 0, 0.56, z + 0.004, '#565b62', 0.008); plate(g, 'COLDLOOP  CDU-80', 0.3, 0.032, 0, 1.92, z + 0.0142, { bg: null, border: null, color: '#cfd4d8' });
  leds([[0.3, 1.52, z + 0.0162, 0.02, 0.008, 0.001, st === 'ok' ? LED.green : LED.red], [0.26, 1.52, z + 0.0162, 0.02, 0.008, 0.001, LED.blue]], g);
  // stainless manifolds out of the roof with clamps, valves and braided hoses
  [['#1e63d0', -0.2], ['#c62828', 0.2]].forEach(([c, x], i) => { cyl(0.045, 0.045, 0.5, M.stainless, x, h + 0.25, -0.1, g, 'y', 20); [0.06, 0.3].forEach(y => flange(g, x, h + y, -0.1, 0.04)); cyl(0.047, 0.047, 0.06, paint(c), x, h + 0.18, -0.1, g, 'y', 20); valve(g, x, h + 0.4, -0.1, 0.03, i ? M.red : M.blue);
    pipe([[x, h + 0.5, -0.1], [x, h + 0.62, -0.1], [x, h + 0.62, -0.45]], 0.045, M.stainless, g, 0.1);
    for (let k = 0; k < 3; k++) { cyl(0.014, 0.014, 0.04, M.stainless, x - 0.08 + k * 0.08, h + 0.03, 0.25, g, 'y', 10); tube([[x - 0.08 + k * 0.08, h + 0.05, 0.25], [x - 0.08 + k * 0.08, h + 0.2, 0.27], [x - 0.08 + k * 0.08 + (i ? 0.02 : -0.02), h + 0.3, 0.42], [x - 0.08 + k * 0.08 + (i ? 0.03 : -0.03), h + 0.28, 0.58]], 0.011, paint(c, { roughness: 0.35 }), g, 20, 7); } });
  return g;
}
export function immersion(o = {}) {
  const g = new THREE.Group(), w = 1.5, h = 1.0, d = 0.9, st = o.state || 'ok', t = 0.05;
  box(w - 0.06, 0.1, d - 0.06, M.greyDark, 0, 0.05, 0, g); [[w, t, 0, d / 2 - t / 2], [w, t, 0, -d / 2 + t / 2], [t, d - 2 * t, w / 2 - t / 2, 0], [t, d - 2 * t, -w / 2 + t / 2, 0]].forEach(([a, c, x, z]) => rbox(a, h - 0.1, c, 0.006, M.alu, x, 0.1 + (h - 0.1) / 2, z, g)); box(w - 0.02, 0.04, d - 0.02, M.alu, 0, 0.14, 0, g);
  [[w + 0.02, 0.03, 0, d / 2 - 0.02], [w + 0.02, 0.03, 0, -d / 2 + 0.02]].forEach(([a, c, x, z]) => rbox(a, 0.03, 0.07, 0.005, M.steel, x, h + 0.005, z, g)); [-1, 1].forEach(s => rbox(0.07, 0.03, d + 0.02, 0.005, M.steel, s * (w / 2 - 0.02), h + 0.005, 0, g));
  // servers hanging in the fluid
  const blades = [], edge = [], L = [], n = 16; for (let i = 0; i < n; i++) { const x = -w / 2 + 0.14 + i * ((w - 0.28) / (n - 1)); blades.push([x, 0.56, 0, 0.04, 0.66, d - 0.24]); edge.push([x, 0.9, 0, 0.044, 0.02, d - 0.2]); L.push([x, 0.912, d / 2 - 0.14, 0.012, 0.004, 0.01, i === 5 && st !== 'ok' ? LED.amber : LED.green], [x, 0.912, d / 2 - 0.17, 0.012, 0.004, 0.01, LED.blue]); }
  inst(G.box, M.sheetDark, blades, g); inst(G.box, M.alu, edge, g); const lm = leds(L, g); lm.userData.blink = L.map((_, i) => i).filter(i => i % 2 === 0);
  [-0.3, 0.3].forEach(z => box(w - 2 * t, 0.02, 0.03, M.steel, 0, 0.93, z, g));
  const fl = plane(w - 2 * t, d - 2 * t, M.fluid, 0, 0.955, 0, g, 'y'); fl.renderOrder = 2; box(w - 2 * t, 0.7, d - 2 * t, new THREE.MeshPhysicalMaterial({ color: '#2a86b8', transparent: true, opacity: 0.16, roughness: 0.1, depthWrite: false }), 0, 0.6, 0, g).castShadow = false;
  // glass lid propped open on struts
  const lid = new THREE.Group(); lid.position.set(0, h + 0.02, -d / 2 + 0.02); lid.rotation.x = -(o.lid ?? 1) * 1.15; g.add(lid); [[w, 0.04, 0, 0.02], [w, 0.04, 0, d - 0.04]].forEach(([a, c, x, z]) => box(a, 0.03, c, M.steel, x, 0, z, lid)); [-1, 1].forEach(s => box(0.04, 0.03, d - 0.04, M.steel, s * (w / 2 - 0.02), 0, d / 2 - 0.01, lid)); const gl = plane(w - 0.08, d - 0.1, M.glass, 0, 0, d / 2 - 0.01, lid, 'y'); rbox(0.4, 0.03, 0.03, 0.01, M.plastic, 0, 0.03, d - 0.04, lid);
  if ((o.lid ?? 1) > 0.5) [-1, 1].forEach(s => { const a = new THREE.Vector3(s * (w / 2 - 0.05), h + 0.02, -d / 2 + 0.3), b = new THREE.Vector3(s * (w / 2 - 0.05), h + 0.02 + Math.sin(1.15) * 0.5, -d / 2 + 0.02 + Math.cos(1.15) * 0.5); tube([a, b], 0.008, M.chrome, g, 2, 8); });
  // pump and heat exchanger module on the end
  const pm = new THREE.Group(); pm.position.set(w / 2 + 0.32, 0, 0); g.add(pm); rbox(0.56, 0.9, d - 0.1, 0.012, M.white, 0, 0.5, 0, pm); box(0.5, 0.06, d - 0.16, M.greyDark, 0, 0.03, 0, pm); grille(pm, 0.4, 0.3, 0, 0.3, (d - 0.1) / 2, '#6a7077', 0.008);
  const sc = screen(0.24, 0.13, (c, W, H) => { c.fillStyle = '#06121c'; c.fillRect(0, 0, W, H); txt(c, st === 'ok' ? `TANK ${o.kw ?? 150} kW` : st === 'filter' ? 'FILTER DIRTY' : 'ALARM', 10, 34, 24, st === 'ok' ? '#7fd3ff' : LED.amber); txt(c, `FLUID ${Math.round(30 + 14 * (o.load ?? 0))}°C`, 10, 74, 17); txt(c, `LOAD ${Math.round((o.load ?? 0) * 100)}%`, 10, 104, 17); txt(c, 'PUMPS RUNNING', 10, 136, 16, '#9fb4c4', 600); }, 256); box(0.28, 0.17, 0.006, M.blackGloss, 0, 0.7, (d - 0.1) / 2 + 0.003, pm); at(sc, 0, 0.7, (d - 0.1) / 2 + 0.0065, pm);
  [['#1e63d0', -0.15], ['#c62828', 0.15]].forEach(([c, z], i) => { pipe([[-0.28, 0.45 + i * 0.2, z], [-0.34, 0.45 + i * 0.2, z]], 0.035, M.stainless, pm); pipe([[0.1, 0.95, z], [0.1, 1.5, z], [0.1, 1.5, -0.6]], 0.035, M.stainless, pm, 0.09); cyl(0.037, 0.037, 0.05, paint(c), 0.1, 1.15, z, pm, 'y', 16); flange(pm, 0.1, 0.97, z, 0.032); valve(pm, 0.1, 1.32, z, 0.022, i ? M.red : M.blue); });
  plate(g, 'DEEPTANK  IMMERSION 150 kW', 0.5, 0.04, -0.2, 0.42, d / 2 + 0.002, {}); at(hazard(0.08, '!'), w / 2 - 0.14, 0.42, d / 2 + 0.002, g);
  return g;
}
