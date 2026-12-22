// The operations office: a glass-walled corner of every site with a command desk and four live monitors.
// Press E at the desk to sit down and run every site from one screen (see deskHTML in game.js).
import * as THREE from 'three';
import { M, box, rbox, cyl, paint } from './assets/kit.js';

const X0 = 9.6, Z0 = 6.6;                 // north-west corner of the office (the room's south-east corner)
const DESK = { x: 13.95, z: 9.2 };        // desk centre; you sit west of it and face east
const SEAT = { x: 12.75, z: 9.2, yaw: -Math.PI / 2 };

export function installOffice(C) {
  const { scene, hitList, ROOM } = C, g = new THREE.Group(); g.name = 'office'; scene.add(g);
  const x1 = ROOM.x - 0.16, z1 = ROOM.z - 0.16, H = 2.7;
  const alu = paint('#9aa3ad', { roughness: 0.35, metalness: 0.7 }), base = paint('#2b3037', { roughness: 0.7 });
  const glass = new THREE.MeshStandardMaterial({ color: '#bfe6f2', transparent: true, opacity: 0.16, roughness: 0.05, metalness: 0.1, depthWrite: false });
  const carpet = paint('#27394d', { roughness: 0.95 }), wood = paint('#b9895a', { roughness: 0.6 }), gold = paint('#e0b23a', { roughness: 0.25, metalness: 0.9 });
  const skip = m => { m.userData.skip = true; return m; };

  // floor
  { const c = new THREE.Mesh(new THREE.PlaneGeometry(x1 - X0, z1 - Z0), carpet); c.rotation.x = -Math.PI / 2; c.position.set((X0 + x1) / 2, 0.012, (Z0 + z1) / 2); c.receiveShadow = true; g.add(skip(c)); }
  // glass partitions: a west wall, and a north wall with a doorway
  const walls = [];
  const wall = (ax, a, b, at) => { const len = b - a, mid = (a + b) / 2, P = (w, h, d, m, y) => skip(ax === 'x' ? box(w, h, d, m, mid, y, at, g) : box(d, h, w, m, at, y, mid, g));
    P(len, 0.9, 0.07, base, 0.45); P(len, H - 0.96, 0.012, glass, 0.93 + (H - 0.96) / 2); P(len, 0.06, 0.08, alu, H); P(len, 0.04, 0.08, alu, 0.92);
    for (let k = a; k <= b + 0.01; k += len / Math.max(1, Math.round(len / 1.3))) skip(ax === 'x' ? box(0.05, H, 0.08, alu, k, H / 2, at, g) : box(0.08, H, 0.05, alu, at, H / 2, k, g));
    walls.push(ax === 'x' ? [mid, at, len / 2, 0.06] : [at, mid, 0.06, len / 2]); };
  const DOOR = [X0 + 0.7, X0 + 1.9];
  wall('z', Z0, z1, X0); wall('x', X0, DOOR[0], Z0); wall('x', DOOR[1], x1, Z0);
  skip(box(DOOR[1] - DOOR[0], 0.06, 0.08, alu, (DOOR[0] + DOOR[1]) / 2, H, Z0, g)); skip(box(DOOR[1] - DOOR[0], H - 2.15, 0.012, glass, (DOOR[0] + DOOR[1]) / 2, 2.15 + (H - 2.15) / 2, Z0, g));
  // sign over the door
  { const c = document.createElement('canvas'); c.width = 512; c.height = 72; const q = c.getContext('2d'); q.fillStyle = '#10161f'; q.fillRect(0, 0, 512, 72); q.fillStyle = '#2ee6ff'; q.font = '700 40px "Chakra Petch", Inter, sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText('OPERATIONS OFFICE', 256, 38);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.21), new THREE.MeshBasicMaterial({ map: t })); s.position.set((DOOR[0] + DOOR[1]) / 2, 2.32, Z0 - 0.05); s.rotation.y = Math.PI; g.add(skip(s)); }

  // the command desk (built facing -z, then turned to face the east wall)
  const d = new THREE.Group(); d.position.set(DESK.x, 0, DESK.z); d.rotation.y = -Math.PI / 2; g.add(d);
  rbox(2.7, 0.04, 0.95, 0.01, wood, 0, 0.74, 0, d); [[-1.25, 0.38], [1.25, 0.38], [-1.25, -0.38], [1.25, -0.38]].forEach(([x, z]) => box(0.06, 0.72, 0.06, M.black, x, 0.36, z, d));
  box(2.5, 0.4, 0.02, M.black, 0, 0.5, -0.44, d); box(0.5, 0.5, 0.7, base, -1.0, 0.27, 0, d);                 // modesty panel and a drawer unit
  rbox(0.5, 0.018, 0.16, 0.004, M.plastic, 0, 0.77, 0.22, d); rbox(0.07, 0.025, 0.11, 0.01, M.plastic, 0.42, 0.772, 0.24, d); // keyboard and mouse
  cyl(0.045, 0.04, 0.1, paint('#2ee6ff', { roughness: 0.3 }), -0.85, 0.81, 0.25, d, 'y', 16);                   // mug
  // four monitors on one curved rail
  const TITLES = ['ALL SITES', 'CUSTOMERS', 'POWER AND COOLING', 'COMPANY'], COLS = ['#2ee6ff', '#2fe08a', '#ffc928', '#ff3fb4'], screens = [];
  for (let i = 0; i < 4; i++) { const u = i - 1.5, m = new THREE.Group(); m.position.set(u * 0.66, 1.16, -0.2 + Math.abs(u) * 0.09 - 0.12); m.rotation.y = -u * 0.2; d.add(m);
    rbox(0.66, 0.4, 0.022, 0.006, M.plastic, 0, 0, 0, m); box(0.05, 0.34, 0.03, M.plastic, 0, -0.26, -0.03, m); box(0.2, 0.012, 0.16, M.plastic, 0, -0.415, -0.02, m);
    const c = document.createElement('canvas'); c.width = 512; c.height = 300; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    const mat = new THREE.MeshBasicMaterial({ map: t }); mat.toneMapped = false; const s = new THREE.Mesh(new THREE.PlaneGeometry(0.63, 0.37), mat); s.position.z = 0.0125; m.add(s); screens.push({ c, t, q: c.getContext('2d') }); }
  // chair
  { const ch = new THREE.Group(); ch.position.set(0.05, 0, 1.05); ch.rotation.y = Math.PI + 0.25; d.add(ch); const fab = paint('#1d2228', { roughness: 0.9 });
    for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2, leg = box(0.3, 0.025, 0.04, M.plastic, Math.cos(a) * 0.15, 0.06, Math.sin(a) * 0.15, ch); leg.rotation.y = -a; }
    cyl(0.025, 0.025, 0.36, M.chrome, 0, 0.25, 0, ch); rbox(0.5, 0.08, 0.48, 0.03, fab, 0, 0.47, 0, ch); rbox(0.46, 0.62, 0.07, 0.03, fab, 0, 0.84, -0.22, ch); }
  d.traverse(o => { if (o.isMesh) { o.castShadow = true; o.userData.hit = { kind: 'desk' }; hitList.push(o); } });

  // trophy cabinet on the south wall: one cup for every achievement the crew has earned
  const cab = new THREE.Group(); cab.position.set(11.6, 0, z1 - 0.3); g.add(cab);
  rbox(2.0, 0.9, 0.42, 0.01, wood, 0, 0.45, 0, cab); skip(box(1.9, 0.02, 0.36, M.black, 0, 0.905, 0, cab));
  const cups = new THREE.Group(); cab.add(cups); let cupN = -1;
  const setCups = n => { if (n === cupN) return; cupN = n; while (cups.children.length) { const o = cups.children.pop(); o.traverse(q => q.geometry && q.geometry.dispose()); }
    for (let i = 0; i < Math.min(n, 12); i++) { const c = new THREE.Group(); c.position.set(-0.82 + (i % 6) * 0.33, 0.915, i < 6 ? 0.07 : -0.09); cups.add(c);
      skip(box(0.07, 0.03, 0.07, M.black, 0, 0.015, 0, c)); skip(cyl(0.012, 0.012, 0.06, gold, 0, 0.06, 0, c)); skip(cyl(0.045, 0.022, 0.08, gold, 0, 0.13, 0, c, 'y', 14)); } };
  // a plant in the corner
  { const p = new THREE.Group(); p.position.set(x1 - 0.5, 0, Z0 + 0.5); g.add(p); skip(cyl(0.2, 0.15, 0.4, paint('#d8d2c6', { roughness: 0.8 }), 0, 0.2, 0, p, 'y', 16)); const leaf = paint('#2f7d4a', { roughness: 0.8 });
    for (let i = 0; i < 7; i++) { const a = i * 0.9, l = skip(box(0.05, 0.75 + (i % 3) * 0.2, 0.16, leaf, Math.cos(a) * 0.1, 0.75, Math.sin(a) * 0.1, p)); l.rotation.set(Math.sin(a) * 0.35, a, Math.cos(a) * 0.35); } }
  const lamp = new THREE.PointLight('#cfe9ff', 6, 7, 1.6); lamp.position.set(12.2, 2.5, 9.2); g.add(lamp);

  // ---- live monitor pictures ----
  const hist = []; let last = -1;
  const money = n => (n < 0 ? '-$' : '$') + Math.abs(Math.round(n)).toLocaleString();
  function frame(i) { const { q } = screens[i]; q.fillStyle = '#060b12'; q.fillRect(0, 0, 512, 300); q.fillStyle = COLS[i]; q.fillRect(0, 0, 512, 5); q.font = '700 22px "Chakra Petch", Inter, sans-serif'; q.textAlign = 'left'; q.textBaseline = 'alphabetic'; q.fillText(TITLES[i], 14, 34); return q; }
  const bar = (q, x, y, w, h, f, col) => { q.fillStyle = '#132434'; q.fillRect(x, y, w, h); q.fillStyle = col; q.fillRect(x, y, Math.max(0, Math.min(1, f)) * w, h); };
  const text = (q, t, x, y, col, px, al) => { q.fillStyle = col || '#d7e3f4'; q.font = `600 ${px || 16}px Inter, sans-serif`; q.textAlign = al || 'left'; q.fillText(String(t), x, y); };
  function draw() {
    const st = C.st, HSx = C.HSx; if (!st || !st.sites) return;
    const open = HSx.SITES.filter(s => st.sites[s.id] && st.sites[s.id].open);
    { const q = frame(0); open.slice(0, 4).forEach((si, k) => { const racks = st.racks.filter(r => r.site === si.id), on = racks.filter(r => !HSx.rackStatus(st, r)).length, S = st.sites[si.id];
        const bad = racks.reduce((a, r) => a + r.bays.filter(x => x && (x.broken || x.hung)).length, 0) + (S.grid.up ? 0 : 1) + st.infra.filter(x => x.site === si.id && (x.broken || x.tripped)).length, y = 70 + k * 56;
        text(q, si.name, 14, y, '#fff', 20); text(q, `${on}/${racks.length} racks online`, 14, y + 22, '#8fa3bd', 15); q.fillStyle = bad ? '#ff5767' : '#2fe08a'; q.beginPath(); q.arc(480, y - 4, 10, 0, 7); q.fill(); text(q, bad ? bad + ' alert' + (bad > 1 ? 's' : '') : 'all good', 460, y, bad ? '#ff8a96' : '#7ad7a0', 16, 'right'); }); }
    { const q = frame(1); const cs = st.customers.slice(0, 7); if (!cs.length) text(q, 'No customers yet', 14, 80, '#8fa3bd', 18);
      cs.forEach((cu, k) => { const need = cu.apps.reduce((a, x) => a + x.need, 0), got = cu.apps.reduce((a, x) => a + Math.min(x.need, x.delivered || 0), 0), ok = cu.apps.every(x => x.ok), y = 66 + k * 33;
        text(q, cu.name.slice(0, 22), 14, y, '#fff', 15); bar(q, 230, y - 12, 268, 13, need ? got / need : 0, ok ? '#2fe08a' : '#ff5767'); }); }
    { const q = frame(2); open.slice(0, 4).forEach((si, k) => { const S = st.sites[si.id], y = 70 + k * 56, kw = S.load || 0, cap = Math.max(1, st.infra.filter(x => x.site === si.id && HSx.cat(x.model).kind === 'ups' && !x.broken).reduce((a, x) => a + HSx.cat(x.model).kw, 0));
        text(q, si.name, 14, y, '#fff', 18); text(q, S.grid.up ? 'GRID OK' : 'GRID DOWN', 498, y, S.grid.up ? '#7ad7a0' : '#ff5767', 15, 'right'); bar(q, 14, y + 10, 330, 12, kw / cap, '#ffc928'); text(q, kw.toFixed(1) + ' kW · PUE ' + (S.pue || 0).toFixed(2), 498, y + 22, '#8fa3bd', 14, 'right'); }); }
    { const q = frame(3); text(q, money(st.money), 14, 84, '#fff', 34); text(q, ((st.lastNet || 0) >= 0 ? '+' : '') + money((st.lastNet || 0) * 60) + '/min', 14, 110, (st.lastNet || 0) >= 0 ? '#7ad7a0' : '#ff8a96', 17);
      text(q, 'Level ' + st.level + ' · rep ' + Math.round(st.rep), 498, 84, '#8fa3bd', 16, 'right');
      if (hist.length > 1) { const lo = Math.min(...hist), hi = Math.max(...hist), sp = Math.max(1, hi - lo); q.strokeStyle = '#ff3fb4'; q.lineWidth = 3; q.beginPath(); hist.forEach((v, k) => { const x = 14 + k / (hist.length - 1) * 484, y = 280 - (v - lo) / sp * 130; k ? q.lineTo(x, y) : q.moveTo(x, y); }); q.stroke(); text(q, 'company value ' + money(hist[hist.length - 1]), 14, 140, '#8fa3bd', 14); } }
    screens.forEach(s => { s.t.needsUpdate = true; });
    setCups(Object.keys(st.trophies || {}).length);
  }
  /** Call every frame; repaints the monitors about once a second and keeps the value chart. */
  function tick() { const st = C.st; if (!st) return; const now = Math.floor(performance.now() / 1200); if (now === last) return; last = now;
    if (st.t % 5 === 0 || !hist.length) { const v = C.HSx.companyValue(st); if (hist[hist.length - 1] !== v || hist.length < 2) { hist.push(v); if (hist.length > 60) hist.shift(); } }
    draw(); }
  const solids = () => walls.concat([[DESK.x, DESK.z, 0.5, 1.38], [11.6, z1 - 0.3, 1.02, 0.24]]);
  return { tick, solids, SEAT, hist };
}
