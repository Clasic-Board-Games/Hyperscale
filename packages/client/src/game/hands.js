// Cabling by hand: pick a cable up at a port, clip it into hooks, plug the other end in, unplug one end and leave it
// hanging, or take the whole cable out. game.js feeds in what the crosshair is on; the career changes only through HSx actions.
export const CABLE_TYPES = ['cat6', 'dac', 'mmf', 'smf'];

export function installHands(C) {
  const { HSx, V4, toast, K, red, amb, money, swName } = C;
  const SHORT = { cat6: 'Cat6 copper, 10G', dac: 'DAC twinax, 25G', mmf: 'multimode fiber, 100G', smf: 'single-mode fiber, 800G' };
  let pref = null, hold = { key: '', t: 0, gap: 0, done: false };   // pref: cable type picked with R, null = the best fit
  const parse = k => { const i = k.indexOf(':'), j = k.lastIndexOf(':'); return { t: k.slice(0, i), id: k.slice(i + 1, j), n: +k.slice(j + 1) }; };
  const holdX = what => (C.touch ? '' : ` · hold ${K('X')} ${what}`);   // a phone shows a button for this instead
  const cm = () => (C.mode && C.mode.type === 'wire' ? C.mode : null);
  const pairs = () => HSx.cat('panel1').pairs;

  /** The port under the crosshair as an end key, or null. */
  function lookKey(h) {
    if (!h) return null; if (h.kind === 'jack') return `j:${h.id}:${h.jack}`; const p = C.lookSw;
    if (h.kind === 'sw') return p && h.sw !== 'M' ? `${p.up ? 'u' : 's'}:${h.sw}:${p.i}` : null;
    if (h.kind === 'panel') return p ? `n:${h.id}:${p.i}` : null;
    if (h.kind === 'coreface') return C.lookPort >= 0 ? `c:${h.id}:${C.lookPort}` : null; return null;
  }
  function portName(r, k) {
    if (!k) return 'loose end'; const e = parse(k);
    if (e.t === 'j') { const i = r ? r.bays.findIndex(d => d && d.id === e.id) : -1; return i < 0 ? 'server jack' : `${HSx.cat(r.bays[i].model).name} U${i + 1} jack ${e.n + 1}`; }
    if (e.t === 's') return `${swName(e.id, r)} port ${e.n + 1}`; if (e.t === 'u') return `${swName(e.id, r)} uplink U${e.n + 1}`;
    if (e.t === 'n') return `patch panel port ${e.n % pairs() + 1}${e.n < pairs() ? 'a' : 'b'}`; return `${e.id.endsWith('A') ? 'Core A' : 'Core B'} port ${e.n + 1}`;
  }
  /** Finds the wire in a port. A core port can belong to any rack at this site. */
  function wireOn(k, rid) {
    const own = rid && HSx.rack(C.st, rid); if (own) { const w = HSx.wireAt(own, k); return w ? { r: own, w } : null; }
    for (const r of C.st.racks) { const w = HSx.wireAt(r, k); if (w) return { r, w }; } return null;
  }
  function bestType(r, k) {
    const e = parse(k), m = HSx.modAt(C.st, r, k); if (m) return m === 'q400' ? 'smf' : 'mmf';
    if (e.t === 'j') { const d = HSx.device(C.st, e.id), top = Math.max(1, ...HSx.allSw(r).map(s => HSx.cat(s.model).gbps)); return HSx.bestCable(Math.min(HSx.nicGbps(d), top)); }
    if (e.t === 'u') return HSx.cat(HSx.sw(r, e.id).model).gbps > 10 ? 'mmf' : 'cat6'; return 'cat6';
  }
  const typeFor = (r, k) => pref || bestType(r, k);
  const modName = kind => HSx.OPTICS[kind].name;
  const modPay = kind => (C.st.optics[kind] > 0 ? 'from stock' : C.st.pro ? 'none in stock, buy them in the Shop' : money(HSx.OPTICS[kind].price));
  const why = (c, reason, k) => reason === 'in use' ? 'That port is in use' : reason === 'no port' ? `This cable belongs to rack ${HSx.rack(C.st, c.rack).label}` : reason === 'wrong port' ? wrong(c.from, k) : '';
  function wrong(a, b) { const s = { j: 'a server', s: 'a switch port', u: 'an uplink port', c: 'a core switch', n: 'a patch panel' };
    return `${s[a[0]][0].toUpperCase() + s[a[0]].slice(1)} does not cable straight to ${s[b[0]]}`; }

  function start(rackId, k, ctype) { C.setMode({ type: 'wire', rack: rackId, from: k, ctype, hooks: [], wid: null }); }
  /** From a rack-screen button: the module for the near end is clicked in on the way. */
  function startFromPanel(rackId, k, ctype) {
    const r = HSx.rack(C.st, rackId); ctype = ctype || typeFor(r, k);
    if (HSx.canPlug(C.st, r, k, null, ctype) === 'module' && !click(r, k, ctype)) return false; start(rackId, k, ctype); return true;
  }
  function click(r, k, ctype) { const m = HSx.needMod(k, ctype);
    if (HSx.fitModule(C.st, r.id, k, m)) { C.play('ui'); toast(`${modName(m)} module clicked into ${portName(r, k)}`, 'good'); C.sync(); return true; }
    toast(C.st.pro ? `No ${modName(m)} in stock. Buy some in the Shop.` : `Not enough money for a ${modName(m)} module`, 'bad'); return false; }
  /** Pull one end out of its port and keep it in your hand. */
  function grab(r, w, end) {
    const lone = !w[end === 'a' ? 'b' : 'a']; if (lone) { HSx.removeWire(C.st, r.id, w.i); toast('Cable back on the reel'); C.sync(); return; }
    if (w[end] && !HSx.unplugEnd(C.st, r.id, w.i, end)) return; const now = HSx.rack(C.st, r.id).wires.find(x => x.i === w.i); if (!now) return;
    const hooks = (now.h || []).slice(); if (now.b) hooks.reverse(); C.play('ui');
    C.setMode({ type: 'wire', rack: r.id, from: now.a || now.b, ctype: now.c, hooks, wid: now.i, flip: !now.a });
  }
  function plug(c, k) {
    const st = C.st, hooks = c.flip ? c.hooks.slice().reverse() : c.hooks.slice();
    const ok = c.wid ? HSx.replugWire(st, c.rack, c.wid, k, hooks) : HSx.plugWire(st, c.rack, c.from, k, c.ctype, hooks);
    if (ok) { C.play('ui'); toast(`Plugged into ${portName(HSx.rack(st, c.rack), k)}`, 'good'); C.setMode(null); C.replan(); } else toast('Could not plug in there. Is there enough money?', 'bad'); return !!ok;
  }
  /** Clip into a hook, or unclip the last one. */
  function hook(c, h) {
    const holder = h.hook[0] === 'T'; if (!holder && h.rack !== c.rack) { toast('Use the hooks on this cable\'s own rack', 'warn'); return; }
    if (holder && !['u', 'c', 'n'].includes(c.from[0])) { toast('Ceiling holders are for uplinks to a core switch', 'warn'); return; }
    if (c.hooks[c.hooks.length - 1] === h.hook) c.hooks = c.hooks.slice(0, -1); else if (c.hooks.includes(h.hook)) { toast('It already runs through that hook', 'warn'); return; } else if (c.hooks.length >= 24) return; else c.hooks = c.hooks.concat(h.hook);
    C.play('ui'); C.setMode(c);
  }
  /** E while holding a cable. */
  function useHeld(h) {
    const c = cm(), st = C.st, r = HSx.rack(st, c.rack); if (!r) { C.setMode(null); return; } if (h.kind === 'hook') { hook(c, h); return; }
    const k = lookKey(h); if (!k) { toast('Aim at a port or a hook', 'warn'); return; } if (k === c.from) { letGo(); return; }
    const no = HSx.canPlug(st, r, k, c.from, c.ctype); if (no === 'module') { click(r, k, c.ctype); return; } if (no) { toast(why(c, no, k), 'warn'); return; } plug(c, k);
  }
  /** Esc: a cable that is plugged in at one end stays there and hangs. A fresh one goes back on the reel. */
  function letGo() { const c = cm(); if (!c) return; toast(c.wid ? 'Left hanging. Aim at the loose plug to pick it up again.' : 'Cable put back'); C.setMode(null); }
  /** X while holding: step back one hook. */
  function back() { const c = cm(); if (!c) return false; if (!c.hooks.length) { letGo(); return true; } c.hooks = c.hooks.slice(0, -1); C.play('ui'); C.setMode(c); return true; }
  /** T while holding: run it along the hooks to the port you aim at, or to the next free one that fits. */
  function auto(h) {
    const c = cm(), st = C.st; if (!c) return false; const r = HSx.rack(st, c.rack); let k = lookKey(h);
    if (!k || k === c.from || !['', 'module'].includes(HSx.canPlug(st, r, k, c.from, c.ctype))) k = nextPort(r, c); if (!k) { toast('No free port that fits. Aim at one and press T.', 'warn'); return true; }
    if (HSx.canPlug(st, r, k, c.from, c.ctype) === 'module' && !click(r, k, c.ctype)) return true;
    c.hooks = V4.WR.autoHooks(r, c.from, k, c.hooks); if (!plug(c, k)) C.setMode(c); return true;
  }
  function nextPort(r, c) {
    const st = C.st, e = parse(c.from), free = (t, id, n) => { for (let i = 0; i < n; i++) if (!HSx.wireAt(r, `${t}:${id}:${i}`)) return `${t}:${id}:${i}`; return null; };
    const jack = () => { for (const d of r.bays) if (d) { const k = free('j', d.id, HSx.jackCount(d.model)); if (k) return k; } return null; };
    const ports = side => { for (const s of [side, side === 'A' ? 'B' : 'A']) for (const [k, T] of HSx.sideSw(r, s)) { const q = free('s', k, T.ports.length); if (q) return q; } return null; };
    if (e.t === 'j') return ports(e.n % 2 ? 'B' : 'A'); if (e.t === 's') return jack();
    if (e.t === 'c') { for (const s of ['A', 'B']) for (const [k, T] of HSx.sideSw(r, s)) { const q = free('u', k, T.up.length); if (q) return q; } return null; }
    if (e.t === 'u') { const id = `${r.site}:core${HSx.swSide(r, e.id)}`, n = HSx.nextCorePort(st, id); return n < 0 ? null : `c:${id}:${n}`; }
    const p = pairs(), w = HSx.wireAt(r, `n:${e.id}:${e.n < p ? e.n + p : e.n - p}`), far = w && (w.a && w.a.startsWith(`n:${e.id}:`) ? w.b : w.a);   // a panel: carry on from what is on its other row
    return far && far[0] === 'u' ? nextPort(r, { from: far }) : far && far[0] === 's' ? jack() : ports('A');
  }
  /** R: change the cable type. */
  function cycle(h) {
    const c = cm(), st = C.st; if (c && c.wid) { toast('This cable is already cut. Take it out to use another type.', 'warn'); return true; }
    const k = c ? c.from : lookKey(h), rid = c ? c.rack : h && h.rack; if (!k || !rid || k[0] === 'c' || wireOn(k, rid)) return false; const r = HSx.rack(st, rid);
    let i = CABLE_TYPES.indexOf(c ? c.ctype : typeFor(r, k)); for (let n = 0; n < 4; n++) { i = (i + 1) % 4; if (!c || HSx.canPlug(st, r, k, null, CABLE_TYPES[i]) === '') break; }
    pref = CABLE_TYPES[i]; if (c) { c.ctype = pref; C.setMode(c); } C.play('ui'); return true;
  }
  /** E with empty hands on a port or a loose plug. Returns false when it is not ours. */
  function use(h) {
    if (h.kind === 'loose') { const r = HSx.rack(C.st, h.rack), w = r && r.wires.find(x => x.i === h.wire); if (w) grab(r, w, w.a ? 'b' : 'a'); return true; }
    const k = lookKey(h); if (!k) return false; const on = wireOn(k, h.rack); if (on) { grab(on.r, on.w, on.w.a === k ? 'a' : 'b'); return true; }
    if (k[0] === 'c') return false; const r = HSx.rack(C.st, h.rack), t = typeFor(r, k); if (k[0] === 'j' && !HSx.allSw(r).length && !HSx.panels(r).length) { toast('Mount a switch in this rack first', 'warn'); return true; }
    if (HSx.canPlug(C.st, r, k, null, t) === 'module') { click(r, k, t); return true; } start(r.id, k, t); return true;
  }
  /** What holding X would take out here: a whole cable, or a module from an empty port. */
  function target(h) {
    if (!h || cm()) return null; if (h.kind === 'loose') return { key: h.wire, r: h.rack, wid: h.wire }; const k = lookKey(h); if (!k) return null; const on = wireOn(k, h.rack);
    if (on) return { key: on.w.i, r: on.r.id, wid: on.w.i }; const r = h.rack && HSx.rack(C.st, h.rack); return r && HSx.modAt(C.st, r, k) ? { key: k, r: r.id, mod: k } : null;
  }
  function remove(t) { const paid = t.wid && (HSx.rack(C.st, t.r).wires.find(w => w.i === t.wid) || {}).p; if (t.wid ? HSx.removeWire(C.st, t.r, t.wid) : HSx.pullModule(C.st, t.r, t.mod)) { C.play('ui'); toast(t.wid ? `Whole cable taken out${paid ? `, ${money(paid)} back` : ''}` : 'Module taken out, back in your stock'); C.sync(); C.replan(); } }
  /** Call every frame with whether X is down. */
  function tick(dt, down, h) {
    if (!down) { hold = { key: '', t: 0, gap: 0, done: false }; return; } if (hold.done) return; const t = target(h); if (!t) { if ((hold.gap += dt) > 0.15) hold.t = 0; return; }   // a rack redraw can drop the target for a frame
    if (hold.key !== t.key) hold = { key: t.key, t: 0, gap: 0, done: false }; hold.gap = 0; hold.t += dt; if (hold.t >= 0.6) { hold.done = true; hold.t = 0; remove(t); }
  }
  const bar = () => (hold.t > 0 ? `<span style="display:block;height:4px;margin-top:5px;border-radius:2px;background:#ffffff22"><i style="display:block;height:4px;border-radius:2px;background:#ffb020;width:${Math.min(100, hold.t / 0.6 * 100)}%"></i></span>` : '');

  /** The line under the crosshair while a cable is in your hand. */
  function heldText(h) {
    const c = cm(), st = C.st, r = HSx.rack(st, c.rack); if (!r) return ''; const tail = C.touch ? '' : ` · ${K('T')} auto-route · ${K('X')} ${c.hooks.length ? 'back one hook' : 'let go'}`;
    if (h.kind === 'hook') { const last = c.hooks[c.hooks.length - 1] === h.hook; return `${K('E')} ${last ? 'Unclip from this hook' : `Clip into the ${h.hook[0] === 'T' ? 'ceiling holder' : 'hook'}`}${tail}`; }
    const k = lookKey(h); if (!k) return `Aim at a hook or a port${tail}`; if (k === c.from) return `${K('E')} ${c.wid ? 'Let go, leave it hanging' : 'Put the cable back'}`;
    const no = HSx.canPlug(st, r, k, c.from, c.ctype), nm = C.esc(portName(r, k)); if (no === 'module') { const m = HSx.needMod(k, c.ctype); return `<b>${nm}</b> · fiber needs a module here<br>${K('E')} Click in ${modName(m)} (${modPay(m)})${tail}`; }
    return no ? amb(why(c, no, k)) + tail : `${K('E')} Plug into <b>${nm}</b>${tail}`;
  }
  /** The line under the crosshair on a port with empty hands, or null when this is not a cable port. */
  function text(h) {
    const st = C.st; if (h.kind === 'loose') { const r = HSx.rack(st, h.rack), w = r && r.wires.find(x => x.i === h.wire); return w ? `<b>Loose cable end</b> · ${SHORT[w.c]} · other end in ${C.esc(portName(r, w.a || w.b))}<br>${K('E')} Pick it up${holdX('Take the whole cable out')}${bar()}` : ''; }
    const k = lookKey(h); if (!k) return null; const on = wireOn(k, h.rack), r = on ? on.r : HSx.rack(st, h.rack); if (!r) return null; const nm = C.esc(portName(r, k));
    if (on) { const w = on.w, far = w.a === k ? w.b : w.a; let run = ''; if (k[0] === 'j') { const e = parse(k), d = HSx.device(st, e.id), L = d.links[e.n]; run = L ? ` · runs at ${HSx.linkGbps(r, d, L)}G` : far ? ' · ' + amb('does not reach a switch yet') : ''; }
      return `<b>${nm}</b> · ${SHORT[w.c]} to ${far ? C.esc(portName(r, far)) : amb('nothing, the other end hangs loose')}${run}<br>${K('E')} Unplug this end${holdX('Take the whole cable out')}${bar()}`; }
    if (k[0] === 'c') return null; const t = typeFor(r, k), no = HSx.canPlug(st, r, k, null, t), mod = HSx.modAt(st, r, k), g = k[0] === 'j' ? ` · ${HSx.nicGbps(HSx.device(st, parse(k).id))}G network card` : '';
    const first = no === 'module' ? `${K('E')} Click in ${modName(HSx.needMod(k, t))} for ${SHORT[t]} (${modPay(HSx.needMod(k, t))})` : `${K('E')} Pick up ${SHORT[t]} (${money(HSx.WIRE_PRICE(k, t))})`;
    return `<b>${nm}</b>${g} · ${mod ? modName(mod) + ' module in, no cable' : 'empty'}<br>${first}${C.touch ? '' : ` · ${K('R')} other cable`}${mod ? holdX('Take the module out') : ''}${bar()}`;
  }
  function modeText() { const c = cm(), r = HSx.rack(C.st, c.rack); if (!r) return ''; const n = c.hooks.length;
    return `Holding ${SHORT[c.ctype]} from ${portName(r, c.from)}${n ? ` · through ${n} hook${n > 1 ? 's' : ''}` : ''}. ${C.touch ? 'Tap USE on hooks and ports, or AUTO ROUTE.' : `Clip it into hooks with E, plug it in with E, or press T to route it for you.${c.wid ? '' : ' R changes the cable.'}`}`; }
  return { lookKey, use, useHeld, letGo, back, auto, cycle, tick, target, remove, text, heldText, modeText, startFromPanel, portName, wireOn };
}
