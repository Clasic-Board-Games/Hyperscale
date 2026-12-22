// IT gear: servers, switches, firewalls, cables and optics.
// Every unit has its origin at the bottom centre of its front mounting plane; the body runs back along -z.
import { THREE, U, RACK, M, LED, G, box, rbox, cyl, plane, tube, inst, leds, led, glow, label, at, screen, perfMat, paint, fan, canvasTex, rng, FONT } from './kit.js';

const BW = RACK.BODY, EAR = RACK.RAIL;
export const SERVERS = {
  web1: { u: 1, name: 'EDGE WEB 1U', tag: 'EW-110', depth: 0.72, speed: '1G', ports: 2 },
  web2: { u: 1, name: 'EDGE WEB GEN2', tag: 'EW-210', depth: 0.72, dark: true, speed: '10G', ports: 2 },
  db1: { u: 2, name: 'VAULT DB 2U', tag: 'VD-224', depth: 0.72, speed: '25G', ports: 2 },
  sto1: { u: 4, name: 'DISK SHELF 4U', tag: 'DS-424', depth: 0.72, speed: '100G', ports: 4 },
  gpu1: { u: 4, name: 'TENSOR NODE 4U', tag: 'TN-408', depth: 0.8, gpu: 8, speed: '100G', ports: 4 },
  web3: { u: 1, name: 'EDGE WEB GEN3', tag: 'EW-310', depth: 0.72, dark: true, speed: '25G', ports: 2, like: 'web2' },
  db2: { u: 2, name: 'VAULT DB GEN2', tag: 'VD-248N', depth: 0.72, dark: true, speed: '100G', ports: 2, like: 'db1' },
  sto2: { u: 4, name: 'DISK SHELF GEN2', tag: 'DS-460', depth: 0.72, dark: true, speed: '100G', ports: 4, like: 'sto1' },
  gpu2: { u: 4, name: 'TENSOR NODE GEN2', tag: 'TN-816L', depth: 0.8, gpu: 8, dark: true, liquid: true, speed: '400G', ports: 4 },
};
/** Network card tiers. A link runs at the slowest of card, cable and switch port. */
export const NIC = { '1G': { kind: 'cat6', w: 0.0155, h: 0.0125, name: '1G RJ45' }, '10G': { kind: 'dac', w: 0.0142, h: 0.0098, name: '10G SFP+' }, '25G': { kind: 'dac', w: 0.0142, h: 0.0098, name: '25G SFP28' }, '100G': { kind: 'mmf', w: 0.019, h: 0.0098, name: '100G QSFP28' }, '400G': { kind: 'smf', w: 0.019, h: 0.0108, name: '400G QSFP-DD' }, '800G': { kind: 'smf', w: 0.0226, h: 0.0112, name: '800G OSFP' } };
export const CABLE = { cat6: '#2f6fd6', dac: '#141517', mmf: '#22c7b8', smf: '#f2c200', mgmt: '#9b5cf0' };

// drive carrier faces, drawn once
const carrierTex = (vert) => canvasTex(vert ? 32 : 160, vert ? 160 : 32, (g, w, h) => {
  if (vert) { g.translate(w, 0); g.rotate(Math.PI / 2); } const W = 160, H = 32;
  g.fillStyle = '#24272b'; g.fillRect(0, 0, W, H); g.fillStyle = '#3a3e44'; g.fillRect(0, 0, W, 2); g.fillStyle = '#0d0e10'; g.fillRect(0, H - 2, W, 2);
  g.fillStyle = '#060708'; for (let y = 7; y < H - 4; y += 6) for (let x = 22 + ((y / 6) % 2) * 3; x < 108; x += 6) { g.beginPath(); g.arc(x, y, 1.9, 0, 7); g.fill(); }
  g.fillStyle = '#15171a'; g.fillRect(112, 3, 46, H - 6); g.fillStyle = '#2e3136'; g.fillRect(114, 5, 42, 3);
});
const carrierMat = { h: new THREE.MeshStandardMaterial({ map: carrierTex(false), metalness: 0.3, roughness: 0.55 }), v: new THREE.MeshStandardMaterial({ map: carrierTex(true), metalness: 0.3, roughness: 0.55 }) };
const LATCH = { sff: '#b0304a', nvme: '#12a89c', lff: '#e2761b' };
/** Hot-swap drive carriers. cells: [x,y,w,h] centre + size on the front plane. */
function carriers(g, cells, kind, vert, r) {
  const face = [], lever = [], latch = [], L = [], blink = [];
  cells.forEach(([x, y, w, h], i) => {
    face.push([x, y, 0.001, w - 0.0016, h - 0.0016, 0.008]);
    if (vert) { lever.push([x, y - h * 0.31, 0.0065, w - 0.005, h * 0.3, 0.004]); latch.push([x, y - h * 0.44, 0.0075, w - 0.006, h * 0.06, 0.004]);
      const on = r() > 0.12; L.push([x - w * 0.18, y + h * 0.45, 0.0054, 0.0022, 0.0022, 0.001, on ? LED.green : LED.off]); if (on && r() > 0.4) blink.push(L.length - 1); L.push([x + w * 0.18, y + h * 0.45, 0.0054, 0.0022, 0.0022, 0.001, r() > 0.93 ? LED.amber : LED.off]);
    } else { lever.push([x + w * 0.33, y, 0.0065, w * 0.26, h - 0.006, 0.004]); latch.push([x + w * 0.455, y, 0.0075, w * 0.045, h - 0.007, 0.004]);
      const on = r() > 0.12; L.push([x - w * 0.46, y + h * 0.2, 0.0054, 0.0026, 0.0022, 0.001, on ? LED.green : LED.off]); if (on && r() > 0.4) blink.push(L.length - 1); L.push([x - w * 0.46, y - h * 0.2, 0.0054, 0.0026, 0.0022, 0.001, r() > 0.93 ? LED.amber : LED.off]); }
  });
  inst(G.box, vert ? carrierMat.v : carrierMat.h, face, g); inst(G.box, paint('#4a4e54', { roughness: 0.5 }), lever, g); inst(G.box, paint(LATCH[kind], { roughness: 0.45 }), latch, g);
  const lm = leds(L, g); lm.userData.blink = blink; return lm;
}
function grid(x0, x1, y0, y1, cols, rows) { const out = [], cw = (x1 - x0) / cols, ch = (y1 - y0) / rows; for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) out.push([x0 + (c + 0.5) * cw, y0 + (r + 0.5) * ch, cw, ch]); return out; }

// small connectors, built from a metal shell and a dark opening
export function jack(g, x, y, z, w, h, dir = 1, shell = M.steel) { box(w, h, 0.012, shell, x, y, z - dir * 0.005, g); box(w - 0.002, h - 0.002, 0.0005, M.hole, x, y, z + dir * 0.0012, g); }
export function vent(g, w, h, x, y, z, color = '#2a2d31', pitch = 0.0045, kind = 'hex', dir = 1) { box(w, h, 0.0005, M.hole, x, y, z - dir * 0.006, g); const p = plane(w, h, perfMat(color, w, h, pitch, kind), x, y, z, g, dir > 0 ? 'z' : '-z'); return p; }
export function handle(g, x, y, z, hh, mat = M.alu, dir = 1) { tube([[x, y - hh / 2, z], [x, y - hh / 2, z + dir * 0.022], [x, y + hh / 2, z + dir * 0.022], [x, y + hh / 2, z]], 0.0032, mat, g, 16, 6); }

function psu(g, x, y, z, w, h, on = true) { // rear face of a hot-swap power supply, facing -z
  box(w, h, 0.004, M.steel, x, y, z + 0.002, g); vent(g, w * 0.5, h - 0.006, x - w * 0.2, y, z - 0.0005, '#aeb4ba', 0.004, 'round', -1);
  box(0.024, Math.min(0.018, h - 0.008), 0.003, M.plastic, x + w * 0.24, y, z - 0.001, g); box(0.019, Math.min(0.013, h - 0.012), 0.0005, M.hole, x + w * 0.24, y, z - 0.0028, g);   // C14 inlet
  tube([[x - w * 0.42, y - h * 0.3, z], [x - w * 0.42, y - h * 0.3, z - 0.02], [x - w * 0.42, y + h * 0.3, z - 0.02], [x - w * 0.42, y + h * 0.3, z]], 0.0025, paint('#2e9b4f'), g, 14, 6);
  return [x + w * 0.44, y + h * 0.3, z - 0.001, 0.003, 0.003, 0.001, on ? LED.green : LED.amber];
}

/** A rack server. o.internals builds the inside (shown with the lid off). */
export function server(model, o = {}) {
  const S = SERVERS[model], g = new THREE.Group(), h = S.u * U - 0.0015, D = S.depth, r = rng(model.charCodeAt(0) * 7 + model.charCodeAt(3) + (o.seed || 0));
  const base = S.like || model;
  const body = S.dark ? M.sheetDark : M.sheet; g.userData.model = model; g.userData.u = S.u;
  // chassis tub, bezel, rails
  box(BW, 0.0012, D, body, 0, 0.0006, -D / 2, g); [-1, 1].forEach(s => { box(0.0012, h, D, body, s * (BW / 2 - 0.0006), h / 2, -D / 2, g); box(0.004, Math.min(0.034, h - 0.006), D - 0.02, M.steel, s * (BW / 2 + 0.003), h / 2, -D / 2, g); });
  box(BW - 0.002, h - 0.002, 0.002, M.plastic, 0, h / 2, -0.014, g); box(BW, 0.0016, 0.016, body, 0, h - 0.0008, -0.008, g); box(BW, 0.0016, 0.016, body, 0, 0.0008, -0.008, g);
  const L = [];
  [-1, 1].forEach(s => { box(0.0215, h, 0.0025, body, s * (EAR / 2 - 0.0107), h / 2, -0.0012, g); rbox(0.0185, h - 0.003, 0.012, 0.0025, S.dark ? M.blackGloss : M.plastic, s * (BW / 2 + 0.0105), h / 2, 0.006, g);
    cyl(0.0042, 0.0042, 0.007, M.alu, s * (EAR / 2 - 0.0075), S.u > 1 ? h - 0.012 : h / 2, 0.0145, g, 'z', 10); if (S.u > 1) { cyl(0.0042, 0.0042, 0.007, M.alu, s * (EAR / 2 - 0.0075), 0.012, 0.0145, g, 'z', 10); handle(g, s * (BW / 2 + 0.0105), h / 2, 0.011, h * 0.5); } });
  // left ear: power button and health lights; right ear: the front service port the patch cable plugs into
  const ex = -(BW / 2 + 0.0125), py = S.u > 1 ? h * 0.5 + (S.u > 2 ? 0.06 : 0.03) : h * 0.72; cyl(0.003, 0.003, 0.002, M.alu, ex, py, 0.0125, g, 'z', 12); L.push([ex, py, 0.0137, 0.0018, 0.0018, 0.0006, LED.green]);
  L.push([ex, py - 0.008, 0.0122, 0.0024, 0.0024, 0.0006, LED.blue]); L.push([ex, py - 0.014, 0.0122, 0.0024, 0.0024, 0.0006, o.fault ? LED.amber : LED.green]);
  // right ear: just the asset tag. Network jacks are on the back, like real servers
  box(0.012, 0.007, 0.0006, paint('#e9edf0'), BW / 2 + 0.0105, S.u > 1 ? h / 2 - (S.u > 2 ? 0.06 : 0.028) : h * 0.3, 0.0123, g);
  // front layout per model
  let lm;
  if (base === 'web1') { lm = carriers(g, grid(-0.218, 0.082, 0.002, h - 0.002, 4, 2), 'sff', false, r); vent(g, 0.128, h - 0.008, 0.152, h / 2, -0.004, '#33373c'); box(0.04, 0.007, 0.003, M.plastic, 0.19, 0.008, -0.002, g); at(label(S.tag, 0.036, 0.006, { color: '#cfd4da', px: 128 }), 0.19, 0.008, 0.0002, g); }
  else if (base === 'web2') { lm = carriers(g, grid(-0.218, 0.218, 0.002, h - 0.006, 5, 2), 'nvme', false, r); box(BW - 0.004, 0.0022, 0.002, led('#2ee6ff'), 0, h - 0.0034, 0.0006, g); }
  else if (base === 'db1') { lm = carriers(g, grid(-0.214, 0.214, 0.003, h - 0.003, 24, 1), 'sff', true, r); }
  else if (base === 'sto1') { lm = carriers(g, grid(-0.216, 0.216, 0.003, h - 0.003, 4, 6), 'lff', false, r); }
  else { // GPU nodes: big intake grille on top, drives and a status display along the bottom
    const strip = 0.046; vent(g, BW - 0.012, h - strip - 0.008, 0, strip + (h - strip) / 2, -0.004, S.dark ? '#1b1d20' : '#30343a', 0.0075);
    [-0.12, 0, 0.12].forEach(x => box(0.004, h - strip - 0.008, 0.006, body, x, strip + (h - strip) / 2, -0.002, g));
    if (S.liquid) { lm = carriers(g, grid(-0.218, -0.018, 0.003, strip - 0.002, 16, 1), 'nvme', true, r); box(BW - 0.004, 0.003, 0.002, led('#7ad943'), 0, strip + 0.001, 0.0006, g); }
    else lm = carriers(g, grid(-0.218, 0.082, 0.003, strip - 0.002, 4, 2), 'sff', false, r);
    const sc = screen(0.07, 0.026, (c, w, hh) => { c.fillStyle = '#04121a'; c.fillRect(0, 0, w, hh); c.fillStyle = S.liquid ? '#8dff5a' : '#5fe9ff'; c.font = `700 ${hh * 0.34}px ${FONT}`; c.fillText(S.liquid ? '8x GPU  LIQUID' : '8x GPU  AIR', 8, hh * 0.4); c.fillStyle = '#d6e6ee'; c.font = `600 ${hh * 0.3}px ${FONT}`; c.fillText(S.liquid ? '48°C  1.9 kW' : '67°C  1.1 kW', 8, hh * 0.82); });
    at(sc, 0.16, strip / 2, 0.0012, g); box(0.076, 0.032, 0.003, M.blackGloss, 0.16, strip / 2, -0.0008, g); box(0.11, strip - 0.004, 0.002, M.plastic, 0.16, strip / 2, -0.003, g);
  }
  // lid with service sticker
  const lid = new THREE.Group(); lid.position.set(0, h, -D); g.add(lid); box(BW, 0.0012, D - 0.016, body, 0, 0.0006, D / 2 - 0.008, lid);
  at(label(`${S.name}\nSERVICE GUIDE  ·  ${S.tag}`, 0.16, 0.05, { bg: '#eef1f3', color: '#20242a', size: 0.26, px: 256 }), -0.1, 0.0016, D - 0.2, lid, 0, -Math.PI / 2);
  box(0.03, 0.003, 0.02, paint('#1c8fd6'), 0.14, 0.002, D - 0.12, lid); g.userData.lid = lid; g.userData.lidH = h;
  // rear: power supplies, network card, service ports, expansion slots
  const zr = -D, np = S.gpu ? 4 : 2, pw = 0.074, ph = S.u === 1 ? h - 0.006 : 0.04; box(BW, h, 0.0012, body, 0, h / 2, zr + 0.0006, g);
  for (let i = 0; i < np; i++) { const col = i % 2, row = Math.floor(i / 2); L.push(psu(g, -0.18 + col * 0.078, (S.u === 1 ? h / 2 : 0.024) + row * 0.044, zr, pw, ph, !(o.psu === 1 && i === 1))); }
  // service row: management jack, USB, video, then the network card with 2 or 4 jacks
  const iy = S.u === 1 ? h / 2 - 0.003 : 0.016, speed = o.speed || S.speed, N = NIC[speed], np2 = S.ports, pitch = 0.027, nx0 = 0.046;
  jack(g, -0.044, iy, zr, 0.0155, 0.0125, -1); at(label('MGMT', 0.016, 0.0045, { color: '#20242a', bg: '#e9edf0', px: 96, size: 0.8 }), -0.044, iy + 0.0098, zr - 0.0004, g, Math.PI); L.push([-0.0525, iy - 0.0085, zr - 0.0006, 0.003, 0.0014, 0.0008, o.unpatched ? LED.off : LED.green]);
  [-0.025, -0.015].forEach(x => jack(g, x, iy, zr, 0.0065, 0.013, -1, paint('#1d4fb8'))); box(0.026, 0.01, 0.006, paint('#1d4fb8'), 0.012, iy, zr - 0.002, g);
  box(np2 * pitch + 0.01, Math.min(h - 0.004, 0.03), 0.0016, M.steel, nx0 + np2 * pitch / 2, iy + 0.002, zr - 0.0006, g); const nics = [];
  for (let i = 0; i < np2; i++) { const x = nx0 + (i + 0.5) * pitch; jack(g, x, iy - 0.001, zr - 0.001, N.w, N.h, -1, speed === '1G' ? M.steel : paint('#c9ced3', { metalness: 0.9, roughness: 0.3 })); nics.push(new THREE.Vector3(x, iy - 0.001, zr - 0.002));
    const on = !o.unpatched, side = i % 2; L.push([x - 0.005, iy + N.h / 2 + 0.0022, zr - 0.0016, 0.0032, 0.0016, 0.0008, on ? LED.green : LED.off]); L.push([x + 0.005, iy + N.h / 2 + 0.0022, zr - 0.0016, 0.0032, 0.0016, 0.0008, on ? (side ? LED.amber : LED.green) : LED.off]);
    at(label(String(i + 1), 0.006, 0.0042, { color: '#e8ecef', bg: '#101317', px: 48, size: 0.85 }), x, iy - N.h / 2 - 0.0042, zr - 0.0016, g, Math.PI); }
  if (S.u > 1) at(label(np2 + 'x ' + N.name, 0.06, 0.006, { color: '#20242a', bg: '#e9edf0', px: 256, size: 0.8 }), nx0 + np2 * pitch + 0.045, iy, zr - 0.0008, g, Math.PI);
  L.push([0.212, iy, zr - 0.001, 0.003, 0.003, 0.001, LED.blue]); g.userData.nics = nics; g.userData.mgmt = new THREE.Vector3(-0.044, iy, zr - 0.001); g.userData.nicKind = N.kind; g.userData.nicSize = [N.w, N.h];
  if (S.u > 1) { const n = S.u === 2 ? 4 : 8; for (let i = 0; i < n; i++) vent(g, 0.017, h - 0.04, -0.02 + i * 0.0215 + (S.gpu ? 0.02 : 0), 0.034 + (h - 0.04) / 2, zr - 0.001, '#b4bac0', 0.004, 'round', -1); }
  if (S.liquid) [['#1e63d0', 0.19], ['#c62828', 0.205]].forEach(([c, x]) => { cyl(0.0065, 0.0065, 0.03, M.stainless, x, h - 0.02, zr - 0.015, g, 'z', 12); cyl(0.008, 0.008, 0.008, paint(c), x, h - 0.02, zr - 0.02, g, 'z', 12); });
  lm.userData.blink = lm.userData.blink || []; leds(L, g);
  if (o.internals) internals(g, S, model, h, D);
  return g;
}

function internals(g, S, model, h, D) {
  const cage = (S.like || model) === 'sto1' ? 0.3 : 0.17, zf = -cage - 0.012, ih = h - 0.006;
  // drives behind the carriers, then the backplane
  box(BW - 0.012, ih - 0.004, cage - 0.02, M.sheetDark, 0, h / 2, -0.02 - (cage - 0.02) / 2, g); box(BW - 0.006, ih - 0.004, 0.0016, M.pcb, 0, h / 2, -cage, g);
  // fan wall
  const fs = Math.min(ih, S.u === 1 ? 0.04 : S.u === 2 ? 0.06 : 0.08), nf = Math.floor((BW - 0.02) / (fs + 0.004)), fz = zf - 0.03;
  for (let i = 0; i < nf; i++) { const x = (i - (nf - 1) / 2) * (fs + 0.004); for (let k = 0; k < (S.u === 4 ? 2 : 1); k++) { const y = 0.004 + fs / 2 + k * (fs + 0.002); fan(fs / 2.2, g, x, y, fz + 0.025, 'z', { guard: false, frame: 'square', depth: 0.05, blades: 7 }); }
    box(fs * 0.5, 0.004, 0.012, paint('#f26a1b'), x, Math.min(ih, (S.u === 4 ? 2 : 1) * (fs + 0.002)) + 0.004, fz, g); }
  // main board
  const bz0 = fz - 0.035, bl = D + bz0 - 0.02, bzc = bz0 - bl / 2; box(BW - 0.012, 0.0016, bl, M.pcb, 0, 0.006, bzc, g);
  const cpuZ = bz0 - 0.075, hs = Math.min(ih - 0.012, 0.062);
  [-0.035, 0.115].forEach((x, ci) => {
    if (S.liquid) { rbox(0.07, 0.016, 0.07, 0.003, M.copper, x, 0.016, cpuZ, g); rbox(0.06, 0.008, 0.06, 0.002, M.plastic, x, 0.028, cpuZ, g);
      [['#1e63d0', -0.015], ['#c62828', 0.015]].forEach(([c, dx]) => tube([[x + dx, 0.03, cpuZ], [x + dx, 0.06, cpuZ - 0.02], [x + dx + 0.02, 0.09, cpuZ - 0.2], [0.19 + dx / 2, h - 0.03, -D + 0.05], [0.19 + dx / 2 + 0.007, h - 0.02, -D + 0.005]], 0.004, paint(c, { roughness: 0.35 }), g, 30, 6)); }
    else { box(0.084, 0.004, 0.1, M.alu, x, 0.011, cpuZ, g); const fins = []; for (let i = 0; i < 26; i++) fins.push([x - 0.04 + i * 0.0032, 0.013 + hs / 2, cpuZ, 0.0008, hs, 0.1]); inst(G.box, M.alu, fins, g); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => cyl(0.0025, 0.0025, 0.004, M.steel, x + a * 0.038, 0.015, cpuZ + b * 0.046, g)); }
    // memory either side of each processor
    const dm = [], sl = [], dh = Math.min(0.031, ih - 0.012); for (let k = 0; k < 6; k++) [-1, 1].forEach(s => { const dx = x + s * (0.048 + (k % 3) * 0.0072) * 1; if (k < 3) { dm.push([dx, 0.01 + dh / 2, cpuZ, 0.0013, dh, 0.133]); sl.push([dx, 0.0085, cpuZ, 0.0042, 0.004, 0.14]); } });
    inst(G.box, M.pcbBlack, dm, g); inst(G.box, paint('#e9e3d2'), sl, g); inst(G.box, paint('#d8dde2', { metalness: 0.6, roughness: 0.4 }), dm.map(d => [d[0], d[1] + 0.003, d[2], 0.0022, d[4] * 0.55, 0.12]), g);
  });
  // power supplies and their cage
  for (let i = 0; i < (S.gpu ? 2 : 2); i++) box(0.074, Math.min(0.04, ih), 0.2, M.steel, -0.18 + i * 0.078, 0.003 + Math.min(0.04, ih) / 2, -D + 0.102, g);
  if (S.gpu) { // accelerator cards standing in a row
    const z = -D + 0.17, ch = Math.min(0.11, ih - 0.03), n = S.gpu; for (let i = 0; i < n; i++) { const x = 0.0 + (i - (n - 1) / 2) * 0.0255 + 0.085; if (S.liquid) { rbox(0.019, ch, 0.26, 0.002, M.blackGloss, x, 0.014 + ch / 2, z, g); box(0.0195, 0.004, 0.24, paint('#7ad943', { emissive: '#1c3a0c' }), x, 0.014 + ch - 0.01, z, g); }
      else { rbox(0.021, ch, 0.26, 0.002, M.plastic, x, 0.014 + ch / 2, z, g); box(0.0215, 0.006, 0.25, M.gold, x, 0.014 + ch - 0.012, z, g); }
      box(0.0016, 0.008, 0.09, M.gold, x, 0.011, z, g); tube([[x, 0.014 + ch, z + 0.11], [x, 0.014 + ch + 0.012, z + 0.14], [x - 0.01, 0.012 + ch, z + 0.19]], 0.0028, M.plastic, g, 10, 5); }
  } else if (S.u > 1) { // riser with two expansion cards
    [0.02, 0.045].forEach((x, i) => { box(0.0016, Math.min(0.07, ih - 0.02), 0.17, i ? M.pcbBlack : M.pcb, x + 0.02, 0.022 + Math.min(0.07, ih - 0.02) / 2, -D + 0.1, g); box(0.01, 0.01, 0.05, M.alu, x + 0.026, 0.05, -D + 0.1, g); }); }
  // data cables from the backplane to the board
  [-0.12, -0.09, 0.16].forEach((x, i) => tube([[x, h * 0.5, -cage - 0.004], [x, Math.min(ih, h * 0.5 + 0.012), zf - 0.03], [x + 0.01, Math.min(ih - 0.002, 0.03), bz0 - 0.03], [x + 0.02, 0.012, bz0 - 0.12]], 0.0028, paint(i === 2 ? '#1a1b1e' : '#2a7bd6', { roughness: 0.4 }), g, 24, 5));
  box(0.03, 0.006, 0.03, M.plastic, 0.19, 0.01, bz0 - 0.03, g); box(0.022, 0.012, 0.022, M.alu, -0.16, 0.014, bz0 - 0.05, g);
}

// ---------- switches and firewalls ----------
/** A ganged block of port cages with real depth. Returns the port centres [x,y]. */
export function portBlock(g, x0, x1, y0, y1, cols, rows, o = {}) {
  const bars = [], dep = 0.012, zc = -dep / 2 + 0.0008, cw = (x1 - x0) / cols, ch = (y1 - y0) / rows, t = o.wall || 0.0012;
  for (let c = 0; c <= cols; c++) bars.push([x0 + c * cw, (y0 + y1) / 2, zc, t, y1 - y0 + t, dep]); for (let r = 0; r <= rows; r++) bars.push([(x0 + x1) / 2, y0 + r * ch, zc, x1 - x0 + t, r > 0 && r < rows ? (o.mid || t * 2.5) : t, dep]);
  inst(G.box, o.mat || M.steel, bars, g); box(x1 - x0, y1 - y0, 0.0005, M.hole, (x0 + x1) / 2, (y0 + y1) / 2, -dep + 0.001, g);
  const out = []; for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) out.push([x0 + (c + 0.5) * cw, y0 + (r + 0.5) * ch, cw, ch]); return out;
}
export function plugs(g, ports, used, kind, drop = 0.16, r = rng(5)) { // cable heads plugged into ports, with short cable tails
  const heads = [], tabs = [], boots = [];
  used.forEach(i => { const [x, y, cw, ch] = ports[i]; const k = typeof kind === 'function' ? kind(i) : kind, col = CABLE[k];
    if (k === 'cat6' || k === 'mgmt') { heads.push([x, y, 0.004, cw * 0.72, ch * 0.62, 0.012, 0, 0, 0, '#dfe6ea']); boots.push([x, y, 0.016, cw * 0.66, ch * 0.6, 0.014, 0, 0, 0, col]); }
    else if (k === 'dac') { heads.push([x, y, 0.006, cw * 0.82, ch * 0.72, 0.022, 0, 0, 0, '#b9bec4']); tabs.push([x, y + ch * 0.2, 0.03, cw * 0.5, 0.0012, 0.03, 0, 0, 0, '#2a7bd6']); }
    else { heads.push([x, y, 0.004, cw * 0.82, ch * 0.72, 0.016, 0, 0, 0, '#c3c8ce']); boots.push([x - cw * 0.2, y, 0.02, cw * 0.26, ch * 0.5, 0.02, 0, 0, 0, col]); boots.push([x + cw * 0.2, y, 0.02, cw * 0.26, ch * 0.5, 0.02, 0, 0, 0, col]); }
    if (drop) { const sx = (r() - 0.5) * 0.02; tube([[x, y, 0.024], [x, y - 0.004, 0.05], [x + sx, y - drop * 0.5, 0.062], [x + sx * 1.5, y - drop, 0.05]], k === 'dac' ? 0.0022 : k === 'cat6' || k === 'mgmt' ? 0.0019 : 0.0014, paint(col, { roughness: 0.5 }), g, 14, 5); }
  });
  const white = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.5, metalness: 0.2 });
  if (heads.length) inst(G.box, white, heads, g); if (tabs.length) inst(G.box, white, tabs, g); if (boots.length) inst(G.box, white, boots, g);
}
function rearModules(g, D, h, nFan = 5) { const L = []; box(BW, h, 0.0012, M.sheetDark, 0, h / 2, -D + 0.0006, g);
  [-0.178, 0.178].forEach(x => L.push(psu(g, x, h / 2, -D, 0.074, h - 0.006)));
  for (let i = 0; i < nFan; i++) { const x = (i - (nFan - 1) / 2) * 0.052; box(0.048, h - 0.006, 0.004, M.steel, x, h / 2, -D + 0.002, g); vent(g, 0.036, h - 0.012, x - 0.003, h / 2, -D - 0.0005, '#aeb4ba', 0.0042, 'round', -1); box(0.006, h - 0.014, 0.008, paint('#c62828'), x + 0.02, h / 2, -D - 0.004, g); }
  leds(L, g); }
const SW = {
  mgmt1: { u: 1, depth: 0.28, name: '48x 1G  MANAGEMENT', tag: 'MGT-481', acc: [24, 2, 'rj'], up: 2, accent: '#9b5cf0' },
  tor1: { u: 1, depth: 0.45, name: '48x 10G  +  4x 100G', tag: 'TOR-4810', acc: [24, 2, 'sfp'], up: 4 },
  tor2: { u: 1, depth: 0.52, name: '32x 100G  +  4x 400G', tag: 'TOR-32C', acc: [16, 2, 'qsfp'], up: 4, dark: true },
  agg1: { u: 1, depth: 0.5, name: '24x 40G AGGREGATION', tag: 'AGG-2440', acc: [12, 2, 'qsfp'], up: 4 },
};
/** Cable heads for jacks on the back of a server (facing -z). items: [x, y, z, kind, w, h] */
export function rearPlugs(g, items) { const a = []; items.forEach(([x, y, z, k, w, h]) => { a.push([x, y, z - 0.006, w * 0.78, h * 0.7, 0.016, 0, 0, 0, k === 'cat6' || k === 'mgmt' ? '#dfe6ea' : '#b9bec4']); a.push([x, y, z - 0.02, w * 0.6, h * 0.62, 0.016, 0, 0, 0, CABLE[k]]); }); if (a.length) inst(G.box, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.5, metalness: 0.2 }), a, g); }
/** Top-of-rack and aggregation switches. o.used = how many ports have cables. */
export function netSwitch(model, o = {}) {
  const S = SW[model], g = new THREE.Group(), h = U - 0.0015, D = S.depth, body = M.sheetDark, r = rng(model.length * 31 + (o.seed || 0)); g.userData.u = 1;
  box(BW, h, D - 0.012, body, 0, h / 2, -D / 2 - 0.006, g); [-1, 1].forEach(s => { box(0.0215, h, 0.0025, body, s * (EAR / 2 - 0.0107), h / 2, -0.0012, g); box(0.0025, h, 0.1, body, s * (BW / 2 + 0.0012), h / 2, -0.05, g); cyl(0.004, 0.004, 0.004, M.alu, s * (EAR / 2 - 0.0075), h / 2, 0.002, g, 'z', 10); });
  // faceplate sections around the port blocks
  const ax0 = -0.176, ax1 = 0.124, ux0 = 0.134, ux1 = 0.214; const fill = (a, b) => box(b - a, h, 0.012, body, (a + b) / 2, h / 2, -0.006, g); fill(-0.22, ax0 - 0.0006); fill(ax1 + 0.0006, ux0 - 0.0006); fill(ux1 + 0.0006, 0.22);
  [0.0014, h - 0.0014].forEach(y => box(ax1 - ax0, 0.0028, 0.012, body, (ax0 + ax1) / 2, y, -0.006, g)); [0.004, h - 0.004].forEach(y => box(ux1 - ux0, 0.008, 0.012, body, (ux0 + ux1) / 2, y, -0.006, g));
  const acc = portBlock(g, ax0, ax1, 0.0028, h - 0.0028, S.acc[0], S.acc[1], { mid: 0.006 }), up = portBlock(g, ux0, ux1, 0.008, h - 0.008, S.up, 1);
  if (S.accent) { box(0.0215, h, 0.0006, paint(S.accent), -(EAR / 2 - 0.0107), h / 2, 0.0004, g); box(0.0215, h, 0.0006, paint(S.accent), EAR / 2 - 0.0107, h / 2, 0.0004, g); }
  // management side: console, service port, status lights, model name
  jack(g, -0.2, h * 0.7, 0, 0.0145, 0.0115); jack(g, -0.2, h * 0.3, 0, 0.0145, 0.0115); jack(g, -0.185, h * 0.5, 0, 0.006, 0.012, 1, M.plastic);
  const L = [[-0.214, h * 0.82, 0.0005, 0.0025, 0.0025, 0.001, LED.green], [-0.214, h * 0.66, 0.0005, 0.0025, 0.0025, 0.001, LED.green], [-0.214, h * 0.5, 0.0005, 0.0025, 0.0025, 0.001, o.fault ? LED.red : LED.off], [-0.214, h * 0.34, 0.0005, 0.0025, 0.0025, 0.001, LED.blue]];
  at(label(S.name, 0.07, 0.0052, { color: '#c8cdd3', px: 256, size: 0.8 }), (ax1 + ux0) / 2 + 0.045, h - 0.0035, 0.0003, g);
  // port lights and cables
  const nUsed = o.used ?? Math.round(acc.length * 0.6), usedA = [], blink = []; for (let i = 0; i < acc.length; i++) if (o.usedList ? o.usedList.includes(i) : i < nUsed) usedA.push(i);
  acc.forEach(([x, y, cw, ch], i) => { const on = usedA.includes(i), top = i % 2 === 1; L.push([x - cw * 0.22, top ? y + ch / 2 + 0.0016 : y - ch / 2 - 0.0016, 0.001, 0.0028, 0.0014, 0.0008, on ? LED.green : LED.off]); if (on && r() > 0.3) blink.push(L.length - 1); });
  const usedU = o.uplinks ?? [0, 1]; up.forEach(([x, y, cw, ch], i) => { L.push([x, y + ch / 2 + 0.0024, 0.001, 0.005, 0.0016, 0.0008, usedU.includes(i) ? LED.cyan : LED.off]); at(label('U' + (i + 1), 0.01, 0.004, { color: '#c8cdd3', px: 64, size: 0.9 }), x, y - ch / 2 - 0.0038, 0.0003, g); });
  if (o.cables !== false) { plugs(g, acc, usedA, o.kind || (S.acc[2] === 'sfp' ? (i => i % 5 === 4 ? 'mmf' : i % 3 ? 'cat6' : 'dac') : (i => i % 3 ? 'dac' : 'mmf')), o.drop ?? 0.14, r); plugs(g, up, S.accent ? [0] : usedU, S.accent ? 'mgmt' : 'smf', o.drop ?? 0.14, r); }
  const lm = leds(L, g); lm.userData.blink = blink; rearModules(g, D, h, 5); g.userData.ports = { acc, up }; return g;
}
const FW = { fw1: { u: 1, depth: 0.3, name: 'EDGE FIREWALL  2G', rj: 4, sfp: 2 }, fw2: { u: 1, depth: 0.46, name: 'BRANCH FIREWALL  20G', rj: 8, sfp: 4 }, fw3: { u: 3, depth: 0.6, name: 'DATACENTER FIREWALL  100G', rj: 8, sfp: 8 } };
/** Firewalls: a coloured bezel, copper and fibre ports, status lights. */
export function firewall(model, o = {}) {
  const S = FW[model], g = new THREE.Group(), h = S.u * U - 0.0015, D = S.depth, body = M.sheetDark, red = paint('#d8422b', { roughness: 0.4 }); g.userData.u = S.u;
  box(BW, h, D, body, 0, h / 2, -D / 2 - 0.001, g); [-1, 1].forEach(s => { box(0.0215, h, 0.0025, body, s * (EAR / 2 - 0.0107), h / 2, -0.0012, g); cyl(0.004, 0.004, 0.004, M.alu, s * (EAR / 2 - 0.0075), h / 2, 0.002, g, 'z', 10); });
  rbox(0.11, h - 0.002, 0.008, 0.002, red, -0.165, h / 2, 0.003, g); at(label('SENTRY', 0.09, 0.012, { color: '#fff', px: 256, size: 0.8, font: '"Chakra Petch",' + FONT }), -0.165, h - 0.012, 0.0073, g); at(label(S.name, 0.1, 0.007, { color: '#ffe3dc', px: 256, size: 0.8 }), -0.165, h - 0.026 > 0.006 ? h - 0.026 : 0.007, 0.0073, g);
  const L = [], row = (y, hh) => { const a = portBlock(g, -0.1, -0.1 + S.rj * 0.0165, y - hh / 2, y + hh / 2, S.rj, 2, { mid: 0.002 }), b = portBlock(g, 0.06, 0.06 + S.sfp / 2 * 0.0155, y - hh / 2, y + hh / 2, S.sfp / 2, 2, { mid: 0.004 });
    a.forEach(([x, yy, cw, ch], i) => L.push([x - cw * 0.3, yy + (i % 2 ? ch * 0.42 : -ch * 0.42), 0.001, 0.0022, 0.0014, 0.0008, i < a.length * 0.6 ? LED.green : LED.off], [x + cw * 0.3, yy + (i % 2 ? ch * 0.42 : -ch * 0.42), 0.001, 0.0022, 0.0014, 0.0008, i < a.length * 0.3 ? LED.amber : LED.off]));
    plugs(g, a, a.map((_, i) => i).filter(i => i < a.length * 0.6), 'cat6', o.drop ?? 0.1); plugs(g, b, [0, 1, 2].filter(i => i < b.length), 'mmf', o.drop ?? 0.1); };
  if (S.u === 1) row(h / 2, h - 0.01); else { row(h - 0.022, 0.034); row(h - 0.066, 0.034); vent(g, 0.3, 0.036, 0.05, 0.022, 0.0006, '#3a3e44', 0.005); }
  jack(g, 0.2, h - 0.012, 0.0005, 0.0145, 0.0115); jack(g, 0.2, h - 0.03 > 0.008 ? h - 0.03 : 0.01, 0.0005, 0.006, 0.012, 1, M.plastic);
  for (let i = 0; i < 4; i++) L.push([-0.2 + i * 0.012, 0.006, 0.0075, 0.004, 0.002, 0.0008, i === 3 && o.fault ? LED.red : LED.green]);
  leds(L, g); rearModules(g, D, Math.min(h, U * 2), S.u === 1 ? 3 : 4); return g;
}
/** Blank filler panel. */
export function blank(u = 1) { const g = new THREE.Group(), h = u * U - 0.001; box(EAR, h, 0.002, M.black, 0, h / 2, -0.001, g); [-1, 1].forEach(s => cyl(0.0035, 0.0035, 0.003, M.plastic, s * (EAR / 2 - 0.0075), h / 2, 0.001, g, 'z', 8)); return g; }
/** 1U brush panel that patch cables pass through. */
export function brushPanel() { const g = new THREE.Group(), h = U - 0.001; box(EAR, h, 0.002, M.black, 0, h / 2, -0.001, g); box(0.4, h * 0.5, 0.012, M.rubber, 0, h / 2, 0.004, g); const b = []; for (let i = 0; i < 80; i++) b.push([-0.198 + i * 0.005, h / 2, 0.008, 0.0012, h * 0.48, 0.008]); inst(G.box, paint('#2b2d31', { roughness: 0.9 }), b, g); return g; }

// ---------- cables and optics, shown loose ----------
function coil(g, color, r0, x, z, rad, o = {}) { const pts = [], loops = 3; for (let i = 0; i <= loops * 20; i++) { const a = i / 20 * Math.PI * 2; pts.push([x + Math.cos(a) * (r0 + i * 0.00002), rad + i * rad * 0.035, z + Math.sin(a) * (r0 + i * 0.00002)]); }
  const top = pts[pts.length - 1][1]; pts.unshift([x + r0 + 0.005, rad, z - 0.03], [x + r0 + 0.002, rad, z - 0.012]); pts.push([x + r0 + 0.001, top, z + 0.012], [x + r0 + 0.02, rad + 0.001, z + 0.05], [x + r0 + 0.03, rad, z + 0.07]);
  tube(pts, rad, paint(color, { roughness: 0.45 }), g, 200, 7); rbox(0.012, top + rad * 2, 0.012, 0.002, M.rubber, x - r0, (top + rad) / 2, z, g); return { a: [x + r0 + 0.005, rad, z - 0.03], b: [x + r0 + 0.03, rad, z + 0.07] }; }
function rj45Plug(g, p, dir, color) { const [x, y, z] = p; box(0.0116, 0.008, 0.021, new THREE.MeshPhysicalMaterial({ color: '#f4f8fa', transparent: true, opacity: 0.6, roughness: 0.1 }), x, 0.004, z + dir * 0.022, g); const pins = []; for (let i = 0; i < 8; i++) pins.push([x - 0.0036 + i * 0.00102, 0.0068, z + dir * 0.029, 0.0005, 0.003, 0.006]); inst(G.box, M.gold, pins, g); rbox(0.012, 0.009, 0.018, 0.002, paint(color), x, 0.0045, z + dir * 0.004, g); box(0.005, 0.0008, 0.014, paint(color), x, 0.0092, z + dir * 0.02, g); }
function sfpHead(g, p, dir, tab, w = 0.0134) { const [x, y, z] = p; box(w, 0.0085, 0.056, M.steel, x, 0.0043, z + dir * 0.03, g); box(w * 0.7, 0.001, 0.012, M.gold, x, 0.004, z + dir * 0.061, g); const t = box(w * 0.5, 0.001, 0.05, paint(tab), x, 0.0095, z - dir * 0.01, g); rbox(w * 0.9, 0.0075, 0.016, 0.002, M.plastic, x, 0.0045, z - dir * 0.004, g); }
function lcPair(g, p, dir, color) { const [x, y, z] = p; [-0.0033, 0.0033].forEach(dx => { box(0.0045, 0.0055, 0.022, paint(color === '#f2c200' ? '#2a7bd6' : '#c9bfa0'), x + dx, 0.0045, z + dir * 0.018, g); cyl(0.0007, 0.0007, 0.006, paint('#fff'), x + dx, 0.0045, z + dir * 0.031, g, 'z', 8); rbox(0.0042, 0.0042, 0.02, 0.0012, paint(color), x + dx, 0.0045, z - dir * 0.002, g); }); box(0.012, 0.002, 0.012, paint('#e9edf0'), x, 0.008, z + dir * 0.012, g); }
function transceiver(g, x, z, w, tab) { box(w, 0.0085, 0.057, M.steel, x, 0.0043, z, g); at(label('10G SR', w * 0.9, 0.01, { bg: '#eef1f3', color: '#222', px: 128, size: 0.7 }), x, 0.0087, z, g, 0, -Math.PI / 2); box(w * 0.7, 0.001, 0.01, M.gold, x, 0.004, z - 0.031, g); box(w, 0.0098, 0.012, M.plastic, x, 0.0049, z + 0.034, g); tube([[x - w / 2, 0.003, z + 0.04], [x - w / 2, 0.006, z + 0.058], [x + w / 2, 0.006, z + 0.058], [x + w / 2, 0.003, z + 0.04]], 0.0009, paint(tab), g, 14, 5); }
export function cableSet() {
  const g = new THREE.Group(); rbox(0.62, 0.006, 0.34, 0.003, paint('#2a2f36', { roughness: 0.9 }), 0, -0.003, 0, g);
  const names = [['Cat6 copper', 'Cheap, 10G, short runs', -0.225], ['DAC twinax', '10 to 100G inside a rack', -0.075], ['Multi-mode fibre', 'Aqua, up to 100 m', 0.075], ['Single-mode fibre', 'Yellow, long runs, 400G', 0.225]];
  names.forEach(([n, d, x]) => { at(label(n, 0.13, 0.018, { color: '#e8ecef', px: 256, size: 0.62 }), x, 0.0002, 0.125, g, 0, -Math.PI / 2); at(label(d, 0.13, 0.012, { color: '#93a0ad', px: 256, size: 0.62, weight: 500 }), x, 0.0002, 0.146, g, 0, -Math.PI / 2); });
  let c = coil(g, CABLE.cat6, 0.04, -0.235, -0.03, 0.0028); rj45Plug(g, c.a, -1, CABLE.cat6); rj45Plug(g, c.b, 1, CABLE.cat6);
  c = coil(g, CABLE.dac, 0.042, -0.085, -0.03, 0.0036); sfpHead(g, c.a, -1, '#2a7bd6'); sfpHead(g, c.b, 1, '#2a7bd6');
  c = coil(g, CABLE.mmf, 0.036, 0.055, -0.03, 0.0016); lcPair(g, c.a, -1, CABLE.mmf); lcPair(g, c.b, 1, CABLE.mmf); transceiver(g, 0.125, -0.02, 0.0134, '#c9bfa0');
  c = coil(g, CABLE.smf, 0.036, 0.2, -0.03, 0.0016); lcPair(g, c.a, -1, CABLE.smf); lcPair(g, c.b, 1, CABLE.smf); transceiver(g, 0.275, -0.02, 0.0184, '#2a7bd6');
  return g;
}
