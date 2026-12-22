// Cable trays you build over each row, and the live cable that hangs from a port to your hand while you carry it.
import * as THREE from 'three';

const TRAY_Y = 2.62, DUCT_Y = 2.8, N = 18;

export function installCables(C) {
  const { scene, ROOM, ROWZ, PITCH } = C;
  const steel = new THREE.MeshStandardMaterial({ color: '#a4abb3', metalness: 0.85, roughness: 0.32 }), rod = new THREE.MeshStandardMaterial({ color: '#7d848b', metalness: 0.8, roughness: 0.3 });
  const duct = new THREE.MeshStandardMaterial({ color: '#f2c200', roughness: 0.5 }), strand = ['#2f6fd6', '#22c7b8', '#9b5cf0', '#121315', '#2f6fd6', '#f2c200'].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6 }));
  const trays = new THREE.Group(); trays.name = 'trays'; scene.add(trays); let sig = '';
  const bx = (w, h, d, m, x, y, z, p) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.userData.skip = true; p.add(o); return o; };

  /** A ladder tray: two side rails, a rung every 25 cm, and threaded rods up to the ceiling. */
  function ladder(len, z, withDuct, back, cables) {
    const g = new THREE.Group(), w = 0.3; g.position.set(0, TRAY_Y, z);
    [-1, 1].forEach(s => bx(len, 0.07, 0.012, steel, 0, 0.035, s * w / 2, g));
    const n = Math.floor(len / 0.25), rungs = new THREE.InstancedMesh(new THREE.BoxGeometry(0.025, 0.014, w), steel, n), m4 = new THREE.Matrix4();
    for (let i = 0; i < n; i++) { m4.makeTranslation(-len / 2 + 0.125 + i * 0.25, 0.008, 0); rungs.setMatrixAt(i, m4); } rungs.userData.skip = true; g.add(rungs);
    for (let x = -len / 2 + 0.3; x < len / 2; x += 1.8) { [-1, 1].forEach(s => bx(0.012, ROOM.h - TRAY_Y, 0.012, rod, x, (ROOM.h - TRAY_Y) / 2, s * (w / 2 + 0.03), g)); bx(0.03, 0.02, w + 0.1, rod, x, -0.012, 0, g); }
    // the bundle lying in the tray grows with the number of uplinks in the row
    for (let k = 0; k < Math.min(6, cables); k++) bx(len - 0.3, 0.016, 0.016, strand[k % strand.length], 0, 0.026, -0.09 + k * 0.036, g);
    if (withDuct) { const d = new THREE.Group(); d.position.set(0, DUCT_Y - TRAY_Y, back * 0.17); g.add(d);
      bx(len, 0.01, 0.12, duct, 0, 0, 0, d); [-1, 1].forEach(s => bx(len, 0.1, 0.008, duct, 0, 0.05, s * 0.06, d));
      for (let x = -len / 2 + 0.6; x < len / 2; x += 1.24) { bx(0.1, 0.16, 0.09, duct, x, -0.08, 0, d); }                                  // spill-outs that drop fiber to each pair of racks
      for (let x = -len / 2 + 0.3; x < len / 2; x += 1.8) bx(0.012, ROOM.h - DUCT_Y, 0.012, rod, x, (ROOM.h - DUCT_Y) / 2, 0, d); }
    return g;
  }
  /** A sign hanging at the end of a row with the name the crew gave it. */
  function rowSign(name, x, z) { const c = document.createElement('canvas'); c.width = 512; c.height = 96; const q = c.getContext('2d'); q.fillStyle = '#10161f'; q.fillRect(0, 0, 512, 96); q.strokeStyle = '#2ee6ff'; q.lineWidth = 6; q.strokeRect(3, 3, 506, 90);
    q.fillStyle = '#e8f1ff'; q.font = '700 46px "Chakra Petch", Inter, sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText(String(name).toUpperCase(), 256, 50, 480);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const g = new THREE.Group(); g.position.set(x, 2.3, z);
    [1, -1].forEach(sd => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.17), new THREE.MeshBasicMaterial({ map: t })); m.rotation.y = sd * Math.PI / 2; m.position.x = sd * 0.004; m.userData.skip = true; g.add(m); });
    [-0.4, 0.4].forEach(dz => bx(0.008, ROOM.h - 2.385, 0.008, rod, 0, (ROOM.h - 2.385) / 2 + 0.085, dz, g)); return g; }
  /** Rebuild the trays over the rows of the current site when something changes. */
  function syncTrays() {
    const st = C.st, HSx = C.HSx; if (!st || !st.sites) return; const site = C.curSite(), zones = HSx.ZONES.filter(z => z.site === site);
    const up = z => st.racks.filter(r => r.zone === z.id).reduce((a, r) => a + ['tor', 'torB'].reduce((b, k) => b + (r[k] && r[k].up ? r[k].up.filter(Boolean).length : 0), 0), 0);
    const s = site + '|' + zones.map(z => (st.zones[z.id] ? HSx.trayLvl(st, z.id) : 'x') + ':' + up(z) + ':' + HSx.zoneName(st, z.id)).join(',');
    if (s === sig) return; sig = s;
    while (trays.children.length) { const o = trays.children.pop(); o.traverse(q => { q.geometry && q.geometry.dispose(); q.material && q.material.map && q.material.map.dispose(); }); }
    zones.forEach(z => { if (st.zones[z.id]) trays.add(rowSign(HSx.zoneName(st, z.id), -(z.max * PITCH) / 2 - 0.45, ROWZ[z.row])); });
    zones.forEach(z => { const lvl = st.zones[z.id] ? HSx.trayLvl(st, z.id) : 0; if (!lvl) return; const back = z.row === 1 ? 1 : -1;
      trays.add(ladder(z.max * PITCH + 0.6, ROWZ[z.row] + back * 0.05, lvl > 1, back, up(z))); });
  }

  // ---- the cable in your hand: a little rope that sags, swings and pays out as you walk ----
  const pts = [], prev = []; for (let i = 0; i < N; i++) { pts.push(new THREE.Vector3()); prev.push(new THREE.Vector3()); }
  let mode = null, mesh = null, plug = null, len = 1; const from = new THREE.Vector3(), hand = new THREE.Vector3(), tmp = new THREE.Vector3(), fwd = new THREE.Vector3(), right = new THREE.Vector3();
  const LOOK = { patch: ['#2f6fd6', 0.006], mpatch: ['#9b5cf0', 0.006], net: ['#22c7b8', 0.007], run: ['#17191c', 0.02], cool: ['#2f7dd8', 0.03] };
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  function drop() { if (mesh) { scene.remove(mesh); mesh.geometry.dispose(); mesh.material.dispose(); mesh = null; } if (plug) { scene.remove(plug); plug = null; } }
  /** Call every frame with the current cable mode (or null), the camera and the point the player was looking at. */
  function handTick(dt, cm, camera, lookPoint, color) {
    if (!cm) { if (mode) { mode = null; drop(); } return; }
    camera.getWorldDirection(fwd); right.crossVectors(fwd, camera.up).normalize();
    hand.copy(camera.position).addScaledVector(fwd, 0.42).addScaledVector(right, 0.17); hand.y -= 0.2;
    if (cm !== mode) { mode = cm; drop(); from.copy(lookPoint || tmp.copy(camera.position).addScaledVector(fwd, 0.8));
      for (let i = 0; i < N; i++) { pts[i].lerpVectors(from, hand, i / (N - 1)); prev[i].copy(pts[i]); }
      const L = LOOK[cm.type] || LOOK.run; const mat = new THREE.MeshStandardMaterial({ color: color || L[0], roughness: 0.5 });
      mesh = new THREE.Mesh(new THREE.BufferGeometry(), mat); mesh.userData.skip = true; mesh.userData.rad = L[1]; mesh.frustumCulled = false; scene.add(mesh);
      plug = new THREE.Mesh(new THREE.BoxGeometry(L[1] * 3, L[1] * 2.4, L[1] * 5), new THREE.MeshStandardMaterial({ color: '#d7dbe0', roughness: 0.4 })); plug.userData.skip = true; scene.add(plug); }
    const d = from.distanceTo(hand); len = Math.max(0.4, Math.min(30, d * 1.12 + 0.18)); const seg = len / (N - 1), g = 9.8 * Math.min(dt, 0.033) ** 2;
    for (let i = 1; i < N - 1; i++) { const p = pts[i], q = prev[i]; tmp.copy(p).sub(q).multiplyScalar(0.9); q.copy(p); p.add(tmp); p.y -= g; }
    for (let it = 0; it < 10; it++) { pts[0].copy(from); pts[N - 1].copy(hand);
      for (let i = 0; i < N - 1; i++) { const a = pts[i], b = pts[i + 1]; tmp.copy(b).sub(a); const l = tmp.length() || 1e-6, k = (l - seg) / l / 2; if (l <= seg) continue;
        if (i > 0) a.addScaledVector(tmp, k); if (i < N - 2) b.addScaledVector(tmp, -k); } }
    for (let i = 1; i < N - 1; i++) if (pts[i].y < 0.02) pts[i].y = 0.02;
    pts[0].copy(from); pts[N - 1].copy(hand);
    mesh.geometry.dispose(); mesh.geometry = new THREE.TubeGeometry(curve, 40, mesh.userData.rad, 6, false);
    plug.position.copy(hand); plug.lookAt(tmp.copy(hand).add(fwd));
  }
  /** How far the held cable sags below a straight line, for tests. */
  const sag = () => { let s = 0; for (let i = 1; i < N - 1; i++) { const y = from.y + (hand.y - from.y) * i / (N - 1); s = Math.max(s, y - pts[i].y); } return s; };
  return { syncTrays, handTick, sag, TRAY_Y, get holding() { return !!mode; } };
}
