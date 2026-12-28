// Hyperscale v4 scene pieces: the realistic rack (servers, rear jacks, primary and backup switch, management switch,
// patch cables down the back), the plant models, the outside yard, the busways and the spares bench.
// game.js owns the scene and the career; it hands this module what it needs in C.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { bake, baked, template } from './assets/bake.js';
import { U, RACK, M as KM, LED, leds, box as kbox, rbox, cyl, paint, label as klabel, at, inst, G, pipe as kpipe } from './assets/kit.js';
import { server, netSwitch, firewall, blank, SERVERS, CABLE } from './assets/it.js';
import { rackFrame, ZFACE, ZREAR, uY } from './assets/rack.js';
import { installWires, hooksModel, holderModel, panelModel, panelPorts, hookPos, HOOKS, HOLDER, isHolder } from './wires.js';
import * as PLANT from './assets/plant.js';
import * as YARD from './assets/yard.js';
import * as SITE from './assets/site.js';

const { W, D, H, RAIL } = RACK, CABLES_FIBER = new Set(['mmf', 'smf']);
export const SPEEDS = ['1G', '10G', '25G', '100G', '400G', '800G'];
const hitMat = new THREE.MeshBasicMaterial({ visible: false });
const unitBox = new THREE.BoxGeometry(1, 1, 1);
const PULL = 0.62;
export const swModel = m => (m === 'tor3' ? 'tor2' : m);
/** Every switch in a rack as [key, switch]: A primary, B backup, extra ones by id, M management. */
export const swList = r => [['A', r.tor], ['B', r.torB], ...(r.xsw || []).map(s => [s.id, s]), ['M', r.mgmt]].filter(x => x[1]);
export const swAt = (r, k) => (swList(r).find(x => x[0] === k) || [])[1] || null;

function swTemplate(model) { const key = 'sw:' + model; if (!template(key)) baked(key, () => netSwitch(swModel(model), { cables: false, usedList: [], uplinks: [] })); return template(key); }
/** Port centres of a switch in rack-local coordinates (the switch faces the back of the rack). */
export function portPos(model, u) {
  const P = swTemplate(model).userData.ports, y0 = uY(u);
  return { acc: P.acc.map(([x, y]) => new THREE.Vector3(-x, y0 + y, ZREAR - 0.004)), up: P.up.map(([x, y]) => new THREE.Vector3(-x, y0 + y, ZREAR - 0.004)) };
}
const cableR = k => (k === 'cat6' || k === 'mgmt' ? 0.0024 : k === 'dac' ? 0.0028 : 0.0018);
function tubeGeo(pts, r, seg = 26) { return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], p[2])), false, 'centripetal'), seg, r, 5, false); }

export function installV4(C) {
  const { HSx, scene, world, hitList } = C;
  const S = () => C.st;
  const addHit = (parent, w, h, d, x, y, z, hit) => { const m = new THREE.Mesh(unitBox, hitMat); m.scale.set(w, h, d); m.position.set(x, y, z); m.userData.hit = hit; parent.add(m); hitList.push(m); return m; };

  // ---------------------------------------------------------------- racks
  let pull = { id: null, z: 0 };
  const TAGNAME = { cpu: 'CPU', ram: 'Memory', disk: 'Drives', gpu: 'GPU', nic: 'Network card', fan: 'Fans', psu: 'Power' }, tagTex = {};
  function tagMat(slot) { if (!tagTex[slot]) { const c = document.createElement('canvas'); c.width = 256; c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#0b1622'; x.beginPath(); x.roundRect(2, 2, 252, 60, 14); x.fill(); x.lineWidth = 4; x.strokeStyle = HSx.HOT_SWAP[slot] || slot === 'psu' ? '#2fe08a' : '#ffb020'; x.stroke(); x.fillStyle = '#eaf6ff'; x.font = '700 30px Inter, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(TAGNAME[slot], 128, 34); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; tagTex[slot] = new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true }); } return tagTex[slot]; }
  /** Floating labels over the parts of the open server; each is a click target for the parts menu. */
  function partTags(sg, d, top, depth, rid) {
    const slots = [...HSx.partSlots(d), 'psu'], gpu = slots.includes('gpu');
    const at = { disk: [-0.1, 0.06], fan: [0.1, 0.2], cpu: [-0.07, gpu ? 0.34 : 0.45], ram: [0.12, gpu ? 0.34 : 0.45], gpu: [0, 0.6], nic: [0.13, 0.88], psu: [-0.13, 0.88] };
    slots.forEach(s2 => { const p = at[s2]; if (!p) return; const z = ZFACE - p[1] * depth, sp = new THREE.Sprite(tagMat(s2)); sp.scale.set(0.11, 0.0275, 1); sp.position.set(p[0], top + 0.075, z); sp.renderOrder = 20; sp.userData.skip = true; sg.add(sp);
      addHit(sg, 0.12, 0.05, 0.1, p[0], top + 0.06, z, { kind: 'srvpart', slot: s2, id: d.id, rack: rid }); });
  }
  // ---- customer marks: every colour bar in a rack is one mesh and every logo another, so they cost two draws a rack ----
  const ACELL = 128, AN = 16, atlasC = document.createElement('canvas'); atlasC.width = atlasC.height = ACELL * AN;
  const atlasT = new THREE.CanvasTexture(atlasC); atlasT.colorSpace = THREE.SRGBColorSpace; atlasT.anisotropy = 4;
  const barMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), logoMat = new THREE.MeshBasicMaterial({ map: atlasT, transparent: true, toneMapped: false }), cells = new Map(); let nextCell = 0;
  /** The atlas cell holding a customer's logo; drawn once its picture has loaded. */
  function logoCell(cu) { const b = C.brandOf(cu), k = cu.name + '|' + b.key; if (cells.has(k)) return cells.get(k); const n = nextCell++ % (AN * AN); cells.forEach((v, q) => { if (v === n) cells.delete(q); }); cells.set(k, n);
    const put = () => { if (cells.get(k) !== n) return; const x = (n % AN) * ACELL, y = Math.floor(n / AN) * ACELL, g = atlasC.getContext('2d'); g.clearRect(x, y, ACELL, ACELL); g.drawImage(e.im, x + 2, y + 2, ACELL - 4, ACELL - 4); atlasT.needsUpdate = true; }, e = C.logoImg(cu.name, b.key, put); if (e.ready) put(); return n; }
  function addMarks({ bars, logos }, parent) { const out = [], tmp = new THREE.Color();
    const add = (geos, mat) => { if (!geos.length) return; const geo = mergeGeometries(geos, false); geos.forEach(x => x.dispose()); const m = new THREE.Mesh(geo, mat); m.userData.skip = true; parent.add(m); out.push(m); };
    add(bars.map(([w, h, x, y, z, c]) => { const q = new THREE.PlaneGeometry(w, h).translate(x, y, z); tmp.set(c); q.setAttribute('color', new THREE.Float32BufferAttribute([0, 1, 2, 3].flatMap(() => [tmp.r, tmp.g, tmp.b]), 3)); return q; }), barMat);
    add(logos.map(([s, x, y, z, cu]) => { const q = new THREE.PlaneGeometry(s, s).translate(x, y, z), n = logoCell(cu), u0 = (n % AN) / AN, v1 = 1 - Math.floor(n / AN) / AN, uv = q.attributes.uv; for (let i = 0; i < 4; i++) uv.setXY(i, u0 + uv.getX(i) / AN, v1 - (1 - uv.getY(i)) / AN); return q; }), logoMat); return out; }
  /** Slides the pulled-out server forward on its rails. */
  function tickPull(dt) { const id = C.pulled(); if (!id) { pull = { id: null, z: 0 }; return; } if (pull.id !== id) return; pull.z += (PULL - pull.z) * Math.min(1, dt * 5);
    Object.values(world.racks).forEach(w => w.g.children.forEach(c => { if (c.userData.pull === id) c.position.z = pull.z; })); }
  const bayU = i => 1 + i;   // r.bays[i] sits with its bottom edge at U(i+1)
  function rackSig(r) {
    const st = S(), sw = s => (s ? s.model + '@' + s.u + (s.broken ? 'x' : '') + s.ports.map(p => (p ? 1 : 0)).join('') + JSON.stringify(s.up || s.wired) : '-');
    return [r.model, r.face, r.blanks, r.paint || '', r.nick || '', sw(r.tor), sw(r.torB), (r.xsw || []).map(s => s.id + sw(s)).join(), sw(r.mgmt), JSON.stringify(r.wires), JSON.stringify(r.mods), C.held(r.id) || '', r.feeds.join(), [0, 1].map(i => (HSx.feedLive(st, r, i) ? 1 : 0)).join(''), JSON.stringify(r.taps || {}),
      r.bays.map(d => (d ? d.model + (d.broken ? 'x' : '') + (d.buildLeft > 0 ? 'b' : '') + (d.hung ? 'h' : '') + (d.off ? 'o' : '') + (d.setup === false ? 's' : '') + d.psu + JSON.stringify(d.links || 0) + (d.mg ?? '_') + (d.parts.nic || 0) + (HSx.targetsOf(d).map(t => t === 'agent' ? t : t.cust + (C.custById(t.cust) ? C.brandOf(C.custById(t.cust)).hex : '')).join('+') || 'i') : '_')).join(','),
      JSON.stringify((r.gear || []).map(x => [x.id, x.u, x.broken ? 1 : 0, (st.fws.find(f => f.id === x.id) || {}).broken ? 1 : 0])), r.hold ? 'H' : '', HSx.rackStatus(st, r) ? 0 : 1, r.hot ? 'h' : '', C.pulled() && r.bays.some(d => d && d.id === C.pulled()) ? 'P' + C.pulled() : ''].join('|');
  }
  function buildRack(r) {
    const st = S(); C.drop((world.racks[r.id] || {}).g);
    const g = new THREE.Group(); g.position.set(C.slotX(r.slot, r.zone), 0, C.zZ(r.zone)); g.rotation.y = r.face === 1 ? 0 : Math.PI;
    const online = !HSx.rackStatus(st, r), fa = HSx.feedLive(st, r, 0), fb = HSx.feedLive(st, r, 1), low = C.gq() === 0;
    // cabinet: baked once per look; the door hinge stays live so it can swing
    const frame = baked(`frame:${r.model}:${fa ? 1 : 0}${fb ? 1 : 0}`, () => { const f = rackFrame({ model: r.model, feedA: fa, feedB: fb, status: '#20242a' }), hg = f.userData.hinge; hg.rotation.y = 0; f.updateMatrixWorld(true); const b = bake(hg); hg.clear(); b.children.slice().forEach(c => hg.add(c)); return f; }, { keep: o => !!o.userData.skipBounds });
    g.add(frame); const hinge = frame.children.find(c => c.userData.skipBounds) || null;
    addHit(g, W, H - 0.1, 0.6, 0, H / 2, 0.1, { kind: 'rack', id: r.id });
    const cableGeo = {}, plug = [], ledItems = [];
    const addCable = (kind, pts, seg) => { (cableGeo[kind] = cableGeo[kind] || []).push(tubeGeo(pts, cableR(kind), seg)); };
    const side = W / 2 - 0.074, ports = {}, wires = {}, brandMarks = { bars: [], logos: [] };
    swList(r).forEach(([k, s]) => { ports[k] = portPos(s.model, s.u); });
    // servers: bay i sits on rack unit 1 + 4i
    const umap = HSx.uMap(r);
    // firewalls and rack UPS units mounted in the rack
    (r.gear || []).forEach(x => { const c = HSx.cat(x.model), n = HSx.uOf(x.model), y = uY(x.u), fw = c.kind === 'firewall' ? st.fws.find(f => f.id === x.id) : null;
      if (c.kind === 'panel') { const p = baked('panel', panelModel); p.rotation.y = Math.PI; p.position.set(0, y, ZREAR); g.add(p); addHit(g, 0.45, n * U - 0.003, 0.016, 0, y + n * U / 2, ZREAR - 0.022, { kind: 'panel', id: x.id, rack: r.id }); return; }
      const m = fw ? baked('fw:' + x.model, () => firewall(x.model)) : baked('rups', rackUpsModel); m.position.set(0, y, ZFACE); g.add(m);
      const bad = fw ? fw.broken : x.broken, lit = C.box(0.006, 0.006, 0.003, C.led(bad ? '#ff3344' : !fw && r.hold ? '#ffb020' : '#33ff77'), 0.232, y + n * U - 0.012, ZFACE + 0.004, g); lit.userData.glow = 1; lit.userData.skip = true;
      addHit(g, 0.45, n * U - 0.004, 0.02, 0, y + n * U / 2, ZFACE + 0.012, { kind: 'gear', id: x.id, rack: r.id, fw: !!fw });
      // a rack firewall comes cabled: one link to each ToR and a purple management cable, run up the back like the server cables
      if (fw) [['A', 'dac', 0], ['B', 'dac', 1], ['M', 'mgmt', 2]].forEach(([k, ct, n2]) => { const P = ports[k]; if (!P || !P.acc.length) return; const p = P.acc[P.acc.length - 1 - (k === 'M' ? 0 : n2)], ax = 0.12 - n2 * 0.03, ay = y + n * U / 2, zb = ZREAR - 0.056 - n2 * 0.004, bx = side - 0.05 - n2 * 0.008, dy = p.y >= ay ? 1 : -1;
        addCable(ct, [[ax, ay, ZFACE - 0.3], [ax, ay, zb + 0.03], [ax + 0.02, ay + 0.012, zb], [bx - 0.02, ay + dy * 0.03, zb], [bx, ay + dy * 0.06, zb], [bx, p.y - dy * 0.04, zb], [bx - 0.03, p.y - dy * 0.012, ZREAR - 0.04], [p.x + 0.02, p.y - dy * 0.012, ZREAR - 0.036], [p.x, p.y - dy * 0.006, ZREAR - 0.04], [p.x, p.y, ZREAR - 0.014]], 20); plug.push([p.x, p.y, ZREAR - 0.012, 0.011, 0.008, 0.016, ct === 'mgmt' ? '#cdb6ff' : '#2b2f36']); }); });
    r.bays.forEach((d, i) => {
      const y0 = uY(bayU(i));
      if (!d) { if (r.blanks && !umap[i]) { const b = baked('blank', () => blank(1)); b.position.set(0, y0, ZFACE); g.add(b); } return; }
      const Sv = SERVERS[d.model], h = Sv.u * U, pulled = C.pulled() === d.id, tier = d.parts.nic || 0;
      const ok = online && !d.broken && !(d.buildLeft > 0) && d.setup !== false && !d.off && !d.hung && HSx.powered(st, r, d) && HSx.netOf(st, r, d).up;
      const opts = { seed: 1, speed: SPEEDS[tier], psu: d.psu, fault: !!d.broken, unpatched: !(d.links || []).some(Boolean) };
      let s;
      if (pulled) { s = server(d.model, Object.assign({ internals: true }, opts)); if (s.userData.lid) { s.userData.lid.position.y += 0.16; s.userData.lid.rotation.x = -0.5; } }
      else if (low) { s = new THREE.Group(); const m = new THREE.Mesh(unitBox, C.M.chassis); m.scale.set(0.44, h - 0.003, Sv.depth); m.position.set(0, h / 2, -Sv.depth / 2); s.add(m); const f = C.plane(0.44, h - 0.003, C.faceMat(d.model), 0, h / 2, 0.002, s); f.userData.skip = true; const ref = serverRef(d.model, tier); s.userData = Object.assign({}, ref); }
      else s = baked(`srv:${d.model}:${tier}:${d.psu}:${d.broken ? 1 : 0}:${opts.unpatched ? 1 : 0}`, () => server(d.model, opts), { dropStickers: 0.03 });
      const ref = serverRef(d.model, tier);
      const sg = new THREE.Group(); sg.userData.dev = d.id; sg.position.set(0, 0, 0); g.add(sg); s.position.set(0, y0, ZFACE); sg.add(s);
      if (pulled) { sg.userData.dev = null; sg.userData.pull = d.id; sg.position.z = pull.id === d.id ? pull.z : (pull = { id: d.id, z: 0 }).z; }
      const pz = pulled ? PULL : 0;
      if (pulled) partTags(sg, d, y0 + h, Sv.depth, r.id);
      addHit(sg, 0.45, h - 0.004, 0.02, 0, y0 + h / 2, ZFACE + 0.012, { kind: 'server', id: d.id, rack: r.id });
      addHit(g, 0.45, h - 0.004, 0.02, 0, y0 + h / 2, ZFACE - Sv.depth - 0.012, { kind: 'srvback', id: d.id, rack: r.id });
      // status lights on the front ear: health and activity
      const st1 = C.box(0.006, 0.006, 0.003, C.led(d.broken ? '#ff3344' : d.hung ? '#ff3344' : d.buildLeft > 0 || d.setup === false ? '#ffb020' : d.off ? '#3a3d42' : ok ? '#33ff77' : '#ffb020'), 0.232, y0 + h - 0.012, ZFACE + 0.004, sg); st1.userData.glow = 1; st1.userData.skip = true;
      if (ok) { const a = C.box(0.006, 0.006, 0.003, C.led('#7fe3ff'), 0.232, y0 + h - 0.024, ZFACE + 0.004, sg); a.userData.glow = 1; a.userData.blink = d.id; a.userData.skip = true; }
      // whose server is it: a light bar in the customer's colour (split if several share it) and their logo on the face
      const own = [...new Set(HSx.targetsOf(d).map(t => t === 'agent' ? null : t.cust))].map(id => id && C.custById(id)).filter(Boolean), marks = pulled ? { bars: [], logos: [] } : brandMarks;
      if (own.length) own.forEach((cu, n) => { const c = C.brandOf(cu).hex, w2 = 0.44 / own.length; marks.bars.push([w2, 0.0045, -0.22 + w2 * (n + 0.5), y0 + 0.0035, ZFACE + 0.008, c]); if (!n) marks.bars.push([0.012, h - 0.005, -0.232, y0 + h / 2, ZFACE + 0.007, c]); });
      else marks.bars.push([0.012, h - 0.005, -0.232, y0 + h / 2, ZFACE + 0.007, '#3a4350']);
      if (own.length) { const sz = Math.min(h - 0.008, 0.085); marks.logos.push([sz, -0.22 + sz / 2, y0 + h / 2 + 0.002, ZFACE + 0.0225, own[0]]); }
      if (pulled) addMarks(marks, sg);
      // rear jacks: each is a target for the crosshair, and each link is a cable down the back
      ref.nics.forEach((v, j) => {
        const a = [v.x, y0 + v.y, ZFACE + v.z + pz]; addHit(g, 0.03, 0.024, 0.03, a[0], a[1], ZFACE + v.z - 0.02, { kind: 'jack', id: d.id, rack: r.id, jack: j }); });
      // purple management cable
      const mv = ref.mgmt, ma = [mv.x, y0 + mv.y, ZFACE + mv.z + pz]; addHit(g, 0.026, 0.024, 0.03, ma[0], ma[1], ZFACE + mv.z - 0.02, { kind: 'mjack', id: d.id, rack: r.id });
      if (d.mg != null && ports.M && ports.M.acc[d.mg]) { const p = ports.M.acc[d.mg], bx = side - 0.03, bz = ZREAR - 0.07, dy = p.y >= ma[1] ? 1 : -1, ym = p.y - dy * 0.03, za = Math.min(ZFACE + mv.z, ZREAR) - 0.04;
        addCable('mgmt', [[ma[0], ma[1], ma[2] - 0.02], [ma[0], ma[1], za + pz * 0.5], [ma[0] + 0.02, ma[1] + 0.012, za - 0.008], [bx - 0.02, ma[1] + dy * 0.03, bz], [bx, ma[1] + dy * 0.06, bz], [bx, ym - dy * 0.04, bz], [bx - 0.03, ym, ZREAR - 0.03], [p.x + 0.03, ym, ZREAR - 0.03], [p.x, ym + dy * 0.006, ZREAR - 0.034], [p.x, p.y, ZREAR - 0.014]]);
        plug.push([ma[0], ma[1], ma[2] - 0.008, 0.012, 0.009, 0.016, '#cdb6ff']); plug.push([p.x, p.y, ZREAR - 0.012, 0.011, 0.008, 0.016, '#cdb6ff']); }
      // power cords to the A and B strips
      if (!low) for (let p = 0; p < d.psu; p++) { const x = -0.18 + p * 0.078 + 0.018, y = y0 + (Sv.u === 1 ? U / 2 : 0.024), z = ZFACE - Sv.depth, sgn = p ? 1 : -1, px = sgn * (W / 2 - 0.052), py = Math.max(0.33, Math.min(1.8, y + 0.02 + (i % 3) * 0.012)), zp = -D / 2 + 0.079;
        addCable(p ? 'pwrB' : 'pwrA', [[x, y, z - 0.002 + pz], [x, y, z - 0.035 + pz * 0.4], [x + (px - x) * 0.5, y - 0.02, Math.min(z - 0.05, zp - 0.03)], [px, py, zp - 0.04], [px, py, zp]], 14); }
    });
    // switches sit wherever they were mounted, ports facing the back
    swList(r).forEach(([k, s]) => { const y = uY(s.u);
      const m = baked('sw:' + s.model, () => netSwitch(swModel(s.model), { cables: false, usedList: [], uplinks: [] })); m.rotation.y = Math.PI; m.position.set(0, y, ZREAR); g.add(m);
      if (r.blanks) { const b = baked('blank', () => blank(1)); b.position.set(0, y, ZFACE); g.add(b); }
      addHit(g, 0.45, U - 0.002, 0.016, 0, y + U / 2, ZREAR - 0.022, { kind: 'sw', rack: r.id, sw: k });
      if (s.broken) { const x = C.box(0.44, 0.004, 0.003, C.led('#ff3344'), 0, y + U - 0.004, ZREAR - 0.004, g); x.userData.skip = true; x.userData.glow = 1; }
      const role = k === 'M' ? null : HSx.swSide(r, k), tag = C.box(0.018, U - 0.012, 0.002, C.led(k === 'M' ? '#9b5cf0' : role === 'A' ? '#2ee6ff' : '#ff3fb4'), 0.231, y + U / 2, ZREAR - 0.003, g); tag.userData.skip = true;
      // the management switch links itself to the management core
      if (k === 'M' && s.wired && ports.M.up[0]) { const p = ports.M.up[0], tx = 0.192; addCable('mgmt', [[p.x, p.y, ZREAR - 0.014], [p.x, p.y + 0.004, ZREAR - 0.045], [p.x - 0.03, p.y + 0.02, ZREAR - 0.062], [-tx + 0.01, p.y + 0.03, ZREAR - 0.066], ...(H - p.y > 0.3 ? [[-tx, p.y + 0.09, ZREAR - 0.066]] : []), [-tx, H - 0.03, ZREAR - 0.06], [-tx, H + 0.02, ZREAR - 0.05]], 18); plug.push([p.x, p.y, ZREAR - 0.012, 0.011, 0.008, 0.016, '#cdb6ff']); }
    });
    if (!r.tor && !r.torB && !umap[41]) addHit(g, 0.45, U, 0.02, 0, uY(42) + U / 2, ZREAR - 0.02, { kind: 'swslot', rack: r.id, sw: 'A' });
    // hooks for cables on both rear posts, and a holder on the ceiling
    if (!low) { g.add(baked('hooks', hooksModel)); g.add(baked('holder', () => holderModel(C.ROOM.h))); }
    ['L', 'R'].forEach(s => { for (let n = 0; n < HOOKS; n++) { const p = hookPos(s + n); addHit(g, 0.06, 0.09, 0.06, p.x, p.y, p.z, { kind: 'hook', hook: s + n, rack: r.id }); } });
    addHit(g, 0.13, 0.13, 0.13, HOLDER.x, HOLDER.y, HOLDER.z, { kind: 'hook', hook: `T:${r.zone}:${r.slot}`, rack: r.id });
    // network cables, one by one along their hooks
    const plugCol = c => (c === 'cat6' ? '#dfe6ea' : CABLES_FIBER.has(c) ? '#2a7bd6' : '#b9bec4'), inHand = C.held(r.id);
    (r.wires || []).forEach(w => { [w.a, w.b].forEach(k => { if (!k || k[0] === 'c' || (w.i === inHand && k !== C.heldFrom())) return; const p = endPos(r, k); if (!p) return; plug.push([p.x, p.y, p.z - 0.008, 0.0115, 0.0085, 0.016, plugCol(w.c)]);
        if (k[0] === 's' || k[0] === 'u') { const e = k.split(':'), live = online && HSx.swUp(st, r, e[1]) && w.a && w.b; ledItems.push([p.x + (k[0] === 's' ? 0.005 : 0), p.y + (k[0] === 's' ? 0.0075 : 0.009), ZREAR - 0.003, 0.004, 0.0016, 0.001, live ? LED.green : LED.amber]); } });
      if (w.i === inHand) return; const q = WR.wirePath(r, w); if (!q) return; wires[w.i] = { pts: q.pts, up: !!(w.b && w.b[0] === 'c') };
      addCable(w.c, q.pts.map(p => [p.x, p.y, p.z]), Math.min(90, Math.max(20, q.pts.length * 5)));
      if (q.loose) { const p = q.loose; plug.push([p.x, p.y - 0.01, p.z, 0.0115, 0.026, 0.0095, plugCol(w.c)]); addHit(g, 0.06, 0.12, 0.06, p.x, p.y + 0.01, p.z, { kind: 'loose', wire: w.i, rack: r.id }); } });
    // SFP modules clicked into ports
    Object.keys(r.mods || {}).forEach(k => { const p = endPos(r, k); if (p) { plug.push([p.x, p.y, p.z - 0.004, 0.0135, 0.0095, 0.018, '#aeb6bd']); plug.push([p.x, p.y + 0.0055, p.z - 0.014, 0.008, 0.002, 0.012, '#2f7dd8']); } });
    // one merged mesh per cable colour, one instanced mesh for plug heads, one for port lights
    const colOf = k => ({ pwrA: '#17191c', pwrB: '#5d636b' }[k] || CABLE[k] || '#2f6fd6');
    Object.keys(cableGeo).forEach(k => { const geo = cableGeo[k].length > 1 ? mergeGeometries(cableGeo[k], false) : cableGeo[k][0]; cableGeo[k].forEach(x => x !== geo && x.dispose()); const m = new THREE.Mesh(geo, paint(colOf(k), { roughness: 0.5 })); m.userData.skip = true; g.add(m); });
    if (plug.length) leds(plug, g).userData.skip = true;
    if (ledItems.length) leds(ledItems, g).userData.skip = true;
    // status bar on the roof edge, soft shadow, floating label
    const top = C.box(0.2, 0.012, 0.03, C.led(r.hot ? '#ff3344' : online ? '#33ff77' : '#ffb020'), 0, H + 0.006, D / 2 - 0.05, g); top.userData.glow = 2; top.userData.skip = true;
    const cs = C.plane(W + 0.5, D + 0.5, C.M.contact, 0, 0.006, 0, g); cs.rotation.x = -Math.PI / 2; cs.userData.skip = true;
    const wide = r.nick && r.nick.length > 5, lab = C.label(r.nick || r.label, online ? '#7ad7a0' : '#ffcf73', wide ? 360 : 160, 56, 30); lab.position.set(0, H + 0.25, D / 2 - 0.1); lab.scale.set(wide ? 0.76 : 0.34, 0.12, 1); g.add(lab);
    // the logos of everyone served from this rack, on a lit sign over the door
    const who = [...new Set(r.bays.flatMap(d => d ? HSx.targetsOf(d).map(t => t === 'agent' ? '' : t.cust) : []))].map(id => id && C.custById(id)).filter(Boolean).slice(0, 5);
    const lz = Math.min(0.17, 0.57 / Math.max(1, who.length)); who.forEach((cu, i) => brandMarks.logos.push([lz * 0.94, (i - (who.length - 1) / 2) * lz, H + 0.02 + lz / 2, D / 2 - 0.02, cu]));
    const markMeshes = addMarks(brandMarks, g);
    // crew paint: side panels, roof and a stripe over the door
    if (r.paint && HSx.PAINTS[r.paint]) { const pm = paint(HSx.PAINTS[r.paint], { roughness: 0.45, metalness: 0.2 });
      [-1, 1].forEach(sx => { C.box(0.006, H - 0.12, D - 0.12, pm, sx * (W / 2 + 0.004), H / 2, 0, g).userData.skip = true; });
      C.box(W - 0.04, 0.006, D - 0.1, pm, 0, H + 0.004, 0, g).userData.skip = true; C.box(W - 0.02, 0.05, 0.008, pm, 0, H - 0.035, D / 2 + 0.006, g).userData.skip = true; }
    // far version: once you walk away the insides are swapped for a few flat boxes (the cabinet itself stays)
    const keep = new Set([top, cs, lab, ...markMeshes]), detail = g.children.filter(c => !keep.has(c) && !c.userData.hit);
    scene.add(g); C.fxRack(r, g);
    const far = farRack(r); far.visible = false; g.add(far);
    world.racks[r.id] = { g, sig: rackSig(r), top, hinge, detail, far, near: true, wires };
    lodOne(world.racks[r.id], C.eye());
  }
  const farBody = paint('#16181b', { roughness: 0.7 }), farSw = paint('#2c3036', { roughness: 0.6 }), farCab = paint('#27405f', { roughness: 0.6 });
  function farRack(r) {
    const t = new THREE.Group(), bx = (w, h, d, m, x, y, z) => { const o = new THREE.Mesh(unitBox, m); o.scale.set(w, h, d); o.position.set(x, y, z); t.add(o); return o; };
    [-1, 1].forEach(sx => bx(0.02, H, D, farBody, sx * (W / 2 - 0.01), H / 2, 0)); bx(W, 0.03, D, farBody, 0, H - 0.015, 0); bx(W, 0.06, D, farBody, 0, 0.03, 0); [-1, 1].forEach(sx => [ZFACE + 0.01, ZREAR - 0.01].forEach(z => bx(0.02, H - 0.1, 0.02, farSw, sx * 0.235, H / 2, z)));
    (r.gear || []).forEach(x => { const n = HSx.uOf(x.model); bx(0.44, n * U - 0.003, 0.5, farSw, 0, uY(x.u) + n * U / 2, ZFACE - 0.25); });
    r.bays.forEach((d, i) => { if (!d) return; const Sv = SERVERS[d.model], h = Sv.u * U, y0 = uY(bayU(i));
      bx(0.44, h - 0.003, Sv.depth, farBody, 0, y0 + h / 2, ZFACE - Sv.depth / 2); const f = C.plane(0.44, h - 0.003, C.faceMat(d.model), 0, y0 + h / 2, ZFACE + 0.002, t); f.userData.skip = true; });
    swList(r).forEach(([, s]) => bx(0.44, U - 0.004, 0.36, farSw, 0, uY(s.u) + U / 2, ZREAR + 0.18));
    if ((r.wires || []).length) bx(0.05, 1.6, 0.03, farCab, W / 2 - 0.074, 1.0, ZREAR - 0.05);
    const b = bake(t, { shadow: false }); b.children.forEach(m => { m.userData.baked = false; }); return b;
  }
  function lodOne(w, eye) { if (!w.far) return; const dx = w.g.position.x - eye.x, dz = w.g.position.z - eye.z, d2 = dx * dx + dz * dz, lim = [4.5, 6, 7.5][C.gq()] + (w.near ? 1 : 0);
    const near = d2 < lim * lim; if (near === w.near && w.far.visible === !near) return; w.near = near; w.far.visible = !near; w.detail.forEach(c => { c.visible = near; }); C.shadowDirty(); }
  /** Full detail for the racks around you, a cheap stand-in for the rest. */
  function tickLod() { const eye = C.eye(); Object.values(world.racks).forEach(w => lodOne(w, eye)); }
  /** 2U rack-mount UPS: battery module with a small display and a row of charge lights. */
  function rackUpsModel() { const g = new THREE.Group(), h = 2 * U - 0.002, dark = paint('#1d2024', { roughness: 0.5, metalness: 0.4 }), face = paint('#2a2e34', { roughness: 0.6 });
    kbox(0.44, h, 0.6, dark, 0, h / 2, -0.3, g); kbox(0.482, h, 0.003, face, 0, h / 2, 0.0015, g);
    kbox(0.07, 0.04, 0.002, paint('#0a1a12', { roughness: 0.3 }), -0.13, h / 2, 0.004, g); kbox(0.05, 0.006, 0.002, C.led('#33ff77'), -0.13, h / 2 + 0.006, 0.0055, g); kbox(0.03, 0.004, 0.002, C.led('#7fe3ff'), -0.14, h / 2 - 0.008, 0.0055, g);
    for (let i = 0; i < 5; i++) kbox(0.012, 0.006, 0.002, C.led(i < 4 ? '#33ff77' : '#2b3a30'), -0.05 + i * 0.018, h / 2, 0.004, g);
    for (let i = 0; i < 14; i++) kbox(0.004, h - 0.03, 0.002, dark, 0.06 + i * 0.011, h / 2, 0.004, g);
    at(klabel('RACK UPS  3 kW', 0.09, 0.009, { color: '#c8cdd3', px: 256, size: 0.7 }), -0.13, h - 0.01, 0.0045, g); return g; }
  const refCache = {};
  function serverRef(model, tier) { const k = model + ':' + tier; if (!refCache[k]) { const s = server(model, { seed: 1, speed: SPEEDS[tier] }); refCache[k] = { nics: s.userData.nics.map(v => v.clone()), mgmt: s.userData.mgmt.clone() }; } return refCache[k]; }

  /** Where a cable end plugs in, in rack-local space (null for a port that is gone or not on this rack). */
  function endPos(r, k) { const e = k.split(':'), n = +e[2];
    if (e[0] === 'j') { const i = r.bays.findIndex(d => d && d.id === e[1]); if (i < 0) return null; const d = r.bays[i], v = serverRef(d.model, d.parts.nic || 0).nics[n]; return v ? new THREE.Vector3(v.x, uY(bayU(i)) + v.y, ZFACE + v.z + (C.pulled() === d.id ? PULL : 0)) : null; }
    if (e[0] === 'n') { const x = (r.gear || []).find(q => q.id === e[1]); return x ? panelPorts(x.u)[n] || null : null; }
    const s = swAt(r, e[1]); return s ? portPos(s.model, s.u)[e[0] === 'u' ? 'up' : 'acc'][n] || null : null; }
  const WR = installWires({ brandOf: C.brandOf, custById: C.custById, HSx, scene, world, endPos, zoneOf: C.zoneOf, slotX: C.slotX, zZ: C.zZ, gq: C.gq, get st() { return S(); } });
  /** Which port of a switch is the crosshair on? point is in world space. Returns {i, up} or null. */
  function portAtPoint(r, k, point, gid) {
    const w = world.racks[r.id], s = k === 'panel' ? null : swAt(r, k), x = k === 'panel' && (r.gear || []).find(q => q.id === gid); if (!w || (!s && !x)) return null; const p = w.g.worldToLocal(point.clone()), P = x ? { acc: panelPorts(x.u), up: [] } : portPos(s.model, s.u); let best = null, bd = 0.011;
    P.acc.forEach((q, i) => { const d = Math.hypot(q.x - p.x, q.y - p.y); if (d < bd) { bd = d; best = { i, up: false, pos: q }; } });
    if (k !== 'M') P.up.forEach((q, i) => { const d = Math.hypot(q.x - p.x, q.y - p.y); if (d < bd + 0.004) { bd = d; best = { i, up: true, pos: q }; } });
    return best;
  }
  const hl = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.014, 0.004), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.75, depthTest: false })); hl.visible = false; hl.renderOrder = 5; scene.add(hl);
  const hookHl = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.005, 8, 24), new THREE.MeshBasicMaterial({ color: '#35ff7a', transparent: true, opacity: 0.9, depthTest: false })); hookHl.visible = false; hookHl.renderOrder = 6; scene.add(hookHl);
  /** Ring around the hook under the crosshair. */
  function markHook(h) { hookHl.visible = !!h; if (!h) return; if (isHolder(h.hook)) { hookHl.position.copy(WR.holderPos(h.hook)); hookHl.rotation.set(0, Math.PI / 2, 0); return; } const w = world.racks[h.rack]; if (!w) { hookHl.visible = false; return; } hookHl.position.copy(w.g.localToWorld(hookPos(h.hook))); hookHl.rotation.set(Math.PI / 2, 0, 0); }
  function highlight(r, pos) { if (!r || !pos) { hl.visible = false; return; } const w = world.racks[r.id]; if (!w) { hl.visible = false; return; } hl.position.copy(w.g.localToWorld(pos.clone().setZ(pos.z - 0.012))); hl.quaternion.copy(w.g.quaternion); hl.visible = true; }


  // ---------------------------------------------------------------- plant (indoors and in the yard)
  const X0 = -C.ROOM.x, DOOR = { z0: 10.45, z1: 11.75, h: 2.25 };
  const YARD_Z0 = { garage: -5, warehouse: -9, hall: -11.5, edge: -6 }, YARD_X0 = X0 - 13.5;
  const rank = (x, kind) => S().infra.filter(q => q.site === x.site && q.kind === kind).indexOf(x);
  const TXPOS = { A: new THREE.Vector3(X0 - 2.3, 0, 3.4), B: new THREE.Vector3(X0 - 2.3, 0, 0.4) }, SWGPOS = { A: new THREE.Vector3(X0 - 0.95, 0, 8.3), B: new THREE.Vector3(X0 - 0.95, 0, 5.9) };
  const TANKPOS = new THREE.Vector3(X0 - 2.6, 0, -2.8), BENCHPOS = new THREE.Vector3(3.6, 0, 11.0), MGMTPOS = new THREE.Vector3(9.7, 0, -10.75), TOTEPOS = new THREE.Vector3(C.VANPOS.x + 3.1, 0, 10.2);
  function infraPos(x) {
    if (x.kind === 'gen') { const k = Math.max(0, rank(x, 'gen')), rows = Math.max(1, Math.floor((8 - YARD_Z0[x.site]) / 3.3)); return new THREE.Vector3(X0 - 5.4 - Math.floor(k / rows) * 2.7, 0, 8 - (k % rows) * 3.3); }
    if (x.kind === 'heat') { const k = Math.max(0, rank(x, 'heat')), rows = Math.max(1, Math.floor((8 - YARD_Z0[x.site]) / 3.8)); return new THREE.Vector3(X0 - 10.6 - Math.floor(k / rows) * 3.2, 0, 8 - (k % rows) * 3.8); }
    return (x.kind === 'cool' ? C.eastPos : C.westPos)(x.spot);
  }
  const outdoor = x => x.kind === 'gen' || x.kind === 'heat';
  function infraSig(x) { return [x.kind === 'ups' ? upsKey(x) : x.kind === 'heat' || x.kind === 'battery' ? '' : gearKey(x), x.model, x.broken, x.tripped, x.out, x.state, x.fuel < 0.2, x.filter < 0.3, (x.charge * 10) | 0, x.side, x.wired, x.pipe, ((x.wear || 0) * 4) | 0, outdoor(x) ? rank(x, x.kind) : 0].join(); }
  function makeInfra(x) {
    const m = x.model;
    if (x.kind === 'ups') { const v = upsView(x); return PLANT.ups(m, { state: v.state, batt: v.batt, load: v.load, kw: HSx.cat(m).kw }); }
    const c0 = HSx.cat(m), v = gearView(x);
    if (x.kind === 'gen') return PLANT.generator(m, { state: x.broken ? 'fault' : x.state === 'run' ? 'run' : x.state === 'starting' ? 'start' : 'ready', kw: c0.kw, fuel: v.fuel, load: v.load * c0.kw });
    if (x.kind === 'solar') return PLANT.solar({ state: x.broken ? 'fault' : 'ok', kw: c0.kw, out: v.load * c0.kw }); if (x.kind === 'battery') return PLANT.batteryBank({ charge: x.charge, kw: c0.kw, kwh: c0.kwh });
    if (x.kind === 'heat') { if (m === 'ct1') return YARD.coolingTower({}); const c = YARD.chiller({}); if (m === 'cond1') c.scale.setScalar(0.5); const q = new THREE.Group(); q.add(c); return q; }
    const cls = c0.cls, co = { state: x.broken ? 'alarm' : x.filter < 0.3 ? 'filter' : 'ok', load: v.load, kw: c0.kw };
    return cls === 'Immersion' ? PLANT.immersion(co) : cls === 'Liquid' ? PLANT.cdu(co) : cls === 'In-row' ? PLANT.inRow(co) : PLANT.airHandler(m, co);
  }
  // the live numbers a gear screen shows, in coarse steps so the model is only redrawn when a reading really moves
  function gearView(x) { const c = HSx.cat(x.model), kw = c.kw || 1, Sx = S().sites[x.site] || {};
    const load = x.kind === 'cool' ? (x.heat || 0) / kw : x.kind === 'gen' ? (x.state === 'run' ? (x.load || 0) / kw : 0) : x.kind === 'solar' ? (Sx.solar || 0) / Math.max(1, S().infra.filter(q => q.site === x.site && q.kind === 'solar' && !q.broken).reduce((a, q) => a + HSx.cat(q.model).kw, 0)) : 0;
    return { load: Math.round(Math.min(1.2, load) * 5) / 5, fuel: Math.round((x.fuel ?? 1) * 10) / 10 }; }
  const gearKey = x => { const v = gearView(x); return `${v.load}:${v.fuel}:${x.broken ? 1 : 0}:${x.filter < 0.3 ? 1 : 0}`; };
  // what a UPS front screen shows, in steps of 10% so the model is only redrawn when the reading really moves
  function upsView(x) { const kw = HSx.cat(x.model).kw || 1, load = Math.round(Math.min(1.5, (x.load || 0) / kw) * 10) / 10, batt = Math.round((x.charge ?? 1) * 10) / 10;
    return { state: x.broken ? 'fault' : x.tripped ? 'overload' : x.out ? 'empty' : x.drain ? 'batt' : 'ok', batt, load }; }
  const upsKey = x => { const v = upsView(x); return `ups:${x.model}:${v.state}:${v.batt}:${v.load}`; };
  const infraKey = x => x.kind === 'gen' ? `gen:${x.model}:${x.state}:${gearKey(x)}` : x.kind === 'ups' ? upsKey(x) : x.kind === 'battery' ? `batt:${Math.round((x.charge || 0) * 4)}` : x.kind === 'heat' ? `${x.kind}:${x.model}` : `${x.kind}:${x.model}:${gearKey(x)}`;
  const box3 = new THREE.Box3(), size3 = new THREE.Vector3();
  function buildInfra(x) {
    const st = S(); C.drop((world.infra[x.id] || {}).g);
    const g = new THREE.Group(), c = HSx.cat(x.model); g.position.copy(infraPos(x)); g.rotation.y = x.kind === 'cool' ? -Math.PI / 2 : Math.PI / 2;
    const bad = x.broken || x.tripped || x.out;
    const body = baked(infraKey(x), () => makeInfra(x)); g.add(body);
    box3.setFromObject(body); box3.getSize(size3); const hx = Math.max(0.3, size3.x / 2), hz = Math.max(0.3, size3.z / 2), hy = Math.max(0.6, size3.y);
    addHit(g, size3.x, hy, size3.z, 0, hy / 2, 0, { kind: x.kind, id: x.id });
    if (outdoor(x)) { const pad = C.box(size3.x + 0.5, 0.12, size3.z + 0.5, padMat, 0, 0.0, 0, g); pad.userData.skip = true; pad.receiveShadow = true; body.position.y = 0.06; }
    // status light and name
    const lamp = C.box(0.14, 0.05, 0.05, C.led(x.broken ? '#ff5767' : x.tripped || x.out ? '#ffb020' : x.kind === 'gen' ? (x.state === 'run' ? '#33ff77' : x.state === 'starting' ? '#ffb020' : '#3a3d42') : x.kind === 'cool' && (x.filter < 0.3 || !x.pipe) ? '#ffb020' : x.kind === 'ups' && x.wired === false ? '#ffb020' : (x.wear || 0) > 0.7 ? '#ffb020' : '#33ff77'), 0, hy + 0.06, 0, g); lamp.userData.skip = true; lamp.userData.glow = 2;
    if (x.kind === 'cool' && x.pipe) [-0.12, 0.12].forEach((dx, k) => { const p = cyl(0.035, 0.035, C.ROOM.h - hy, k ? C.M.pipeR : C.M.pipeB, dx, hy + (C.ROOM.h - hy) / 2, -hz + 0.15, g); p.userData.skip = true; });
    const short = { ups: 'UPS ' + (x.side || 'A') + ' ', gen: x.model === 'gen3' ? 'REACTOR ' : 'GEN ', cool: c.cls ? c.cls.toUpperCase() + ' ' : '', solar: 'SOLAR ', battery: 'BATTERY ', heat: x.model === 'ct1' ? 'TOWER ' : x.model === 'ch1' ? 'CHILLER ' : 'CONDENSER ' }[x.kind] + x.id;
    const lab = C.label(short, bad ? '#ff8a96' : '#c9d2dc', 260, 56, 26); lab.position.set(0, hy + 0.45, 0); lab.scale.set(0.8, 0.17, 1); g.add(lab);
    scene.add(g); const rot = []; g.traverse(o => { if (o.userData.isRotor) rot.push(o); });
    world.infra[x.id] = { g, sig: infraSig(x), rot, half: g.rotation.y ? [hz, hx] : [hx, hz] };
    if (C.gq() >= 1) C.shadowTag(g);
  }
  const padMat = new THREE.MeshStandardMaterial({ color: '#9a9c9b', roughness: 0.95 }), gravelMat = new THREE.MeshStandardMaterial({ color: '#6f6c66', roughness: 1 }), asphaltMat = new THREE.MeshStandardMaterial({ color: '#8c8d8b', roughness: 0.95 });
  const fenceMat = new THREE.MeshBasicMaterial({ color: '#aeb6bd', transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }), postMat = new THREE.MeshStandardMaterial({ color: '#8d949b', metalness: 0.7, roughness: 0.4 });
  const conduitMat = new THREE.MeshStandardMaterial({ color: '#d9822b', roughness: 0.6 }), greyPipe = new THREE.MeshStandardMaterial({ color: '#7b8087', metalness: 0.6, roughness: 0.4 });

  // ---------------------------------------------------------------- the yard
  let yardG = null, yardSig = '', yardLights = [];
  function yardSigOf() { const st = S(), Sx = st.sites[C.curSite()]; return C.curSite() + benchSig(st) + HSx.spareCount(st) + JSON.stringify(['A', 'B'].map(k => { const d = Sx.pw[k]; return [d.tx, d.ats, d.pos, d.run, d.trip, d.bk]; })) + Math.round((Sx.tank || 0) * 5) + (Sx.truck ? 'T' : '') + st.infra.filter(x => x.site === C.curSite() && outdoor(x)).map(x => x.id).join() + (Sx.gear.mgmtcore ? 'm' : '') + (st.orders || []).filter(o => o.site === C.curSite() && st.t >= o.readyAt).map(o => o.id).join() + st.shelves; }
  function line(pts, r, mat, parent) { for (let i = 1; i < pts.length; i++) { const a = new THREE.Vector3(...pts[i - 1]), b = new THREE.Vector3(...pts[i]), L = a.distanceTo(b); if (L < 0.001) continue; const m = new THREE.Mesh(G.cyl, mat); m.scale.set(r, L, r); m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); m.userData.skip = true; parent.add(m); const j = new THREE.Mesh(G.sph, mat); j.scale.setScalar(r); j.position.copy(b); j.userData.skip = true; parent.add(j); } }
  function buildYard() {
    const st = S(), site = C.curSite(), Sx = st.sites[site], z0 = YARD_Z0[site], z1 = 12, zc = (z0 + z1) / 2, zl = z1 - z0, xw = X0 - YARD_X0, xc = (X0 + YARD_X0) / 2;
    if (yardG) { C.drop(yardG); yardLights.forEach(l => scene.remove(l)); yardLights = []; }
    const g = yardG = new THREE.Group(); yardSig = yardSigOf();
    // ground: a wide gravel field with the concrete yard slab on it, fence all round
    const gr = C.plane(60, 60, gravelMat, xc - 12, -0.02, 0, g); gr.rotation.x = -Math.PI / 2; gr.userData.skip = true; gr.receiveShadow = true;
    const slab = C.box(xw, 0.06, zl, asphaltMat, xc, -0.025, zc, g); slab.userData.skip = true; slab.receiveShadow = true;
    const fence = (x1, za, x2, zb) => { const L = Math.hypot(x2 - x1, zb - za), m = C.plane(L, 2.2, fenceMat, (x1 + x2) / 2, 1.1, (za + zb) / 2, g); m.rotation.y = Math.atan2(-(zb - za), x2 - x1); m.userData.skip = true;
      const n = Math.max(1, Math.round(L / 2.4)); for (let i = 0; i <= n; i++) { const p = C.box(0.05, 2.3, 0.05, postMat, x1 + (x2 - x1) * i / n, 1.15, za + (zb - za) * i / n, g); p.userData.skip = true; }
      [0.08, 2.2].forEach(y => { const rail = C.box(L, 0.035, 0.035, postMat, (x1 + x2) / 2, y, (za + zb) / 2, g); rail.rotation.y = m.rotation.y; rail.userData.skip = true; }); };
    fence(YARD_X0, z0, X0, z0); fence(YARD_X0, z0, YARD_X0, z1); fence(YARD_X0, z1, X0, z1);
    // the door through the west wall, with its sign on both sides
    [[-1, 'YARD · POWER + COOLING'], [1, 'BACK INSIDE']].forEach(([s, txt]) => { const lb = C.label(txt, '#ffd36a', 420, 64, 28); lb.position.set(X0 - s * 0.35 * -1 * -1, DOOR.h + 0.35, (DOOR.z0 + DOOR.z1) / 2); lb.position.x = X0 + (s < 0 ? 0.4 : -0.4); lb.scale.set(1.5, 0.23, 1); g.add(lb); });
    [DOOR.z0, DOOR.z1].forEach(z => C.box(0.36, DOOR.h, 0.08, postMat, X0, DOOR.h / 2, z, g).userData.skip = true); C.box(0.36, 0.08, DOOR.z1 - DOOR.z0, postMat, X0, DOOR.h, (DOOR.z0 + DOOR.z1) / 2, g).userData.skip = true;
    // utility transformers on pads, switchgear line-ups with the transfer lever, runs between them
    ['A', 'B'].forEach(k => { const sd = Sx.pw[k], tp = TXPOS[k], sp = SWGPOS[k];
      const pad = C.box(2.6, 0.12, 2.4, padMat, tp.x, 0, tp.z, g); pad.userData.skip = true;
      if (sd.tx >= 0) { const t = baked('tx:' + k + Math.min(sd.tx, 3), () => { const q = YARD.transformer({ label: 'TX-' + k }); q.scale.setScalar(0.8 + sd.tx * 0.12); const w = new THREE.Group(); w.add(q); return w; }); t.position.set(tp.x, 0.06, tp.z); t.rotation.y = Math.PI / 2; g.add(t); addHit(g, 2.0, 2.0, 2.0, tp.x, 1.0, tp.z, { kind: 'tx', side: k }); }
      else { const lb = C.label('PAD ' + k + ' · NO TRANSFORMER', '#9aa5b1', 420, 64, 26); lb.position.set(tp.x, 0.9, tp.z); lb.scale.set(1.5, 0.23, 1); g.add(lb); addHit(g, 2.4, 0.5, 2.2, tp.x, 0.3, tp.z, { kind: 'tx', side: k }); }
      if (sd.tx >= 0 || k === 'A') { const sgk = baked(`swg:${k}:${sd.ats ? 1 : 0}:${sd.pos}:${sd.bk.util}:${sd.bk.gen}`, () => YARD.switchgear({ side: k, auto: sd.ats, onGen: sd.pos === 'gen', sections: [['UTILITY ' + k, HSx.BREAKERS[sd.bk.util] ? HSx.BREAKERS[sd.bk.util].a + ' A' : '800 A'], ['TRANSFER', sd.ats ? 'AUTO' : 'MANUAL'], ['GENERATOR', HSx.BREAKERS[sd.bk.gen] ? HSx.BREAKERS[sd.bk.gen].a + ' A' : '800 A']] })); sgk.position.set(sp.x, 0.02, sp.z); sgk.rotation.y = -Math.PI / 2; g.add(sgk);
        box3.setFromObject(sgk); box3.getSize(size3); addHit(g, size3.x, size3.y, size3.z, sp.x - 0.0, size3.y / 2, sp.z, { kind: 'swg', side: k });
        const trip = sd.trip.util || sd.trip.gen, lamp = C.box(0.1, 0.1, 0.1, C.led(trip ? '#ff3344' : sd.in ? '#33ff77' : '#ffb020'), sp.x, size3.y + 0.12, sp.z, g); lamp.userData.skip = true; lamp.userData.glow = 2;
        const lb = C.label(`SWITCHGEAR ${k} · ${sd.pos === 'gen' ? 'ON GENERATOR' : 'ON UTILITY'}${sd.ats ? ' · AUTO' : ''}`, trip ? '#ff8a96' : sd.pos === 'gen' ? '#ffcf73' : '#c9d2dc', 520, 64, 26); lb.position.set(sp.x - 0.3, size3.y + 0.5, sp.z); lb.scale.set(1.9, 0.23, 1); g.add(lb); }
      if (sd.tx >= 0 && sd.run.tx) line([[tp.x, 0.25, tp.z + 1.0], [tp.x, 0.25, sp.z - 1.4], [sp.x - 0.3, 0.25, sp.z - 1.4], [sp.x - 0.3, 0.25, sp.z - 0.9]], 0.06, greyPipe, g);
      if (sd.run.gen) st.infra.filter(x => x.site === site && x.kind === 'gen').forEach(x => { const p = infraPos(x), off = k === 'A' ? 0 : 0.18; line([[p.x + 1.0, 0.2 + off, p.z], [X0 - 3.6 - off, 0.2 + off, p.z], [X0 - 3.6 - off, 0.2 + off, sp.z], [sp.x - 0.5, 0.2 + off, sp.z]], 0.045, conduitMat, g); });
    });
    // fuel tank, fuel line and (when ordered) the tanker
    const tank = baked('tank:' + Math.round((Sx.tank || 0) * 5), () => YARD.fuelTank({ fuel: Sx.tank || 0 })); tank.position.copy(TANKPOS); tank.position.y = 0.06; g.add(tank); C.box(3.2, 0.12, 2.2, padMat, TANKPOS.x, 0, TANKPOS.z, g).userData.skip = true;
    box3.setFromObject(tank); box3.getSize(size3); addHit(g, size3.x, size3.y, size3.z, TANKPOS.x, size3.y / 2, TANKPOS.z, { kind: 'tank' });
    { const lb = C.label(`FUEL ${Math.round((Sx.tank || 0) * 100)}%${Sx.truck ? ' · TRUCK COMING' : ''}`, (Sx.tank || 0) < 0.2 ? '#ff8a96' : '#c9d2dc', 380, 64, 26); lb.position.set(TANKPOS.x, size3.y + 0.5, TANKPOS.z); lb.scale.set(1.3, 0.22, 1); g.add(lb); }
    if (Sx.truck) { const t = baked('van', () => SITE.van()); t.position.set(X0 - 6.5, 0, z0 + 1.6); t.rotation.y = Math.PI / 2; g.add(t); }
    // chilled-water headers from the heat rejection units to the building
    const heats = st.infra.filter(x => x.site === site && x.kind === 'heat'); if (heats.length) { const zs = heats.map(x => infraPos(x).z), zmin = Math.min(...zs); [0, 1].forEach(k => { const x = X0 - 8.6 + k * 0.22, y = 0.35 + k * 0.0; line([[x, y, zmin], [x, y, 9.7 - k * 0.22], [X0 + 0.1, y, 9.7 - k * 0.22]], 0.07, k ? C.M.pipeR : C.M.pipeB, g); heats.forEach(h => { const p = infraPos(h); line([[p.x + 0.9, y, p.z + (k ? 0.2 : -0.2)], [x, y, p.z + (k ? 0.2 : -0.2)]], 0.05, k ? C.M.pipeR : C.M.pipeB, g); }); }); }
    // management core at the NOC wall, the spares bench by the dock, delivered parts totes
    if (Sx.gear.mgmtcore) { const q = new THREE.Group(); q.position.copy(MGMTPOS); C.box(0.62, 1.1, 0.5, C.M.frame, 0, 0.55, 0, q).userData.skip = true; const sw2 = baked('sw:mgmt1', () => netSwitch('mgmt1', { cables: false, usedList: [], uplinks: [] })); sw2.position.set(0, 0.8, 0.26); q.add(sw2); const sw3 = baked('sw:mgmt1', () => netSwitch('mgmt1', { cables: false, usedList: [], uplinks: [] })); sw3.position.set(0, 0.7, 0.26); q.add(sw3);
      C.box(0.5, 0.03, 0.01, C.led('#9b5cf0'), 0, 1.0, 0.255, q).userData.skip = true; const lb = C.label('MANAGEMENT CORE', '#cdb6ff', 380, 64, 26); lb.position.set(0, 1.45, 0); lb.scale.set(1.0, 0.17, 1); q.add(lb); g.add(q); addHit(g, 0.62, 1.1, 0.5, MGMTPOS.x, 0.55, MGMTPOS.z, { kind: 'mgmtcore' }); }
    { const stock = benchStock(st), b = baked('bench:' + benchSig(st), () => SITE.partsBench({ shelves: st.shelves || 0, stock, tote: false })); b.position.copy(BENCHPOS); b.rotation.y = Math.PI; g.add(b); box3.setFromObject(b); box3.getSize(size3); box3.getCenter(ctr3);
      addHit(g, size3.x, Math.min(2.1, size3.y), size3.z, ctr3.x, Math.min(2.1, size3.y) / 2, ctr3.z, { kind: 'bench' }); benchBox = [ctr3.x, ctr3.z, size3.x / 2, size3.z / 2];
      const lb = C.label(`SPARES · ${HSx.spareCount(st)}/${(st.shelves || 0) * HSx.SHELF_PARTS}`, '#c9d2dc', 380, 64, 26); lb.position.set(ctr3.x, 2.45, BENCHPOS.z - 0.2); lb.scale.set(1.2, 0.2, 1); g.add(lb); }
    (st.orders || []).filter(o => o.site === site && st.t >= o.readyAt).forEach((o, i) => { const q = new THREE.Group(); q.position.set(TOTEPOS.x + (i % 3) * 0.7, 0, TOTEPOS.z - Math.floor(i / 3) * 0.6); rbox(0.55, 0.32, 0.38, 0.02, paint('#1c6fd0', { roughness: 0.5 }), 0, 0.16, 0, q); rbox(0.57, 0.04, 0.4, 0.01, paint('#f2c230', { roughness: 0.5 }), 0, 0.33, 0, q); q.traverse(m => { m.userData.skip = true; });
      const lb = C.label(`${o.n} x ${HSx.PARTS[o.slot][o.tier].n}`.toUpperCase().slice(0, 26), '#ffd36a', 380, 64, 26); lb.position.set(0, 0.62, 0); lb.scale.set(0.9, 0.15, 1); q.add(lb); g.add(q); addHit(g, 0.57, 0.36, 0.4, q.position.x, 0.18, q.position.z, { kind: 'tote', id: o.id }); });
    // yard lights on poles
    [[X0 - 4, zc + 3], [X0 - 10, zc - 1]].forEach(([x, z]) => { C.box(0.08, 4.2, 0.08, postMat, x, 2.1, z, g).userData.skip = true; C.box(0.5, 0.06, 0.2, C.led('#fff3d6'), x, 4.2, z, g).userData.skip = true; const l = new THREE.PointLight('#fff1d0', 26, 20, 1.6); l.position.set(x, 4.0, z); scene.add(l); yardLights.push(l); });
    scene.add(g); if (C.gq() >= 1) C.shadowTag(g);
  }
  let benchBox = [BENCHPOS.x, BENCHPOS.z, 1.6, 0.5]; const ctr3 = new THREE.Vector3();
  // what is on the shelves right now: one bin per part in stock, biggest stock first
  function benchStock(st) { return Object.keys(st.spares || {}).filter(k => st.spares[k] > 0).map(k => { const [sl, t] = k.split(':'), P = (HSx.PARTS[sl] || [])[+t]; return P ? [sl, P.n.replace(' network card', ' card').replace('Counter-rotating', 'Twin'), st.spares[k]] : null; }).filter(Boolean).sort((a, b) => b[2] - a[2] || (a[1] < b[1] ? -1 : 1)); }
  const benchSig = st => (st.shelves || 0) + '|' + benchStock(st).map(x => x[1] + Math.min(4, x[2])).join();
  function syncYard() { if (!yardG || yardSig !== yardSigOf()) buildYard(); }
  /** Things you cannot walk through, beyond the racks: [x, z, halfX, halfZ]. */
  function solids() {
    const st = S(), site = C.curSite(), Sx = st.sites[site], out = [];
    st.infra.filter(x => x.site === site).forEach(x => { const p = infraPos(x), w = world.infra[x.id], h = (w && w.half) || [0.6, 1.2]; out.push([p.x, p.z, h[0], h[1]]); });
    ['A', 'B'].forEach(k => { if (Sx.pw[k].tx >= 0) out.push([TXPOS[k].x, TXPOS[k].z, 1.0, 1.0]); if (Sx.pw[k].tx >= 0 || k === 'A') out.push([SWGPOS[k].x, SWGPOS[k].z, 0.5, 1.2]); });
    out.push([TANKPOS.x, TANKPOS.z, 1.4, 0.9], benchBox); if (Sx.gear.mgmtcore) out.push([MGMTPOS.x, MGMTPOS.z, 0.32, 0.26]);
    return out;
  }
  /** Keeps a position inside the building or the fenced yard, with the doorway between them. */
  function bounds(p) {
    const R = C.ROOM, z0 = YARD_Z0[C.curSite()];
    if (p.x > X0 + 0.5) { p.x = Math.min(R.x - 0.5, p.x); p.z = Math.max(-R.z + 0.7, Math.min(R.z - 0.5, p.z)); }
    else if (p.x < X0 - 0.5) { p.x = Math.max(YARD_X0 + 0.5, p.x); p.z = Math.max(z0 + 0.5, Math.min(11.5, p.z)); }
    else if (p.z > DOOR.z0 + 0.3 && p.z < DOOR.z1 - 0.3) { p.z = Math.max(DOOR.z0 + 0.32, Math.min(DOOR.z1 - 0.32, p.z)); }
    else p.x = p.x >= X0 ? X0 + 0.5 : X0 - 0.5;
  }
  /** The west wall with a doorway cut into it. */
  function buildWestWall(wallMat) { const R = C.ROOM; [[-R.z, DOOR.z0], [DOOR.z1, R.z]].forEach(([a, b]) => C.box(0.3, R.h, b - a, wallMat, X0, R.h / 2, (a + b) / 2)); C.box(0.3, R.h - DOOR.h, DOOR.z1 - DOOR.z0, wallMat, X0, DOOR.h + (R.h - DOOR.h) / 2, (DOOR.z0 + DOOR.z1) / 2); }

  // ---------------------------------------------------------------- busways, tap boxes and feeders
  let busG = null;
  const busMat = { A: paint('#c62828', { roughness: 0.5 }), B: paint('#1e63d0', { roughness: 0.5 }) }, busBody = new THREE.MeshStandardMaterial({ color: '#c9ced3', metalness: 0.7, roughness: 0.35 });
  const backOf = zid => -HSx.ROW_FACE[C.zoneOf(zid).row];
  const busZ = (zid, k) => C.zZ(zid) + backOf(zid) * (0.34 + (k === 'B' ? 0.17 : 0)), BUS_Y = 2.36;
  function buildBus() {
    const st = S(), site = C.curSite(); if (busG) C.drop(busG); const g = busG = new THREE.Group();
    Object.keys(st.bus || {}).forEach(key => { const [zid, k] = key.split(':'), z = C.zoneOf(zid); if (!z || z.site !== site) return; const sp = C.rowSpan(zid, 0, z.max), bz = busZ(zid, k), u = HSx.infra(st, st.bus[key].ups);
      const bar = C.box(sp.len + 0.4, 0.085, 0.13, busBody, sp.x, BUS_Y, bz, g); bar.userData.skip = true; C.box(sp.len + 0.4, 0.02, 0.134, busMat[k], sp.x, BUS_Y + 0.02, bz, g).userData.skip = true;
      for (let x = sp.x - sp.len / 2; x <= sp.x + sp.len / 2 + 0.01; x += 1.8) C.box(0.012, C.ROOM.h - BUS_Y, 0.012, postMat, x, BUS_Y + (C.ROOM.h - BUS_Y) / 2, bz, g).userData.skip = true;
      addHit(g, sp.len + 0.4, 0.12, 0.16, sp.x, BUS_Y, bz, { kind: 'bus', zone: zid, side: k });
      const lb = C.label(`BUSWAY ${k} · ${zid}${u ? ' · ' + u.id : ''}`, k === 'A' ? '#ff9a9a' : '#9cc4ff', 380, 64, 26); lb.position.set(sp.x - sp.len / 2 - 0.1, BUS_Y + 0.22, bz); lb.scale.set(0.9, 0.15, 1); g.add(lb);
      if (u) { const p = infraPos(u); line([[sp.x - sp.len / 2 - 0.2, BUS_Y, bz], [p.x + 0.9, BUS_Y, bz], [p.x + 0.9, BUS_Y, p.z], [p.x + 0.5, BUS_Y, p.z], [p.x + 0.5, 1.9, p.z]], 0.03, busBody, g); }
    });
    st.racks.filter(r => r.site === site).forEach(r => ['A', 'B'].forEach((k, i) => { if (!r.feeds[i]) return; const bz = busZ(r.zone, k), x = C.slotX(r.slot, r.zone) + (i ? 0.1 : -0.1) * r.face * -1, t = (r.taps || {})[k], live = HSx.feedLive(st, r, i);
      const tb = C.box(0.16, 0.2, 0.12, busBody, x, BUS_Y - 0.13, bz, g); tb.userData.skip = true; C.box(0.16, 0.03, 0.124, busMat[k], x, BUS_Y - 0.05, bz, g).userData.skip = true;
      const l = C.box(0.03, 0.03, 0.01, C.led(t && t.trip ? '#ff3344' : live ? '#33ff77' : '#ffb020'), x, BUS_Y - 0.16, bz - backOf(r.zone) * 0.065, g); l.userData.skip = true; l.userData.glow = 1;
      addHit(g, 0.18, 0.22, 0.14, x, BUS_Y - 0.13, bz, { kind: 'tap', rack: r.id, side: k });
      const rz = C.zZ(r.zone) + backOf(r.zone) * (D / 2 - 0.105), rx = C.slotX(r.slot, r.zone) + (i ? 1 : -1) * r.face * (W / 2 - 0.08);
      const m = new THREE.Mesh(tubeGeo([[x, BUS_Y - 0.23, bz], [x, BUS_Y - 0.3, bz], [rx, H + 0.16, rz], [rx, H - 0.02, rz]], 0.012, 12), paint(k === 'A' ? '#17191c' : '#1f3f8f', { roughness: 0.6 })); m.userData.skip = true; g.add(m); }));
    // merge the plain parts so a long row of tap boxes costs a few draws, not hundreds
    const tmp = new THREE.Group(); g.children.slice().forEach(c => { if (c.isMesh && !c.userData.hit && !c.userData.glow) tmp.add(c); });
    if (tmp.children.length) { const src = tmp.children.map(c => c.geometry), bk = bake(tmp, { shadow: false }); bk.children.forEach(m => { m.userData.baked = false; }); src.forEach(x => { if (x !== unitBox && !Object.values(G).includes(x)) x.dispose(); }); g.add(bk); }
    scene.add(g);
  }
  function tickRotors(dt) { const st = S(); st.infra.forEach(x => { const w = world.infra[x.id]; if (!w || !w.rot || !w.rot.length) return; const sp = x.broken ? 0 : x.kind === 'gen' ? (x.state === 'run' ? 14 : 0) : x.kind === 'cool' ? 3 + 9 * Math.min(1, (x.heat || 0) / Math.max(1, x.cap || 1)) : x.kind === 'heat' ? 3 + 8 * Math.min(1, (st.sites[x.site].heatLoad || 0) / Math.max(1, st.sites[x.site].heatCap || 1)) : 4; w.rot.forEach(r => { r.rotation.z += dt * sp; }); }); }

  return { rackSig, buildRack, tickLod, portAtPoint, highlight, markHook, endPos, WR, addHit, PULL, tickPull, infraPos, infraSig, buildInfra, syncYard, buildYard, solids, bounds, buildWestWall, buildBus, tickRotors, busZ, BUS_Y, backOf, DOOR, X0, TXPOS, SWGPOS, TANKPOS, MGMTPOS, BENCHPOS };
}
