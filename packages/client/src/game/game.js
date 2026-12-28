// Hyperscale: the first-person 3D game. Started from the playable mockup; the career now lives on the
// game server (src/net.ts). Every HSx.<action>(st, ...) call made on the live career is applied here at
// once for instant feedback and sent to the server, which runs it for real and sends back the truth.
import * as THREE from 'three';
import { HS as HSraw } from '@hyperscale/rules';
import './brand.js';
import { logo } from './brands.js';
import { installV4, swAt, swList } from './v4.js';
import { installHands, CABLE_TYPES } from './hands.js';
import { installOffice } from './office.js';
import { installCables } from './cables.js';
import { makeSfx } from './sound.js';
const SFX = makeSfx();
// which sound a player action makes when it works
const OP_SOUND = [[/^(patch|plugWire|replugWire|fitModule|cable$|tapRack|mgmtUplink|addLink|buyRun|buyPipe)/, 'plug'], [/^(unpatch|unplug|removeWire|pullModule|untapRack|dropLink)/, 'unplug'], [/^(buyRack|installServer|placeKit|moveToRack|moveDevice|applyTemplate|mountFirewall|buyRackUps|buyPanel|buyInfra)/, 'thud'], [/^(sign|sellDevice|sellSpare|bidRfp)/, 'cash'], [/^(repair|replace|fitPart|rebootCore|swapFilter|swapBattery|serviceGear)/, 'fix'], [/^(buy|order|install|hire|upgrade|addPsu|copySetup)/, 'buy'], [/^doneTask/, 'task']];
const opSound = k => { const m = OP_SOUND.find(([re]) => re.test(k)); return m && m[1]; };

export function boot(NET) {
const $ = id => document.getElementById(id);
const B = window.HSBrand;
let approvalCtx = null;
const HSx = new Proxy(HSraw, { get(t, k) {
  const v = t[k];
  if (typeof v !== 'function' || !NET.actions.has(k)) return v;
  return function (s, ...args) {
    if (s !== st || !NET.live()) return v.call(t, s, ...args);   // the lobby backdrop and scratch copies stay local
    const snd = opSound(k);
    const ap = approvalCtx;
    if (ap && NET.needsFinance(ap.price)) { NET.act(k, args, ap); toast(`Asked Finance to approve ${ap.what} (${money(ap.price)})`, 'warn'); return 'pending'; }
    const r = v.call(t, s, ...args); NET.act(k, args, ap); if (snd && r && r !== 'pending') SFX.play(snd); return r;
  };
} });
// ---------- customer brands: one colour and one logo each ----------
const brandOf = cu => { const key = HSx.BRAND_COLORS[cu.brand] ? cu.brand : HSx.nextBrand(st, cu.name); return { key, hex: HSx.BRAND_COLORS[key][1], name: cu.name }; };   // an offer shows the colour it would get
const logoTexs = {};
const custById = id => st.customers.find(c => c.id === id);
const cuLogo = (cu, size = 34) => `<span style="flex:none;display:inline-block;line-height:0;vertical-align:middle">${logo(cu.name, brandOf(cu).key, size)}</span>`;
/** The logo as a picture for canvases and the 3D view. It loads a moment later, then calls cb. */
function logoImg(name, key, cb) { const k = name + '|' + key; let e = logoTexs[k]; if (!e) { e = logoTexs[k] = { im: new Image(), on: [], ready: false }; e.im.onload = () => { e.ready = true; e.on.splice(0).forEach(f => f()); }; e.im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(logo(name, key, 128)); }
  if (cb && !e.ready && !e.on.includes(cb)) e.on.push(cb); return e; }
const money = n => (n < 0 ? '-$' : '$') + Math.abs(Math.round(n)).toLocaleString();
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const touch = matchMedia('(pointer: coarse)').matches;
const reduce = matchMedia('(prefers-reduced-motion: reduce)');

// ---------- crew: real players from the server (roles are just labels) ----------
const ROLES = ['Builder', 'Network', 'Ops', 'Finance'];
const me = { get id() { return NET.me.id; }, get name() { return NET.me.name; }, get role() { return (NET.mySeat() || {}).role || 'Builder'; }, get color() { return (NET.mySeat() || {}).color || '#2ee6ff'; } };
$('lobbyLogo').innerHTML = B.lockup(460, 'lb');
$('topLogo').innerHTML = B.lockup(150, 'tp', false);

// ---------- three.js scene ----------
const canvas = $('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!window.__shots });
renderer.setPixelRatio(Math.min(devicePixelRatio, touch ? 1.5 : 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
const scene = new THREE.Scene();
scene.background = new THREE.Color('#15181d');
scene.fog = new THREE.Fog('#15181d', 22, 48);
const camera = new THREE.PerspectiveCamera(70, 1, 0.03, 80);
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

scene.add(new THREE.HemisphereLight('#f2f6ff', '#3a3f48', 1.35));
const sun = new THREE.DirectionalLight('#ffffff', 0.55); sun.position.set(3, 10, 5); scene.add(sun);
const roomLights = [];
[[-9, -7], [0, -7], [9, -7], [-9, 0], [0, 0], [9, 0], [-9, 6], [0, 6], [9, 6]].forEach(([x, z]) => { const p = new THREE.PointLight('#fff6ea', 22, 16, 1.5); p.position.set(x, 3.8, z); scene.add(p); roomLights.push(p); });

const ROOM = { x: 15, z: 12, h: 4.2 };
function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return { tex: t, ctx: g, c }; }
function box(w, h, d, mat, x, y, z, parent) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); (parent || scene).add(m); return m; }
function plane(w, h, mat, x, y, z, parent) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); (parent || scene).add(m); return m; }
function roundRect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
const noise = (g, w, h, a, n) => { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? '0,0,0' : '255,255,255'},${Math.random() * a})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); } };

// floors: raised tiles (hall), sealed concrete (garage, warehouse)
const tileTex = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#c9ced4'; g.fillRect(0, 0, w, h); noise(g, w, h, .05, 1500); g.strokeStyle = '#8f969e'; g.lineWidth = 3; g.strokeRect(1.5, 1.5, w - 3, h - 3); g.strokeStyle = '#e8ebee'; g.lineWidth = 1; g.strokeRect(5, 5, w - 10, h - 10); }).tex;
const perfTex = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#b9c0c8'; g.fillRect(0, 0, w, h); g.fillStyle = '#4f5a66'; for (let x = 16; x < w - 8; x += 12) for (let y = 16; y < h - 8; y += 12) { g.beginPath(); g.arc(x, y, 3.2, 0, 7); g.fill(); } g.strokeStyle = '#8f969e'; g.lineWidth = 3; g.strokeRect(1.5, 1.5, w - 3, h - 3); }).tex;
const concTex = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#8d8f91'; g.fillRect(0, 0, w, h); noise(g, w, h, .08, 9000); g.strokeStyle = '#6f7275'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 256); g.lineTo(w, 256); g.moveTo(256, 0); g.lineTo(256, h); g.stroke(); }).tex;
[tileTex, perfTex, concTex].forEach(t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; });
tileTex.repeat.set(ROOM.x * 2 / 0.6, ROOM.z * 2 / 0.6); concTex.repeat.set(ROOM.x * 2 / 4, ROOM.z * 2 / 4);
const floorMat = new THREE.MeshStandardMaterial({ map: tileTex, roughness: 0.6, metalness: 0.05 });
const floor = new THREE.Mesh(new THREE.PlaneGeometry(ROOM.x * 2, ROOM.z * 2), floorMat); floor.rotation.x = -Math.PI / 2; scene.add(floor);
const wallTex = canvasTex(512, 256, (g, w, h) => { g.fillStyle = '#d7d9dc'; g.fillRect(0, 0, w, h); noise(g, w, h, .04, 3000); g.fillStyle = '#cfd2d6'; for (let x = 0; x < w; x += 128) g.fillRect(x, 0, 2, h); }).tex;
wallTex.wrapS = wallTex.wrapT = THREE.RepeatWrapping; wallTex.repeat.set(8, 1);
const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, color: '#ffffff', roughness: 0.9 });
box(ROOM.x * 2, ROOM.h, 0.3, wallMat, 0, ROOM.h / 2, -ROOM.z); // south wall (dock + windows) is built in the outside-world section
box(0.3, ROOM.h, ROOM.z * 2, wallMat, ROOM.x, ROOM.h / 2, 0);   // the west wall has the yard door: V4.buildWestWall
const baseMat = new THREE.MeshStandardMaterial({ color: '#3b3f45', roughness: .7 });
[-ROOM.z + 0.16, ROOM.z - 0.16].forEach(z => box(ROOM.x * 2 - 0.3, 0.12, 0.03, baseMat, 0, 0.06, z));
[-ROOM.x + 0.16, ROOM.x - 0.16].forEach(x => box(0.03, 0.12, ROOM.z * 2 - 0.3, baseMat, x, 0.06, 0));
// ceiling: dark deck, LED troffers, wire-mesh trays and yellow fiber runners
box(ROOM.x * 2, 0.2, ROOM.z * 2, new THREE.MeshStandardMaterial({ color: '#2b2f35', roughness: 1 }), 0, ROOM.h, 0);
const ledMat = new THREE.MeshBasicMaterial({ color: '#fbfdff' });
for (let x = -12; x <= 12; x += 4) for (let z = -9; z <= 9; z += 3) box(1.2, 0.03, 0.3, ledMat, x, ROOM.h - 0.11, z);
const trayMat = new THREE.MeshStandardMaterial({ color: '#9aa1a8', metalness: 0.8, roughness: 0.35, wireframe: false });
const fiberMat = new THREE.MeshStandardMaterial({ color: '#f2c200', roughness: 0.5 });
const rodMat = new THREE.MeshStandardMaterial({ color: '#7d848b', metalness: .8, roughness: .3 });
function tray(x, z, len, along, y, mat, wdt) { const w = wdt || 0.3; const g = new THREE.Group();
  box(along === 'x' ? len : w, 0.012, along === 'x' ? w : len, mat, 0, 0, 0, g);
  [-1, 1].forEach(s => box(along === 'x' ? len : 0.012, 0.06, along === 'x' ? 0.012 : len, mat, along === 'x' ? 0 : s * w / 2, 0.03, along === 'x' ? s * w / 2 : 0, g));
  for (let k = -len / 2 + 0.3; k < len / 2; k += 1.8) { [-1, 1].forEach(s => box(0.01, ROOM.h - y, 0.01, rodMat, along === 'x' ? k : s * w / 2, (ROOM.h - y) / 2, along === 'x' ? s * w / 2 : k, g)); }
  g.position.set(x, y, z); scene.add(g); return g; }
const ROWZ = [-5.5, -1.5, 2.5];
// every tray, duct and drop sits over the BACK of its row (rows 0 and 2 face +z, row 1 faces -z)
// (the trays over each row are built by cables.js from the trays the crew has bought)
tray(0, -4.2, 15, 'z', 2.55, trayMat); tray(0.3, -4.2, 15, 'z', 2.72, fiberMat, 0.16);
tray(-10.5, -8.6, 21, 'x', 3.75, trayMat); tray(10.5, -8.6, 21, 'x', 3.75, trayMat);   // high so they never cross the customer wall

// customer wall = NOC video wall
const WALLW = 11, WALLH = 3.0, WALLY = 1.95;
const wallC = canvasTex(1650, 510, () => {});
const wallScreen = new THREE.Mesh(new THREE.PlaneGeometry(WALLW, WALLH), new THREE.MeshBasicMaterial({ map: wallC.tex }));
wallScreen.position.set(0, WALLY, -ROOM.z + 0.2); scene.add(wallScreen);   // sits 3 cm proud of the bezel so it never z-fights with it
box(WALLW + 0.2, WALLH + 0.2, 0.1, new THREE.MeshStandardMaterial({ color: '#111316', metalness: 0.5, roughness: 0.4 }), 0, WALLY, -ROOM.z + 0.12);
for (let i = 1; i < 4; i++) box(0.012, WALLH, 0.01, new THREE.MeshBasicMaterial({ color: '#05070a' }), -WALLW / 2 + i * WALLW / 4, WALLY, -ROOM.z + 0.21);
box(WALLW, 0.012, 0.01, new THREE.MeshBasicMaterial({ color: '#05070a' }), 0, WALLY, -ROOM.z + 0.21);
wallScreen.userData.hit = { kind: 'wall' };

function label(text, color, w = 256, h = 64, size = 30) {
  const t = canvasTex(w, h, (g) => { g.fillStyle = '#16191ee6'; roundRect(g, 2, 2, w - 4, h - 4, 10); g.fill(); g.strokeStyle = color || '#c9d2dc'; g.lineWidth = 3; g.stroke();
    g.fillStyle = '#f3f6f9'; g.font = `700 ${size}px Inter, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + 1); });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t.tex, depthWrite: false, transparent: true }));
  s.scale.set(w / 256 * 0.8, h / 256 * 0.8, 1); return s;
}

// ---------- world layout ----------
let curSite = 'garage';
const zoneOf = id => HSx.ZONES.find(z => z.id === id);
const zZ = zid => ROWZ[zoneOf(zid).row];
const RACK_W = 0.6, RACK_D = 1.07, RACK_H = 2.0, PITCH = 0.62;
// slots are laid out on the row's full length (max), so buying more floor never moves racks you already have
const slotX = (s, zid) => (s - ((zid ? zoneOf(zid).max : 6) - 1) / 2) * PITCH;
const rowSpan = (zid, a, n) => ({ x: (slotX(a, zid) + slotX(a + n - 1, zid)) / 2, len: n * PITCH });
const coreKey = id => id.split(':')[1];
const siteName = id => HSx.SITES.find(x => x.id === id).name;
const westPos = k => new THREE.Vector3(-13.6, 0, -8.2 + k * 2.5);   // UPS + generators
const eastPos = k => new THREE.Vector3(13.6, 0, -8.2 + k * 2.5);    // cooling plant
const infraPos = x => V4.infraPos(x);
const CORES = { coreA: new THREE.Vector3(-6.2, 0, -10.4), coreB: new THREE.Vector3(6.2, 0, -10.4) };
const FWPOS = [new THREE.Vector3(7.6, 0, -10.4), new THREE.Vector3(8.4, 0, -10.4)];
const ISPPOS = new THREE.Vector3(-8.4, 0, -11.6);
const VANPOS = new THREE.Vector3(-8.5, 0, 9.2);
const U = 0.0445, BAY_Y0 = 0.16, BAY_H = 4 * U, TOR_Y = BAY_Y0 + 8 * BAY_H + 2.5 * U;
const UNITS = { web1: 1, web2: 1, web3: 1, db1: 2, db2: 2, gpu1: 4, gpu2: 4, sto1: 4, sto2: 4 };

const M = {
  frame: new THREE.MeshStandardMaterial({ color: '#16181b', metalness: 0.55, roughness: 0.45 }),
  side: new THREE.MeshStandardMaterial({ color: '#202327', metalness: 0.45, roughness: 0.55 }),
  inner: new THREE.MeshStandardMaterial({ color: '#0b0c0e', roughness: 0.9 }),
  blank: new THREE.MeshStandardMaterial({ color: '#1b1d20', metalness: 0.4, roughness: 0.6 }),
  chassis: new THREE.MeshStandardMaterial({ color: '#3a3e44', metalness: 0.6, roughness: 0.4 }),
  rail: new THREE.MeshStandardMaterial({ color: '#5b6067', metalness: 0.8, roughness: 0.3 }),
  pduA: new THREE.MeshStandardMaterial({ color: '#8d1b1b', roughness: 0.5 }), pduB: new THREE.MeshStandardMaterial({ color: '#173f8a', roughness: 0.5 }),
  cab: new THREE.MeshStandardMaterial({ color: '#e5e7ea', metalness: 0.25, roughness: 0.55 }),
  cabDark: new THREE.MeshStandardMaterial({ color: '#2c3036', metalness: 0.5, roughness: 0.45 }),
  gen: new THREE.MeshStandardMaterial({ color: '#d9dcd2', metalness: 0.3, roughness: 0.6 }),
  grill: new THREE.MeshStandardMaterial({ color: '#2a2d31', metalness: 0.5, roughness: 0.6 }),
  pipeB: new THREE.MeshStandardMaterial({ color: '#2f7dd8', metalness: 0.6, roughness: 0.35 }), pipeR: new THREE.MeshStandardMaterial({ color: '#c8452e', metalness: 0.6, roughness: 0.35 }),
  glass: new THREE.MeshStandardMaterial({ color: '#cfe7ff', transparent: true, opacity: 0.16, metalness: 0.2, roughness: 0.05, depthWrite: false }),
  slot: new THREE.MeshBasicMaterial({ color: '#2ee6ff', transparent: true, opacity: 0.16 }),
  door: (() => { const t = canvasTex(128, 256, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = '#000'; for (let y = 10; y < h - 8; y += 7) for (let x = 8 + (y / 7 % 2) * 3; x < w - 6; x += 6) g.fillRect(x, y, 3.4, 4); }); t.tex.colorSpace = THREE.NoColorSpace; t.tex.wrapS = t.tex.wrapT = THREE.RepeatWrapping; t.tex.repeat.set(1, 1);
    return new THREE.MeshStandardMaterial({ color: '#1a1d21', metalness: 0.7, roughness: 0.4, alphaMap: t.tex, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide }); })(),
  contact: new THREE.MeshBasicMaterial({ map: canvasTex(64, 64, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(0,0,0,0.7)'); gr.addColorStop(0.55, 'rgba(0,0,0,0.45)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }).tex, transparent: true, depthWrite: false }),
  floorBuy: new THREE.MeshBasicMaterial({ color: '#ffd36a', transparent: true, opacity: 0.12 }),
  tape: new THREE.MeshStandardMaterial({ color: '#f2c230', roughness: 0.6 }),
  locked: new THREE.MeshBasicMaterial({ color: '#ff5767', transparent: true, opacity: 0.1 }),
  coldTile: new THREE.MeshStandardMaterial({ map: perfTex, roughness: 0.6 }),
};
// perforated rack door
M.door = new THREE.MeshStandardMaterial({ map: canvasTex(128, 512, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#1d2024'; g.fillRect(0, 0, w, h);
  g.globalCompositeOperation = 'destination-out'; for (let y = 24; y < h - 20; y += 7) for (let x = 12 + ((y / 7) % 2) * 3.5; x < w - 10; x += 7) { g.beginPath(); g.arc(x, y, 2.4, 0, 7); g.fill(); }
  g.globalCompositeOperation = 'source-over'; g.fillStyle = '#9aa1a8'; g.fillRect(w - 16, h / 2 - 30, 6, 60); }).tex, transparent: true, alphaTest: 0.3, metalness: 0.5, roughness: 0.5, side: THREE.DoubleSide });
const emis = {}; function led(c) { return emis[c] || (emis[c] = new THREE.MeshBasicMaterial({ color: c })); }

// server faceplates, drawn once per model
const faceCache = {};
function faceMat(model) {
  if (faceCache[model]) return faceCache[model];
  const u = UNITS[model], W = 512, H = Math.round(42 * u); const c = HSx.cat(model);
  const t = canvasTex(W, H, (g) => {
    const metal = /[23]$/.test(model) ? '#4a4f56' : '#3c4046'; g.fillStyle = metal; g.fillRect(0, 0, W, H);
    g.fillStyle = '#25282c'; g.fillRect(0, 0, 18, H); g.fillRect(W - 18, 0, 18, H); // rack ears
    g.fillStyle = '#7c838b'; [[9, 8], [9, H - 8], [W - 9, 8], [W - 9, H - 8]].forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); });
    const sled = (x, y, w, h) => { g.fillStyle = '#1b1d20'; g.fillRect(x, y, w, h); g.fillStyle = '#5d636a'; g.fillRect(x + 1, y + 1, w - 2, 3); g.fillStyle = '#0e0f11'; for (let k = y + 6; k < y + h - 2; k += 4) g.fillRect(x + 2, k, w - 4, 1.5); g.fillStyle = '#9aa1a8'; g.fillRect(x + w / 2 - 3, y + h - 5, 6, 3); };
    const vents = (x0, x1, y0, y1, r) => { g.fillStyle = '#121315'; for (let y = y0; y < y1; y += r * 2.6) for (let x = x0 + ((y / (r * 2.6)) % 2) * r * 1.3; x < x1; x += r * 2.6) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } };
    if (/^web/.test(model)) { for (let i = 0; i < 10; i++) sled(26 + i * 26, 5, 22, H - 10); vents(300, 470, 8, H - 6, 2.2); }
    else if (/^db/.test(model)) { for (let i = 0; i < 24; i++) sled(24 + i * 17.5, 5, 15, H - 10); }
    else if (/^sto/.test(model)) { for (let r = 0; r < 4; r++) for (let k = 0; k < 3; k++) sled(26 + k * 152, 6 + r * (H - 10) / 4, 146, (H - 10) / 4 - 4); }
    else { vents(28, 484, 10, H - 40, 4.2); g.fillStyle = '#22252a'; g.fillRect(26, H - 36, W - 52, 28); for (let i = 0; i < 4; i++) sled(36 + i * 34, H - 34, 28, 24); g.fillStyle = model === 'gpu2' ? '#7ac943' : '#bfc5cc'; g.fillRect(W - 140, H - 28, 96, 8); }
    g.fillStyle = '#d5d9de'; g.font = '700 9px Inter'; g.fillText(c.name.toUpperCase().slice(0, 22), 24, H - 2);
  });
  return (faceCache[model] = new THREE.MeshStandardMaterial({ map: t.tex, metalness: 0.45, roughness: 0.45 }));
}

// ToR + core port layouts, shared by the textures and the crosshair lookup (u,v in 0..1 on the faceplate)
function coreRect(i) { const card = Math.floor(i / 8), k = i % 8; const y1 = 0.9 - card * 0.2, y0 = y1 - 0.11; return [0.1 + k * 0.1, y0, 0.18 + k * 0.1, y1]; }
function portAt(rectFn, n, uv) { for (let i = 0; i < n; i++) { const [a, b, c, d] = rectFn(i); if (uv.x >= a - 0.004 && uv.x <= c + 0.004 && uv.y >= b - 0.03 && uv.y <= d + 0.03) return i; } return -1; }
const CORE_N = HSx.CORE_PORTS;
const cableCol = ct => ({ cat6: '#2f6fd6', dac: '#121315', mmf: '#22c7b8', smf: '#f2c200' }[ct] || '#2f6fd6');
const coreWires = id => st.racks.flatMap(r => (r.wires || []).filter(w => w.b && w.b.startsWith('c:' + id + ':')));
function drawCoreFace(g, W, H, id, hl) {
  g.fillStyle = '#25292e'; g.fillRect(0, 0, W, H);
  for (let card = 0; card < 4; card++) { const y = (0.1 + card * 0.2) * H - 6; g.fillStyle = '#31363c'; g.fillRect(16, y, W - 32, 0.16 * H); g.fillStyle = '#9aa1a8'; g.font = '700 11px Inter'; g.fillText('LC' + (card + 1), 20, y + 14); }
  const used = {}; coreWires(id).forEach(w => { used[+w.b.slice(w.b.lastIndexOf(':') + 1)] = { ctype: w.c }; }); const mods = (st.cores.find(x => x.id === id) || {}).mods || {};
  for (let i = 0; i < CORE_N; i++) { const [a, b, c, d] = coreRect(i); const x = a * W, y = (1 - d) * H, w = (c - a) * W, h = (d - b) * H;
    g.fillStyle = '#0d0e10'; g.fillRect(x, y, w, h); g.strokeStyle = '#8e959c'; g.strokeRect(x + .5, y + .5, w - 1, h - 1);
    if (used[i]) { g.fillStyle = cableCol(used[i].ctype); g.fillRect(x + 3, y + 3, w - 6, h - 6); }
    if (mods[i]) { g.fillStyle = '#aeb6bd'; g.fillRect(x + 4, y + h - 9, w - 8, 5); }
    g.fillStyle = used[i] ? '#33ff77' : '#2a2d31'; g.fillRect(x + w - 7, y + 2, 4, 4);
    g.fillStyle = '#c8cdd3'; g.font = '600 10px Inter'; g.fillText(String(i + 1), x + 2, y + h + 11);
    if (hl === i) { g.strokeStyle = '#ffffff'; g.lineWidth = 3; g.strokeRect(x - 2, y - 2, w + 4, h + 4); g.lineWidth = 1; } }
  const c = st.cores.find(x => x.id === id); g.fillStyle = c && c.broken ? '#ff5767' : '#33ff77'; g.fillRect(W - 40, 10, 24, 8);
}

const hitList = []; // meshes that can be looked at
function tagHit(obj, hit) { obj.traverse(o => { if (o.isMesh && !o.userData.skip) { o.userData.hit = o.userData.hit || hit; hitList.push(o); } }); }
function untag(obj) { obj.traverse(o => { if (o.isMesh) { const i = hitList.indexOf(o); if (i >= 0) hitList.splice(i, 1); } }); }
hitList.push(wallScreen);
function drop(g) { if (!g) return; untag(g); scene.remove(g); g.traverse(o => { if (o.geometry && !o.userData.baked && !o.userData.hit && !o.isInstancedMesh) o.geometry.dispose(); }); }   // baked models share their geometry, so it stays

function buildDock() { // loading dock: roll-up door + service van
  const dock = new THREE.Group(); dock.position.copy(VANPOS);
  // roll-up door, rolled open so you can see the lot outside
  const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 4.4, 20), new THREE.MeshStandardMaterial({ color: '#8d949b', metalness: .6, roughness: .4 })); roll.rotation.z = Math.PI / 2; roll.position.set(0, 3.45, 2.6); dock.add(roll);
  box(4.2, 0.25, 0.06, new THREE.MeshStandardMaterial({ color: '#7c838a', metalness: .6, roughness: .4 }), 0, 3.12, 2.72, dock);
  [-1, 1].forEach(s => box(0.08, 3.4, 0.14, M.rail, s * 2.15, 1.7, 2.66, dock));
  for (let i = 0; i < 9; i++) box(0.45, 0.02, 0.6, new THREE.MeshStandardMaterial({ color: i % 2 ? '#111' : '#e0b400' }), -2 + i * 0.5, 0.012, 2.2, dock); // hazard stripe at the dock edge
  [-1, 1].forEach(s => box(0.2, 0.6, 0.2, new THREE.MeshStandardMaterial({ color: '#e0b400' }), s * 2.3, 0.3, 2.5, dock));
  const van = new THREE.Group(); dock.add(van);
  const body = new THREE.MeshStandardMaterial({ color: '#f1f3f5', metalness: .35, roughness: .3 });
  box(1.9, 1.9, 4.2, body, 0, 1.25, 0, van); box(1.92, 0.16, 4.22, new THREE.MeshStandardMaterial({ color: '#0f6fb4' }), 0, 1.0, 0, van);
  box(1.7, 0.7, 0.05, new THREE.MeshStandardMaterial({ color: '#0d1a2a', metalness: .8, roughness: .1 }), 0, 1.75, -2.11, van);
  [[-0.95, -1.3], [0.95, -1.3], [-0.95, 1.3], [0.95, 1.3]].forEach(([x, z]) => { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.28, 18), new THREE.MeshStandardMaterial({ color: '#111' })); w.rotation.z = Math.PI / 2; w.position.set(x, 0.38, z); van.add(w); });
  const vl = label('SERVICE VAN · TRAVEL', '#9fd7ff', 420, 64, 28); vl.position.set(0, 2.6, 0); vl.scale.set(1.5, 0.23, 1); van.add(vl);
  scene.add(dock); tagHit(van, { kind: 'van' });
}
buildDock();
// ISP demarc: provider handoff boxes on the north wall
const demarc = new THREE.Group(); demarc.position.copy(ISPPOS); scene.add(demarc);
function drawDemarc() {
  while (demarc.children.length) { const c = demarc.children.pop(); untag(c); }
  const S = st.sites[curSite];
  S.isp.forEach((L, i) => { const P = HSx.PROVIDERS[L.prov]; const g = new THREE.Group(); g.position.set(i * 1.1, 0, 0); demarc.add(g);
    box(0.7, 0.9, 0.22, M.cab, 0, 1.6, 0, g); box(0.6, 0.06, 0.02, led(L.up ? '#33ff77' : '#ff5767'), 0, 1.9, 0.12, g);
    const lb = label(`${P.name.split(' ')[0].toUpperCase()} ${L.gbps}G`, L.up ? '#7ad7a0' : '#ff8a96', 300, 64, 26); lb.position.set(0, 2.3, 0.1); lb.scale.set(0.9, 0.19, 1); g.add(lb);
    const conduit = box(0.06, 1.15, 0.06, new THREE.MeshStandardMaterial({ color: P.kind === 'Satellite' ? '#9aa1a8' : '#f2c200' }), 0, 2.7, 0, g);
    tagHit(g, { kind: 'isp' }); });
  if (!S.isp.length) { const lb = label('NO INTERNET PROVIDER', '#ff8a96', 380, 64, 26); lb.position.set(0, 2, 0.1); lb.scale.set(1.1, 0.19, 1); demarc.add(lb); }
}
const siteSign = { mesh: null };
function gfxHigh() { try { return gq() >= 1; } catch (e) { return false; } }
function applySiteLook() {
  if (siteSign.mesh) scene.remove(siteSign.mesh);
  const t = canvasTex(1024, 128, (g, w, h) => { g.fillStyle = '#23272c'; g.fillRect(0, 0, w, h); g.fillStyle = '#f3f6f9'; g.font = '700 70px "Chakra Petch", Inter'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(((st && st.name ? st.name + ' · ' : '') + siteName(curSite)).toUpperCase().slice(0, 34), w / 2, h / 2 + 4, w - 40); }); siteSign.name = st && st.name;
  siteSign.mesh = new THREE.Mesh(new THREE.PlaneGeometry(5, 0.62), new THREE.MeshBasicMaterial({ map: t.tex })); siteSign.mesh.position.set(4, 3.6, ROOM.z - 0.17); siteSign.mesh.rotation.y = Math.PI; scene.add(siteSign.mesh);
  const hall = curSite === 'hall';
  floorMat.map = hall ? tileTex : concTex; floorMat.color.set(curSite === 'garage' ? '#b5ada4' : '#ffffff'); floorMat.needsUpdate = true;
  wallMat.color.set({ garage: '#d8cfc4', warehouse: '#c9ccd0', hall: '#ffffff', edge: '#cfd6cf' }[curSite] || '#c9ccd0');
  roomLights.forEach(p => p.intensity = (curSite === 'garage' ? 15 : 22) * (gfxHigh() ? 0.5 : 1));
}

const world = { racks: {}, infra: {}, cores: {}, slots: {}, cables: [], fws: [], aisles: [], cableSig: '', zoneSig: '', fwSig: '', aisleSig: '' };
let st = null;
let pulledDev = null;   // the server slid out on its rails for upgrades
const CAB = installCables({ HSx, scene, ROOM, ROWZ, PITCH, get st() { return st; }, curSite: () => curSite });
const OFFICE = installOffice({ HSx, scene, hitList, ROOM, get st() { return st; } });
const V4 = installV4({ brandOf: cu => brandOf(cu), logoImg, custById: id => custById(id), HSx, scene, world, hitList, ROOM, VANPOS, M, get st() { return st; }, curSite: () => curSite, held: rid => { try { return cableMode && cableMode.type === 'wire' && cableMode.rack === rid ? cableMode.wid : null; } catch (e) { return null; } }, heldFrom: () => cableMode && cableMode.from, pulled: () => pulledDev, eye: () => { try { return P.pos; } catch (e) { return { x: 0, z: 0 }; } }, shadowDirty: () => { try { fx.shadowDirty = true; } catch (e) { /* not ready yet */ } }, gq: () => { try { return gq(); } catch (e) { return 1; } },
  drop, box, plane, label, led, faceMat, slotX, zZ, zoneOf, rowSpan, eastPos, westPos, fxRack: (r, g) => fxRack(r, g), shadowTag: g => shadowTag(g) });
V4.buildWestWall(wallMat);

function buildCore(id) {
  const g = new THREE.Group(); g.position.copy(CORES[coreKey(id)]);
  box(RACK_W + 0.1, RACK_H + 0.1, RACK_D, M.frame, 0, (RACK_H + 0.1) / 2, 0, g);
  const ct = canvasTex(512, 640, () => {}); g.userData.tex = ct;
  const face = plane(RACK_W - 0.02, 0.75, new THREE.MeshStandardMaterial({ map: ct.tex, metalness: .4, roughness: .5 }), 0, 1.25, RACK_D / 2 + 0.002, g);
  face.userData.hit = { kind: 'coreface', id };
  for (let i = 0; i < 4; i++) box(RACK_W - 0.04, 0.12, 0.02, M.chassis, 0, 0.3 + i * 0.13, RACK_D / 2, g);
  const lab = label(coreKey(id) === 'coreA' ? 'CORE A' : 'CORE B', '#9fd7ff'); lab.position.set(0, 2.35, 0); g.add(lab);
  const warn = box(RACK_W + 0.12, 0.04, RACK_D + 0.02, led('#ff5767'), 0, RACK_H + 0.12, 0, g); warn.visible = false; g.userData.warn = warn;
  scene.add(g); tagHit(g, { kind: 'core', id }); world.cores[id] = g; g.userData.sig = '';
}
function coreSig(id) { const c = st.cores.find(x => x.id === id); return coreWires(id).map(w => w.b + w.c).join('|') + JSON.stringify(c.mods || 0) + (c.broken ? 'x' : ''); }
function paintCore(id, hl) { const g = world.cores[id]; if (!g) return; const t = g.userData.tex; drawCoreFace(t.ctx, t.c.width, t.c.height, id, hl); t.tex.needsUpdate = true; }

const rackSig = r => V4.rackSig(r);
function buildRack(r) { V4.buildRack(r); }
const infraSig = x => V4.infraSig(x);
function buildInfra(x) { V4.buildInfra(x); }
function buildSlots() {
  Object.values(world.slots).forEach(drop); world.slots = {};
  HSx.ZONES.filter(z => z.site === curSite).forEach(z => {
    if (!st.zones[z.id]) {
      const sp = rowSpan(z.id, 0, z.slots); const m = new THREE.Group(); box(sp.len, 0.01, 1.3, M.locked, 0, 0.01, 0, m);
      const lab = label(`${z.name} · Level ${z.lvl} · ${money(z.price)}`, '#ff8a96', 512, 64, 28); lab.position.set(0, 1.2, 0); lab.scale.set(2.2, 0.28, 1); m.add(lab);
      m.position.set(sp.x, 0, zZ(z.id)); scene.add(m); tagHit(m, { kind: 'locked', zone: z.id }); world.slots['L' + z.id] = m; return;
    }
    const have = HSx.zoneSlots(st, z.id);
    if (HSx.floorLeft(st, z.id) >= HSx.FLOOR_STEP) {   // next strip of floor you can buy, taped off
      const sp = rowSpan(z.id, have, HSx.FLOOR_STEP); const m = new THREE.Group();
      box(sp.len - 0.04, 0.008, RACK_D + 0.2, M.floorBuy, 0, 0.008, 0, m);
      [-1, 1].forEach(k => { box(sp.len - 0.04, 0.012, 0.05, M.tape, 0, 0.012, k * (RACK_D + 0.2) / 2, m); box(0.05, 0.012, RACK_D + 0.2, M.tape, k * (sp.len - 0.04) / 2, 0.012, 0, m); });
      [-0.25, 0.25].forEach(dx => { const post = new THREE.Group(); box(0.05, 0.9, 0.05, M.tape, 0, 0.45, 0, post); box(0.28, 0.05, 0.28, M.frame, 0, 0.025, 0, post); post.position.set(dx * sp.len, 0, -HSx.ROW_FACE[z.row] * 0.6); m.add(post); });
      const lab = label(`+${HSx.FLOOR_STEP} rack slots · ${money(HSx.floorPrice(st, z.id))}`, '#ffd36a', 420, 64, 28); lab.position.set(0, 1.15, 0); lab.scale.set(1.4, 0.21, 1); m.add(lab);
      m.position.set(sp.x, 0, zZ(z.id)); scene.add(m); tagHit(m, { kind: 'floor', zone: z.id }); world.slots['F' + z.id] = m;
    }
    for (let s = 0; s < have; s++) if (HSx.slotFree(st, z.id, s)) {
      const m = new THREE.Group(); box(RACK_W, 0.012, RACK_D, M.slot, 0, 0.01, 0, m);
      const edge = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(RACK_W, 0.02, RACK_D)), new THREE.LineBasicMaterial({ color: '#2ee6ff' })); edge.position.y = 0.02; m.add(edge);
      const face = HSx.ROW_FACE[z.row]; const arrow = box(0.08, 0.014, 0.25, led('#2ee6ff'), 0, 0.02, face * 0.35, m);
      m.position.set(slotX(s, z.id), 0, zZ(z.id)); scene.add(m); tagHit(m, { kind: 'slot', zone: z.id, slot: s }); world.slots[z.id + s] = m;
    }
  });
}
// cold aisles: perforated tiles in front of each row, containment roof + end doors when bought
function buildAisles() {
  world.aisles.forEach(drop); world.aisles = [];
  HSx.ZONES.filter(z => z.site === curSite && st.zones[z.id]).forEach(z => {
    const face = HSx.ROW_FACE[z.row], zc = zZ(z.id) + face * (RACK_D / 2 + 0.6), sp = rowSpan(z.id, 0, HSx.zoneSlots(st, z.id)), len = sp.len;
    const g = new THREE.Group(); g.position.set(sp.x, 0, zc);
    const tiles = plane(len, 0.6, M.coldTile, 0, 0.004, 0, g); tiles.rotation.x = -Math.PI / 2;
    if (st.contain[z.id]) { const roof = box(len, 0.02, 1.2, M.glass, 0, RACK_H + 0.01, 0, g); [-1, 1].forEach(s => { box(0.03, RACK_H, 1.2, M.glass, s * len / 2, RACK_H / 2, 0, g); box(0.04, RACK_H, 0.04, M.frame, s * len / 2, RACK_H / 2, 0.6, g); box(0.04, RACK_H, 0.04, M.frame, s * len / 2, RACK_H / 2, -0.6, g); }); }
    scene.add(g); world.aisles.push(g);
  });
}
function buildFirewalls() {
  world.fws.forEach(drop); world.fws = [];
  st.fws.filter(f => f.site === curSite).forEach((f, i) => { if (f.rack) return;
    const g = new THREE.Group(); g.position.copy(FWPOS[i]); box(RACK_W - 0.05, 1.2, 0.8, M.frame, 0, 0.6, 0, g);
    const c = HSx.cat(f.model); const n = f.model === 'fw3' ? 3 : f.model === 'fw2' ? 2 : 1;
    for (let k = 0; k < n; k++) { box(0.5, 2 * U, 0.5, M.chassis, 0, 0.8 + k * 0.12, 0.13, g); for (let p = 0; p < 8; p++) box(0.02, 0.014, 0.01, led(f.broken ? '#ff3344' : '#33ff77'), -0.18 + p * 0.045, 0.8 + k * 0.12, 0.385, g); }
    const lab = label('FW ' + (i ? 'B' : 'A') + (st.fws.filter(x => x.site === curSite).length > 1 ? ' · HA' : ''), f.broken ? '#ff8a96' : '#c9d2dc', 220, 56, 26); lab.position.set(0, 1.6, 0); lab.scale.set(0.6, 0.15, 1); g.add(lab);
    scene.add(g); tagHit(g, { kind: 'firewall', id: f.id }); world.fws.push(g);
  });
}

// cables: power + cooling + uplinks run up into the overhead trays, across, and down
const CABLE = { power: { c: '#232528', r: 0.016, y: 2.55 }, powerB: { c: '#1f3f8f', r: 0.016, y: 2.58 }, cool: { c: '#2f7dd8', r: 0.04, y: 2.95 } };
function rackPoint(r, local) { const p = new THREE.Vector3(...local); if (r.face !== 1) { p.x = -p.x; p.z = -p.z; } return p.add(new THREE.Vector3(slotX(r.slot, r.zone), 0, zZ(r.zone))); }
function corePortPoint(core, port) { const [a, b, c, d] = coreRect(port); const p = CORES[coreKey(core)]; return new THREE.Vector3(p.x - (RACK_W - 0.02) / 2 + (a + c) / 2 * (RACK_W - 0.02), 1.25 - 0.375 + (b + d) / 2 * 0.75, p.z + RACK_D / 2 + 0.01); }
function trayPath(from, to, y) {
  const pts = [from.clone(), new THREE.Vector3(from.x, y, from.z), new THREE.Vector3(to.x, y, from.z), new THREE.Vector3(to.x, y, to.z), to.clone()];
  if (to.z > -9.9) pts.splice(3, 0); // straight drops
  return roundedPath(pts.filter((p, i) => i === 0 || p.distanceTo(pts[i - 1]) > 0.001), 0.16);
}
// neat cable runs: every corner is a gentle bend, like a cable laid over a tray edge
function roundedPath(pts, rad) {
  const path = new THREE.CurvePath(); let cur = pts[0].clone();
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i], next = pts[i + 1];
    if (!next) { path.add(sagLine(cur, p)); break; }
    const a = p.clone().sub(cur), b = next.clone().sub(p), r = Math.min(rad, a.length() / 2, b.length() / 2);
    const inP = p.clone().sub(a.normalize().multiplyScalar(r)), outP = p.clone().add(b.normalize().multiplyScalar(r));
    if (cur.distanceTo(inP) > 0.001) path.add(sagLine(cur, inP));
    path.add(new THREE.QuadraticBezierCurve3(inP, p.clone(), outP)); cur = outP;
  }
  return path;
}
const sagLine = (a, b) => new THREE.LineCurve3(a, b);   // runs inside trays lie flat
const velcroGeo = new THREE.TorusGeometry(1, 0.22, 5, 10), velcroMat = new THREE.MeshStandardMaterial({ color: '#1b1e22', roughness: 0.9 });
const looseEnds = [];
function buildCables() {
  world.cables.forEach(c => { scene.remove(c.mesh); c.mesh.geometry.dispose(); c.balls.forEach(b => scene.remove(b)); }); world.cables = []; looseEnds.splice(0).forEach(drop);
  st.racks.filter(r => r.site === curSite).forEach(r => {
    const noTray = !HSx.trayLvl(st, r.zone), zb = rackPoint(r, [0, 0, -RACK_D / 2 - 0.14]).z;
    // with no tray over the row, network cables drop down the back of the rack and snake across the floor
    const floorPath = (from, to) => roundedPath([from.clone(), new THREE.Vector3(from.x, from.y + 0.07, from.z), new THREE.Vector3(from.x, from.y + 0.07, zb), new THREE.Vector3(from.x, 0.03, zb), new THREE.Vector3(to.x, 0.03, zb), new THREE.Vector3(to.x, 0.03, to.z + 0.3), new THREE.Vector3(to.x, to.y, to.z + 0.3), to.clone()].filter((p, i, a) => i === 0 || p.distanceTo(a[i - 1]) > 0.02), 0.1);
    const add = (from, to, y, col, rad, op, type, tag, wire) => {
      let path; const hs = wire && wire.hs;
      if (hs && hs.length) { path = new THREE.CurvePath(); const pts = [from.clone(), ...hs], last = hs[hs.length - 1]; if (!to) pts.push(new THREE.Vector3(last.x, last.y - 0.14, last.z), new THREE.Vector3(last.x + 0.01, last.y - 0.34, last.z));
        path.add(new THREE.CatmullRomCurve3(pts.flatMap((p, i) => { const a = pts[i - 1]; if (!a || a.distanceTo(p) < 0.4) return [p]; const m = a.clone().lerp(p, 0.5); m.y -= Math.min(0.3, 0.06 * a.distanceTo(p)); return [m, p]; }), false, 'centripetal'));
        if (to) trayPath(last, to, y).curves.forEach(c => path.add(c)); }
      else path = noTray && (type === 'net' || type === 'mgmt') ? floorPath(from, to) : trayPath(from, to, y);
      const mesh = new THREE.Mesh(new THREE.TubeGeometry(path, Math.max(16, Math.round(path.getLength() * 3)), rad, 6, false), new THREE.MeshStandardMaterial({ color: col, roughness: 0.55, transparent: !!op, opacity: op || 1 })); scene.add(mesh);
      if (wire && !to) { const e = path.getPointAt(1); looseEnds.push(V4.addHit(scene, 0.09, 0.2, 0.09, e.x, e.y + 0.05, e.z, { kind: 'loose', wire: wire.id, rack: r.id })); }
      const balls = [];
      if (type === 'net') { const cols = [...new Set(r.bays.filter(d => d && HSx.targetsOf(d).length && !d.broken).map(d => d.assign === 'agent' ? '#ff3fb4' : HSx.APPS[HSx.cat(d.model).app].color))];
        cols.forEach((c, i) => { for (let n = 0; n < 2; n++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), led(c)); b.userData.u = (i * 0.37 + n * 0.5) % 1; b.visible = view === 2; scene.add(b); balls.push(b); } }); }
      // velcro wraps every 0.7 m along the cable so runs read as tidy bundles
      const L = path.getLength(), n = Math.floor(L / 0.7); let wraps = null;
      if (n > 0 && gq() >= 1) { wraps = new THREE.InstancedMesh(velcroGeo, velcroMat, n); const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), zAxis = new THREE.Vector3(0, 0, 1);
        for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, p = path.getPointAt(u), tg = path.getTangentAt(u); q.setFromUnitVectors(zAxis, tg); m4.compose(p, q, new THREE.Vector3(rad * 1.5, rad * 1.5, rad * 1.5)); wraps.setMatrixAt(i, m4); }
        mesh.add(wraps); }
      world.cables.push({ mesh, balls, path, rack: r.id, type, tag, wire: wire && wire.id }); };
    if (r.cool) { const x = HSx.infra(st, r.cool); if (x) { const p = infraPos(x); add(rackPoint(r, [0, RACK_H, -RACK_D / 2 + 0.2]), new THREE.Vector3(p.x - 0.5, 2.0, p.z), 2.95, '#2f7dd8', 0.035, 0.6, 'cool'); } }
    // uplinks leave through the roof at the BACK of the rack, into the tray over the row's back (or along the ceiling holders you picked), then to the core
    const inHand = cableMode && cableMode.type === 'wire' && cableMode.wid; let k = 0;
    (r.wires || []).forEach(w => { const ceil = (w.h || []).filter(h => h[0] === 'T'), core = w.b && w.b[0] === 'c'; if (w.i === inHand || (!core && !ceil.length)) return;
      const from = rackPoint(r, V4.WR.roof(r, w).toArray()), rad = w.c === 'cat6' || w.c === 'dac' ? 0.008 : 0.005, y = 2.8 + (k++ % 8) * 0.014, hs = ceil.map(V4.WR.holderPos);
      const to = core ? corePortPoint(w.b.slice(2, w.b.lastIndexOf(':')), +w.b.slice(w.b.lastIndexOf(':') + 1)) : null;
      add(from, to, y, cableCol(w.c), rad, 0, 'net', w.c, { id: w.i, hs }); });
    if (r.mgmt && r.mgmt.wired && st.sites[curSite].gear.mgmtcore) add(rackPoint(r, [-0.224, RACK_H + 0.02, -RACK_D / 2 + 0.2]), new THREE.Vector3(V4.MGMTPOS.x, 1.0, V4.MGMTPOS.z + 0.3), 2.86, '#9b5cf0', 0.006, 0, 'mgmt', 'mgmt');
  });
  V4.buildBus();
}
function syncScene() {
  if (!Object.keys(world.cores).length) ['coreA', 'coreB'].forEach(k => buildCore(curSite + ':' + k));
  Object.keys(world.cores).forEach(id => { const s = coreSig(id); if (world.cores[id].userData.sig !== s) { world.cores[id].userData.sig = s; paintCore(id); } world.cores[id].userData.warn.visible = st.cores.find(c => c.id === id).broken; });
  const zs = curSite + JSON.stringify(st.zones) + JSON.stringify(st.extra) + st.racks.length; if (zs !== world.zoneSig) { world.zoneSig = zs; buildSlots(); }
  const as = curSite + JSON.stringify(st.zones) + JSON.stringify(st.extra) + JSON.stringify(st.contain); if (as !== world.aisleSig) { world.aisleSig = as; buildAisles(); }
  st.racks.filter(r => r.site === curSite).forEach(r => { const w = world.racks[r.id]; if (!w || w.sig !== rackSig(r)) buildRack(r); });
  st.infra.filter(x => x.site === curSite).forEach(x => { const w = world.infra[x.id]; if (!w || w.sig !== infraSig(x)) buildInfra(x); });
  const fs = curSite + st.fws.map(f => f.id + f.model + f.broken + f.site + (f.rack || '')).join(); if (fs !== world.fwSig) { world.fwSig = fs; buildFirewalls(); }
  const ds = curSite + JSON.stringify(st.sites[curSite].isp); if (ds !== world.ispSig) { world.ispSig = ds; drawDemarc(); }
  V4.syncYard();
  CAB.syncTrays();
  const cs = curSite + JSON.stringify(st.trays || 0) + JSON.stringify(st.bus) + (st.sites[curSite].gear.mgmtcore ? 'm' : '') + st.racks.filter(r => r.site === curSite).map(r => r.id + r.face + r.feeds.join() + JSON.stringify(r.taps || 0) + [0, 1].map(i => HSx.feedLive(st, r, i) ? 1 : 0).join('') + r.cool + JSON.stringify((r.wires || []).filter(w => (w.b && w.b[0] === 'c') || (w.h || []).some(h => h[0] === 'T'))) + (cableMode && cableMode.rack === r.id && cableMode.wid || '') + (r.mgmt && r.mgmt.wired ? 'w' : '') + r.bays.map(d => d && HSx.targetsOf(d).length ? HSx.cat(d.model).app : '').join('')).join('|');
  if (cs !== world.cableSig) { world.cableSig = cs; buildCables(); V4.WR.replan(); if (view) applyView(); }
}

// ---------- customer wall texture ----------
function shapePath(g, shape, x, y, s) {
  g.beginPath();
  if (shape === 'circle') g.arc(x, y, s, 0, Math.PI * 2);
  else if (shape === 'square') g.rect(x - s, y - s, s * 2, s * 2);
  else if (shape === 'triangle') { g.moveTo(x, y - s); g.lineTo(x + s, y + s * .85); g.lineTo(x - s, y + s * .85); g.closePath(); }
  else { for (let i = 0; i < 6; i++) { const a = Math.PI / 3 * i + Math.PI / 6; g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * s, y + Math.sin(a) * s); } g.closePath(); }
}
function slaPct(cu) { return cu.sla.totT ? cu.sla.upT / cu.sla.totT * 100 : 100; }
function drawWall() {
  const g = wallC.ctx, W = wallC.c.width, H = wallC.c.height;
  g.fillStyle = '#05080d'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#e8f1fb'; g.font = '700 36px "Chakra Petch", Inter'; g.textBaseline = 'top'; g.fillText('CUSTOMER WALL', 30, 20);
  const here = st.customers.filter(c => c.site === curSite), S = st.sites[curSite];
  g.fillStyle = '#9fb3cc'; g.font = '600 23px Inter';
  g.fillText(`${siteName(curSite)} · ${here.length} here · uplink ${(S.traffic || 0).toFixed(1)}/${S.cap || 0} Gbps · grid ${S.grid.up ? 'OK' : 'DOWN'} · PUE ${(S.pue || 0).toFixed(2)} · ${money((st.lastNet || 0) * 60)}/min net`, 380, 30);
  const cols = 4, cw = (W - 60) / cols, ch = 200;
  if (!here.length) { g.fillStyle = '#5d7391'; g.font = '600 32px Inter'; g.fillText('No customers at this site yet. Open the tablet [T] or press E here to sign one.', 30, 120); }
  here.slice(0, 8).forEach((cu, i) => {
    const x = 30 + (i % cols) * cw, y = 80 + Math.floor(i / cols) * (ch + 10);
    const open = cu.reqs.filter(r => r.open).length; const allOk = cu.apps.every(a => a.ok); const pct = slaPct(cu), risk = pct < cu.sla.target;
    const br = brandOf(cu), lt = logoImg(cu.name, br.key, drawWall), status = allOk ? (open || risk ? '#ffb020' : '#2fe08a') : '#ff5767';
    g.fillStyle = br.hex; roundRect(g, x, y, cw - 14, ch, 14); g.fill(); g.fillStyle = '#0c141f'; roundRect(g, x + 5, y + 70, cw - 24, ch - 75, 10); g.fill();
    if (lt.ready) g.drawImage(lt.im, x + 6, y + 4, 62, 62); g.fillStyle = status; g.beginPath(); g.arc(x + cw - 34, y + 22, 9, 0, 7); g.fill(); g.lineWidth = 4; g.strokeStyle = '#0a101a'; g.stroke();
    g.fillStyle = '#0a101a'; g.font = '700 26px "Chakra Petch", Inter'; g.fillText(cu.name, x + 78, y + 10, cw - 130);
    g.font = '700 17px Inter'; g.fillText(open ? `${open} request${open > 1 ? 's' : ''} · -${open * 25}%` : money(cu.rate * 60 || 0) + '/min', x + 78, y + 41);
    g.fillText(`${risk ? 'AT RISK ' : 'SLA '}${pct.toFixed(2)}%`, x + 206, y + 41, cw - 230);
    cu.apps.forEach((a, k) => {
      const ay = y + 76 + k * 40, A = HSx.APPS[a.type];
      g.fillStyle = A.color; shapePath(g, A.shape, x + 28, ay + 12, 10); g.fill();
      const p = Math.min(1, a.delivered / a.need);
      g.fillStyle = '#1b283b'; g.fillRect(x + 48, ay + 4, cw - 84, 14); g.fillStyle = a.ok ? A.color : '#ff5767'; g.fillRect(x + 48, ay + 4, (cw - 84) * p, 14);
      g.fillStyle = '#c7d6ea'; g.font = '600 16px Inter'; g.fillText(`${a.delivered.toLocaleString()} / ${a.need.toLocaleString()}${a.type === 'S' ? ' TB' : ' IOPS'} · load ${Math.round((a.util || 0) * 100)}% · VLAN ${a.vlan}`, x + 48, ay + 20);
    });
  });
  wallC.tex.needsUpdate = true;
}

// ---------- player ----------
const P = { pos: new THREE.Vector3(0, 1.7, 9), yaw: 0, pitch: -0.05 };
const keys = {};
let locked = false, playing = false, uiOpen = false, cableMode = null, speed = 1, talking = false;
function solids() {
  const out = []; OFFICE.solids().forEach(s => out.push(s));
  st.racks.filter(r => r.site === curSite).forEach(r => out.push([slotX(r.slot, r.zone), zZ(r.zone), RACK_W / 2, RACK_D / 2]));
  V4.solids().forEach(s => out.push(s));
  Object.values(CORES).forEach(p => out.push([p.x, p.z, 0.4, 0.6])); out.push([VANPOS.x, VANPOS.z, 1.1, 2.3]);
  st.fws.filter(f => f.site === curSite).forEach((f, i) => out.push([FWPOS[i].x, FWPOS[i].z, 0.3, 0.45]));
  return out;
}
function collide(p) {
  const R = 0.28; V4.bounds(p);
  for (const [x, z, hx, hz] of solids()) { const dx = p.x - x, dz = p.z - z, ox = hx + R - Math.abs(dx), oz = hz + R - Math.abs(dz);
    if (ox > 0 && oz > 0) { if (ox < oz) p.x += Math.sign(dx || 1) * ox; else p.z += Math.sign(dz || 1) * oz; } }
}
canvas.addEventListener('click', e => {
  if (playing && uiOpen && panelKind === 'server') { pickPart(e); return; }
  if (!playing || uiOpen) return;
  if (!locked) relock();
  if (locked) use();
});
document.addEventListener('pointerlockchange', () => { locked = document.pointerLockElement === canvas; if (locked) wantLock = false; else if (!uiOpen) freeLook = false; });
document.addEventListener('pointerlockerror', () => { if (playing && !uiOpen) wantLock = true; });
// Mouse look: after a panel or mini-game closes, take the mouse back so it turns the camera again without an extra click.
// If the browser refuses (it wants a fresh key press or click first), the next one retries.
// Until the lock is back, the mouse still turns the camera (freeLook), so leaving a menu never leaves the view stuck.
// Pressing Escape while walking frees the pointer on purpose and turns that off.
let wantLock = false, freeLook = false;
function relock() {
  if (touch || !playing || uiOpen || locked || !canvas.requestPointerLock) return;
  try { const r = canvas.requestPointerLock(); if (r && r.catch) r.catch(() => { if (playing && !uiOpen) wantLock = true; }); } catch (e) { wantLock = true; }
}
function relockSoon() { if (touch) return; freeLook = true; [40, 350, 1300].forEach(ms => setTimeout(relock, ms)); }
// any click outside the 3D view while no menu is open (top bar buttons, approval card, toasts) hands the mouse back too
document.addEventListener('click', e => { if (!playing || uiOpen || locked || touch || e.target === canvas) return; if (e.target.closest && e.target.closest('#bAV')) return; relockSoon(); });
addEventListener('focus', () => { if (playing && !uiOpen && !locked) relockSoon(); });
const retryLock = () => { if (wantLock) { wantLock = false; relock(); } };
addEventListener('keydown', e => { if (e.key !== 'Escape') retryLock(); });
addEventListener('pointerdown', retryLock);
let drag = null;
canvas.addEventListener('pointerdown', e => { if (!playing || uiOpen || locked) return; drag = { x: e.clientX, y: e.clientY, id: e.pointerId, moved: 0 }; });
addEventListener('pointermove', e => {
  if ((locked || freeLook && playing && !touch && !drag) && !uiOpen) { const sens = 0.0022 * camera.fov / FOV; P.yaw -= e.movementX * sens; P.pitch = Math.max(-1.3, Math.min(1.3, P.pitch - e.movementY * sens)); return; }
  if (drag && e.pointerId === drag.id) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.moved += Math.abs(dx) + Math.abs(dy); P.yaw -= dx * 0.005; P.pitch = Math.max(-1.3, Math.min(1.3, P.pitch - dy * 0.005)); drag.x = e.clientX; drag.y = e.clientY; }
});
addEventListener('pointerup', e => { if (drag && e.pointerId === drag.id) { if (drag.moved < 6 && !touch) use(); drag = null; } });
addEventListener('keydown', e => {
  if (!playing) return; const k = e.key.toLowerCase();
  if (k === 'escape') { if (miniOpen) return; if (cableMode) { if (cableMode.type === 'wire') HANDS.letGo(); else { cableMode = null; showMode(); } return; } if (uiOpen) closePanel(); else if (locked && document.fullscreenElement) document.exitPointerLock(); return; }
  if (uiOpen) { if (k === 't' && panelKind === 'tablet') closePanel(); return; }
  keys[k] = true; if (k === 'c' && !e.repeat) setCrouch(!crouch); if (k === 'z') zoomKey = true; if (k === 'e') use(); if (k === 'r' && !HANDS.cycle(lookHit) && lookHit && lookHit.kind === 'server' && !cableMode) openServer(lookHit.id); if (k === 't' && cableMode && cableMode.type === 'wire') { if (!e.repeat) HANDS.auto(lookHit); } else if (k === 't' || k === 'tab') { e.preventDefault(); openTablet(); } if (k === 'x' && !e.repeat && HANDS.back()) keys.x = false; if (k === 'q') ping(); if (k === 'g') cycleView(); if (k === 'f' && !e.repeat) toggleFull(); if (k === 'v' && !talking) { talking = true; if (NET.voice.room && !NET.voice.micOn) { talking = 'ptt'; void NET.voice.setMic(true); } }
});
const pttUp = () => { if (talking === 'ptt') void NET.voice.setMic(false); talking = false; };
addEventListener('keyup', e => { const k = e.key.toLowerCase(); keys[k] = false; if (k === 'z') zoomKey = false; if (k === 'v') pttUp(); });
// crouch (C toggles) and zoom (hold Z or the right mouse button; ZOOM toggles on a phone)
const EYE_Y = 1.7, CROUCH_Y = 0.85, FOV = 70, FOV_ZOOM = 26;
let crouch = false, zoomKey = false, zoomBtn = false, zoomTog = false;
const zooming = () => (zoomKey || zoomBtn || zoomTog) && !uiOpen;
function setCrouch(on) { crouch = on; const b = $('tCrouch'); if (b) b.classList.toggle('pri', on); }
canvas.addEventListener('contextmenu', e => e.preventDefault());
addEventListener('mousedown', e => { if (e.button === 2 && playing && !uiOpen) zoomBtn = true; });
addEventListener('mouseup', e => { if (e.button === 2) zoomBtn = false; });
addEventListener('blur', () => { zoomKey = zoomBtn = false; });
function poseTick(dt) {
  if (!uiOpen) { const ty = crouch ? CROUCH_Y : EYE_Y; P.pos.y += (ty - P.pos.y) * Math.min(1, dt * 10); }
  const tf = zooming() ? FOV_ZOOM : FOV; if (Math.abs(camera.fov - tf) > 0.05) { camera.fov += (tf - camera.fov) * Math.min(1, dt * 12); camera.updateProjectionMatrix(); }
}
const stickV = { x: 0, y: 0 };
if (touch) {
  const stick = $('stick'), knob = $('knob'); let sid = null, c0 = null;
  stick.addEventListener('pointerdown', e => { sid = e.pointerId; const r = stick.getBoundingClientRect(); c0 = { x: r.left + r.width / 2, y: r.top + r.height / 2 }; stick.setPointerCapture(sid); });
  stick.addEventListener('pointermove', e => { if (e.pointerId !== sid) return; let dx = e.clientX - c0.x, dy = e.clientY - c0.y; const L = Math.hypot(dx, dy), m = 50; if (L > m) { dx *= m / L; dy *= m / L; } stickV.x = dx / m; stickV.y = dy / m; knob.style.transform = `translate(${dx}px,${dy}px)`; });
  const end = () => { sid = null; stickV.x = stickV.y = 0; knob.style.transform = ''; }; stick.addEventListener('pointerup', end); stick.addEventListener('pointercancel', end);
  $('tCrouch').onclick = () => setCrouch(!crouch); $('tZoom').onclick = () => { zoomTog = !zoomTog; $('tZoom').classList.toggle('pri', zoomTog); };
  $('tAuto').onclick = () => HANDS.auto(lookHit); $('tType').onclick = () => HANDS.cycle(lookHit); $('tBack').onclick = () => { if (!HANDS.back()) { const t = HANDS.target(lookHit); if (t) HANDS.remove(t); } };
  $('tUse').onclick = () => use(); $('tView').onclick = () => cycleView(); $('tTab').onclick = () => openTablet(); $('tPing').onclick = () => ping();
  $('tTalk').onpointerdown = () => { if (NET.voice.room && !NET.voice.micOn) { talking = 'ptt'; void NET.voice.setMic(true); } }; $('tTalk').onpointerup = pttUp;
}

// ---------- looking + using (ports are picked from where the crosshair hits the faceplate) ----------
const ray = new THREE.Raycaster(); ray.far = 5.5;
let lookHit = null, lookPort = -1, lookSw = null, hlKey = '', lookPoint = null;
function updateLook() {
  ray.setFromCamera({ x: 0, y: 0 }, camera);
  const handsOn = cableMode && cableMode.type === 'wire', h = ray.intersectObjects(hitList, false).find(q => handsOn || q.object.userData.hit.kind !== 'hook');
  lookHit = h ? h.object.userData.hit : null; lookPort = -1; lookSw = null; if (!cableMode) lookPoint = h ? h.point.clone() : null;
  if (lookHit && lookHit.kind === 'coreface' && h.uv) lookPort = portAt(coreRect, CORE_N, h.uv);
  V4.markHook(handsOn && lookHit && lookHit.kind === 'hook' ? lookHit : null);
  if (lookHit && (lookHit.kind === 'sw' || lookHit.kind === 'panel')) { const r = HSx.rack(st, lookHit.rack); lookSw = r ? V4.portAtPoint(r, lookHit.sw || 'panel', h.point, lookHit.id) : null; V4.highlight(r, lookSw && lookSw.pos); } else V4.highlight(null);
  const key = lookHit && lookHit.kind === 'coreface' ? 'coreface' + lookHit.id + ':' + lookPort : '';
  if (key !== hlKey) { const [pk, pid] = hlKey.split(':')[0].match(/^(coreface)(.*)$/)?.slice(1) || []; if (pk === 'coreface') paintCore(pid);
    hlKey = key; if (key) paintCore(lookHit.id, lookPort); }
  if (touch) { const c = handsOn, t = !c && !uiOpen && HANDS.target(lookHit); $('tAuto').style.display = c ? '' : 'none'; $('tType').style.display = c && !cableMode.wid ? '' : 'none'; $('tBack').style.display = c || t ? '' : 'none'; ['tPing', 'tTab', 'tTalk'].forEach(i => { $(i).style.display = c ? 'none' : ''; }); $('tBack').textContent = c ? 'BACK' : t && t.mod ? 'MODULE OUT' : 'CABLE OUT'; }
  const L = $('look');
  if (!lookHit || uiOpen) { L.style.display = 'none'; return; }
  const lt = lookText(lookHit); L.style.display = lt ? 'block' : 'none'; if (L.dataset.t !== lt) { L.dataset.t = lt; L.innerHTML = lt; }
}
const TOUCH_KEY = { E: 'USE', T: 'AUTO ROUTE', R: 'CABLE TYPE', X: 'BACK' };   // on a phone the cable hints name the buttons
const K = k => `<i class="k">${k}</i>`, KT = k => K(touch && TOUCH_KEY[k] || k);
const red = s => `<span style="color:#ff8a96">${s}</span>`, amb = s => `<span style="color:#ffcf73">${s}</span>`, grn = s => `<span style="color:#7dffbe">${s}</span>`;
const swName = (k, r) => { if (k === 'B') return 'ToR B (backup)'; if (k === 'M') return 'management switch'; if (k === 'A') return 'ToR A (primary)'; const s = r && swAt(r, k); return s ? `switch at U${s.u} (${HSx.swSide(r, k) === 'A' ? 'primary' : 'backup'})` : 'switch'; };
const cabName = ct => ({ cat6: 'Cat6', dac: 'DAC', mmf: 'multimode fiber', smf: 'single-mode fiber' }[ct] || ct);
const jackState = (r, d) => { const n = (d.links || []).filter(Boolean).length, t = (d.links || []).length, net = HSx.netOf(st, r, d); return n ? `${n}/${t} jacks${net.dual ? ' · A+B' : ''} · ${net.gbps === Infinity ? 'linked' : net.gbps + 'G'}` : red('no network cable'); };
function lookText(h) {
  if (cableMode) {
    const m = cableMode;
    if (m.type === 'wire') return HANDS.heldText(h);
    if (m.type === 'tap') return h.kind === 'bus' && h.side === m.side && h.zone === HSx.rack(st, m.rack).zone ? `${K('E')} Clip a tap box onto <b>busway ${m.side}</b> for rack ${HSx.rack(st, m.rack).label}` : `Look up at busway ${m.side} over the back of this row · ${K('Esc')} cancel`;
    if (m.type === 'run') { if (h.kind !== 'swg') return `Walk to the switchgear${m.side ? ' ' + m.side : ''} in the yard · ${K('Esc')} cancel`; const side = m.side || h.side; if (m.side && h.side !== m.side) return amb('That is switchgear ' + h.side + '. This run belongs to side ' + m.side);
      const info = HSx.runInfo(st, curSite, side, m.from, 'swg'); return !info ? amb('That run does not fit here') : info.done ? amb('That run is already pulled') : `${K('E')} Pull the run: <b>${info.len} m · ${money(HSx.runPrice(info))}</b>`; }
    if (h.kind === 'cool') return `${K('E')} Plug the cooling line into <b>${esc(h.id)}</b>`;
    return `Look at a cooling unit · ${K('Esc')} cancel`;
  }
  const S = st.sites[curSite], ours = HANDS.text(h); if (ours != null) return ours;
  if (h.kind === 'server' || h.kind === 'srvback') { const d = HSx.device(st, h.id), r = HSx.rack(st, h.rack); if (!d || !r) return ''; const c = HSx.cat(d.model), sp = HSx.spec(d);
    const own = d.assign && d.assign !== 'agent' ? custById(d.assign.cust) : null; return `${own ? `<span style="display:flex;align-items:center;justify-content:center;gap:8px;margin-bottom:5px">${cuLogo(own, 30)}<b style="color:${brandOf(own).hex};font-size:15px">${esc(own.name)}</b></span>` : ''}<b>${esc(c.name)}</b> · ${sp.tb ? sp.tb + ' TB' : sp.iops.toLocaleString() + ' IOPS'} · ${Math.round(HSx.devWatts(d))} W · load ${Math.round((d.util || 0) * 100)}% · ${d.psu === 2 ? 'dual PSU' : amb('single PSU')} · ${jackState(r, d)}${d.setup === false ? ' · ' + amb('needs setup') : ''}${d.hung ? ' · ' + red('not responding') : ''}<br>${K('E')} Open rack${h.kind === 'server' ? ` · ${K('R')} Slide out for upgrades` : ' · the network jacks are here on the back'}`; }
  if (h.kind === 'mjack') { const d = HSx.device(st, h.id), r = HSx.rack(st, h.rack); if (!d || !r) return ''; return d.mg != null ? `<b>Management jack</b> · purple cable to port ${d.mg + 1} · ${HSx.managed(st, r, d) ? grn('remote tools live') : amb('no path to the management core yet')}` : `<b>Management jack</b> · empty: no remote tools, technicians skip this server<br>${r.mgmt ? amb('The management switch is full') : amb('Mount a management switch and this cable plugs itself in')}`; }
  if (h.kind === 'panel') return `<b>Patch panel</b> · each port on top is joined to the one under it · ${K('E')} Open rack`;
  if (h.kind === 'sw') { const r = HSx.rack(st, h.rack), T = r && swAt(r, h.sw); if (!T) return ''; const did = h.sw === 'M' && lookSw && T.ports[lookSw.i], d = did && HSx.device(st, did);
    return `<b>${swName(h.sw, r)}${d ? ' port ' + (lookSw.i + 1) : ''}</b> · ${d ? esc(HSx.cat(d.model).name) + ' U' + (r.bays.indexOf(d) + 1) : esc(HSx.cat(T.model).name)}${T.broken ? ' · ' + red('FAILED') : ''} · ${K('E')} Open rack`; }
  if (h.kind === 'swslot') return `<b>Empty switch space</b> · a switch goes in any free U, ports facing the back · ${K('E')} Open rack`;
  if (h.kind === 'gear') { const r = HSx.rack(st, h.rack), x = r && (r.gear || []).find(q => q.id === h.id); if (!x) return ''; const c = HSx.cat(x.model), fw = h.fw ? st.fws.find(f => f.id === x.id) : null;
    return `<b>${esc(c.name)}</b> · U${x.u}${HSx.uOf(x.model) > 1 ? ' to U' + (x.u + HSx.uOf(x.model) - 1) : ''} · ${fw ? (fw.broken ? red('failed') : HSx.fwPowered(st, fw) ? 'filtering traffic' : red('no power')) : x.broken ? red('failed') : r.hold ? amb('holding the rack · ' + Math.round(x.charge * 100) + '%') : 'charged ' + Math.round(x.charge * 100) + '%'}<br>${K('E')} Open rack`; }
  if (h.kind === 'rack') { const r = HSx.rack(st, h.id); if (!r) return ''; const s = HSx.rackStatus(st, r); return `<b>${r.nick ? esc(r.nick) + ' · rack ' + r.label : 'Rack ' + r.label}</b> · ${HSx.usedU(r)}/42U used · ${r.temp.toFixed(0)}°C · ${(HSx.rackHeat(st, r)).toFixed(1)} kW heat${HSx.rackWrong(r) ? ' · ' + red('facing the hot aisle') : ''} · ${s ? amb(esc(s)) : grn('Online')}<br>${K('E')} Open rack`; }
  if (h.kind === 'slot' && readyKit()) return `Empty slot ${h.zone}${h.slot + 1} · ${K('E')} <b>Unpack ordered rack kit here</b>`;
  if (h.kind === 'slot') return `Empty slot ${h.zone}${h.slot + 1} · arrow = front faces the cold aisle · ${K('E')} Place rack (${money(HSx.cat('rack1').price)})`;
  if (h.kind === 'floor') { const z = zoneOf(h.zone); return `<b>Buy floor space</b> · ${z.name} grows to ${HSx.zoneSlots(st, z.id) + HSx.FLOOR_STEP} of ${z.max} rack slots · ${K('E')} Buy (${money(HSx.floorPrice(st, z.id))})`; }
  if (h.kind === 'locked') { const z = HSx.ZONES.find(z => z.id === h.zone); return `<b>${z.name}</b> locked · needs level ${z.lvl} and ${money(z.price)}${st.level >= z.lvl ? '<br>' + K('E') + ' Unlock' : ''}`; }
  if (h.kind === 'ups') { const x = HSx.infra(st, h.id), c = HSx.cat(x.model); return `<b>${c.name}</b> · side ${x.side || 'A'} · ${(x.load || 0).toFixed(1)}/${c.kw} kW · battery ${(x.charge * 100).toFixed(0)}% (health ${(x.health * 100).toFixed(0)}%)${x.wired === false ? ' · ' + amb('no run from the switchgear yet') : ''}${x.broken ? ' · ' + red('FAILED') : x.tripped ? ' · ' + amb('TRIPPED') : x.out ? ' · ' + red('EMPTY') : ''}<br>${K('E')} Open`; }
  if (h.kind === 'gen') { const x = HSx.infra(st, h.id), c = HSx.cat(x.model); return `<b>${c.name}</b> · ${x.state === 'run' ? grn('running') : x.state === 'starting' ? amb('starting ' + x.startLeft + 's') : 'standby'} · fuel ${(x.fuel * 100).toFixed(0)}% · weather wear ${Math.round((x.wear || 0) * 100)}%${x.broken ? ' · ' + red('BROKEN') : ''}<br>${K('E')} Open`; }
  if (h.kind === 'heat') { const x = HSx.infra(st, h.id), c = HSx.cat(x.model); return `<b>${c.name}</b> · rejects up to ${c.kw} kW of heat for the chilled-water loop · yard total ${(S.heatLoad || 0).toFixed(0)}/${(S.heatCap || 0).toFixed(0)} kW · weather wear ${Math.round((x.wear || 0) * 100)}%${x.broken ? ' · ' + red('BROKEN') : ''}<br>${K('E')} Open`; }
  if (['solar', 'battery'].includes(h.kind)) { const x = HSx.infra(st, h.id); return `<b>${HSx.cat(x.model).name}</b><br>${K('E')} Open`; }
  if (h.kind === 'cool') { const x = HSx.infra(st, h.id), c = HSx.cat(x.model); return `<b>${c.name}</b> · heat ${(x.heat || 0).toFixed(1)}/${(x.cap || 0).toFixed(1)} kW · up to ${c.dens} kW per rack${c.liquid ? '' : ' · filter ' + (x.filter * 100).toFixed(0) + '%'}${!x.pipe ? ' · ' + red('no pipes to the yard loop') : ''}${x.broken ? ' · ' + red('BROKEN') : ''}<br>${K('E')} Open`; }
  if (h.kind === 'core' || h.kind === 'coreface') { const c = st.cores.find(c => c.id === h.id); const n = coreWires(h.id).length;
    return `<b>${c.name}</b> · ${n}/${CORE_N} ports used${lookPort >= 0 ? ' · port ' + (lookPort + 1) + ' is free' : ''} · ${c.broken ? red('DOWN, reboot needed') : 'healthy'}<br>${K('E')} ${c.broken ? 'Reboot' : 'Inspect'}`; }
  if (h.kind === 'tx') { const sd = S.pw[h.side]; return sd.tx < 0 ? `<b>Transformer pad ${h.side}</b> · empty · a second utility feed makes side ${h.side} of the power path<br>${K('E')} Power` : `<b>${HSx.TX[sd.tx].n}</b> · side ${h.side} · ${(sd.load || 0).toFixed(1)}/${HSx.TX[sd.tx].kw} kW${sd.run.tx ? '' : ' · ' + amb('no run to the switchgear yet')}<br>${K('E')} ${sd.run.tx ? 'Power' : 'Start a power run from here'}`; }
  if (h.kind === 'swg') { const sd = S.pw[h.side], trip = sd.trip.util || sd.trip.gen; return `<b>Switchgear ${h.side}</b> · on ${sd.pos === 'gen' ? amb('GENERATOR') : 'utility'} · ${(sd.load || 0).toFixed(1)} kW · utility breaker ${HSx.BREAKERS[sd.bk.util].a} A · generator breaker ${HSx.BREAKERS[sd.bk.gen].a} A${trip ? ' · ' + red('BREAKER TRIPPED') : ''} · grid ${S.grid.up ? 'on' : red('DOWN')}<br>${trip ? `${K('E')} Reset the breaker` : sd.ats ? `Automatic transfer switch · ${K('E')} Power` : (!S.grid.up || sd.pos === 'gen') ? `${K('E')} <b>Throw the transfer lever to ${sd.pos === 'gen' ? 'UTILITY' : 'GENERATOR'}</b>` : `Manual transfer lever · ${K('E')} Power`}`; }
  if (h.kind === 'tank') return `<b>Fuel tank</b> · ${Math.round((S.tank || 0) * 100)}% · tops the generators up through the fuel line<br>${S.truck ? amb('Fuel truck on its way') : (S.tank || 0) > 0.95 ? 'Full' : `${K('E')} Order a fuel delivery (${money(HSx.fuelPrice(st, curSite))})`}`;
  if (h.kind === 'bus') { const b = st.bus[h.zone + ':' + h.side]; return `<b>Busway ${h.side}</b> over ${zoneOf(h.zone).name} · fed from ${b ? esc(b.ups) : '?'} · clip a tap box above a rack and plug that side's power strip in<br>${K('E')} Power`; }
  if (h.kind === 'tap') { const r = HSx.rack(st, h.rack), t = r && (r.taps || {})[h.side]; if (!r) return ''; return `<b>Tap box ${h.side}</b> for rack ${r.label}${t ? ' · ' + HSx.TAPS[t.t].a + ' A (' + HSx.TAPS[t.t].kw + ' kW)' : ''}${t && t.trip ? ' · ' + red('TRIPPED') + `<br>${K('E')} Reset` : `<br>${K('E')} Open rack`}`; }
  if (h.kind === 'desk') return `<b>Command desk</b> · four monitors that show every site · ${K('E')} Sit down and run the whole company from here`;
  if (h.kind === 'bench') return `<b>Workbench and spares shelves</b> · ${HSx.spareCount(st)} of ${st.shelves * HSx.SHELF_PARTS} parts · ${K('E')} Spare parts`;
  if (h.kind === 'tote') { const o = (st.orders || []).find(x => x.id === h.id); return o ? `<b>Delivered:</b> ${o.n} x ${esc(HSx.PARTS[o.slot][o.tier].n)} · ${K('E')} Carry to the spares shelves` : ''; }
  if (h.kind === 'mgmtcore') return `<b>Management core</b> · its own network: remote tools work even when the main network is down · ${K('E')} Remote tools`;
  if (h.kind === 'van') return `<b>Service van</b> · drive to another site · ${K('E')} Sites`;
  if (h.kind === 'wall') return `<b>Customer wall</b> · ${K('E')} Customers`;
  if (h.kind === 'isp') return `<b>Internet providers</b> at ${siteName(curSite)} · ${(st.sites[curSite].traffic || 0).toFixed(1)}/${st.sites[curSite].cap} Gbps · ${K('E')} Network`;
  if (h.kind === 'firewall') { const f = st.fws.find(x => x.id === h.id); return `<b>${HSx.cat(f.model).name}</b>${st.fws.filter(x => x.site === curSite).length > 1 ? ' · HA pair' : ' · no standby'} · ${f.broken ? red('FAILED') : 'healthy'} · ${K('E')} Network`; }
  return '';
}
function use() {
  if (!playing || uiOpen || !lookHit) return; const h = lookHit, S = st.sites[curSite];
  const done = () => { cableMode = null; showMode(); syncScene(); };
  if (cableMode) {
    const m = cableMode;
    if (m.type === 'wire') { HANDS.useHeld(h); return; }
    if (m.type === 'tap') { const r = HSx.rack(st, m.rack); if (h.kind !== 'bus' || h.side !== m.side || h.zone !== r.zone) { toast(`Look up at busway ${m.side} over the back of this row`, 'warn'); return; }
      if (HSx.tapRack(st, m.rack, m.side, m.tier)) toast(`Tap box ${m.side} clipped on and rack ${r.label}'s ${m.side} strip plugged in`, 'good'); else toast('Could not fit the tap box (money?)', 'bad'); done(); return; }
    if (m.type === 'run') { if (h.kind !== 'swg' || (m.side && h.side !== m.side)) { toast('Walk to the switchgear in the yard and aim at it', 'warn'); return; } const side = m.side || h.side, info = HSx.runInfo(st, curSite, side, m.from, 'swg');
      if (info && !info.done) approve(HSx.runPrice(info), 'a power run', () => { if (HSx.buyRun(st, curSite, side, m.from, 'swg')) toast(`Power run pulled: ${info.len} m`, 'good'); else toast('Not enough money', 'bad'); }); else toast('That run is already there', 'warn'); done(); return; }
    if (h.kind !== 'cool') { toast('That is not a cooling unit', 'warn'); return; }
    if (HSx.cable(st, m.rack, 'cool', h.id)) toast(`Cooling line run: ${HSx.rack(st, m.rack).label} → ${h.id}`, 'good'); else toast('Could not plug in there', 'bad');
    done(); return;
  }
  if (!(h.kind === 'coreface' && (st.cores.find(c => c.id === h.id) || {}).broken) && HANDS.use(h)) return;
  if (h.kind === 'rack' || h.kind === 'panel' || h.kind === 'server' || h.kind === 'srvback' || h.kind === 'swslot' || h.kind === 'gear') openRack(h.rack || h.id, h.rack && (h.kind === 'server' || h.kind === 'srvback') ? 'dev:' + h.id : h.rack && (h.kind === 'gear' || h.kind === 'panel') ? 'gear:' + h.id : h.kind === 'swslot' && h.sw ? 'sw' + h.sw : null);
  else if (h.kind === 'mjack') openRack(h.rack, 'dev:' + h.id);
  else if (h.kind === 'sw') openRack(h.rack, 'sw' + h.sw);
  else if (h.kind === 'slot' && readyKit()) { const r = HSx.placeKit(st, readyKit().id, h.zone, h.slot); if (r) { toast('Kit unpacked into ' + r.label + '. Servers come pre-patched. Clip on a tap box, run cooling and uplinks, then set the servers up.', 'good'); syncScene(); } }
  else if (h.kind === 'slot') { const r = HSx.buyRack(st, h.zone, h.slot, 'rack1'); if (r) { toast('Rack ' + r.label + ' placed facing the cold aisle. Open it to add switches and servers.', 'good'); syncScene(); } else toast('Not enough money', 'bad'); }
  else if (h.kind === 'floor') { const z = zoneOf(h.zone), p = HSx.floorPrice(st, z.id); approve(p, z.name + ' floor', () => { if (HSx.buyFloor(st, z.id)) { toast(`${z.name} now has ${HSx.zoneSlots(st, z.id)} rack slots`, 'good'); syncScene(); } else toast('Not enough money', 'bad'); }); }
  else if (h.kind === 'locked') { const z = zoneOf(h.zone); approve(z.price, z.name, () => { if (HSx.unlockZone(st, h.zone)) syncScene(); else toast('Need the level and the money first', 'warn'); }); }
  else if (['ups', 'gen', 'cool', 'solar', 'battery', 'heat'].includes(h.kind)) openInfra(h.id);
  else if (h.kind === 'core' || h.kind === 'coreface') openCore(h.id);
  else if (h.kind === 'tx') { const sd = S.pw[h.side]; if (sd.tx >= 0 && !sd.run.tx) { cableMode = { type: 'run', from: 'tx', side: h.side }; showMode(); } else openTablet('power'); }
  else if (h.kind === 'swg') { const sd = S.pw[h.side];
    if (sd.trip.util || sd.trip.gen) { HSx.resetSide(st, curSite, h.side, sd.trip.util ? 'util' : 'gen'); toast(`Switchgear ${h.side}: breaker reset`, 'good'); syncScene(); }
    else if (!sd.ats && (!S.grid.up || sd.pos === 'gen')) { if (HSx.throwLever(st, curSite, h.side)) { toast(`Transfer lever ${h.side} thrown to ${S.pw[h.side].pos === 'gen' ? 'GENERATOR' : 'UTILITY'}`, 'good'); syncScene(); } }
    else openTablet('power'); }
  else if (h.kind === 'tank') { if (S.truck) toast('The fuel truck is already on its way', 'warn'); else if ((S.tank || 0) > 0.95) toast('The tank is full'); else approve(HSx.fuelPrice(st, curSite), 'a fuel delivery', () => { if (HSx.orderFuel(st, curSite)) { toast('Fuel truck ordered', 'good'); syncScene(); } else toast('Not enough money', 'bad'); }); }
  else if (h.kind === 'bus') openTablet('power');
  else if (h.kind === 'tap') { const r = HSx.rack(st, h.rack), t = r && (r.taps || {})[h.side]; if (t && t.trip) { HSx.resetTap(st, r.id, h.side); toast(`Tap box ${h.side} reset`, 'good'); syncScene(); } else if (r) openRack(r.id, 'power'); }
  else if (h.kind === 'desk') openDesk();
  else if (h.kind === 'bench') openTablet('parts');
  else if (h.kind === 'tote') { if (HSx.stockOrder(st, h.id)) { toast('Parts carried to the spares shelves', 'good'); syncScene(); } else toast('The shelves are full. Build another shelf at the workbench or sell some spares.', 'warn'); }
  else if (h.kind === 'mgmtcore') openTablet('remote');
  else if (h.kind === 'wall') openTablet('customers');
  else if (h.kind === 'van') openTablet('sites');
  else if (h.kind === 'firewall' || h.kind === 'isp') openTablet('network');
}
function showMode() {
  const m = $('mode'); if (!cableMode) { m.style.display = 'none'; return; }
  const c = cableMode, r = c.rack && HSx.rack(st, c.rack);
  const txt = c.type === 'wire' ? HANDS.modeText()
    : c.type === 'tap' ? `Holding a tap box for ${r.label}. Look up at busway ${c.side} over the back of the row and press E.`
    : c.type === 'run' ? `Pulling a power run from ${c.from === 'tx' ? 'transformer ' + c.side : c.from === 'gen' ? 'the generators' : c.from.slice(4)}. Walk to the switchgear${c.side ? ' ' + c.side : ''} in the yard and press E.`
    : `Running a cooling line from ${r.label}. Walk to a cooling unit and press E.`;
  m.style.display = 'block'; m.textContent = txt + (c.type === 'wire' ? '' : ' Esc cancels.');
}

function setWire(m) { const was = cableMode; cableMode = m ? { ...m } : null; if (!m && was) lookPoint = null; showMode(); syncScene(); if (uiOpen) refreshPanel(); }
const HANDS = installHands({ HSx, V4, K: KT, touch, red, amb, money, swName, esc, play: n => SFX.play(n), toast: (t, k) => toast(t, k), get st() { return st; }, get mode() { return cableMode; }, setMode: setWire, get lookSw() { return lookSw; }, get lookPort() { return lookPort; }, sync: () => syncScene(), replan: () => V4.WR.replan() });

// ---------- panels ----------
let panelKind = null, panelArg = null, panelTick = 0, panelHover = false, panelTouch = 0;
const openBays = new Set(), closedBays = new Set(); const rackSel = {};
$('panel').addEventListener('pointerenter', () => panelHover = true); $('panel').addEventListener('pointerleave', () => panelHover = false);
$('panel').addEventListener('pointerdown', () => panelTouch = performance.now(), true);
const panelBusy = () => panelHover || performance.now() - panelTouch < 2500 || /SELECT|INPUT/.test((document.activeElement || {}).tagName || '') || (panelKind === 'tablet' && /shop|network/.test(panelArg || tabletTab));
function openPanel(kind, arg, html) { panelKind = kind; panelArg = arg; uiOpen = true; if (locked) document.exitPointerLock(); $('panelBody').innerHTML = html; $('panelBody').scrollTop = 0; $('panel').classList.add('show'); bindPanel(); }
function closePanel() { const was = uiOpen, srv = panelKind === 'server'; $('panel').classList.remove('show'); $('panel').classList.remove('side'); $('panel').classList.remove('wide'); $('panel').classList.remove('desk'); uiOpen = false; panelKind = null;
  if (srv) { pulledDev = null; if (srvBack) { P.pos.copy(srvBack.pos); P.yaw = srvBack.yaw; P.pitch = srvBack.pitch; srvBack = null; } syncScene(); }
  if (was) relockSoon(); }
$('panel').addEventListener('click', e => { if (e.target.id === 'panel') closePanel(); });
function refreshPanel() { if (!uiOpen) return; const sc = $('panelBody').scrollTop, rp0 = $('panelBody').querySelector('.rkpane'), rs = rp0 ? rp0.scrollTop : 0; const map = { rack: rackHTML, infra: infraHTML, core: coreHTML, tablet: tabletHTML, server: serverHTML, desk: deskHTML }; if (map[panelKind]) { $('panelBody').innerHTML = map[panelKind](panelArg); bindPanel(); $('panelBody').scrollTop = sc; const rp1 = $('panelBody').querySelector('.rkpane'); if (rp1) rp1.scrollTop = rs; } }
function act(fn) { return () => { fn(); syncScene(); refreshPanel(); }; }
const shapeSVG = (t) => { const A = HSx.APPS[t]; const p = { hexagon: '<polygon points="7,0 13,3.5 13,10.5 7,14 1,10.5 1,3.5"/>', circle: '<circle cx="7" cy="7" r="6"/>', triangle: '<polygon points="7,1 13,13 1,13"/>', square: '<rect x="1" y="1" width="12" height="12"/>' }[A.shape]; return `<svg class="shape" viewBox="0 0 14 14" aria-hidden="true" fill="${A.color}">${p}</svg>`; };
function targetsFor(type) { const out = [['idle', 'Idle · rents on spot market']]; st.customers.forEach(cu => cu.apps.forEach((a, i) => { if (a.type === type) out.push([cu.id + ':' + i, `${cu.name} · app ${i} (${HSx.APPS[a.type].name})`]); })); if (type === 'G') out.push(['agent', 'Agent Ops (AI products)']); return out; }
const pct = (a, b) => Math.min(100, (a || 0) / (b || 1) * 100);
const bar = (v, max, col) => `<div class="bar"><i style="width:${pct(v, max)}%;background:${col || 'var(--cy)'}"></i></div>`;
function swPortMap(r, k) {
  const T = swAt(r, k), n = T.ports.length, ups = k === 'M' ? 0 : 4; let cells = '';
  const order = []; for (let i = 0; i < n; i += 2) order.push(i); for (let i = 1; i < n; i += 2) order.push(i); for (let i = n; i < n + ups; i++) order.push(i);
  for (const i of order) { const up = i >= n, key = `${up ? 'u' : 's'}:${k}:${up ? i - n : i}`, w = k === 'M' ? null : HSx.wireAt(r, key), d = k === 'M' && T.ports[i] && HSx.device(st, T.ports[i]), far = w && (w.a === key ? w.b : w.a), on = w || d;
    const ttl = `${up ? 'U' + (i - n + 1) : 'Port ' + (i + 1)}${d ? ': ' + HSx.cat(d.model).name + ' U' + (r.bays.indexOf(d) + 1) : w ? ': ' + cabName(w.c) + ' to ' + HANDS.portName(r, far) : ' free'}`;
    cells += `<span title="${esc(ttl)}" style="grid-column:${up ? n / 2 + 1 + (i - n) : Math.floor(i / 2) + 1};grid-row:${up ? '1 / span 2' : i % 2 + 1};display:grid;place-items:center;height:${up ? 44 : 21}px;border-radius:3px;font:700 9px Inter;background:${on ? (d ? '#9b5cf0' : cableCol(w.c)) : '#0b0e12'};color:${on ? '#fff' : '#5d6b7c'};border:1px solid ${w && !far ? '#ffb020' : up ? '#5d7391' : '#2b3746'};${up && i === n ? 'margin-left:8px' : ''}">${up ? 'U' + (i - n + 1) : i + 1}</span>`; }
  return `<div style="overflow-x:auto"><div style="display:grid;grid-template-columns:repeat(${n / 2},minmax(20px,1fr))${ups ? ' repeat(4,34px)' : ''};gap:2px;min-width:${n / 2 * 22 + (ups ? 150 : 0)}px">${cells}</div></div>`;
}
const sbtn = 'style="min-height:30px;padding:0 8px;font-size:12px"';
const torModels = () => ['tor1', 'tor2', 'tor3'];
// true when the cable tray over the row (or the lack of one) is what limits this rack's uplink
const trayHeld = r => { const cap = HSx.trayCap(st, r.zone); return isFinite(cap) && (r.link || 0) >= cap && HSx.allSw(r).some(s => s.up && s.up.filter(Boolean).length > (cap <= 10 ? 1 : 0) && (r.gbps || 0) > cap * 0.8); };
function trayLine(zid) { const lvl = HSx.trayLvl(st, zid), T = HSx.TRAYS, nx = T[lvl + 1];
  return `<p style="margin:8px 0 4px;font-size:13px"><b>Cables:</b> ${esc(T[lvl].name)} · ${isFinite(T[lvl].gbps) ? 'uplinks capped at ' + T[lvl].gbps + ' Gbps per rack' : 'no speed limit'}</p>${nx ? `<button data-tray="${zid}" ${st.money >= nx.price ? '' : 'disabled'}>${esc(nx.name)} ${money(nx.price)}</button>` : ''}`; }
function rackHTML(rid) {
  const r = HSx.rack(st, rid); if (!r) return ''; const s = HSx.rackStatus(st, r); const cool = r.cool && HSx.infra(st, r.cool); const cc = cool && HSx.cat(cool.model), S = st.sites[r.site];
  const models = ['web1', 'db1', 'gpu1', 'sto1', 'web2', 'db2', 'sto2', 'gpu2', 'web3'].filter(m => HSx.unlocked(st, m));
  const heat = HSx.rackHeat(st, r), wrong = HSx.rackWrong(r), empty = HSx.rackFreeU(r);
  const uSpan = (i, n) => 'U' + (i + 1) + (n > 1 ? ' to U' + (i + n) : '');
  const moveRow = (id, model, at) => { const n = HSx.uOf(model), opts = []; for (let j = 0; j + n <= HSx.RACK_U; j++) if (j !== at && HSx.fitsAt(r, j, n, id)) opts.push(j);
    return `<div class="row" style="margin-top:6px"><b>Position</b> <span class="tag">${uSpan(at, n)}</span>${opts.length ? `<label class="tag" for="mv${id}">Move to</label><select id="mv${id}">${opts.map(j => `<option value="${j + 1}">${uSpan(j, n)}</option>`).join('')}</select><button data-move="${id}" ${sbtn}>Move</button>` : '<span style="color:var(--mut);font-size:12px">no other free space this size</span>'}</div>`; };
  // sell a server or carry it to another rack at this site without leaving the rack screen
  const otherRow = d => { const n = HSx.uOf(d.model), to = st.racks.filter(q => q.site === r.site && q !== r && HSx.freeU(q, n) >= 0);
    return `<div class="row" style="margin-top:6px"><b>This server</b> <button data-sell="${d.id}" ${sbtn}>Sell ${money(HSx.sellValue(st, d))}</button>${to.length ? `<label class="tag" for="mr${d.id}">Move to rack</label><select id="mr${d.id}">${to.map(q => `<option value="${q.id}">${esc(q.label)} · ${HSx.rackFreeU(q)}U free</option>`).join('')}</select><button data-moverack="${d.id}" ${sbtn}>Move</button>` : '<span style="color:var(--mut);font-size:12px">no other rack here has room</span>'}</div>`; };
  const bayList = r.bays.map((d, i) => {
    if (!d) return '';
    const c = HSx.cat(d.model), sp = HSx.spec(d); const cur = d.assign ? (d.assign === 'agent' ? 'agent' : d.assign.cust + ':' + d.assign.app) : 'idle';
    const cu = d.assign && d.assign !== 'agent' ? st.customers.find(x => x.id === d.assign.cust) : null;
    const ip = cu ? `${HSx.serverIp(cu, d.assign.app, i)}/24 · VLAN ${1000 + cu.n * 10 + d.assign.app}${d.pool === 'dedicated' ? ' · dedicated' : ''}` : d.assign === 'agent' ? 'Agent Ops pool' : 'no route';
    const life = Math.min(1, d.age / c.life), net = HSx.netOf(st, r, d), nf = HSx.netFactor(st, r, d), linked = (d.links || []).some(Boolean) || d.legacyNet;
    const on = !s && !d.broken && !(d.buildLeft > 0) && d.setup !== false && !d.off && !d.hung && net.up && HSx.powered(st, r, d);
    if (d.buildLeft > 0) { const what = { upgrade: 'fitting a new part', reboot: 'rebooting', setup: 'installing the operating system' }[d.buildWhat] || 'assembling from parts', tot = { upgrade: HSx.PART_SECS, reboot: HSx.REBOOT_SECS, setup: HSx.SETUP_SECS }[d.buildWhat] || HSx.BUILD_SECS;
      return `<div class="bay"><span class="dot" style="background:#ffb020"></span>${shapeSVG(c.app)}<div style="flex:1"><b>${esc(c.name)}</b> <span style="color:#ffd27a">${what} · ${d.buildLeft}s left</span><div class="bar" style="margin-top:4px;width:200px"><i style="width:${(1 - d.buildLeft / tot) * 100}%;background:#ffb020"></i></div></div></div>`; }
    const parts = HSx.partSlots(d).map(sl => `<span class="tag" style="margin:2px 4px 2px 0">${esc(HSx.partName(d, sl))}</span>`).join('');
    const vms = st.level >= HSx.VM_LEVEL && d.assign && d.assign !== 'agent' ? `<div style="margin-top:6px"><b>VMs</b> ${HSx.targetsOf(d).length}/${sp.vms} (RAM sets the limit): ${d.vms.map((t, k) => { const c2 = st.customers.find(x => x.id === t.cust); return `<span class="tag">${esc(c2 ? c2.name : '?')} app ${t.app}</span><button data-unvm="${d.id}:${k}" style="min-height:26px;padding:0 6px;font-size:11px">x</button>`; }).join(' ')}
      ${HSx.targetsOf(d).length < sp.vms ? `<label class="tag" for="vm${i}">Add VM</label><select id="vm${i}" data-vm="${d.id}"><option value="">Pick an app</option>${targetsFor(c.app).filter(([v]) => v !== 'idle' && v !== 'agent' && v !== cur && !d.vms.some(t => t.cust + ':' + t.app === v)).map(([v, l]) => `<option value="${v}">${esc(l)}</option>`).join('')}</select>` : ''}</div>` : st.level < HSx.VM_LEVEL ? `<div style="margin-top:4px;color:var(--mut);font-size:12px">VMs unlock at level ${HSx.VM_LEVEL}</div>` : '';
    const open = openBays.has(d.id) || (!closedBays.has(d.id) && (!linked || d.broken || d.setup === false || d.hung));
    const jacks = (d.links || []).map((L, j) => { const w = HSx.wireAt(r, `j:${d.id}:${j}`), far = w && (w.a === `j:${d.id}:${j}` ? w.b : w.a);
      return `<div class="row" style="margin:3px 0"><span class="tag">Jack ${j + 1}</span>${w ? `${cabName(w.c)} → ${far ? esc(HANDS.portName(r, far)) : amb('loose end')}${L ? ' · ' + HSx.linkGbps(r, d, L) + 'G' : far ? ' · ' + amb('no switch at the far end') : ''} <button data-wireout="${w.i}" ${sbtn}>Take it out</button>` : HSx.allSw(r).length ? `<button class="pri" data-jpatch="${d.id}:${j}" ${sbtn}>Run by hand</button> <button data-jauto="${d.id}:${j}:${j % 2 && HSx.sideSw(r, 'B').length ? 'B' : 'A'}" ${sbtn}>Next free port</button>` : 'Mount a switch in this rack first'}</div>`; }).join('');
    const mg = `<div class="row" style="margin:3px 0"><span class="tag" style="border-color:#9b5cf0;color:#cdb6ff">Management</span>${d.mg != null ? `purple cable in port ${d.mg + 1} · ${HSx.managed(st, r, d) ? grn('remote tools live') : amb('no path to the management core')}` : r.mgmt ? 'the management switch is full' : 'No management switch in this rack: no remote tools, and technicians skip this server. Mount one and the cable plugs itself in.'}</div>`;
    const need = HSx.bwNeed(d);
    return `<details class="bay" data-bayd="${d.id}" ${open ? 'open' : ''} style="display:block"><summary style="display:flex;align-items:center;gap:8px;cursor:pointer;list-style:none"><span class="dot" style="background:${d.broken || d.hung ? '#ff5767' : on ? '#2fe08a' : '#ffb020'}"></span>${shapeSVG(c.app)}<div style="flex:1"><b>${uSpan(i, HSx.uOf(d.model))} · ${esc(c.name)}</b> <span style="color:var(--mut)">${sp.tb ? sp.tb + ' TB' : sp.iops.toLocaleString() + ' IOPS'} · ${Math.round(HSx.devWatts(d))}/${sp.watts} W · load ${Math.round((d.util || 0) * 100)}% · ${esc(ip)}</span>
      <div class="bar" style="margin-top:4px;width:160px" title="Wear"><i style="width:${life * 100}%;background:${life > 0.8 ? '#ff5767' : life > 0.6 ? '#ffb020' : '#2ee6ff'}"></i></div></div>
      ${!linked ? '<span class="tag no">no network cable</span>' : `<span class="tag ${nf < 1 ? 'op' : ''}">${jackState(r, d)}</span>`}${d.psu === 1 ? ' <span class="tag op">single PSU</span>' : ''}${d.off ? ' <span class="tag op">powered off</span>' : ''}
      ${d.broken ? `<button class="warn" data-repair="${d.id}">Repair ${money(HSx.repairCost(d.model) * (d.diag ? 0.5 : 1))}</button><button data-replace="${d.id}">Replace</button>` : d.hung ? `<button class="warn" data-sop="${d.id}:reboot">Reboot</button>` : d.setup === false ? `<button class="pri" data-sop="${d.id}:setup">Set up (${HSx.SETUP_SECS}s)</button>` : `<label class="tag" for="as${i}">Route</label><select id="as${i}" data-assign="${d.id}">${targetsFor(c.app).map(([v, l]) => `<option value="${v}" ${v === cur ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`}</summary>
      <div style="padding:8px 4px 2px 22px"><div><b>Parts</b> ${parts} <button class="pri" data-pull="${d.id}" ${sbtn}>Slide out for upgrades</button></div>${moveRow(d.id, d.model, i)}${otherRow(d)}
      <div style="margin-top:6px"><b>Power</b> ${d.psu === 2 ? '<span class="tag ok">Dual PSU: survives losing strip A or B</span>' : `<span class="tag op">Single PSU on strip A</span> <button data-psu="${d.id}" ${sbtn}>Add second PSU ${money(HSx.PSU_PRICE)}</button>`} <button data-sop="${d.id}:${d.off ? 'on' : 'off'}" ${sbtn}>Power ${d.off ? 'on' : 'off'}</button> ${!d.broken && !d.hung && d.setup !== false ? `<button data-sop="${d.id}:reboot" ${sbtn}>Reboot</button>` : ''}</div>
      <div style="margin-top:6px"><b>Network on the back</b> <span style="color:var(--mut);font-size:12px">${HSx.nicGbps(d)}G card · needs ${need.toFixed(1)}G for full speed${nf < 1 && net.up ? ' · ' + red('throttled to ' + Math.round(nf * 100) + '%: faster card, cable or switch') : ''}</span>${jacks}${mg}</div>${vms}</div></details>`;
  });
  const sideCard = (k, i) => { const f = r.feeds[i], u = f && HSx.infra(st, f), t = (r.taps || {})[k], bus = st.bus[r.zone + ':' + k], upsS = st.infra.filter(x => x.site === r.site && x.kind === 'ups' && (x.side || 'A') === k);
    const sizes = (sel) => HSx.TAPS.map((T, n) => `<option value="${n}" ${n === sel ? 'selected' : ''}>${T.a} A · ${T.kw} kW · ${money(T.p)}</option>`).join('');
    if (u) return `<p>Strip ${k} ${k === 'A' ? '(red)' : '(blue)'}: tap box ${t ? HSx.TAPS[t.t].a + ' A (' + HSx.TAPS[t.t].kw + ' kW)' : ''} on busway ${k} from <b>${u.id}</b> ${t && t.trip ? red('TRIPPED') + ` <button class="warn" data-tapreset="${k}" ${sbtn}>Reset</button>` : HSx.feedLive(st, r, i) ? grn('live') : red('down')} <button data-untap="${k}" ${sbtn}>Unplug</button><br><label class="tag" for="tap${k}">Resize</label><select id="tap${k}">${sizes(t ? t.t : 0)}</select><button data-tapsize="${k}" ${sbtn}>Swap tap box</button></p>`;
    if (bus) return `<p>Strip ${k}: not plugged in. Busway ${k} runs over this row.<br><label class="tag" for="tap${k}">Tap box</label><select id="tap${k}">${sizes(HSx.tapFor(r))}</select><button class="pri" data-tap="${k}" ${sbtn}>Clip it on by hand</button></p>`;
    return `<p>Strip ${k}: no busway ${k} over this row yet. ${upsS.length ? `<label class="tag" for="bus${k}">Feed from</label><select id="bus${k}">${upsS.map(x => `<option value="${x.id}">${x.id} · ${HSx.cat(x.model).kw} kW</option>`).join('')}</select><button class="pri" data-bus="${r.zone}:${k}" ${sbtn}>Hang busway ${k} · ${money(HSx.busPrice(r.zone))}</button>` : amb(`Needs a UPS on side ${k} first (Shop).`)}</p>`; };
  const swCard = k => { const T = swAt(r, k), title = k === 'A' ? 'ToR A · primary' : k === 'B' ? 'ToR B · backup' : k === 'M' ? 'Management switch' : `Switch at U${T.u} · ${HSx.swSide(r, k) === 'A' ? 'primary' : 'backup'}`;
    const buy = k === 'M' ? `<button class="pri" data-tor="mgmt1:M">Install ${money(HSx.cat('mgmt1').price)}</button>` : torModels().map(m => HSx.unlocked(st, m) ? `<button class="${m === 'tor1' ? 'pri' : ''}" data-tor="${m}:${k}" ${sbtn}>${esc(HSx.cat(m).name.replace('ToR switch ', ''))} ${money(HSx.cat(m).price)}</button>` : '').join(' ');
    const main = k === 'A' || k === 'B', upg = T && main ? torModels().filter(m => HSx.cat(m).gbps > HSx.cat(T.model).gbps).map(m => HSx.unlocked(st, m) ? `<button data-tor="${m}:${k}" ${sbtn}>Upgrade to ${HSx.cat(m).gbps}G ${money(HSx.cat(m).price)}</button>` : st.level >= HSx.cat(m).lvl ? unlockBtn(m) : '').join(' ') : '';
    const uplinks = T && k !== 'M' ? T.up.map((u, n) => { const w = HSx.wireAt(r, `u:${k}:${n}`), far = w && (w.a === `u:${k}:${n}` ? w.b : w.a); return `<div class="row" style="margin:3px 0"><span class="tag">U${n + 1}</span>${w ? `${esc(HSx.CABLES[w.c].name)} → ${far ? esc(HANDS.portName(r, far)) : amb('loose end')} <button data-wireout="${w.i}" ${sbtn}>Take it out</button>` :
      `<label class="tag" for="ct${k}${n}">Cable</label><select id="ct${k}${n}">${CABLE_TYPES.map(ck => { const C = HSx.CABLES[ck]; return `<option value="${ck}" ${ck === (HSx.cat(T.model).gbps > 10 ? 'mmf' : 'cat6') ? 'selected' : ''}>${esc(C.name)} · ${C.gbps}G · ${money(C.price)}${C.optic ? ' + 2 ' + HSx.OPTICS[C.optic].name + ' modules' : ''}</option>`; }).join('')}</select><button class="pri" data-uplink="${k}:${n}" ${sbtn}>Run to a core port</button>`}</div>`; }).join('') : '';
    const mgl = T && k === 'M' ? (T.wired ? `<p>${grn('Linked to the management core. Purple cables plug themselves in.')}</p>` : `<p>${amb('Buy the management core first (tablet, Remote tools). It links up by itself.')}</p>`) : '';
    const own = T ? `${moveRow(T.id, T.model, T.u - 1)}<div class="row" style="margin-top:6px">${main || k === 'M' ? '' : `<button data-swside="${T.id}:${HSx.swSide(r, k) === 'A' ? 'B' : 'A'}" ${sbtn}>Make it a ${HSx.swSide(r, k) === 'A' ? 'backup' : 'primary'} switch</button>`}<button data-sell="${T.id}" ${(k === 'M' ? T.ports.some(Boolean) : r.wires.some(w => [w.a, w.b].some(e => e && e.startsWith('s:' + k + ':')))) ? 'disabled title="Unplug its servers first"' : ''} ${sbtn}>Sell ${money(HSx.sellValue(st, T))}</button></div>` : '';
    return `<div class="card"><h3>${title}</h3><p>${T ? `${esc(HSx.cat(T.model).name)} · ${T.ports.filter(Boolean).length}/${T.ports.length} ports · ${T.broken ? red('failed') : 'healthy'}` : k === 'A' ? 'None. It goes in the highest free U with its ports facing the back, and you can move it anywhere.' : k === 'B' ? 'None. Optional, but 99.99% customers only accept servers wired to both a primary and a backup switch.' : 'None. A 1G switch for the purple management cables, which plug themselves in.'}</p>
      ${!T ? buy : T.broken ? `<button class="warn" data-repair="${T.id}">Repair ${money(HSx.repairCost(T.model))}</button>` : upg}${T ? swPortMap(r, k) : ''}<div style="margin-top:6px">${uplinks}${mgl}</div>${own}</div>`; };
  const newN = r.bays.filter(d => d && d.setup === false && !(d.buildLeft > 0)).length;
  // what sits at every U, top to bottom, like the label on a real rack door
  const umap = HSx.uMap(r), nameOf = {}; r.bays.forEach(d => { if (d) nameOf[d.id] = [HSx.cat(d.model).name, HSx.APPS[HSx.cat(d.model).app].color]; }); (r.gear || []).forEach(x => { nameOf[x.id] = [HSx.cat(x.model).name, { firewall: '#ff8a5c', panel: '#9fb4c8' }[HSx.cat(x.model).kind] || '#ffd166']; });
  const swTitle = { A: 'ToR A', B: 'ToR B', M: 'Management' }, swById = {}; swList(r).forEach(([k, s]) => { swById[s.id] = [k, s, swTitle[k] || `Switch · ${HSx.swSide(r, k) === 'A' ? 'primary' : 'backup'}`]; });
  // the rack door on the left: every device is a button as tall as its rack units; tap one to see only that device
  const devBad = d => d.broken || d.hung ? 2 : d.setup === false || d.buildLeft > 0 || !((d.links || []).some(Boolean) || d.legacyNet) || d.off ? 1 : 0;
  const keys = ['power', 'cool', 'air', 'add', 'task', 'look', 'swA', 'swB', 'swM'].concat((r.xsw || []).map(s => 'sw' + s.id), r.bays.filter(Boolean).map(d => 'dev:' + d.id), (r.gear || []).map(x => 'gear:' + x.id));
  let sel = rackSel[rid]; if (!keys.includes(sel)) { const devs = r.bays.filter(Boolean), worst = devs.slice().sort((a, b) => devBad(b) - devBad(a))[0]; sel = !HSx.allSw(r).length ? 'swA' : worst ? 'dev:' + worst.id : 'add'; rackSel[rid] = sel; }
  // on the rack picture a server shows its size and who it serves, so you can read the whole rack without opening anything
  const devLabel = d => { const sp = HSx.spec(d), cu = d.assign && d.assign !== 'agent' ? st.customers.find(x => x.id === d.assign.cust) : null;
    return `${HSx.cat(d.model).name} · ${sp.tb ? sp.tb + ' TB' : sp.iops.toLocaleString() + ' IOPS'} · ${d.setup === false ? 'new' : cu ? cu.name : d.assign === 'agent' ? 'Agent Ops' : 'idle'}`; };
  const UH = 15, ebtn = (key, n, label, col, state, dashed, pre = '') => `<button data-rsel="${key}" aria-pressed="${sel === key}" title="${esc(label)}" style="height:${n * UH - 2}px;min-height:0;margin:0 0 2px;padding:0 6px;border-radius:3px;font:600 10px/1 Inter;text-align:left;white-space:nowrap;overflow:hidden;display:flex;align-items:center;gap:5px;color:${dashed ? '#8fa3bd' : '#eaf4ff'};background:${dashed ? 'transparent' : col + '33'};border:1px ${dashed ? 'dashed #33455e' : 'solid ' + col};${sel === key ? 'outline:2px solid var(--cy);outline-offset:1px;' : ''}">${state ? `<span style="flex:0 0 7px;height:7px;border-radius:50%;background:${state === 2 ? '#ff5767' : '#ffb020'}"></span>` : ''}${pre}${esc(label)}</button>`;
  let elev = '';
  for (let u = HSx.RACK_U; u >= 1;) { const id = umap[u - 1]; let n = 1; while (u - n >= 1 && umap[u - n - 1] === id) n++;
    if (!id) elev += ebtn('add', n, n + 'U free' + (n > 1 ? ' · tap to add here' : ''), '', 0, true);
    else if (swById[id]) { const [k, s2, t] = swById[id]; elev += ebtn('sw' + k, n, `${t} · ${s2.ports.filter(Boolean).length}/${s2.ports.length} ports`, k === 'M' ? '#b88cff' : '#8fb4ff', s2.broken ? 2 : 0); }
    else { const d = r.bays.find(x => x && x.id === id), g = (r.gear || []).find(x => x.id === id), fw = g && st.fws.find(q => q.id === id); const own = d && d.assign && d.assign !== 'agent' ? custById(d.assign.cust) : null, idle = d && !d.assign, big = Math.min(34, n * UH - 5); elev += ebtn((d ? 'dev:' : 'gear:') + id, n, d ? devLabel(d) : nameOf[id][0], own ? brandOf(own).hex : idle ? '#5b6f88' : nameOf[id][1], d ? devBad(d) : (fw ? fw.broken : g.broken) ? 2 : 0, false, own ? cuLogo(own, big) + `<span style="flex:none;transform:scale(.7);margin:0 -4px;line-height:0">${shapeSVG(HSx.cat(d.model).app)}</span>` : d ? `<span style="flex:none;transform:scale(.7);margin:0 -4px;line-height:0">${shapeSVG(HSx.cat(d.model).app)}</span>` : ''); }
    u -= n; }
  const fwHere = st.fws.filter(f => f.site === r.site), fwLoose = fwHere.filter(f => !f.rack);
  const panelCard = (x, c) => { const N = c.pairs, end = n => { const k = `n:${x.id}:${n}`, w = HSx.wireAt(r, k), far = w && (w.a === k ? w.b : w.a); return w ? `${cabName(w.c)} ${far ? esc(HANDS.portName(r, far)) : amb('loose end')}` : '<span style="color:var(--mut)">empty</span>'; }, busy = r.wires.some(w => [w.a, w.b].some(e => e && e.startsWith('n:' + x.id + ':')));
    return `<div class="card"><h3>${esc(c.name)} · ${uSpan(x.u - 1, 2)}</h3><p>Port a on top is joined to port b under it.</p><table><tbody>${Array.from({ length: N }, (_, n) => `<tr><td>${n + 1}</td><td>${end(n)}</td><td>${end(n + N)}</td></tr>`).join('')}</tbody></table>${moveRow(x.id, x.model, x.u - 1)}<div class="row" style="margin-top:6px"><button data-sell="${x.id}" ${busy ? 'disabled title="Take its cables out first"' : ''} ${sbtn}>Sell ${money(HSx.sellValue(st, x))}</button></div></div>`; };
  const gearHtml = {}; (r.gear || []).forEach(x => { gearHtml[x.id] = (() => { const c = HSx.cat(x.model); if (c.kind === 'panel') return panelCard(x, c); const fw = c.kind === 'firewall' ? st.fws.find(f => f.id === x.id) : null, bad = fw ? fw.broken : x.broken;
    return `<details class="bay" style="display:block"><summary style="display:flex;align-items:center;gap:8px;cursor:pointer;list-style:none"><span class="dot" style="background:${bad ? '#ff5767' : '#2fe08a'}"></span><div style="flex:1"><b>${uSpan(x.u - 1, HSx.uOf(x.model))} · ${esc(c.name)}</b> <span style="color:var(--mut)">${fw ? (c.watts + ' W · ' + (HSx.fwPowered(st, fw) ? 'powered by this rack' : red('no power'))) : `holds up to ${c.kw} kW for about ${Math.round(c.batt / 60)} min · charge ${Math.round(x.charge * 100)}%${r.hold ? ' · ' + amb('holding the rack now') : ''}`}</span></div>${bad ? `<button class="warn" data-repair="${x.id}">Repair ${money(HSx.repairCost(x.model))}</button>` : ''}${fw ? '' : `<button data-sell="${x.id}" ${sbtn}>Sell ${money(HSx.sellValue(st, x))}</button>`}</summary><div style="padding:4px 4px 2px 22px">${moveRow(x.id, x.model, x.u - 1)}</div></details>`; })(); });
  const canSw = HSx.freeU(r, 1) >= 0, swBtns = side => torModels().filter(m => HSx.unlocked(st, m)).map(m => `<button data-tor="${m}:${side}" ${canSw && st.money >= HSx.cat(m).price ? '' : 'disabled'} ${sbtn}>${HSx.cat(m).ports}x ${HSx.cat(m).gbps}G ${money(HSx.cat(m).price)}</button>`).join(' ');
  const addCard = `<div><h3 style="margin-top:0">Add to this rack <span class="tag ${empty ? 'ok' : 'no'}">${HSx.usedU(r)} of 42U used · ${empty}U free</span></h3><p>Any slot takes anything that fits. Servers stack from the bottom and network gear from the top; tap a device on the rack to move it. Power (tap box), cooling and free switch ports decide how much of a full rack can run.</p>
      <div class="row"><label class="tag" for="bmNew">Server</label><select id="bmNew">${models.map(m => `<option value="${m}" ${HSx.uOf(m) > empty || HSx.freeU(r, HSx.uOf(m)) < 0 ? 'disabled' : ''}>${esc(HSx.cat(m).name)}</option>`).join('')}</select>
      <button class="pri" data-buy title="Arrives ready, dual PSU">Prebuilt</button><button data-self title="Cheaper, single PSU, assembled in ${HSx.BUILD_SECS} s">Build it</button></div>
      <div class="row" style="margin-top:8px">${HSx.unlocked(st, 'rups1') ? `<button data-rups ${HSx.freeU(r, 2) >= 0 && HSx.rackUps(r).length < 2 && st.money >= HSx.cat('rups1').price ? '' : 'disabled'} title="Holds this rack for a few minutes if its feeds drop">Rack UPS 2U ${money(HSx.cat('rups1').price)}</button>` : `<span class="tag">Rack UPS: level ${HSx.cat('rups1').lvl}</span>`}
      ${fwLoose.map(f => `<button data-fwmount="${f.id}" ${HSx.freeU(r, HSx.uOf(f.model)) >= 0 ? '' : 'disabled'}>Mount ${esc(HSx.cat(f.model).name.split(' ').slice(0, 2).join(' '))} in this rack (${HSx.uOf(f.model)}U)</button>`).join('')}
      ${fwHere.length < 2 ? ['fw1', 'fw2', 'fw3'].filter(m => HSx.unlocked(st, m)).map(m => `<button data-fwrack="${m}" ${HSx.freeU(r, HSx.uOf(m)) >= 0 && st.money >= HSx.cat(m).price ? '' : 'disabled'}>Firewall ${HSx.cat(m).gbps}G ${HSx.uOf(m)}U ${money(HSx.cat(m).price)}</button>`).join('') : ''}
      </div>
      <h3 style="margin-top:14px">Switches and patch panels</h3><p>As many as fit. A patch panel joins each port on top to the one under it, so server cables and switch cables can meet there.</p>
      ${r.tor ? `<div class="row" style="margin:4px 0"><span class="tag">Extra primary</span>${swBtns('XA')}</div>` : `<div class="row" style="margin:4px 0"><span class="tag">ToR A</span>${swBtns('A')}</div>`}
      ${r.torB ? `<div class="row" style="margin:4px 0"><span class="tag">Extra backup</span>${swBtns('XB')}</div>` : `<div class="row" style="margin:4px 0"><span class="tag">ToR B, backup</span>${swBtns('B')}</div>`}
      <div class="row" style="margin:4px 0">${r.mgmt ? '' : `<button data-tor="mgmt1:M" ${canSw && st.money >= HSx.cat('mgmt1').price ? '' : 'disabled'} ${sbtn}>Management switch ${money(HSx.cat('mgmt1').price)}</button>`}<button data-panel ${HSx.freeU(r, 2) >= 0 && st.money >= HSx.cat('panel1').price ? '' : 'disabled'} ${sbtn}>Patch panel 2U ${money(HSx.cat('panel1').price)}</button></div>
      <h3 style="margin-top:14px">Rack templates</h3><p>Save this rack's servers, parts and switches, then stamp the same build onto another rack in one click. Upgrade parts are ordered and fit themselves.</p>
      ${(st.templates || []).map(t => { const cost = HSx.templateCost(st, t.id, r.id); return `<div class="row" style="margin:4px 0"><span style="flex:1"><b>${esc(t.name)}</b> <span style="color:var(--mut);font-size:12px">${t.items.length} servers${t.tor ? ' · switches' : ''}</span></span><button class="pri" data-tpluse="${t.id}" ${st.money >= cost ? '' : 'disabled'} ${sbtn}>Add to this rack ${money(cost)}</button><button data-tpldrop="${t.id}" ${sbtn}>Delete</button></div>`; }).join('') || '<p class="sub">No templates yet.</p>'}
      <div class="row" style="margin-top:6px"><button data-tplsave ${r.bays.some(d => d && d.links) ? '' : 'disabled'}>Save this rack as a template</button></div></div>`;
  const seats = (NET.info() || {}).seats || [], rTasks = (st.tasks || []).filter(t => t.rack === r.id && !t.done);
  const taskCard = `<h3 style="margin-top:0">Ask a crewmate</h3><p>Pick a job and who should do it. It shows on their screen and on the tablet Home page, with a marker over this rack.</p>
      <div class="row"><label class="tag" for="tkTo">Who</label><select id="tkTo"><option value="">Anyone</option>${seats.filter(x => x.id !== me.id).map(x => `<option>${esc(x.name)}</option>`).join('')}</select></div>
      <div class="row" style="margin-top:8px">${TASK_PRESETS.map(t => `<button data-task="${esc(t)}">${esc(t)}</button>`).join('')}</div>
      <h3 style="margin-top:14px">Open jobs on this rack</h3>${rTasks.map(taskRow).join('') || '<p class="sub">None.</p>'}`;
  const live = [0, 1].filter(n => r.feeds[n] && HSx.feedLive(st, r, n)), kwNow = (HSx.rackWatts(r) / 1000).toFixed(2);
  const airBad = wrong ? 2 : !r.blanks && empty && empty < HSx.RACK_U ? 1 : 0, netSel = /^sw/.test(sel);
  const chip = (key, on, a, b, lvl) => `<button data-rsel="${key}" aria-pressed="${on}" style="flex:1 1 150px;text-align:left;min-height:52px;padding:6px 12px;${on ? 'border-color:var(--cy);background:#1f3756;' : ''}"><span style="display:block;font-size:12px;color:var(--mut);font-weight:500">${a}</span><span style="color:${lvl === 2 ? '#ff8a96' : lvl === 1 ? '#ffb020' : '#2fe08a'}">${b}</span></button>`;
  const chips = chip('power', sel === 'power', 'Power', live.length === 2 ? `A and B live · ${kwNow} kW` : live.length ? `Strip ${live[0] ? 'B' : 'A'} only · ${kwNow} kW` : 'No power', live.length === 2 ? 0 : live.length ? 1 : 2)
    + chip('cool', sel === 'cool', 'Cooling', cool ? `${heat.toFixed(1)} kW heat · ${r.temp.toFixed(1)}°C` : 'Not connected', !cool ? 2 : heat > cc.dens || !cool.pipe ? 1 : 0)
    + chip('air', sel === 'air', 'Airflow', wrong ? 'Faces the hot aisle' : airBad ? 'Blanking panels missing' : 'Good', airBad)
    + chip('look', sel === 'look', 'Look', r.nick ? esc(r.nick) : r.paint ? r.paint[0].toUpperCase() + r.paint.slice(1) + ' paint' : 'Paint and name', 0)
    + chip('swA', netSel, 'Network', HSx.allSw(r).length ? `Uplink ${(r.gbps || 0).toFixed(2)} of ${r.link || 0} Gbps${trayHeld(r) ? ' · tray limit' : ''}` : 'No switch yet', !HSx.allSw(r).length || !r.link ? 2 : trayHeld(r) ? 1 : 0);
  let pane;
  if (sel === 'power') pane = `<h3>Power · overhead busway and tap boxes</h3>${sideCard('A', 0)}${sideCard('B', 1)}<p class="sub">${st.failover === 'share' ? 'Failover: load sharing.' : 'Failover: backup on standby.'}</p>`;
  else if (sel === 'cool') pane = `<h3>Cooling</h3><p>${cool ? `<b>${cool.id}</b> ${esc(cc.cls)} · sheds up to ${cc.dens} kW per rack ${heat > cc.dens ? red('· this rack is too dense') : ''}${!cool.pipe ? ' ' + red('· that cooler has no pipes to the yard loop') : ''} <button data-unplug="cool:${cool.id}">Unplug</button>` : 'Not connected.'}</p>${!cool ? '<button class="pri" data-run="cool">Run cooling line</button>' : ''}<p class="sub" style="margin-top:10px">This rack makes ${heat.toFixed(2)} kW of heat and sits at ${r.temp.toFixed(1)}°C.</p>`;
  else if (sel === 'air') pane = `<h3>Airflow</h3><p>${wrong ? red('Front faces the hot aisle: +40% heat.') : grn('Front faces the cold aisle.')} ${r.blanks ? 'Blanking panels fitted.' : empty && empty < HSx.RACK_U ? amb(`${empty}U open leaks hot air (+${Math.round(40 * empty / HSx.RACK_U)}% heat).`) : ''} ${st.contain[r.zone] ? 'Aisle contained (-23% heat).' : ''}</p><div class="row"><button data-turn>Turn rack around ${money(100)}</button>${!r.blanks ? `<button class="pri" data-blanks>Fit blanking panels ${money(HSx.BLANK_PRICE)}</button>` : ''}</div>`;
  else if (netSel) pane = `<div class="tabs" role="tablist" style="margin-bottom:10px">${[['swA', 'ToR A · primary'], ['swB', 'ToR B · backup'], ['swM', 'Management']].concat((r.xsw || []).map(s => ['sw' + s.id, 'U' + s.u])).map(([k, l]) => `<button role="tab" aria-selected="${sel === k}" data-rsel="${k}">${l}</button>`).join('')}<span style="flex:1"></span><button data-patchall>Patch every server</button></div>${swCard(sel.slice(2))}<p class="sub" style="margin-top:8px">Every cable is at the back. Walk behind the rack, aim at a jack and press E to run one by hand through the hooks. Patch every server does the lot for you: odd jacks to a primary switch, even jacks to a backup, with fiber where you have modules in stock.</p>`;
  else if (sel === 'add') pane = addCard;
  else if (sel === 'look') pane = `<h3>Paint and name</h3><p class="sub">Purely for looks. Paint shows on the rack's side panels and roof, and the name floats above it for the whole crew.</p>
    <div class="row" style="flex-wrap:wrap"><b>Paint</b>${Object.entries(HSx.PAINTS).map(([k, c]) => `<button data-paint="${r.id}:${k}" aria-label="${k}" aria-pressed="${(r.paint || 'none') === k}" style="min-width:44px;${c ? `background:${c};color:${k === 'yellow' || k === 'white' ? '#111' : '#fff'}` : ''};${(r.paint || 'none') === k ? 'outline:2px solid var(--cy)' : ''}">${k === 'none' ? 'None' : k[0].toUpperCase() + k.slice(1)}</button>`).join('')}</div>
    <div class="row" style="margin-top:10px"><label for="rkNick"><b>Name</b></label><input id="rkNick" maxlength="14" value="${esc(r.nick || '')}" placeholder="${esc(r.label)}" style="width:180px"><button class="pri" data-nick="${r.id}">Save name</button></div>
    <div class="row" style="margin-top:10px"><label for="znName"><b>Row name</b></label><input id="znName" maxlength="20" value="${esc((st.zoneNames || {})[r.zone] || '')}" placeholder="${esc(zoneOf(r.zone).name)}" style="width:180px"><button data-zname="${r.zone}">Save row name</button></div>`;
  else if (sel === 'task') pane = taskCard;
  else if (sel.startsWith('gear:')) pane = (gearHtml[sel.slice(5)] || '').replace('<details class="bay"', '<details class="bay one" open');
  else pane = (bayList[r.bays.findIndex(d => d && 'dev:' + d.id === sel)] || '').replace('<details class="bay"', '<details class="bay one" open');
  return `<div class="rk"><div class="rkelev"><div class="row" style="justify-content:space-between;margin-bottom:6px"><h2 style="margin:0;font-size:20px">${r.nick ? esc(r.nick) + ' <span style="color:var(--mut);font-size:13px">' + esc(r.label) + '</span>' : 'Rack ' + esc(r.label)}</h2>${s ? '<span class="tag no">' + esc(s) + '</span>' : '<span class="tag ok">Online</span>'}</div>${elev}<div style="color:var(--mut);font-size:12px;margin-top:4px">${HSx.usedU(r)} of 42U used</div></div>
  <div class="rkmain"><div class="row" style="align-items:stretch">${chips}<button data-close>Close</button></div><div class="rkpane">${pane}</div>
  <div class="row"><button class="${sel === 'add' ? '' : 'pri'}" data-rsel="add">Add a device</button>${newN ? `<button class="pri" data-setupall>Set up ${newN} new server${newN > 1 ? 's' : ''}</button>` : ''}<button data-auto>Auto-route idle servers</button><button data-compact>Close the gaps</button><button data-rsel="task">Ask a crewmate${rTasks.length ? ' (' + rTasks.length + ')' : ''}</button></div></div></div>`;
}
// ---------- crew tasks ----------
const TASK_PRESETS = ['Cable this rack', 'Fix what is broken', 'Add servers here', 'Set up the new servers', 'Check power and cooling', 'Upgrade the parts'];
const taskMine = t => !t.done && (!t.to || t.to === me.name);
function taskRow(t) { const r = t.rack && HSx.rack(st, t.rack); return `<div class="row" style="margin:4px 0"><span style="flex:1"><b>${esc(t.text)}</b> <span style="color:var(--mut);font-size:12px">${r ? 'rack ' + esc(r.label) + ' · ' : ''}${esc(t.by || 'someone')} asked ${esc(t.to || 'anyone')}</span></span><button class="pri" data-taskdone="${t.id}" ${sbtn}>Done</button><button data-taskdrop="${t.id}" ${sbtn}>Remove</button></div>`; }
function tasksTab() {
  const open = (st.tasks || []).filter(t => !t.done), seats = (NET.info() || {}).seats || [];
  return `<p class="sub">Jobs the crew has asked each other to do. Finishing one earns the company 15 XP. To add a job for a rack, open the rack and choose Ask a crewmate.</p>
  <div class="card"><h3>New job</h3><div class="row"><input id="tkText" maxlength="60" placeholder="What needs doing?" style="flex:1;min-width:160px"><select id="tkTo" aria-label="Who"><option value="">Anyone</option>${seats.filter(x => x.id !== me.id).map(x => `<option>${esc(x.name)}</option>`).join('')}</select><button class="pri" data-tasknew>Ask</button></div></div>
  <h3 style="margin-top:12px">Open jobs (${open.length})</h3>${open.map(taskRow).join('') || '<p class="sub">Nothing open.</p>'}`;
}
// ---------- crew goals, weekly challenge, emergency drills, perks ----------
const fmtSecs = n => Math.floor(n / 60) + ':' + String(Math.max(0, Math.floor(n % 60))).padStart(2, '0');
function goalRow(g, weekly) { const now = HSx.goalNow(st, g), P = HSx.goalPay(st, weekly), secs = g.id === 'happy';
  return `<div style="margin:8px 0"><div class="row" style="justify-content:space-between"><b>${g.done ? '✓ ' : ''}${esc(HSx.goalText(g))}</b><span class="tag ${g.done ? 'ok' : ''}">${g.done ? 'Done' : money(P.money) + ' · ' + P.xp + ' XP'}</span></div>${bar(now, g.n, g.done ? '#2fe08a' : 'var(--cy)')}<span style="color:var(--mut);font-size:12px">${secs ? fmtSecs(now) + ' of ' + fmtSecs(g.n) : now.toLocaleString() + ' of ' + g.n.toLocaleString()}</span></div>`; }
function goalsCard() { const G = st.goals, W = st.weekly; if (!G) return '';
  return `<div class="card"><div class="row" style="justify-content:space-between"><h3 style="margin:0">Crew goals</h3><span style="color:var(--mut);font-size:12px">new set in ${Math.ceil(Math.max(0, G.until - st.t) / 60)} min · finish all three for a bonus</span></div>${G.items.map(g => goalRow(g)).join('')}</div>
  ${W ? `<div class="card" style="margin-top:10px;border-color:#ffb02088"><div class="row" style="justify-content:space-between"><h3 style="margin:0">Weekly challenge</h3><span style="color:var(--mut);font-size:12px">${W.done ? 'won' : 'ends in ' + Math.ceil(Math.max(0, W.ends - st.t) / HSx.DAY * 10) / 10 + ' game days'}</span></div>${goalRow(W, true)}</div>` : ''}`; }
function drillCard() { const D = st.drill, L = st.lastDrill, ready = HSx.drillReady(st, curSite), wait = Math.max(0, (st.drillNext || 0) - st.t);
  if (D) return `<div class="card" style="border-color:#ff5767"><h3>Drill running at ${esc(siteName(D.site))} · ${fmtSecs(D.ends - st.t)} left</h3>${D.items.map(it => `<div class="row" style="margin:4px 0"><span class="tag ${it.done ? 'ok' : 'no'}">${it.done ? 'Fixed' : 'Open'}</span><span style="flex:1">${esc(it.text)}</span>${it.to ? `<span style="color:var(--mut);font-size:12px">${esc(it.to)}</span>` : ''}</div>`).join('')}<p class="sub" style="margin-top:6px">Reset a tripped tap box on the rack's Power screen. Reboot a locked server on the rack screen or with Remote tools.</p></div>`;
  return `<div class="card"><h3>Emergency drill</h3><p>A timed practice emergency at ${esc(siteName(curSite))}. Tap boxes trip and servers lock up, and every crew member gets jobs to clear. Customer SLAs are paused while it runs. Under 1 minute is gold, 2 minutes silver, 3 minutes bronze. One drill per game day.</p>
    ${L ? `<p>Last drill: ${L.medal === 'none' ? red('failed') : grn(L.medal + ' medal') + ' in ' + L.secs + ' s · ' + money(L.pay)} · ${st.stats.drills || 0} passed so far</p>` : ''}
    <button class="pri" data-drill ${ready ? '' : 'disabled'}>${ready ? 'Start a drill now' : wait ? 'Next drill in ' + Math.ceil(wait / 60) + ' min' : 'Needs a rack that is online here'}</button></div>`; }
function goalsTab() { return `<p class="sub">Goals are shared by the whole crew: anyone's work counts. Rewards go to the company.</p><div class="grid" style="grid-template-columns:minmax(0,1.2fr) minmax(0,1fr)"><div>${goalsCard()}</div><div>${drillCard()}</div></div>`; }
function perksCard() { const c = (st.crew || {})[me.name] || { xp: 0, perks: [] }, slots = HSx.perkSlots(c), next = HSx.PERK_XP.find(x => c.xp < x), free = slots - c.perks.length;
  const mine = Object.keys(HSx.PERKS).map(k => { const P = HSx.PERKS[k], have = c.perks.includes(k), who = Object.keys(st.crew || {}).filter(n => st.crew[n].perks.includes(k));
    return `<div class="row" style="margin:5px 0"><span style="flex:1"><b>${esc(P.name)}</b> <span style="color:var(--mut);font-size:12px">${esc(P.desc)}${who.length ? ' · active (' + who.map(esc).join(', ') + ')' : ''}</span></span>${have ? '<span class="tag ok">Yours</span>' : who.length ? '<span class="tag ok">Active</span>' : `<button data-perk="${k}" ${free > 0 ? '' : 'disabled'} ${sbtn}>Pick</button>`}</div>`; }).join('');
  return `<h3 style="margin-top:12px">Your perks</h3><div class="card"><p>You have ${Math.floor(c.xp)} personal XP${next ? ` · next perk pick at ${next}` : ' · all picks earned'}${free > 0 ? ' · ' + grn(free + ' pick' + (free > 1 ? 's' : '') + ' to use') : ''}. You earn it by doing things: building, cabling, fixing, finishing crew jobs and drills. A perk helps the whole company, so a bigger crew can hold more of them.</p>${mine}</div>`; }
// ---------- staff ----------
function staffTab() {
  const T = HSx.team(st), sites = HSx.SITES.filter(si => st.sites[si.id].open), sk = HSx.TECH_SKILLS;
  const rows = T.map(k => { const job = (st.techJobs || []).find(j => j.tech === k.id), x = job && HSx.findAny(st, job.id);
    return `<div class="card"><h3>${esc(k.name)} <span class="tag ok">Level ${k.lvl}</span> <span class="tag">${sk[k.skill]}</span></h3>
    <p>${job ? amb('Repairing ' + esc(x ? (x.model ? HSx.cat(x.model).name : x.name) : 'gear') + ' · ' + job.left + ' s') : 'Waiting for work'} · ${k.jobs || 0} repairs done${k.lvl < HSx.TECH_MAX_LVL ? ` · next level in ${4 * k.lvl - k.xp}` : ' · top level'}</p>
    <p style="color:var(--mut);font-size:12px">${sk[k.skill]} repairs take ${HSx.techSecs(k, k.skill)} s, other repairs ${HSx.techSecs(k, '-')} s.</p>
    <div class="row"><label class="tag" for="ts${k.id}">Site</label><select id="ts${k.id}" data-techsite="${k.id}"><option value="any" ${k.site === 'any' ? 'selected' : ''}>All sites (+4 s travel)</option>${sites.map(si => `<option value="${si.id}" ${k.site === si.id ? 'selected' : ''}>${esc(si.name)}</option>`).join('')}</select>
    <label class="tag" for="tk${k.id}">Retrain ${money(HSx.TECH_RETRAIN)}</label><select id="tk${k.id}" data-techskill="${k.id}">${Object.keys(sk).map(q => `<option value="${q}" ${k.skill === q ? 'selected' : ''}>${sk[q]}</option>`).join('')}</select><button data-techfire="${k.id}" ${sbtn}>Let go</button></div></div>`; }).join('');
  return `<p class="sub">Technicians repair broken gear by themselves. Each has a skill (repairs in that skill are much faster), a home site, and a level that rises with every repair. Salary is $${HSx.TECH_SALARY}/s each. They only reach servers that have a live purple management cable.</p>
  <div class="card"><h3>Hire a technician</h3><div class="row"><select id="hireSkill" aria-label="Skill">${Object.keys(sk).map(q => `<option value="${q}">${sk[q]}</option>`).join('')}</select><select id="hireSite" aria-label="Site"><option value="${curSite}">${esc(siteName(curSite))}</option><option value="any">All sites</option></select><button class="pri" data-hire ${T.length >= HSx.TECH_MAX ? 'disabled' : ''}>Hire</button></div></div>
  <h3 style="margin-top:12px">Your team (${T.length})</h3><div class="grid">${rows || '<p class="sub">Nobody yet. Without technicians, every repair is done by hand.</p>'}</div>`;
}
function infraHTML(iid) {
  const x = HSx.infra(st, iid); const c = HSx.cat(x.model);
  const wx = x.wear != null ? `<p>Weather wear ${Math.round(x.wear * 100)}%${x.wear > 0.6 ? ' · ' + red('service it soon') : ''}. Outdoor gear wears faster in storms and snow.</p><button data-service="${iid}" ${x.wear > 0.05 && st.money >= HSx.SERVICE_PRICE ? '' : 'disabled'}>Service ${money(HSx.SERVICE_PRICE)}</button> ` : '';
  const wear = `<div class="card"><h3>Upkeep</h3><p>Age ${(Math.min(1, x.age / c.life) * 100).toFixed(0)}%</p>${wx}${x.broken ? `<button class="warn" data-repair="${iid}">Repair ${money(HSx.repairCost(x.model))}</button> ` : ''}${x.tripped ? '<button class="warn" data-reset>Reset breaker</button> ' : ''}<button data-replace="${iid}">Replace ${money(c.price * 0.6)}</button></div>`;
  const head = (stTxt, extra) => `<button class="close" data-close>Close</button><h2>${esc(c.name)} <span class="tag">${esc(iid)}</span></h2><p class="sub">${stTxt}${extra || ''}</p>`;
  if (x.kind === 'ups') { const racks = st.racks.filter(r => r.feeds.includes(iid)); const S = st.sites[x.site];
    return head(x.broken ? '<span class="tag no">Failed</span>' : x.tripped ? '<span class="tag op">Tripped by overload</span>' : x.out ? '<span class="tag no">Battery empty</span>' : '<span class="tag ok">Online</span>', ` · grid ${S.grid.up ? 'on' : '<span style="color:#ff8a96">DOWN</span>'} · feeds ${racks.length} rack feed${racks.length === 1 ? '' : 's'}: ${racks.map(r => r.label + (r.feeds[0] === iid ? ' A' : ' B')).join(', ') || 'none'}`) +
    `<div class="grid"><div class="card"><h3>Load</h3><p>${(x.load || 0).toFixed(2)} of ${c.kw} kW</p>${bar(x.load, c.kw, x.load > c.kw * .85 ? '#ff5767' : 'var(--cy)')}</div>
     <div class="card"><h3>Battery</h3><p>${(x.charge * 100).toFixed(0)}% charged · health ${(x.health * 100).toFixed(0)}% · holds about ${Math.round(c.batt * x.health * (x.load ? Math.min(1, c.kw / 2 / x.load) : 1) / 60)} min at this load</p>${bar(x.charge, 1, x.charge < .3 ? '#ff5767' : '#2fe08a')}<button data-batt style="margin-top:6px">Swap battery strings ${money(c.price * 0.2)}</button></div>
     <div class="card"><h3>Side ${x.side || 'A'} feed</h3><p>${x.wired ? grn('Fed from switchgear ' + (x.side || 'A')) + '. Busways on side ' + (x.side || 'A') + ' can hang off this UPS.' : red('Not wired yet.') + ' Pick up the feeder here, then press E on switchgear ' + (x.side || 'A') + ' in the power room. You pay for the run by its length.'}</p>${x.wired ? '' : '<button class="pri" data-runups>Run the feeder</button>'}</div>${wear}</div>`; }
  if (x.kind === 'gen') { const S0 = st.sites[x.site]; return head(x.broken ? '<span class="tag no">Broken</span>' : `<span class="tag ${x.state === 'run' ? 'ok' : x.state === 'starting' ? 'op' : ''}">${x.state === 'run' ? 'Running' : x.state === 'starting' ? 'Starting ' + x.startLeft + 's' : 'Standby'}</span>`, c.prime ? ' · prime power: runs all the time and cuts your grid bill' : ' · out in the yard · ' + (['A', 'B'].some(k => S0.pw[k].ats) ? 'the automatic transfer switch starts it when the grid drops' : 'when the grid drops, throw the transfer lever on the switchgear; UPS batteries cover the gap')) +
    `<div class="grid"><div class="card"><h3>Output</h3><p>${(x.load || 0).toFixed(1)} of ${c.kw} kW · start time ${c.start}s</p>${bar(x.load, c.kw)}</div>
     <div class="card"><h3>Fuel</h3><p>${c.fuelUse ? (x.fuel * 100).toFixed(0) + '%' : 'Reactor, no refuel'}</p>${c.fuelUse ? `${bar(x.fuel, 1, x.fuel < .25 ? '#ff5767' : '#ffb020')}<p>Yard tank ${Math.round((S0.tank || 0) * 100)}%${S0.truck ? ' · fuel truck on its way' : ''}</p><button data-refuel style="margin-top:6px" ${x.fuel < 0.99 && S0.tank > 0 ? '' : 'disabled'}>Top up from the yard tank</button> <button data-gentest>Run a test start</button>` : ''}</div>${wear}</div>`; }
  if (x.kind === 'solar') { const S = st.sites[x.site];
    return head(x.broken ? '<span class="tag no">Inverter failed</span>' : '<span class="tag ok">Online</span>', ` · ${esc(HSx.weather(st, x.site).name)} · ${esc(HSx.touName(st))}`) +
      `<div class="grid"><div class="card"><h3>Output now</h3><p>${(S.solar || 0).toFixed(1)} kW of ${c.kw} kW peak (whole site)</p>${bar(S.solar || 0, c.kw, '#ffc928')}</div>${wear}</div>`; }
  if (x.kind === 'battery') { const S = st.sites[x.site];
    return head(x.broken ? '<span class="tag no">Failed</span>' : '<span class="tag ok">Online</span>', ` · ${esc(HSx.touName(st))} · charges at night, helps at the peak`) +
      `<div class="grid"><div class="card"><h3>Charge</h3><p>${Math.round((x.charge || 0) * 100)}% of ${c.kwh} kWh · ${(S.batt || 0) < 0 ? 'giving ' + (-S.batt).toFixed(1) + ' kW' : (S.batt || 0) > 0 ? 'charging ' + S.batt.toFixed(1) + ' kW' : 'idle'}</p>${bar(x.charge || 0, 1, '#2fe08a')}</div>${wear}</div>`; }
  if (x.kind === 'heat') { const S = st.sites[x.site];
    return head(x.broken ? '<span class="tag no">Broken</span>' : '<span class="tag ok">Running</span>', ` · out in the yard · sheds ${c.kw} kW of heat from the chilled-water loop`) +
      `<div class="grid"><div class="card"><h3>Chilled-water loop (whole site)</h3><p>${(S.heatLoad || 0).toFixed(1)} of ${(S.heatCap || 0).toFixed(1)} kW. The outdoor units cap how much heat the indoor coolers can move.</p>${bar(S.heatLoad || 0, Math.max(1, S.heatCap || 1), (S.heatLoad || 0) > (S.heatCap || 0) ? '#ff5767' : '#7fd3ff')}</div>${wear}</div>`; }
  const racks = st.racks.filter(r => r.cool === iid);
  const pipe = `<div class="card"><h3>Chilled water</h3><p>${x.pipe ? grn('Supply and return pipes run to the yard loop.') : red('No pipes yet: this cooler cannot shed heat.')}</p>${x.pipe ? '' : `<button class="pri" data-pipe="${iid}">Run supply and return · ${money(HSx.pipePrice(st, x))}</button>`}</div>`;
  return head(x.broken ? '<span class="tag no">Broken</span>' : '<span class="tag ok">Running</span>', ` · ${esc(c.cls)} · ${racks.length} rack${racks.length === 1 ? '' : 's'}: ${racks.map(r => r.label).join(', ') || 'none'}`) +
    `<div class="grid"><div class="card"><h3>Heat load</h3><p>${(x.heat || 0).toFixed(2)} of ${(x.cap || c.kw).toFixed(1)} kW (season ${HSx.season(st).name})</p>${bar(x.heat, x.cap || c.kw, x.heat > (x.cap || c.kw) ? '#ff5767' : '#7fd3ff')}</div>
     <div class="card"><h3>Rack density</h3><p>Each rack on this unit can shed up to ${c.dens} kW. ${racks.filter(r => (r.dens || 0) > c.dens).map(r => r.label).join(', ') ? red('Too dense: ' + racks.filter(r => (r.dens || 0) > c.dens).map(r => r.label).join(', ')) : 'All racks fit.'}</p>${racks.map(r => `<div style="font-size:12px">${r.label} ${(r.dens || 0).toFixed(1)} kW ${bar(r.dens, c.dens, (r.dens || 0) > c.dens ? '#ff5767' : '#7fd3ff')}</div>`).join('')}</div>
     ${c.liquid ? '' : `<div class="card"><h3>Air filter</h3><p>${(x.filter * 100).toFixed(0)}%. Dirty filters cut cooling.</p><button data-filter>Swap filter ${money(60)}</button></div>`}${pipe}${wear}</div>`;
}
function coreHTML(cid) { const c = st.cores.find(c => c.id === cid); const ups = st.racks.flatMap(r => ['A', 'B'].flatMap(sk => { const T = HSx.sw(r, sk); return T ? T.up.map((u, k) => u && u.core === cid ? { r, u, k, sk } : null).filter(Boolean) : []; }));
  return `<button class="close" data-close>Close</button><h2>${esc(c.name)}</h2><p class="sub">Chassis switch between your racks and the internet. ${ups.length}/${CORE_N} ports used. Racks with uplinks to both A and B stay online when one core goes down.</p>
  ${c.broken ? '<button class="warn" data-reboot>Reboot (catch the green)</button>' : '<span class="tag ok">Healthy</span>'}
  <table style="margin-top:10px"><thead><tr><th>Port</th><th>Rack</th><th>Cable</th></tr></thead><tbody>${ups.sort((a, b) => a.u.port - b.u.port).map(({ r, u, k, sk }) => `<tr><td>${u.port + 1}</td><td>${r.label} ToR ${sk} U${k + 1}</td><td>${esc(HSx.CABLES[u.ctype].name)}</td></tr>`).join('') || '<tr><td colspan="3">Nothing plugged in yet.</td></tr>'}</tbody></table>`; }

let tabletTab = 'home', shopCat = 'unlocks';
// The tablet is six sections down the left; each holds up to three short pages (the old tabs).
const TB_SECTIONS = [['home', 'Home', ['home']], ['customers', 'Customers', ['customers', 'small', 'rfp']], ['ops', 'Operations', ['pager', 'tasks', 'goals', 'remote', 'agent']], ['site', 'Site', ['network', 'power', 'cooling', 'sites']], ['store', 'Store', ['shop', 'market', 'parts']], ['company', 'Company', ['ledger', 'staff', 'rival', 'crew']]];
const TB_PAGES = { home: 'Do next', customers: 'Signed', small: 'Small jobs', rfp: 'Bid board', pager: 'Pager', tasks: 'Crew jobs', goals: 'Goals and drills', staff: 'Technicians', remote: 'Remote tools', agent: 'Agent Ops', network: 'Network', power: 'Power', cooling: 'Cooling and gear', sites: 'Sites and travel', shop: 'Buy new', market: 'Used gear', parts: 'Spare parts', ledger: 'Ledger', rival: 'Rival', crew: 'Crew and trophies' };
const tbLast = {};
const growAmt = (cu, g) => (cu.apps[g.app].type === 'S' ? g.add + ' TB' : g.add.toLocaleString() + ' IOPS');
function growCard(cu) { const g = cu.grow, a = cu.apps[g.app], left = Math.max(0, g.expires - st.t);
  return `<div style="margin:8px 0;padding:8px 10px;border:1px solid #2fe08a;border-radius:10px;background:#0f2a1f"><b>${g.kind === 'contract' ? 'Offers a full contract' : 'Wants to grow'}</b><br><span style="font-size:13px">${growAmt(cu, g)} more ${esc(HSx.APPS[a.type].name)}${g.kind === 'contract' ? ' · SLA rises to ' + g.sla + '%' : ''} · pay rate +${Math.round((g.pay / cu.pay - 1) * 100)}% · ${money(g.bonus)} now · you get ${HSx.GROW_GRACE} s to add capacity · offer ends in ${Math.ceil(left / 60)} min</span><div class="row" style="margin-top:6px"><button class="pri" data-grow="${cu.id}:1" ${sbtn}>Accept</button><button data-grow="${cu.id}:0" ${sbtn}>Not now</button></div></div>`; }
const newServers = r => r.bays.filter(d => d && d.setup === false && !(d.buildLeft > 0)).length;
// Home: the short list of what needs the crew most, each with one button
function homeItems() {
  const out = [], add = (rank, tone, tagTxt, title, sub, btn, cu) => out.push({ rank, tone, tagTxt, title, sub, btn, cu });
  (st.tickets || []).filter(t => !t.closed).sort((a, b) => a.due - b.due).slice(0, 4).forEach(t => { const left = t.due - st.t;
    add(0, 'no', left < 0 ? 'Late' : 'Now', esc(t.label), `${esc(siteName(t.site))} · ${left < 0 ? 'overdue ' + Math.ceil(-left / 60) + ' min' : 'respond within ' + Math.ceil(left / 60) + ' min'}${t.claimedBy ? ' · ' + esc(t.claimedBy) + ' is on it' : ''}`,
      t.site !== curSite ? `<button class="pri" data-drive="${t.site}">Drive there</button>` : t.claimedBy === me.name ? '<button data-tab="pager">Open pager</button>' : `<button class="pri" data-claim="${t.id}:1">I'm on it</button>`); });
  st.customers.filter(cu => cu.poach).forEach(cu => add(0, 'no', 'Rival', `${esc(HSx.RIVAL)} is courting ${esc(cu.name)}`, `Fix their service or match the price within ${fmtSecs(Math.max(0, cu.poach.expires - st.t))}, or they leave.`, `<button class="pri" data-match="${cu.id}">Match the price</button>`, cu));
  HSx.ZONES.filter(z => st.zones[z.id] && !HSx.trayLvl(st, z.id) && st.racks.some(r => r.zone === z.id && HSx.allSw(r).some(s2 => s2.up && s2.up.some(Boolean)))).forEach(z => add(2, 'op', 'Cables', `${esc(HSx.zoneName(st, z.id))} has no cable tray`, 'Its network cables lie on the floor, so each rack is capped at 10 Gbps.', `<button class="pri" data-tray="${z.id}">Fit a tray ${money(HSx.TRAYS[1].price)}</button>`));
  if (st.drill) add(0, 'no', 'Drill', `Emergency drill at ${esc(siteName(st.drill.site))}: ${st.drill.items.filter(it => !it.done).length} left`, `${fmtSecs(st.drill.ends - st.t)} on the clock.`, '<button class="pri" data-tab="goals">Open the drill</button>');
  { const c = (st.crew || {})[me.name]; if (c && HSx.perkSlots(c) > c.perks.length) add(2, 'ok', 'Perk', 'You earned a perk pick', 'Choose a perk that helps the whole company.', '<button class="pri" data-tab="crew">Pick a perk</button>'); }
  (st.tasks || []).filter(taskMine).slice(0, 3).forEach(t => { const r = t.rack && HSx.rack(st, t.rack); add(1, 'op', 'Job', esc(t.text), `${r ? 'Rack ' + esc(r.label) + ' · ' : ''}${esc(t.by || 'A crewmate')} asked ${t.to ? 'you' : 'anyone'}.`, `<button class="pri" data-taskdone="${t.id}">Done</button>`); });
  st.customers.filter(cu => cu.grow).forEach(cu => add(1, 'ok', 'Grow', cu.grow.kind === 'contract' ? `${esc(cu.name)} offers a full contract` : `${esc(cu.name)} wants to grow`, `${growAmt(cu, cu.grow)} more for better pay. The offer ends in ${Math.ceil(Math.max(0, cu.grow.expires - st.t) / 60)} min.`, `<button class="pri" data-grow="${cu.id}:1">Accept</button><button data-tab="customers">Details</button>`, cu));
  if (!st.racks.length) add(1, 'op', 'Start', 'Place your first rack', 'Close the tablet, look at a glowing floor slot and press E.', '');
  st.kits.filter(k => st.t >= k.readyAt).forEach(k => add(1, 'op', 'Soon', 'A rack kit is waiting at the dock', `${esc(siteName(k.site))} · look at a free floor slot and press E to unpack it.`, ''));
  st.racks.forEach(r => { const n = newServers(r); if (n) add(1, 'op', 'Soon', `Rack ${esc(r.label)} has ${n} new server${n > 1 ? 's' : ''} to set up`, 'They earn nothing until they are set up.', `<button class="pri" data-setuprack="${r.id}">Set up all</button>`); });
  st.customers.forEach(cu => cu.reqs.forEach(rq => { if (rq.open) add(1, 'op', 'Soon', `${esc(cu.name)} has an open request`, `${esc(reqName(rq, cu))} · pay is cut 25% until it is done.`, '<button data-tab="customers">Customers</button>', cu); }));
  const starving = st.customers.filter(cu => st.t >= cu.sla.start && cu.apps.some(a => !a.ok));
  starving.slice(0, 2).forEach(cu => add(1, 'op', 'Soon', `${esc(cu.name)} is not getting full service`, 'Point more servers at it, or check power, cooling and network.', '<button data-tab="customers">Customers</button>', cu));
  let idle = 0; st.racks.forEach(r => r.bays.forEach(d => { if (d && !d.assign && d.setup !== false && !d.broken) idle++; }));
  if (idle && st.customers.length) add(2, 'ok', 'Idea', `${idle} server${idle > 1 ? 's have' : ' has'} no customer`, 'Idle servers only earn spot rental.', '<button class="pri" data-autoall>Auto-route them</button>');
  (st.smalls || []).slice(0, 2).forEach(f => add(2, 'ok', 'New', `Small job: ${esc(f.name)}`, `${f.apps.map(([t, n]) => n.toLocaleString() + (t === 'S' ? ' TB' : ' IOPS')).join(', ')} · fixed price, no bid.`, `<button class="pri" data-small="${f.id}">Sign</button>`, f));
  const bids = (st.rfps || []).filter(f => f.rep <= st.rep);
  if (bids.length) add(2, 'ok', 'New', `${bids.length} contract${bids.length > 1 ? 's' : ''} open for bids`, `The first closes in ${Math.ceil(Math.max(0, Math.min(...bids.map(f => f.expires)) - st.t) / 60)} min.`, '<button data-tab="rfp">Bid board</button>');
  const arrived = (st.orders || []).filter(o => st.t >= o.readyAt).length;
  if (arrived) add(2, 'ok', 'New', `${arrived} part order${arrived > 1 ? 's have' : ' has'} arrived at the dock`, 'Stock them on your shelves.', '<button data-tab="parts">Spare parts</button>');
  const lic = HSx.licenseList().filter(k => HSx.licenseState(st, k) === 'ready');
  if (lic.length) add(3, '', 'Idea', `You can unlock ${esc(licName(lic[0]))}${lic.length > 1 ? ' and ' + (lic.length - 1) + ' more' : ''}`, 'You have the level, money and XP for it.', '<button data-shopcat="unlocks" data-tab="shop">Open Store</button>');
  return out.sort((a, b) => a.rank - b.rank);
}
function homeTab() {
  const S = st.sites[curSite], items = homeItems(), inc = st.customers.reduce((a, c) => a + (c.rate || 0), 0) * 60, nT = (st.tickets || []).filter(t => !t.closed).length;
  const up = st.customers.filter(cu => st.t >= cu.sla.start), okN = up.filter(cu => slaPct(cu) >= cu.sla.target).length;
  const stat = (a, b, c, col) => `<div class="card" style="flex:1 1 150px"><p style="margin:0;font-size:12px">${a}</p><div class="ch" style="font-size:22px;font-weight:700;color:${col || 'var(--txt)'}">${b}</div><p style="margin:0;font-size:12px">${c}</p></div>`;
  return `<div class="row" style="margin-bottom:12px;align-items:stretch">${stat('Income', money(inc) + '/min', st.customers.length + ' customer' + (st.customers.length === 1 ? '' : 's'), '#2fe08a')}${stat('Contracts on track', up.length ? okN + ' of ' + up.length : 'none yet', 'uptime targets')}${stat('Power at ' + esc(siteName(curSite)), (S.load || 0).toFixed(1) + ' kW', S.grid.up ? 'PUE ' + (S.pue || 0).toFixed(2) : 'GRID DOWN', S.grid.up ? '' : '#ff5767')}${stat('Open tickets', String(nT), nT ? 'see the top of the list' : 'all quiet', nT ? '#ff5767' : '')}</div>
    <div class="card"><div class="row" style="justify-content:space-between"><h3 style="margin:0">Do next</h3><span style="color:var(--mut);font-size:12px">most urgent first</span></div>
    ${items.map(it => `<div class="donext">${it.cu ? cuLogo(it.cu, 38) : ''}<div style="flex:1"><span class="tag ${it.tone}">${it.tagTxt}</span> <b>${it.title}</b><br><span style="color:var(--mut);font-size:13px">${it.sub}</span></div><div class="row">${it.btn}</div></div>`).join('') || '<p style="margin:10px 0 0">Nothing needs you right now. Good time to grow: sign a small job, bid on a contract or order another rack.</p>'}</div>
    ${st.goals ? `<div class="card" style="margin-top:12px"><div class="row" style="justify-content:space-between"><h3 style="margin:0">Crew goals</h3><button data-tab="goals" ${sbtn}>Goals and drills</button></div>${st.goals.items.map(g => `<div class="row" style="margin:5px 0"><span class="tag ${g.done ? 'ok' : ''}">${g.done ? 'Done' : Math.round(HSx.goalNow(st, g) / g.n * 100) + '%'}</span><span style="flex:1">${esc(HSx.goalText(g))}</span></div>`).join('')}${st.weekly ? `<div class="row" style="margin:5px 0"><span class="tag ${st.weekly.done ? 'ok' : 'op'}">${st.weekly.done ? 'Won' : 'Weekly ' + Math.round(HSx.goalNow(st, st.weekly) / st.weekly.n * 100) + '%'}</span><span style="flex:1">${esc(HSx.goalText(st.weekly))}</span></div>` : ''}</div>` : ''}
    <div class="row" style="margin-top:12px"><span style="color:var(--mut);font-size:13px">Shortcuts</span><button data-tab="sites">Travel</button><button data-tab="shop">Store</button><button data-tab="remote">Remote tools</button><button data-tab="power">Power path</button></div>`;
}
function tabletHTML(tab) {
  tab = tab || tabletTab; if (!TB_PAGES[tab]) tab = 'home'; tabletTab = tab;
  const nT = (st.tickets || []).filter(t => !t.closed).length, nR = (st.rfps || []).filter(f => f.rep <= st.rep).length;
  const nS = (st.smalls || []).length;
  let body = '';
  if (tab === 'home') body = homeTab();
  else if (tab === 'small') body = `<p class="sub">Tiny walk-in contracts at a fixed price. Tap Sign and they are yours. One small server is enough for most of them.</p><div class="grid">${smallCards() || '<p class="sub">None right now. A new one walks in every minute or two.</p>'}</div>`;
  else if (tab === 'customers') {
    const signed = st.customers.map(cu => { const p = slaPct(cu), left = Math.max(0, HSx.SLA_TERM - cu.sla.totT), grace = st.t < cu.sla.start;
      return `<div class="card" style="border-color:${brandOf(cu).hex}66;overflow:hidden;padding-top:0"><div style="margin:0 -12px 10px;padding:10px 12px;background:linear-gradient(90deg,${brandOf(cu).hex}66,${brandOf(cu).hex}14);display:flex;gap:9px;align-items:center">${cuLogo(cu, 46)}<h3 style="margin:0;flex:1">${esc(cu.name)}<br><span class="tag" style="white-space:nowrap">${siteName(cu.site)}</span>${kindTag(cu.kind)}</h3><button data-brandpick="${cu.id}" aria-expanded="${brandPick === cu.id}" aria-label="Change the color of ${esc(cu.name)}" title="Change color" style="flex:none;width:36px;padding:0"><span style="display:block;margin:auto;width:20px;height:20px;border-radius:50%;border:2px solid #fff;background:${brandOf(cu).hex}"></span></button></div>${brandPick === cu.id ? brandRow(cu) : ''}${kindLine(cu)}${cu.poach ? poachCard(cu) : ''}<p>${money((cu.rate || 0) * 60)}/min${cu.reqs.some(r => r.open) ? ' · <span style="color:#ffb020">' + cu.reqs.filter(r => r.open).length * 25 + '% penalty</span>' : ''}</p>
      <p><b>SLA ${cu.sla.target}%</b> · ${grace ? 'starts in ' + (cu.sla.start - st.t) + 's (setup time)' : `this term ${p.toFixed(2)}% ${p >= cu.sla.target ? grn('on track') : red('at risk')} · ${Math.ceil(left / 60)} min left`} · renewed ${cu.sla.renewals}x${cu.sla.misses ? ' · ' + red(cu.sla.misses + ' miss') : ''}</p>
      ${cu.apps.map((a, i) => `<div style="margin:6px 0">${shapeSVG(a.type)} <b>App ${i}</b> ${HSx.APPS[a.type].name} <span style="color:var(--mut);font-size:12px">${a.delivered.toLocaleString()} / ${a.need.toLocaleString()}${a.type === 'S' ? ' TB' : ' IOPS'} · load ${Math.round((a.util || 0) * 100)}%</span>${bar(a.delivered, a.need, a.ok ? HSx.APPS[a.type].color : '#ff5767')}</div>`).join('')}
      ${cu.grow ? growCard(cu) : ''}${cu.wasSmall ? '<span class="tag ok">Grew from a small job</span> ' : ''}${cu.grown ? `<span class="tag ok">Grown ${cu.grown}x</span> ` : ''}
      ${cu.reqs.map(rq => rq.done ? '<span class="tag ok">Request done</span> ' : rq.open ? `<span class="tag op">Open: ${reqName(rq, cu)}</span> ` : '').join('')}</div>`; }).join('');
    const leads = st.leads.map(id => HSx.CUSTOMERS.find(c => c.id === id)).map(c => `<div class="card"><h3>${esc(c.name)}</h3><p>${c.apps.map(([t, n]) => shapeSVG(t) + ' ' + n.toLocaleString() + (t === 'S' ? ' TB' : ' IOPS')).join(' &nbsp; ')}</p><p>SLA ${c.sla}% uptime · needs reputation ${c.rep}${c.reqs.length ? ' · will open ' + c.reqs.length + ' request' + (c.reqs.length > 1 ? 's' : '') : ''}</p><button class="pri" data-sign="${c.id}" ${st.rep < c.rep ? 'disabled' : ''}>Sign at ${siteName(curSite)}</button></div>`).join('');
    body = `<p class="sub">Contracts run ${HSx.SLA_TERM / HSx.DAY} game days. Beat the uptime target and they renew with +8% pay. Miss it and you pay a 10% service credit; miss twice and they leave. Uptime counts only when every app is at 100%.</p><h3>Signed</h3><div class="grid" style="margin-bottom:14px">${signed || '<p class="sub">None yet.</p>'}</div><p class="sub">New customers: <button data-tab="small" style="min-height:28px">Small jobs</button> sign with no bid, bigger ones come from the <button data-tab="rfp" style="min-height:28px">Bid board</button>.</p>`; void leads;
  } else if (tab === 'network') body = networkTab();
  else if (tab === 'power') body = pathHTML();
  else if (tab === 'cooling') body = powerTab();
  else if (tab === 'parts') body = partsTab();
  else if (tab === 'tasks') body = tasksTab();
  else if (tab === 'goals') body = goalsTab();
  else if (tab === 'staff') body = staffTab();
  else if (tab === 'rival') body = rivalTab();
  else if (tab === 'remote') body = remoteTab();
  else if (tab === 'sites') {
    body = `<p class="sub">Every site you open keeps running. Drive the service van between them. A fiber backbone at two sites lets servers at one feed customers at the other.</p><div class="grid">${HSx.SITES.map(si => { const S = st.sites[si.id];
      const racks = st.racks.filter(r => r.site === si.id), on = racks.filter(r => !HSx.rackStatus(st, r)).length; const cus = st.customers.filter(c => c.site === si.id);
      const alerts = racks.reduce((a, r) => a + (r.bays.filter(d => d && d.broken).length) + (HSx.rackStatus(st, r) ? 1 : 0), 0) + st.infra.filter(x => x.site === si.id && (x.broken || x.tripped || x.out)).length + st.cores.filter(c => c.site === si.id && c.broken).length + (S.grid.up ? 0 : 1);
      const goals = HSx.siteGoals(st, si.id);
      return `<div class="card" style="${si.id === curSite ? 'border-color:var(--cy)' : ''}"><h3>${si.name}${si.id === curSite ? ' <span class="tag ok">You are here</span>' : ''}</h3>
      ${S.open ? `<p>${on}/${racks.length} racks online · ${cus.length} customers · ${money(cus.reduce((a, c) => a + (c.rate || 0), 0) * 60)}/min · PUE ${(S.pue || 0).toFixed(2)}${alerts ? ` · <span style="color:#ff8a96">${alerts} alert${alerts > 1 ? 's' : ''}</span>` : ''}</p>
        ${si.far ? `<p>Far site in another city: a ${si.drive} second drive, no fiber backbone, and customers here pay ${Math.round((si.premium - 1) * 100)}% more.</p>` : ''}<p style="${si.far ? 'display:none' : ''}">Fiber backbone: ${S.fiber ? (S.fiber > 1 ? 'A + B' : 'A only') : 'none'} ${S.fiber < 2 ? `<button data-fiber="${si.id}">Light ${S.fiber ? 'B' : 'A'} link ${money(HSx.FIBER_PRICE)}</button>` : ''}</p>
        ${si.id !== curSite ? `<button class="pri" data-drive="${si.id}">Drive here</button>` : ''}` :
        `${si.far ? `<p class="sub">A small site in another city. Local customers pay ${Math.round((si.premium - 1) * 100)}% more, but it is a ${si.drive} second drive and it cannot join the fiber backbone, so it needs its own servers and a technician.</p>` : ''}<p>Unlock goals:</p>${goals.map(g => `<div style="font-size:13px;margin:3px 0">${g.ok ? '<span class="tag ok">Done</span>' : '<span class="tag no">Not yet</span>'} ${esc(g.label)}</div>`).join('')}
        <button class="pri" style="margin-top:8px" data-site="${si.id}" ${goals.every(g => g.ok) ? '' : 'disabled'}>Open site ${money(si.price)}</button>`}</div>`; }).join('')}</div>`;
  } else if (tab === 'shop') body = shopTab();
  else if (tab === 'rfp') body = rfpTab();
  else if (tab === 'pager') body = pagerTab();
  else if (tab === 'market') body = marketTab();
  else if (tab === 'crew') body = `<div class="card" style="margin-bottom:12px"><h3>Company name</h3><div class="row"><input id="coName" maxlength="40" value="${esc(st.name || '')}" aria-label="Company name" style="width:260px"><button data-coname="1">Rename</button></div><p class="sub" style="margin:6px 0 0">Shown on the sign at every site.</p></div>` + crewTab();
  else if (tab === 'agent') {
    let gpu = 0; st.racks.forEach(r => { if (HSx.rackStatus(st, r)) return; r.bays.forEach(d => { if (d && !d.broken && d.assign === 'agent') gpu += HSx.spec(d).iops; }); });
    body = `<p class="sub">Route Tensor Nodes to Agent Ops in a rack, then launch AI products. GPUs run near 100% load while a build runs, so watch heat. GPU pool: <b>${gpu.toLocaleString()}</b> IOPS.</p>
      <div class="grid">${Object.entries(HSx.AGENT_OPS).map(([k, p]) => `<div class="card"><h3>${p.name}</h3><p>${p.secs}s build · ${money(p.pay)}${p.recurring ? ' + $' + p.recurring + '/s after' : ''}${p.viral ? ' · may go viral' : ''} · needs ${p.needG.toLocaleString()} GPU IOPS</p><button class="pri" data-proj="${k}">Start</button></div>`).join('')}</div>
      <h3>Running</h3>${st.projects.filter(p => !p.done).map(p => `<div class="card" style="margin-bottom:6px"><b>${HSx.AGENT_OPS[p.kind].name}</b> · ${p.left}s left · boost ${(p.boost * 100).toFixed(0)}% <button data-boost="${p.id}">Boost (timing)</button></div>`).join('') || '<p class="sub">Nothing running.</p>'}`;
  } else {
    const L = st.ledger;
    body = `<table><tbody><tr><td>Contracts</td><td>${money(L.contracts)}</td></tr><tr><td>Spot rental</td><td>${money(L.spot)}</td></tr><tr><td>Agent Ops</td><td>${money(L.agent)}</td></tr><tr><td>Bought</td><td>${money(-L.spent)}</td></tr><tr><td>Grid power bill</td><td>${money(-L.power)}</td></tr><tr><td>Internet providers</td><td>${money(-L.isp)}</td></tr><tr><td>SLA service credits</td><td>${money(-L.credits)}</td></tr><tr><td>Salaries</td><td>${money(-L.salary)}</td></tr><tr><td><b>Company value</b></td><td><b>${money(HSx.companyValue(st))}</b></td></tr><tr><td>Average PUE today</td><td>${HSx.avgPue(st).toFixed(2)}</td></tr></tbody></table>
      <div class="row" style="margin-top:10px"><span>Game speed</span>${[1, 3, 10].map(s => `<button data-speed="${s}" ${(NET.info() || { settings: {} }).settings.speed === s ? 'class="pri"' : ''} ${NET.isHost() ? '' : 'disabled'}>${s}x</button>`).join('')}${NET.isHost() ? '' : '<span class="tag">host only</span>'}</div>
      <p class="sub" style="margin-top:10px">Grid power is billed by the hour: ${esc(HSx.touName(st))} now (night 0.6x, day 1x, 4 to 9 PM peak 1.6x). Sold gear: ${money(L.sold || 0)}.</p>`;
  }
  const nL = HSx.licenseList().filter(k => HSx.licenseState(st, k) === 'ready').length, nO = (st.orders || []).filter(o => st.t >= o.readyAt).length, nH = homeItems().filter(i => i.rank < 2).length;
  const pageN = { small: nS, rfp: nR, pager: nT, shop: nL, parts: nO }, bad = { pager: 1 };
  const badge = (n, red1) => n ? ` <span class="tag ${red1 ? 'no' : 'ok'}" style="padding:0 7px">${n}</span>` : '';
  const sec = TB_SECTIONS.find(x => x[2].includes(tab)) || TB_SECTIONS[0]; tbLast[sec[0]] = tab;
  const rail = TB_SECTIONS.map(([k, l, pages]) => { const n = k === 'home' ? nH : pages.reduce((a, p1) => a + (pageN[p1] || 0), 0);
    return `<button role="tab" aria-selected="${k === sec[0]}" data-tab="${tbLast[k] || pages[0]}"><span>${l}</span>${badge(n, k === 'home' || k === 'ops')}</button>`; }).join('');
  const pills = sec[2].length > 1 ? `<div class="tabs" role="tablist">${sec[2].map(k => `<button role="tab" aria-selected="${k === tab}" data-tab="${k}">${TB_PAGES[k]}${badge(pageN[k], bad[k])}</button>`).join('')}</div>` : '';
  return `<div class="tb"><nav class="rail" aria-label="Tablet sections"><div class="ch" style="font-size:18px;font-weight:700;padding:0 6px 4px">Ops tablet<br><span class="tag">${siteName(curSite)}</span></div>${rail}<span style="flex:1"></span><button data-close>Close</button></nav><div class="tbmain${/^(shop|market|parts|cooling|network)$/.test(tab) ? ' rows' : ''}">${pills}${body}</div></div>`;
}
function networkTab() {
  const S = st.sites[curSite], site = curSite;
  const isp = [0, 1].map(i => { const L = S.isp[i];
    if (L) { const P = HSx.PROVIDERS[L.prov]; const ups = P.tiers.filter(t => t > L.gbps);
      return `<div class="card"><h3>${esc(P.name)} <span class="tag">${P.kind}</span></h3><p>${L.gbps} Gbps · ${money(P.fee[L.gbps] * 60)}/min · ${L.up ? grn('up') : red('DOWN ' + L.left + 's')}</p>
        ${ups.map(t => { const ck = HSx.linkCheck(st, site, L.prov, t); return `<button data-lup="${i}:${t}" ${ck.ok ? '' : 'disabled'} title="${esc(ck.why.join(', '))}">Upgrade to ${t}G ${money(P.setup[t])}</button>${ck.ok ? '' : `<div style="font-size:11px;color:#ff8a96">${esc(ck.why.join(' · '))}</div>`}`; }).join(' ')} <button data-ldrop="${i}">Cancel</button></div>`; }
    return `<div class="card"><h3>Link ${i + 1}: empty</h3><p>Add a second provider for redundancy. Both links carry traffic.</p><label class="tag" for="isp${i}">Provider</label> <select id="isp${i}" style="max-width:100%">${Object.entries(HSx.PROVIDERS).flatMap(([k, P]) => P.tiers.map(t => { const ck = HSx.linkCheck(st, site, k, t); return `<option value="${k}:${t}" ${ck.ok ? '' : 'disabled'}>${P.name} ${t}G · ${money(P.setup[t])} + ${money(P.fee[t] * 60)}/min${ck.ok ? '' : ' (' + ck.why.join(', ') + ')'}</option>`; })).join('')}</select><button class="pri" data-ladd="${i}" style="margin-top:6px">Order link</button></div>`; }).join('');
  const gear = ['agg1', 'spine1', 'spine2'].map(g => { const c = HSx.cat(g); return `<div class="card"><h3>${esc(c.name)}</h3><p>${g === 'agg1' ? 'Needed for more than 4 racks and for 10G/40G internet.' : g === 'spine1' ? 'Needed for more than 12 racks and for 100G internet.' : 'Needed for 400G internet.'}</p>${S.gear[g] ? '<span class="tag ok">Installed</span>' : `<button class="pri" data-gear="${g}" ${HSx.unlocked(st, g) ? '' : 'disabled'}>Buy ${money(c.price)}${HSx.unlocked(st, g) ? '' : st.level >= c.lvl ? ' · 🔒 unlock in Shop' : ' · L' + c.lvl}</button>`}</div>`; }).join('');
  const fws = st.fws.filter(f => f.site === site);
  const fwCard = `<div class="card"><h3>Firewalls ${fws.length > 1 ? '<span class="tag ok">HA pair</span>' : fws.length ? '<span class="tag op">no standby</span>' : ''}</h3><p>${fws.map(f => `${esc(HSx.cat(f.model).name)} ${f.broken ? red('failed') + ` <button class="warn" data-repair="${f.id}">Repair</button>` : grn('ok')}`).join('<br>') || 'None. Public apps and SSH requests need one at this site.'}</p>
    <p>Public traffic ${(S.pub || 0).toFixed(2)} of ${HSx.fwGbps(st, site)} Gbps through the active firewall.</p>${fws.length < 2 ? ['fw1', 'fw2', 'fw3'].map(m => `<button data-fw="${m}" ${HSx.unlocked(st, m) ? '' : 'disabled'}>${fws.length ? 'Add standby' : 'Buy'} ${esc(HSx.cat(m).name.split(' ')[0])} ${HSx.cat(m).gbps}G ${money(HSx.cat(m).price)}${HSx.unlocked(st, m) ? '' : st.level >= HSx.cat(m).lvl ? ' · 🔒 unlock in Shop' : ' · L' + HSx.cat(m).lvl}</button>`).join(' ') : ''}</div>`;
  const attacks = st.attacks.filter(a => a.open && a.site === site);
  const rules = st.rules.filter(r => r.site === site);
  const ruleTable = `<table><thead><tr><th>#</th><th>Action</th><th>Proto</th><th>Port</th><th>Source</th><th>Destination</th><th></th></tr></thead><tbody>${rules.map((r, i) => `<tr><td>${i + 1}</td><td>${r.action === 'allow' ? '<span class="tag ok">ALLOW</span>' : '<span class="tag no">DENY</span>'}</td><td>${r.proto.toUpperCase()}</td><td>${r.port}</td><td>${esc(r.src)}</td><td>${esc(r.dstName || r.dst)}</td><td><button data-unrule="${r.id}" style="min-height:28px">Remove</button></td></tr>`).join('') || '<tr><td colspan="7">No rules. Everything inbound is blocked by default.</td></tr>'}</tbody></table>`;
  const dstOpts = st.customers.filter(c => c.site === site).flatMap(cu => cu.apps.map((a, i) => `<option value="${cu.id}:${i}">${esc(cu.name)} app ${i}</option>`)).join('');
  const proForm = pro() && fws.length ? `<div class="row" style="margin-top:8px"><select id="r-act" aria-label="Action"><option>allow</option><option>deny</option></select><select id="r-proto" aria-label="Protocol"><option>tcp</option><option>udp</option><option>any</option></select>
    <input id="r-port" aria-label="Port" placeholder="port or any" style="width:90px;height:38px;background:#16233a;color:#eaf4ff;border:1px solid #33506f;border-radius:8px;padding:0 8px"><input id="r-src" aria-label="Source" placeholder="any or 203.0.113.10/32" style="width:170px;height:38px;background:#16233a;color:#eaf4ff;border:1px solid #33506f;border-radius:8px;padding:0 8px">
    <select id="r-dst" aria-label="Destination"><option value="any">any</option>${dstOpts}</select><button class="pri" data-addrule>Add rule</button></div>` : '';
  const rows = []; st.customers.filter(cu => cu.site === curSite || HSx.reach(st, curSite, cu.site)).forEach(cu => cu.apps.forEach((a, i) => {
    const rqs = cu.reqs.filter(r => r.app === i && (r.open || r.done));
    rows.push(`<tr><td>${shapeSVG(a.type)} ${esc(cu.name)} · app ${i}</td><td>${pro() && !a.subnet ? `<label class="tag" for="pv-${cu.id}-${i}">VLAN</label> <input id="pv-${cu.id}-${i}" inputmode="numeric" placeholder="e.g. ${1000 + cu.n * 10 + i}" style="width:90px;height:34px;font:600 14px Inter;background:#16233a;color:#eaf4ff;border:1px solid #33506f;border-radius:8px;padding:0 8px"><br><label class="tag" for="pn-${cu.id}-${i}">Subnet</label> <input id="pn-${cu.id}-${i}" placeholder="10.${cu.n}.${(i + 1) * 10}.0/24" style="width:150px;height:34px;margin-top:4px;font:600 14px Inter;background:#16233a;color:#eaf4ff;border:1px solid #33506f;border-radius:8px;padding:0 8px">` : `VLAN ${a.srcVlan || 1000 + cu.n * 10 + i}<br><span style="color:var(--mut)">${a.srcNet || `10.${cu.n}.${(i + 1) * 10}.0/24`}</span>`}</td><td>VLAN ${a.vlan}<br><span style="color:var(--mut)">${a.net}</span></td>
    <td>${a.subnet ? '<span class="tag ok">Route OK</span>' : `<button data-subnet="${cu.id}:${i}">Create subnet + route</button>`}</td>
    <td>${rqs.map(rq => { const m = HSx.reqMet(st, cu, rq);
      if (rq.kind === 'internet') return a.ruleOk ? '<span class="tag ok">TCP 443 allowed</span>' : (pro() ? '<span class="tag op">Add: ALLOW TCP 443 from any</span>' : `<button data-rule="${cu.id}:${i}" ${st.fws.some(f => f.site === cu.site) ? '' : 'disabled'}>Allow TCP 443</button>`);
      if (rq.kind === 'ssh') return a.sshOk ? '<span class="tag ok">SSH from office allowed</span>' : (pro() ? `<span class="tag op">Add: ALLOW TCP 22 from ${cu.office}</span>` : `<button data-ssh="${cu.id}:${i}" ${st.fws.some(f => f.site === cu.site) ? '' : 'disabled'}>Allow SSH from ${cu.office}</button>`);
      if (rq.kind === 'subnet') return `<span class="tag ${m.ok ? 'ok' : 'op'}">dedicated ${m.iops.toLocaleString()} / ${rq.need.toLocaleString()}</span> <button data-ded="${cu.id}:${i}" ${a.subnet ? '' : 'disabled'}>Move servers to dedicated</button>`;
      return `<span class="tag ${m.ok ? 'ok' : 'op'}">${a.delivered} / ${a.need} TB full performance</span>`; }).join(' ')}</td></tr>`); }));
  return `<div class="row" style="margin-bottom:8px"><button data-balls aria-pressed="${V4.WR.ballsOn}">Traffic balls: ${V4.WR.ballsOn ? 'on' : 'off'}</button><span class="sub" style="margin:0">Coloured balls run along the cables, one colour per customer. Red and slow means the uplink is full.</span></div><p class="sub"><span class="tag ${pro() ? 'op' : 'ok'}">${pro() ? 'Pro networking: type VLANs, subnets and firewall rules; stock your own SFP modules' : 'Simple networking: routes and IPs are automatic'}</span> Internet at ${siteName(site)}: <b>${(S.traffic || 0).toFixed(2)} of ${S.cap} Gbps</b> ${S.netF < 1 ? red('FULL: every customer here is slowed') : ''}</p>
    ${bar(S.traffic, S.cap || 1, S.netF < 1 ? '#ff5767' : 'var(--cy)')}
    <h3 style="margin-top:12px">Internet providers (up to 2)</h3><div class="grid">${isp}</div>
    <h3 style="margin-top:12px">Switch tiers</h3><p class="sub">Each rack has a ToR switch. Aggregation and spine switches connect the racks at this site to the cores and the providers.</p><div class="grid">${gear}</div>
    <h3 style="margin-top:12px">Security</h3>${(st.ddos || []).filter(a => a.open && a.site === site).map(a => `<div class="card" style="border-color:#ff5767;margin-bottom:8px"><b>DDoS: ${a.gbps} Gbps of junk traffic</b> is filling the uplink (${HSx.ddosGbps(st, site).toFixed(1)} Gbps gets past your firewalls) · stops by itself in about ${Math.ceil(a.left / 60)} min <button class="warn" data-scrub="${site}">Turn on scrubbing ${money(HSx.SCRUB_PRICE)}</button></div>`).join('')}${attacks.map(a => `<div class="card" style="border-color:#ff5767;margin-bottom:8px"><b>Port scan from ${esc(a.src)} (${a.proto.toUpperCase()})</b> · public customers here -25% until blocked ${pro() ? `<span class="tag op">Add: DENY ${a.proto.toUpperCase()} any from ${esc(a.src)}</span>` : `<button class="warn" data-block="${a.id}">Block ${esc(a.src)}</button>`}</div>`).join('')}
    <div class="grid">${fwCard}</div><div class="card" style="margin-top:10px"><h3>Firewall rules · ${siteName(site)}</h3>${ruleTable}${proForm}</div>
    <h3 style="margin-top:12px">Routes and requests</h3><div style="overflow-x:auto"><table><thead><tr><th>App</th><th>Your source</th><th>Wall target</th><th>Route</th><th>Requests</th></tr></thead><tbody>${rows.join('') || '<tr><td colspan="5">Sign a customer first.</td></tr>'}</tbody></table></div>`;
}
function powerTab() {
  const S = st.sites[curSite], se = HSx.season(st), site = curSite;
  const ups = st.infra.filter(x => x.site === site && x.kind === 'ups'), gens = st.infra.filter(x => x.site === site && x.kind === 'gen'), cools = st.infra.filter(x => x.site === site && x.kind === 'cool');
  const upsKw = ups.reduce((a, u) => a + HSx.cat(u.model).kw, 0), genKw = gens.filter(g => !g.broken).reduce((a, g) => a + HSx.cat(g.model).kw, 0);
  const zones = HSx.ZONES.filter(z => z.site === site && st.zones[z.id]);
  const wrong = st.racks.filter(r => r.site === site && HSx.rackWrong(r)), leaky = st.racks.filter(r => r.site === site && !r.blanks && r.bays.some(Boolean) && r.bays.some(d => !d)), dense = st.racks.filter(r => r.site === site && r.hotSpot);
  return `<div class="grid">
   <div class="card"><h3>Utility grid · ${esc(HSx.touName(st))}</h3><p>${S.grid.up ? grn('On') : red(`OUTAGE · back in about ${S.grid.left}s`)} · ${money((S.bill || 0) * 60)}/min · buying ${(S.gridKw || 0).toFixed(1)} kW at ${(HSx.touMul(st)).toFixed(1)}x the ${money(HSx.POWER_RATE * 60)}/kW-min base rate</p></div>
   <div class="card"><h3>Own power</h3><p>${st.infra.some(x => x.site === site && (x.kind === 'solar' || x.kind === 'battery')) ? `Solar ${(S.solar || 0).toFixed(1)} kW now${(S.batt || 0) < 0 ? ' · battery giving ' + (-(S.batt)).toFixed(1) + ' kW' : (S.batt || 0) > 0 ? ' · battery charging ' + S.batt.toFixed(1) + ' kW' : ''} · ${st.infra.filter(x => x.site === site && x.kind === 'battery').map(b => b.id + ' ' + Math.round(b.charge * 100) + '%').join(', ') || 'no battery'}` : 'No solar or battery yet. Buy them in the Shop (solar from level 4, batteries from level 6).'}</p></div>
   <div class="card"><h3>PUE ${(S.pue || 0).toFixed(2)}</h3><p>IT ${(S.it || 0).toFixed(1)} kW · cooling ${(S.cool || 0).toFixed(1)} kW · total ${(S.fac || 0).toFixed(1)} kW. 1.00 is perfect. Liquid and immersion cooling, containment and winter free cooling bring it down.</p></div>
   <div class="card"><h3>${se.name} · ${se.out}°C outside</h3><p>Traffic now ${Math.round(HSx.traffic(st) * 100)}% of peak (${String(Math.floor(HSx.hourOf(st))).padStart(2, '0')}:00). ${se.free ? 'Free cooling: cooling power -45%.' : se.name === 'Summer' ? 'Cooling works harder and holds 10% less.' : ''}</p></div>
   <div class="card"><h3>Backup coverage</h3><p>Load ${(S.load || 0).toFixed(1)} kW · UPS ${upsKw} kW · generators ${genKw} kW ${genKw < (S.load || 0) ? red('· not enough to ride a grid outage') : grn('· covers the load')}</p>${gens.some(g => !HSx.cat(g.model).prime) ? '<button data-gentestall>Test-start the generators</button>' : ''}</div>
  </div>
  <h3 style="margin-top:12px">UPS units</h3><div class="grid">${ups.map(u => { const c = HSx.cat(u.model); return `<div class="card"><h3>${u.id} · ${c.kw} kW</h3><p>${(u.load || 0).toFixed(1)} kW · battery ${(u.charge * 100).toFixed(0)}% · health ${(u.health * 100).toFixed(0)}% ${u.broken ? red('failed') : u.tripped ? amb('tripped') : u.out ? red('empty') : ''}</p>${bar(u.load, c.kw, u.load > c.kw * .85 ? '#ff5767' : 'var(--cy)')}</div>`; }).join('') || '<p class="sub">No UPS yet. Racks plug into a UPS, not straight into the grid.</p>'}</div>
  <h3 style="margin-top:12px">Generators</h3><div class="grid">${gens.map(g => { const c = HSx.cat(g.model); return `<div class="card"><h3>${g.id} · ${esc(c.name)}</h3><p>${g.broken ? red('broken') : g.state === 'run' ? grn('running ' + (g.load || 0).toFixed(1) + ' kW') : g.state === 'starting' ? amb('starting') : 'standby'} · fuel ${c.fuelUse ? (g.fuel * 100).toFixed(0) + '%' : 'n/a'}</p></div>`; }).join('') || '<p class="sub">No generator. A grid outage will drain your UPS batteries and then drop the racks.</p>'}</div>
  <h3 style="margin-top:12px">Cooling</h3><div class="grid">${cools.map(x => { const c = HSx.cat(x.model); return `<div class="card"><h3>${x.id} · ${esc(c.cls)}</h3><p>${(x.heat || 0).toFixed(1)} / ${(x.cap || 0).toFixed(1)} kW · ${c.dens} kW per rack max</p>${bar(x.heat, x.cap || 1, x.heat > x.cap ? '#ff5767' : '#7fd3ff')}</div>`; }).join('')}</div>
  <h3 style="margin-top:12px">Airflow</h3><p class="sub">Rack fronts should face the cold aisle (perforated tiles). ${wrong.length ? red(`${wrong.map(r => r.label).join(', ')} ${wrong.length > 1 ? 'face' : 'faces'} the hot aisle.`) : ''} ${leaky.length ? amb(`${leaky.map(r => r.label).join(', ')} ${leaky.length > 1 ? 'have' : 'has'} open bays without blanking panels.`) : ''} ${dense.length ? red(`${dense.map(r => r.label).join(', ')} ${dense.length > 1 ? 'are' : 'is'} too dense for their cooling; move them to in-row or liquid.`) : ''}</p>
  <div class="grid">${zones.map(z => `<div class="card"><h3>${z.name}</h3><p>Cold-aisle containment: glass roof and end doors stop hot and cold air mixing (-23% heat).</p>${st.contain[z.id] ? '<span class="tag ok">Contained</span>' : `<button class="pri" data-contain="${z.id}" ${st.level >= HSx.CONTAIN_LVL ? '' : 'disabled'}>Install ${money(HSx.CONTAIN_PRICE)}${st.level >= HSx.CONTAIN_LVL ? '' : ' · L' + HSx.CONTAIN_LVL}</button>`}</div>`).join('')}</div>`;
}
// license helpers: anything above level 1 is bought once with money + XP before it can be ordered
const licName = k => { const [kind, sl, t] = k.split(':'); return kind === 'part' ? HSx.PARTS[sl][+t].n + (sl === 'disk' ? ' / ' + HSx.PARTS[sl][+t].s : '') : HSx.cat(k).name; };
const licKind = k => k.startsWith('part:') ? 'Server part' : ({ rack: 'Rack', switch: 'Switch', server: 'Server', ups: 'UPS', gen: 'Generator', cool: 'Cooling', netgear: 'Site network', firewall: 'Firewall' }[HSx.cat(k).kind] || 'Gear');
function unlockBtn(k) {
  const lc = HSx.licenseCost(k), stt = HSx.licenseState(st, k);
  if (stt === 'owned') return '<span class="tag ok">Unlocked</span>';
  if (stt === 'level') return `<span class="tag">Reach level ${lc.lvl}</span>`;
  return `<button class="${stt === 'ready' ? 'pri' : ''}" data-license="${k}" ${stt === 'ready' ? '' : 'disabled'} title="${stt === 'xp' ? 'Not enough XP to spend' : stt === 'money' ? 'Not enough money' : ''}">Unlock ${money(lc.money)} + ${lc.xp.toLocaleString()} XP</button>`;
}
function shopTab() {
  const upsItem = m => { const c = HSx.cat(m), ok = HSx.unlocked(st, m); return `<div class="card${ok ? '' : ' lockcard'}"><h3>${ok ? '' : '🔒 '}${esc(c.name)}</h3><p>${c.kw} kW, ${c.batt / 60} min battery. Each UPS belongs to side A or side B and feeds that side's busways.</p>${ok ? `<div class="row"><button class="pri" data-infra="${m}" data-side="A" ${st.money >= c.price ? '' : 'disabled'}>Side A ${money(c.price)}</button><button data-infra="${m}" data-side="B" ${st.money >= c.price ? '' : 'disabled'}>Side B ${money(c.price)}</button></div>` : unlockBtn(m)}</div>`; };
  const item = (m, act, extra) => { const c = HSx.cat(m); const ok = HSx.unlocked(st, m); return `<div class="card${ok ? '' : ' lockcard'}"><h3>${ok ? '' : '🔒 '}${esc(c.name)}</h3><p>${extra}</p>${ok ? `<button class="pri" data-${act}="${m}" ${st.money >= c.price ? '' : 'disabled'}>Buy ${money(c.price)}</button>` : unlockBtn(m)}</div>`; };
  const ready = HSx.licenseList().filter(k => HSx.licenseState(st, k) !== 'owned' && HSx.licenseCost(k).lvl <= st.level + 2).sort((a, b) => HSx.licenseCost(a).lvl - HSx.licenseCost(b).lvl);
  const unlocks = `<h3>Unlocks <span class="tag ok">${Math.floor(st.sp || 0).toLocaleString()} XP to spend</span></h3><p class="sub">New gear has to be unlocked before it shows up in the Shop. Reach its level, then pay the license in money and XP. Spending XP never lowers your level: you earn XP to spend from contracts, renewals, requests and blocked attacks.</p>
      <div class="grid">${ready.length ? ready.map(k => `<div class="card lockcard"><h3>🔒 ${esc(licName(k))}</h3><p>${licKind(k)} · level ${HSx.licenseCost(k).lvl}</p>${unlockBtn(k)}</div>`).join('') : '<p class="sub">Everything up to your level is unlocked.</p>'}</div>`;
  const models = ['web1', 'db1', 'gpu1', 'sto1', 'web2', 'db2', 'sto2', 'gpu2', 'web3'].filter(m => HSx.unlocked(st, m));
  let iops = 0, tb = 0, w = cfg.tor ? HSx.cat(cfg.tor === true ? 'tor1' : cfg.tor).watts : 0; cfg.bays.forEach(b => { if (b) { const c = HSx.cat(b.m); iops += c.iops; tb += c.tb || 0; w += c.watts; } });
  const kits = st.kits.filter(k => k.site === curSite);
  const full = `${unlocks}<h3>Rack configurator</h3><div class="card" style="margin-bottom:14px"><p>Spec a whole rack, order it as one kit, and it's delivered to this site's loading dock. Kits arrive with blanking panels and every server pre-patched at the back (jacks split across both switches when you add a backup, plus purple management cables). Prebuilt servers have dual PSUs. Build-it-yourself parts save 25%, have one PSU, and take ${HSx.BUILD_SECS}s each to assemble.</p>
      <div class="row" style="margin-bottom:8px"><label for="cfgm">Rack</label><select id="cfgm" data-cfg="model">${['rack1', 'rack2'].filter(m => HSx.unlocked(st, m)).map(m => `<option value="${m}" ${cfg.model === m ? 'selected' : ''}>${esc(HSx.cat(m).name)} ${money(HSx.cat(m).price)}</option>`).join('')}</select>
      <label for="cfgt">ToR</label><select id="cfgt" data-cfg="tor"><option value="">None</option>${['tor1', 'tor2', 'tor3'].filter(m => HSx.unlocked(st, m)).map(m => `<option value="${m}" ${(cfg.tor === true ? 'tor1' : cfg.tor) === m ? 'selected' : ''}>${esc(HSx.cat(m).name)} ${money(HSx.cat(m).price)}</option>`).join('')}</select>
      <label for="cfgtb">Backup ToR</label><select id="cfgtb" data-cfg="torB"><option value="">None</option>${['tor1', 'tor2', 'tor3'].filter(m => HSx.unlocked(st, m)).map(m => `<option value="${m}" ${cfg.torB === m ? 'selected' : ''}>${esc(HSx.cat(m).name)} ${money(HSx.cat(m).price)}</option>`).join('')}</select>
      <label><input type="checkbox" data-cfgmg ${cfg.mgmt ? 'checked' : ''}> Management switch ${money(HSx.cat('mgmt1').price)}</label>
      <span style="flex:1"></span>${models.slice(0, 3).map(m => `<button data-cfgfill="${m}:pre">Fill: ${esc(HSx.cat(m).name.split(' ').slice(0, 2).join(' '))}</button>`).join('')}<button data-cfgfill="web1:self">Fill: Web, build it</button></div>
      <p style="margin:0 0 6px"><span class="tag ${HSx.cfgUnits(cfg) <= HSx.RACK_U ? 'ok' : 'no'}">${HSx.cfgUnits(cfg)} of 42U used · ${HSx.RACK_U - HSx.cfgUnits(cfg)}U free</span> Switches go in at the top. Servers stack from the bottom in this order.</p>
      <table><thead><tr><th>Server</th><th>Size</th><th>Prebuilt</th><th>Build it (-25%)</th></tr></thead><tbody>${models.map(m => { const n = cfgCount(m); return `<tr><td>${esc(HSx.cat(m).name)}</td><td>${HSx.uOf(m)}U</td>${[0, 1].map(k => `<td><button data-cfgn="${m}:${k}:-1" ${sbtn} ${n[k] ? '' : 'disabled'}>-</button> <b style="display:inline-block;min-width:22px;text-align:center">${n[k]}</b> <button data-cfgn="${m}:${k}:1" ${sbtn} ${HSx.cfgUnits(cfg) + HSx.uOf(m) <= HSx.RACK_U ? '' : 'disabled'}>+</button> <span style="color:var(--mut);font-size:12px">${money(k ? HSx.selfPrice(m) : HSx.cat(m).price)}</span></td>`).join('')}</tr>`; }).join('')}</tbody></table>
      <div class="row" style="margin-top:10px"><span class="tag">${iops.toLocaleString()} IOPS${tb ? ' · ' + tb + ' TB' : ''}</span><span class="tag">up to ${(w / 1000).toFixed(2)} kW power and heat</span><span class="tag">delivery $150 · 20 s</span><span style="flex:1"></span><b style="font-size:18px">${money(HSx.kitPrice(cfg))}</b><button class="pri" data-order>Order rack kit</button></div>
      ${kits.length ? `<p style="margin-top:8px">${kits.map(k => st.t >= k.readyAt ? '<span class="tag ok">Kit at the dock: press E on a free slot</span>' : `<span class="tag op">Kit arriving in ${k.readyAt - st.t}s</span>`).join(' ')}</p>` : ''}</div>
      <h3>Power</h3><div class="grid">${['ups1', 'ups2', 'ups3'].map(upsItem).join('')}${['gen1', 'gen2', 'gen3'].map(m => item(m, 'infra', HSx.cat(m).prime ? '400 kW prime power, no fuel, cuts the grid bill' : `${HSx.cat(m).kw} kW backup, set on a pad in the yard, starts in ${HSx.cat(m).start}s`)).join('')}</div><p class="sub">Transformers, breakers, busways and the automatic transfer switch are on the tablet's Power tab.</p>
      <h3>Own power</h3><div class="grid">${item('solar1', 'infra', `Rooftop array, up to ${HSx.cat('solar1').kw} kW at noon on a clear day. Clouds and night cut it. Lowers the grid bill.`)}${item('batt1', 'infra', `${HSx.cat('batt1').kwh} kWh battery bank. Charges on cheap night power and runs the site through the 4 to 9 PM peak rate (${HSx.cat('batt1').kw} kW).`)}</div>
      <h3>Cooling</h3><div class="grid">${['air1', 'air2', 'row1', 'liq1', 'imm1'].map(m => item(m, 'infra', `${esc(HSx.cat(m).cls)} · ${HSx.cat(m).kw} kW total · up to ${HSx.cat(m).dens} kW per rack · ${Math.round(HSx.cat(m).pue * 100)}% cooling overhead`)).join('')}</div>
      <h3>Yard: heat rejection</h3><p class="sub">Indoor coolers move heat into the chilled-water loop. These outdoor units get rid of it, and their total size caps your indoor cooling.</p><div class="grid">${['cond1', 'ch1', 'ct1'].map(m => item(m, 'infra', `Sheds ${HSx.cat(m).kw} kW of heat · sits on a pad in the yard`)).join('')}</div>
      <h3>Optics stock <span class="tag">SFP modules click into ports for fiber</span></h3><div class="grid">${Object.entries(HSx.OPTICS).map(([k, o]) => `<div class="card"><h3>${o.name}</h3><p>In stock: ${st.optics[k]}</p><button data-optic="${k}">Buy 2 for ${money(o.price * 2)}</button></div>`).join('')}</div>
      <h3>Floor space at ${siteName(curSite)}</h3><p class="sub">Unlock a row, then extend it ${HSx.FLOOR_STEP} rack slots at a time. Racks you already have stay where they are. You can also press ${K('E')} on the taped-off floor at the end of a row.</p><div class="grid">${HSx.ZONES.filter(z => z.site === curSite).map(z => { const have = HSx.zoneSlots(st, z.id), left = HSx.floorLeft(st, z.id), p = HSx.floorPrice(st, z.id); return `<div class="card"><h3>${esc(HSx.zoneName(st, z.id))}</h3><p>${st.zones[z.id] ? `${have} of ${z.max} rack slots · ${st.racks.filter(r => r.zone === z.id).length} racks placed` : `${z.slots} rack slots to start (grows to ${z.max}) · level ${z.lvl}`}</p><div class="bar"><i style="width:${(st.zones[z.id] ? have : 0) / z.max * 100}%"></i></div>${!st.zones[z.id] ? `<button class="pri" data-zone="${z.id}" ${st.level >= z.lvl && st.money >= z.price ? '' : 'disabled'}>Unlock ${money(z.price)}</button>` : left >= HSx.FLOOR_STEP ? `<button class="pri" data-floor="${z.id}" ${st.money >= p ? '' : 'disabled'}>+${HSx.FLOOR_STEP} slots ${money(p)}</button>` : '<span class="tag ok">Full row</span>'}${st.zones[z.id] ? trayLine(z.id) : ''}</div>`; }).join('')}</div>
      <h3>Staff</h3><div class="grid"><div class="card"><h3>Technicians</h3><p>Repair broken gear by themselves. Each has a skill, a home site and a level · $${HSx.TECH_SALARY}/s salary · hired: ${st.staff.techs}</p><button data-tab="staff">Open Technicians</button></div></div>`;
  // one category at a time, so nothing on the Store needs scrolling through
  const marks = ['<h3>Unlocks', '<h3>Rack configurator', '<h3>Power</h3>', '<h3>Own power', '<h3>Cooling', '<h3>Yard', '<h3>Optics', '<h3>Floor space', '<h3>Staff'];
  const cut = (a, b) => { const x = full.indexOf(marks[a]), y = b < marks.length ? full.indexOf(marks[b]) : full.length; return x < 0 ? '' : full.slice(x, y < 0 ? full.length : y); };
  const cats = [['unlocks', 'Unlocks' + (ready.filter(k => HSx.licenseState(st, k) === 'ready').length ? ` <span class="tag ok" style="padding:0 7px">${ready.filter(k => HSx.licenseState(st, k) === 'ready').length}</span>` : ''), cut(0, 1)], ['kit', 'Rack kits', `<div class="norows">${cut(1, 2)}</div>`], ['power', 'Power', cut(2, 4)], ['cooling', 'Cooling', cut(4, 6)], ['more', 'Floor, optics and staff', cut(6, 9)]];
  const cur = cats.find(c => c[0] === shopCat) || cats[0];
  return `<div class="tabs" role="tablist" style="margin-bottom:10px">${cats.map(([k, l]) => `<button role="tab" aria-selected="${k === cur[0]}" data-shopcat="${k}" style="min-height:36px;border-radius:18px">${l}</button>`).join('')}</div><p class="sub" style="margin:0 0 8px;font-size:12px">Servers and switches are not sold here. Add them from a rack: look at it and press E.</p>${cur[2]}`;
}
function reqName(rq, cu) { const a = cu.apps[rq.app]; return rq.kind === 'internet' ? `App ${rq.app} Internet TCP 443` : rq.kind === 'ssh' ? `App ${rq.app} SSH from office ${cu.office}` : rq.kind === 'subnet' ? `App ${rq.app} dedicated subnet ${rq.need.toLocaleString()} IOPS` : `App ${rq.app} ${a.need} TB storage`; }
function openRack(id, sel) { if (sel) rackSel[id] = sel; openPanel('rack', id, rackHTML(id)); $('panel').classList.add('wide'); }
function openInfra(id) { openPanel('infra', id, infraHTML(id)); }
function openCore(id) { openPanel('core', id, coreHTML(id)); }
// ---------- the command desk: four monitors, every site, no driving ----------
function openDesk() { if (!playing) return; const s = OFFICE.SEAT; P.pos.set(s.x, P.pos.y, s.z); P.yaw = s.yaw; P.pitch = -0.3; SFX.play('ui'); openPanel('desk', null, deskHTML()); $('panel').classList.add('wide'); $('panel').classList.add('desk'); }
function deskHTML() {
  const open = HSx.SITES.filter(si => st.sites[si.id].open), mon = (col, title, right, body) => `<section class="mon" style="--mc:${col}"><header><b>${title}</b><span>${right}</span></header><div class="monb">${body}</div></section>`;
  const row = (a, b, c) => `<div class="mrow"><div>${a}</div><div>${b || ''}</div><div class="row" style="gap:6px;justify-content:flex-end">${c || ''}</div></div>`, sm = 'style="min-height:30px;padding:0 10px;font-size:12px"';
  // 1: every site, and everything that needs a person
  const siteRows = open.map(si => { const S = st.sites[si.id], racks = st.racks.filter(r => r.site === si.id), on = racks.filter(r => !HSx.rackStatus(st, r)).length;
    const bad = racks.reduce((a, r) => a + r.bays.filter(d => d && (d.broken || d.hung)).length + (HSx.rackStatus(st, r) ? 1 : 0), 0) + st.infra.filter(x => x.site === si.id && (x.broken || x.tripped || x.out)).length + st.cores.filter(c => c.site === si.id && c.broken).length + (S.grid.up ? 0 : 1);
    const hot = racks.reduce((a, r) => Math.max(a, r.temp || 0), 0);
    return row(`<b>${esc(si.name)}</b>${si.id === curSite ? ' <span class="tag ok">here</span>' : ''}`, `${on}/${racks.length} racks · ${hot ? hot.toFixed(0) + '°C hottest · ' : ''}${bad ? red(bad + ' alert' + (bad > 1 ? 's' : '')) : grn('all good')}`, si.id !== curSite ? `<button data-drive="${si.id}" ${sm}>Drive</button>` : ''); }).join('');
  const sick = []; st.racks.forEach(r => r.bays.forEach((d, i) => { if (d && (d.hung || d.setup === false || (d.broken && !d.diag)) && !(d.buildLeft > 0)) sick.push({ r, d, i }); }));
  const sickRows = sick.slice(0, 5).map(({ r, d, i }) => { const m = HSx.managed(st, r, d), dis = m ? '' : 'disabled title="No live management cable"';
    return row(`${esc(siteName(r.site))} · ${esc(r.nick || r.label)} U${i + 1}`, d.hung ? red('not responding') : d.broken ? red('failed') : amb('needs setup'), d.hung ? `<button class="pri" data-rop="${d.id}:reboot" ${dis} ${sm}>Reboot</button>` : d.broken ? `<button data-rop="${d.id}:diag" ${dis} ${sm}>Diagnose</button>` : `<button class="pri" data-rop="${d.id}:setup" ${dis} ${sm}>Set up</button>`); }).join('');
  const tix = (st.tickets || []).filter(t => !t.closed).sort((a, b) => a.due - b.due).slice(0, 4).map(t => { const left = t.due - st.t;
    return row(`${esc(t.label)}`, `${esc(siteName(t.site))} · ${left < 0 ? red('late') : Math.ceil(left / 60) + ' min'}${t.claimedBy ? ' · ' + esc(t.claimedBy) : ''}`, t.claimedBy ? '' : `<button class="pri" data-claim="${t.id}:1" ${sm}>I'm on it</button>`); }).join('');
  const m1 = siteRows + (sickRows ? `<h4>Servers you can fix from here</h4>${sickRows}${sick.length > 5 ? `<p class="sub">and ${sick.length - 5} more</p>` : ''}` : '') + (tix ? `<h4>Pager</h4>${tix}` : '') + (!sickRows && !tix ? '<p class="sub" style="margin-top:10px">Nothing is broken anywhere. Enjoy the quiet.</p>' : '');
  // 2: customers
  const cus = st.customers.map(cu => { const p = slaPct(cu), need = cu.apps.reduce((a, x) => a + x.need, 0), got = cu.apps.reduce((a, x) => a + Math.min(x.need, x.delivered || 0), 0), ok = cu.apps.every(a => a.ok), e = cu.kind ? HSx.nextEvent(st, cu) : null;
    return `<div class="mrow" style="grid-template-columns:1.3fr 1fr auto"><div style="display:grid;grid-template-columns:auto 1fr;gap:0 10px;align-items:center"><span style="grid-row:span 2">${cuLogo(cu, 40)}</span><b>${esc(cu.name)}</b><span style="color:var(--mut);font-size:12px">${esc(siteName(cu.site))} · ${money((cu.rate || 0) * 60)}/min${e ? ' · ' + (e.live ? amb((HSx.EV_NAME[e.kind] || 'busy') + ' live') : (HSx.EV_NAME[e.kind] || 'busy') + ' in ' + fmtSecs(Math.max(0, e.at - st.t))) : ''}</span></div>
      <div>${bar(got, need, ok ? '#2fe08a' : '#ff5767')}<span style="font-size:12px;color:var(--mut)">${st.t < cu.sla.start ? 'setting up' : `SLA ${p.toFixed(2)}% of ${cu.sla.target}%`}</span></div>
      <div class="row" style="gap:6px;justify-content:flex-end">${cu.poach ? `<button class="pri" data-match="${cu.id}" ${sm} title="${esc(HSx.RIVAL)} is courting them">Match rival ${fmtSecs(Math.max(0, cu.poach.expires - st.t))}</button>` : cu.grow ? `<button class="pri" data-grow="${cu.id}:1" ${sm}>Accept growth</button>` : ok ? grn('OK') : red('short')}</div></div>`; }).join('');
  const nB = (st.rfps || []).length, nS = (st.smalls || []).length;
  const m2 = (cus || '<p class="sub">No customers yet. Sign a small job to get going.</p>') + `<div class="row" style="margin-top:10px"><button data-open="rfp" ${sm}>Bid board${nB ? ' (' + nB + ')' : ''}</button><button data-open="small" ${sm}>Small jobs${nS ? ' (' + nS + ')' : ''}</button><button data-open="customers" ${sm}>All contracts</button></div>`;
  // 3: power and cooling
  const m3 = open.map(si => { const S = st.sites[si.id], ups = st.infra.filter(x => x.site === si.id && HSx.cat(x.model).kind === 'ups'), upsKw = ups.filter(x => !x.broken).reduce((a, x) => a + HSx.cat(x.model).kw, 0), gens = st.infra.filter(x => x.site === si.id && HSx.cat(x.model).kind === 'gen');
    const cool = st.infra.filter(x => x.site === si.id && x.cap != null && x.heat != null), heat = cool.reduce((a, x) => a + (x.heat || 0), 0), cap = cool.reduce((a, x) => a + (x.cap || 0), 0), batt = ups.length ? Math.min(...ups.map(u => u.charge ?? 1)) : null, fuel = gens.length ? Math.min(...gens.map(x => x.fuel ?? 1)) : null;
    return `<div class="mrow" style="grid-template-columns:1fr 1.4fr"><div><b>${esc(si.name)}</b><br>${S.grid.up ? grn('Grid OK') : red('GRID DOWN')}${S.onGen ? ' · ' + amb('on generator') : ''}<br><span style="font-size:12px;color:var(--mut)">PUE ${(S.pue || 0).toFixed(2)}</span></div>
      <div><span style="font-size:12px">Power ${(S.load || 0).toFixed(1)} of ${upsKw} kW</span>${bar(S.load || 0, upsKw || 1, (S.load || 0) > upsKw * 0.9 ? '#ff5767' : '#ffc928')}<span style="font-size:12px">Cooling ${heat.toFixed(1)} of ${cap.toFixed(1)} kW</span>${bar(heat, cap || 1, heat > cap * 0.9 ? '#ff5767' : '#2ee6ff')}
      <span style="font-size:12px;color:var(--mut)">${batt != null ? 'UPS battery ' + Math.round(batt * 100) + '%' : 'no UPS'}${fuel != null ? ' · generator fuel ' + Math.round(fuel * 100) + '%' : ' · no generator'}</span></div></div>`; }).join('') + `<div class="row" style="margin-top:10px"><button data-open="power" ${sm}>Power</button><button data-open="cooling" ${sm}>Cooling and gear</button><button data-open="network" ${sm}>Network</button></div>`;
  // 4: the company
  const H = OFFICE.hist, lo = Math.min(...H), hi = Math.max(...H), sp = Math.max(1, hi - lo), pts = H.map((v, k) => `${(k / Math.max(1, H.length - 1) * 300).toFixed(1)},${(56 - (v - lo) / sp * 50).toFixed(1)}`).join(' ');
  const T = HSx.team(st), techs = T.map(k => { const job = (st.techJobs || []).find(j => j.tech === k.id);
    return row(`<b>${esc(k.name)}</b> <span class="tag">${HSx.TECH_SKILLS[k.skill]}</span>`, job ? amb('repairing · ' + job.left + ' s') : 'waiting', `<select data-techsite="${k.id}" aria-label="Send ${esc(k.name)} to" style="min-height:30px;font-size:12px"><option value="any" ${k.site === 'any' ? 'selected' : ''}>All sites</option>${open.map(si => `<option value="${si.id}" ${k.site === si.id ? 'selected' : ''}>${esc(si.name)}</option>`).join('')}</select>`); }).join('');
  const G = st.goals, gDone = G ? G.items.filter(x => x.done).length : 0, jobs = (st.tasks || []).length;
  const m4 = `<div class="row" style="align-items:flex-end;justify-content:space-between"><div><div class="ch" style="font-size:26px;font-weight:700">${money(st.money)}</div><span style="color:${(st.lastNet || 0) >= 0 ? '#7ad7a0' : '#ff8a96'}">${(st.lastNet || 0) >= 0 ? '+' : ''}${money((st.lastNet || 0) * 60)}/min net</span> · level ${st.level} · reputation ${Math.round(st.rep)}</div>
    <div style="text-align:right"><svg viewBox="0 0 300 60" width="220" height="44" aria-label="Company value over time"><polyline points="${pts}" fill="none" stroke="#ff3fb4" stroke-width="2.5"/></svg><br><span style="font-size:12px;color:var(--mut)">company value ${money(HSx.companyValue(st))}</span></div></div>
    ${G ? row('<b>Crew goals</b>', `${gDone} of ${G.items.length} done${st.weekly && !st.weekly.done ? ' · weekly challenge open' : ''}`, `<button data-open="goals" ${sm}>Goals and drills</button>`) : ''}
    ${row(`<b>${esc(HSx.RIVAL)}</b>`, HSx.rivalOf(st).bought ? grn('you own it') : `worth ${money(HSx.rivalOf(st).value)} · ${HSx.rivalOf(st).custs.length} customers${HSx.rivalWar(st) ? ' · ' + red('price war') : ''}`, `<button data-open="rival" ${sm}>Rival</button>`)}
    ${row('<b>Crew jobs</b>', jobs ? jobs + ' open' : 'none open', `<button data-open="tasks" ${sm}>Crew jobs</button>`)}
    <h4>Technicians</h4>${techs || '<p class="sub">Nobody hired yet.</p>'}<div class="row" style="margin-top:8px"><button data-open="staff" ${sm}>Hire and train</button><button data-open="shop" ${sm}>Store</button><button data-open="ledger" ${sm}>Ledger</button></div>`;
  const nAl = sick.length + (st.tickets || []).filter(t => !t.closed).length;
  return `<div class="deskhead"><h2 style="margin:0">Command desk <span style="color:var(--mut);font-size:14px;font-weight:500">· ${esc(st.name || 'Hyperscale Co.')} · every site, live</span></h2><div class="row"><button data-open="home">Open the tablet</button><button class="pri" data-close>Stand up</button></div></div>
  <div class="monwall">${mon('#2ee6ff', 'All sites', nAl ? nAl + ' need you' : 'all clear', m1)}${mon('#2fe08a', 'Customers', st.customers.length + ' signed', m2)}${mon('#ffc928', 'Power and cooling', open.length + ' site' + (open.length > 1 ? 's' : ''), m3)}${mon('#ff3fb4', 'Company', 'day ' + (Math.floor(st.t / HSx.DAY) + 1), m4)}</div>`;
}
function openTablet(tab) { if (!playing) return; tab = tab || 'home'; openPanel('tablet', tab, tabletHTML(tab)); $('panel').classList.add('wide'); }
// ---------- slide-out server upgrades: the server rides out on its rails, lid up, with a parts menu ----------
let srvSlot = 'cpu', srvBack = null;
const SLOT_NAME = { cpu: 'Processor', ram: 'Memory', disk: 'Drives', gpu: 'GPUs', nic: 'Network card', fan: 'Fans', psu: 'Power supplies' };
function openServer(id) {
  const d = HSx.device(st, id), r = HSx.rackOf(st, id); if (!d || !r || !d.parts) return; if (d.buildLeft > 0) { toast('That server is busy for a few more seconds', 'warn'); return; }
  pulledDev = id; if (!HSx.partSlots(d).includes(srvSlot) && srvSlot !== 'psu') srvSlot = 'cpu';
  // stand in front of the rack and look down at the open server, a little to one side of the menu
  const i = r.bays.indexOf(d), y = 0.105 + i * 0.04445 + 0.09, pt = rackPoint(r, [0, y, RACK_D / 2 + 0.3]), eye = rackPoint(r, [0.25, Math.max(1.25, y + 0.85), RACK_D / 2 + 1.45]);
  srvBack = { pos: P.pos.clone(), yaw: P.yaw, pitch: P.pitch }; P.pos.copy(eye); const dv = pt.clone().sub(eye); P.yaw = Math.atan2(-dv.x, -dv.z) + (innerWidth > 900 ? 0.24 * r.face : 0); P.pitch = Math.atan2(dv.y, Math.hypot(dv.x, dv.z));
  syncScene(); openPanel('server', id, serverHTML(id)); $('panel').classList.add('side');
}
function serverHTML(id) {
  const d = HSx.device(st, id), r = HSx.rackOf(st, id); if (!d || !r) return '<button class="close" data-close>Close</button><p>That server is gone.</p>';
  const c = HSx.cat(d.model), slots = [...HSx.partSlots(d), 'psu'], sl = slots.includes(srvSlot) ? srvSlot : 'cpu', busy = d.buildLeft > 0;
  const gain = (slot, t) => slot === 'nic' ? `${t.gbps}G on every jack` : slot === 'fan' ? (t.heat < 1 ? `-${Math.round((1 - t.heat) * 100)}% heat` : 'standard airflow') : slot === 'ram' ? `x${t.perf} speed · ${t.vms} VMs` : slot === 'disk' && c.app === 'S' ? `x${t.tb} capacity` : `x${t.perf} speed`;
  const list = slots.map(s2 => `<button data-slot="${s2}" style="display:flex;width:100%;gap:8px;align-items:center;text-align:left;margin:3px 0;${s2 === sl ? 'border-color:var(--cy);background:#0f2530' : ''}"><span style="flex:1"><b>${SLOT_NAME[s2]}</b><br><span style="color:var(--mut);font-size:12px">${s2 === 'psu' ? (d.psu === 2 ? 'Two supplies (A + B)' : 'One supply (A)') : esc(HSx.partName(d, s2))}</span></span></button>`).join('');
  let tiers = '';
  if (sl === 'psu') tiers = `<div class="card"><h3>Second power supply</h3><p>Lets this server ride through losing strip A or B. Swaps live.</p>${d.psu === 2 ? '<span class="tag ok">Installed</span>' : `<button class="pri" data-psu="${d.id}">Fit ${money(HSx.PSU_PRICE)}</button>`}</div>`;
  else tiers = HSx.PARTS[sl].map((t, n) => { const k = sl + ':' + n, have = st.spares[k] || 0, cur = (d.parts[sl] || 0) === n, ord = HSx.onOrder(st, k), lic = 'part:' + sl + ':' + n;
    const queued = (st.jobs || []).some(j => j.dev === d.id && j.slot === sl && j.tier === n);
    const btn = cur ? '<span class="tag ok">Installed</span>' : have ? `<button class="pri" data-fit="${k}" ${busy ? 'disabled' : ''}>Fit from shelf · ${have} in stock</button>` : queued ? '<span class="tag op">Ordered · fits itself on delivery</span>' : HSx.partOk(st, sl, n) ? `<button data-ofit="${k}" ${st.money >= t.p ? '' : 'disabled'}>Order ${money(t.p)} · fits on delivery</button>${ord ? ` <span class="tag op">${ord} on order</span>` : ''}` : st.level < t.l ? `<span class="tag">Level ${t.l}</span>` : unlockBtn(lic);
    return `<div class="card" style="margin-bottom:6px;${cur ? 'border-color:#2fe08a' : ''}"><div class="row" style="flex-wrap:wrap"><div style="flex:1;min-width:150px"><b>${esc(sl === 'disk' && c.app === 'S' ? t.s : t.n)}</b><br><span style="color:var(--mut);font-size:12px">${gain(sl, t)}${t.w ? ' · +' + t.w + ' W' : ''}</span></div>${btn}</div></div>`; }).join('');
  let match = 0; r.bays.forEach(x => { if (x && x !== d && x.parts && HSx.partSlots(x).some(s2 => d.parts[s2] != null && (x.parts[s2] || 0) < d.parts[s2])) match++; });
  const jobs = (st.jobs || []).filter(j => j.dev === d.id);
  return `<button class="close" data-close>Slide back in</button><h2 style="font-size:20px">${esc(c.name)}</h2><p class="sub">Rack ${esc(r.label)} U${r.bays.indexOf(d) + 1} · slid out on its rails, lid up, cables still plugged in at the back${busy ? ' · ' + amb((d.buildWhat === 'upgrade' ? 'fitting a part' : 'busy') + ' · ' + d.buildLeft + 's') : ''}</p>
  <div style="display:grid;grid-template-columns:150px 1fr;gap:10px"><div>${list}</div><div>${tiers}</div></div>
  <p class="sub" style="margin:10px 0 6px">Parts fit at once with no downtime. A part that is not on the shelf is ordered and fits itself when it is delivered. The old part goes back on the shelf. You can also click a tag on the open server.</p>
  ${jobs.length ? `<p>${jobs.map(j => `<span class="tag op">On order: ${esc(HSx.PARTS[j.slot][j.tier].n)}</span>`).join(' ')}</p>` : ''}
  <div class="row"><button data-copy="${d.id}" ${match ? '' : 'disabled'}>Copy these parts to ${match} other server${match === 1 ? '' : 's'} in this rack</button><button data-tab2="parts">Spares shelves</button></div>`;
}
// ---------- tablet: spare parts ----------
let ordSlot = 'cpu';
function partsTab() {
  const cap = st.shelves * HSx.SHELF_PARTS, n = HSx.spareCount(st), keys = Object.keys(st.spares || {}).sort();
  const stock = keys.map(k => { const [sl, t] = k.split(':'); const P2 = HSx.PARTS[sl][+t]; return `<tr><td>${SLOT_NAME[sl]}</td><td>${esc(P2.n)}</td><td>${st.spares[k]}</td><td><button data-sellspare="${k}" ${sbtn}>Sell 1 · ${money(HSx.spareValue(st, sl, +t))}</button></td></tr>`; }).join('');
  const orders = (st.orders || []).map(o => `<div class="row" style="margin:4px 0"><span class="tag ${st.t >= o.readyAt ? 'ok' : 'op'}">${st.t >= o.readyAt ? 'At the dock' : 'Arrives in ' + (o.readyAt - st.t) + 's'}</span> ${o.n} x ${esc(HSx.PARTS[o.slot][o.tier].n)} · ${siteName(o.site)} ${st.t >= o.readyAt ? `<button class="pri" data-stock="${o.id}" ${sbtn}>Carry to the shelves</button>` : ''}</div>`).join('');
  const jobs = (st.jobs || []).map(j => { const d = HSx.device(st, j.dev), r = d && HSx.rackOf(st, j.dev); if (!d) return ''; const k = j.slot + ':' + j.tier; return `<div class="row" style="margin:4px 0"><span class="tag">${r.label} U${r.bays.indexOf(d) + 1}</span> ${esc(HSx.cat(d.model).name)} → ${esc(HSx.PARTS[j.slot][j.tier].n)} ${st.spares[k] ? `<button data-job="${j.id}" ${sbtn}>Fit now</button>` : '<span class="tag op">waiting for the part</span>'}</div>`; }).join('');
  return `<p class="sub">Upgrades use parts from the spares shelves at the workbench. Ordered parts arrive at the loading dock in ${HSx.PART_DELIVERY}s: carry the tote to the shelves (press ${K('E')} on it, or use the button here). Old parts you take out land on the shelf too, to reuse or sell. Parts ordered for a server go straight into it when they are delivered.</p>
  <div class="grid"><div class="card"><h3>Shelves</h3><p>${n} of ${cap} parts · ${st.shelves} shelf unit${st.shelves > 1 ? 's' : ''}${n > cap ? ' · ' + red('over full: sell some or build a shelf') : ''}</p>${bar(n, cap, n >= cap ? '#ff5767' : 'var(--cy)')}<button data-shelf style="margin-top:6px" ${st.shelves >= HSx.SHELF_MAX ? 'disabled' : ''}>Build a shelf unit ${money(HSx.SHELF_PRICE)} · +${HSx.SHELF_PARTS} parts</button></div>
   <div class="card"><h3>Order parts</h3><div class="row"><select id="ordSlot" data-ordslot>${Object.keys(HSx.PARTS).map(s2 => `<option value="${s2}" ${s2 === ordSlot ? 'selected' : ''}>${SLOT_NAME[s2]}</option>`).join('')}</select><select id="ordTier">${HSx.PARTS[ordSlot].map((t, i) => HSx.partOk(st, ordSlot, i) ? `<option value="${i}">${esc(t.n)} · ${money(t.p)}</option>` : '').join('')}</select><select id="ordN">${[1, 2, 4, 8, 16].map(q => `<option>${q}</option>`).join('')}</select><button class="pri" data-ordgo>Order to the dock</button></div><p style="margin-top:6px;color:var(--mut);font-size:12px">Locked tiers are unlocked in the Shop.</p></div></div>
  <h3 style="margin-top:12px">Deliveries</h3>${orders || '<p class="sub">Nothing on order.</p>'}
  <h3 style="margin-top:12px">On the shelves</h3>${stock ? `<table><thead><tr><th>Slot</th><th>Part</th><th>Qty</th><th></th></tr></thead><tbody>${stock}</tbody></table>` : '<p class="sub">Empty. Order parts above, or slide a server out and order from its menu.</p>'}
  <h3 style="margin-top:12px">Queued part swaps ${(st.jobs || []).length ? `<button data-jobsclear ${sbtn}>Cancel all</button>` : ''}</h3>${jobs || '<p class="sub">None. Upgrade one server, then use Copy these parts to give every server in that rack the same parts.</p>'}`;
}
// ---------- tablet: remote tools over the management network ----------
function remoteTab() {
  const S = st.sites[curSite], racks = st.racks.filter(r => r.site === curSite), host = NET.isHost ? NET.isHost() : true;
  const rows = racks.map(r => { const live = r.mgmt && !r.mgmt.broken && r.mgmt.wired && S.gear.mgmtcore;
    const srv = r.bays.map((d, i) => { if (!d) return ''; const m = HSx.managed(st, r, d), c = HSx.cat(d.model), dis = m ? '' : 'disabled';
      const state = d.broken ? red('failed') + (d.diag ? ' · diagnosed' : '') : d.hung ? red('not responding') : d.buildLeft > 0 ? amb(({ reboot: 'rebooting', setup: 'installing', upgrade: 'part swap' }[d.buildWhat] || 'building') + ' ' + d.buildLeft + 's') : d.setup === false ? amb('new: needs setup') : d.off ? amb('powered off') : grn('healthy');
      return `<tr><td>U${i + 1}</td><td>${esc(c.name)}</td><td>${state}${m ? ` · ${Math.round((d.util || 0) * 100)}% load · ${Math.round(HSx.devWatts(d))} W · wear ${Math.round(Math.min(1, d.age / c.life) * 100)}%` : ` · <span style="color:var(--mut)">${d.mg == null ? 'no management cable' : 'waiting for a link to the management core'}</span>`}</td>
        <td style="white-space:nowrap">${d.setup === false ? `<button class="pri" data-rop="${d.id}:setup" ${dis} ${sbtn}>Set up</button>` : ''}${d.broken ? `<button data-rop="${d.id}:diag" ${dis} ${d.diag ? 'disabled' : ''} ${sbtn}>Diagnose</button>` : `<button data-rop="${d.id}:reboot" ${dis} ${sbtn}>Reboot</button><button data-rop="${d.id}:${d.off ? 'on' : 'off'}" ${dis} ${sbtn}>Power ${d.off ? 'on' : 'off'}</button>`}</td></tr>`; }).join('');
    return `<div class="card" style="margin-bottom:10px"><h3>Rack ${esc(r.label)} <span class="tag ${live ? 'ok' : 'no'}">${!r.mgmt ? 'no management switch' : r.mgmt.broken ? 'management switch failed' : !r.mgmt.wired ? 'not linked to the core' : !S.gear.mgmtcore ? 'no management core' : 'management live'}</span></h3>${srv ? `<table><tbody>${srv}</tbody></table>` : '<p class="sub">No servers.</p>'}</div>`; }).join('');
  return `<p class="sub">Management is its own network: a purple 1G cable from each server to the rack's management switch, and one link from that switch to the management core at the NOC wall. It keeps working when the main network is down. Servers without it still run, but they get no remote tools, and technicians and Agent Ops skip them.</p>
  <div class="grid" style="margin-bottom:12px"><div class="card"><h3>Management core · ${siteName(curSite)}</h3>${S.gear.mgmtcore ? '<span class="tag ok">Installed</span>' : `<p>Every rack's management switch links here.</p><button class="pri" data-gear="mgmtcore">Buy ${money(HSx.cat('mgmtcore').price)}</button>`}</div>
   <div class="card"><h3>Primary and backup switches</h3><p>${st.failover === 'share' ? 'Load sharing: both switches carry traffic (double speed). Lose one and servers run at half.' : 'Standby: the backup switch waits and takes over a few seconds after the primary dies.'}</p>${host ? `<button data-failover="standby" ${st.failover !== 'share' ? 'disabled' : ''}>Backup on standby</button> <button data-failover="share" ${st.failover === 'share' ? 'disabled' : ''}>Share the load</button>` : '<span class="tag">The host picks this for the career</span>'}</div></div>
  ${rows || '<p class="sub">No racks at this site yet.</p>'}`;
}
// ---------- tablet: the power path and the chilled-water loop (top of the Power tab) ----------
function pathHTML() {
  const site = curSite, S = st.sites[site], ups = st.infra.filter(x => x.site === site && x.kind === 'ups'), gens = st.infra.filter(x => x.site === site && x.kind === 'gen');
  const lab = (key, ph) => `<input data-label="${key}" value="${esc((st.labels || {})[key] || '')}" placeholder="${ph}" maxlength="24" style="width:130px;min-height:30px" aria-label="Label">`;
  const side = k => { const sd = S.pw[k], T = HSx.TX[sd.tx], nx = HSx.TX[sd.tx + 1], trip = sd.trip.util || sd.trip.gen;
    const bk = which => `<select data-bk="${k}:${which}" aria-label="${which} breaker" style="max-width:100%">${HSx.BREAKERS.map((b, i) => `<option value="${i}" ${i === sd.bk[which] ? 'selected' : ''}>${b.a} A · ${b.kw} kW${i > sd.bk[which] ? ' · ' + money(b.p) : ''}</option>`).join('')}</select>`;
    if (sd.tx < 0) return `<div class="card"><h3>Side ${k}</h3><p>No utility transformer on pad ${k}. A second side means a failed transformer, breaker or UPS on side A never takes the racks down.</p><button class="pri" data-tx="${k}:0">Set a ${HSx.TX[0].n} ${money(HSx.TX[0].p)}</button></div>`;
    const myUps = ups.filter(u => (u.side || 'A') === k);
    return `<div class="card"><h3>Side ${k} <span class="tag ${trip ? 'no' : sd.in ? 'ok' : 'op'}">${trip ? 'breaker tripped' : sd.in ? (sd.pos === 'gen' ? 'on generator' : 'on utility') : 'no input: UPS batteries carrying it'}</span></h3>
     <p><b>1 · Yard transformer</b> ${esc(T.n)} · ${(sd.load || 0).toFixed(1)} of ${T.kw} kW ${nx ? (st.level >= nx.l ? `<button data-tx="${k}:${sd.tx + 1}" ${sbtn}>Upgrade to ${nx.kw} kW ${money(nx.p)}</button>` : `<span class="tag">${nx.kw} kW at level ${nx.l}</span>`) : ''}<br>${sd.run.tx ? grn('Run to the switchgear pulled.') : `${amb('No run to the switchgear.')} <button class="pri" data-runbuy="${k}:tx" ${sbtn}>Pull ${HSx.RUN_LEN[site].tx} m · ${money(HSx.RUN_LEN[site].tx * 40)}</button>`}</p>
     <p><b>2 · Switchgear</b> utility breaker ${bk('util')} ${lab(site + ':' + k + ':util', 'label')} ${sd.trip.util ? `<button class="warn" data-sreset="${k}:util" ${sbtn}>Reset</button>` : ''}<br>generator breaker ${bk('gen')} ${lab(site + ':' + k + ':gen', 'label')} ${sd.trip.gen ? `<button class="warn" data-sreset="${k}:gen" ${sbtn}>Reset</button>` : ''}<br>
       ${gens.length ? (sd.run.gen ? grn('Generator run pulled.') : `${amb('Generators are not wired to this side.')} <button class="pri" data-runbuy="${k}:gen" ${sbtn}>Pull ${HSx.RUN_LEN[site].gen} m · ${money(HSx.RUN_LEN[site].gen * 40)}</button>`) : 'No generator in the yard yet.'}<br>
       ${sd.ats ? '<span class="tag ok">Automatic transfer switch</span>' : `Manual transfer lever: someone has to throw it at the switchgear in a grid outage. <button data-lever="${k}" ${sbtn}>Throw to ${sd.pos === 'gen' ? 'utility' : 'generator'}</button> ${st.level >= HSx.ATS_LVL ? `<button data-ats="${k}" ${sbtn}>Fit an automatic transfer switch ${money(HSx.ATS_PRICE)}</button>` : `<span class="tag">Automatic at level ${HSx.ATS_LVL}</span>`}`}</p>
     <p><b>3 · UPS</b> ${myUps.map(u => `${u.id} ${HSx.cat(u.model).kw} kW ${u.wired === false ? `<button class="pri" data-runbuy="${k}:ups:${u.id}" ${sbtn}>Pull run · ${money(HSx.runPrice(HSx.runInfo(st, site, k, 'ups:' + u.id, 'swg')))}</button>` : grn('wired')} ${lab(site + ':' + u.id, 'label')}`).join('<br>') || amb(`None on side ${k}. Buy one in the Shop.`)}</p>
     <p><b>4 · Busways</b> ${HSx.ZONES.filter(z => z.site === site && st.zones[z.id]).map(z => { const b = st.bus[z.id + ':' + k]; return b ? `<span class="tag ok">${z.id} from ${esc(b.ups)}</span>` : myUps.length ? `<button data-busz="${z.id}:${k}:${myUps[0].id}" ${sbtn}>Hang over ${z.id} · ${money(HSx.busPrice(z.id))}</button>` : `<span class="tag">${z.id}: needs a UPS</span>`; }).join(' ')}<br><span style="color:var(--mut);font-size:12px">Tap boxes are clipped on at each rack (open the rack).</span></p></div>`; };
  const heats = st.infra.filter(x => x.site === site && x.kind === 'heat'), cools = st.infra.filter(x => x.site === site && x.kind === 'cool');
  return `<h3>Power path · ${siteName(site)}</h3><p class="sub">Utility transformer in the yard → switchgear → UPS → overhead busway → tap box → rack strip, once for side A and once for side B. Size each breaker for its load: too small and it trips. Big feeds are bought as a run by length; walk up to a transformer or UPS and press ${K('E')} to pull one by hand.</p>
  <div class="grid" style="margin-bottom:12px;grid-template-columns:repeat(auto-fill,minmax(250px,1fr))">${side('A')}${side('B')}
   <div class="card"><h3>Fuel tank</h3><p>${Math.round((S.tank || 0) * 100)}% · feeds every generator through the fuel line${S.truck ? ' · ' + amb('truck arrives in ' + Math.max(0, S.truck - st.t) + 's') : ''}</p>${bar(S.tank || 0, 1, (S.tank || 0) < 0.2 ? '#ff5767' : '#ffb020')}<button data-fuel style="margin-top:6px" ${S.truck || (S.tank || 0) > 0.95 ? 'disabled' : ''}>Order a fuel truck ${money(HSx.fuelPrice(st, site))}</button></div>
   <div class="card"><h3>Chilled-water loop</h3><p>The yard rejects ${(S.heatLoad || 0).toFixed(1)} of ${(S.heatCap || 0).toFixed(1)} kW. ${(S.loopF ?? 1) < 1 ? red('Not enough outdoor capacity: every cooler is held back to ' + Math.round(S.loopF * 100) + '%.') : 'Indoor coolers can only shed what the yard can reject.'}</p>${bar(S.heatLoad || 0, S.heatCap || 1, (S.loopF ?? 1) < 1 ? '#ff5767' : '#7fd3ff')}
     ${heats.map(x => `<div class="row" style="margin:3px 0"><span class="tag">${x.id}</span> ${esc(HSx.cat(x.model).name)} · wear ${Math.round((x.wear || 0) * 100)}% ${x.broken ? red('broken') : ''} ${(x.wear || 0) > 0.05 ? `<button data-service="${x.id}" ${sbtn}>Service ${money(150)}</button>` : ''}</div>`).join('') || `<p>${red('No outdoor unit: the coolers cannot shed any heat.')}</p>`}
     ${cools.filter(x => !x.pipe).map(x => `<div class="row" style="margin:3px 0"><span class="tag no">${x.id}</span> no pipes to the loop <button class="pri" data-pipe="${x.id}" ${sbtn}>Run supply and return · ${money(HSx.pipePrice(st, x))}</button></div>`).join('')}</div></div>`;
}
function bindV4(on, Pb) {
  const rid = () => panelKind === 'rack' ? panelArg : (HSx.rackOf(st, panelArg) || {}).id;
  on('[data-jpatch]', b => { const [id, j] = b.dataset.jpatch.split(':'); const rid0 = panelArg; closePanel(); if (HANDS.startFromPanel(rid0, `j:${id}:${j}`)) toast('Walk to the back of the rack', 'info'); });
  on('[data-jauto]', b => { const [id, j, k] = b.dataset.jauto.split(':'); act(() => HSx.patchJack(st, id, +j, k) || toast('No free port or not enough money', 'bad'))(); });
  on('[data-wireout]', b => act(() => HSx.removeWire(st, panelArg, b.dataset.wireout))());
  on('[data-swside]', b => { const [id, k] = b.dataset.swside.split(':'); act(() => HSx.setSwitchSide(st, panelArg, id, k))(); });
  on('[data-balls]', act(() => { const v = !V4.WR.ballsOn; V4.WR.setBalls(v); try { localStorage.setItem('hs.balls', v ? '1' : '0'); } catch (e) { /* private mode */ } }));
  on('[data-panel]', () => act(() => { const x = HSx.buyPanel(st, panelArg); if (x) rackSel[panelArg] = 'gear:' + x.id; else toast('No room, or not enough money', 'bad'); })());
  on('[data-sop]', b => { const [id, op] = b.dataset.sop.split(':'); act(() => HSx.serverOp(st, id, op, false))(); });
  on('[data-rop]', b => { const [id, op] = b.dataset.rop.split(':'); act(() => HSx.serverOp(st, id, op, true) || toast('That server has no live management cable', 'warn'))(); });
  on('[data-setupall]', () => act(() => toast(HSx.setupAll(st, panelArg, false) + ' servers setting up', 'good'))());
  on('[data-pull]', b => { const id = b.dataset.pull; closePanel(); openServer(id); });
  on('[data-tap]', b => { const k = b.dataset.tap; cableMode = { type: 'tap', rack: panelArg, side: k, tier: +$('tap' + k).value }; closePanel(); showMode(); });
  on('[data-tapsize]', b => { const k = b.dataset.tapsize; act(() => HSx.tapRack(st, panelArg, k, +$('tap' + k).value) || toast('Same size, or not enough money', 'warn'))(); });
  on('[data-untap]', b => act(() => HSx.untapRack(st, panelArg, b.dataset.untap))());
  on('[data-tapreset]', b => act(() => HSx.resetTap(st, panelArg, b.dataset.tapreset))());
  on('[data-bus]', b => { const [z, k] = b.dataset.bus.split(':'), u = $('bus' + k).value; approve(HSx.busPrice(z), 'a busway', act(() => HSx.buyBusway(st, z, k, u) || toast('Not enough money', 'bad'))); });
  on('[data-busz]', b => { const [z, k, u] = b.dataset.busz.split(':'); approve(HSx.busPrice(z), 'a busway', act(() => HSx.buyBusway(st, z, k, u) || toast('Not enough money', 'bad'))); });
  // server parts menu
  on('[data-slot]', b => { srvSlot = b.dataset.slot; refreshPanel(); });
  on('[data-fit]', b => { const [sl, t] = b.dataset.fit.split(':'); act(() => HSx.fitPart(st, panelArg, sl, +t) || toast('Could not fit that part right now', 'warn'))(); });
  on('[data-opart]', b => { const [sl, t] = b.dataset.opart.split(':'); act(() => HSx.orderPart(st, sl, +t, 1, curSite) ? toast('Ordered. It arrives at the loading dock.', 'good') : toast('Not enough money', 'bad'))(); });
  on('[data-copy]', b => act(() => { const res = HSx.copySetup(st, b.dataset.copy); if (res && res.jobs) toast(`${res.fitted} fitted from the shelf${res.waiting ? `, ${res.waiting} ordered for ${money(res.cost)} and will fit themselves` : ''}${res.short ? `, ${res.short} skipped: not enough money or not unlocked` : ''}`, res.short ? 'warn' : 'good'); else toast('Every server in this rack already has these parts or better', 'info'); })());
  on('[data-ofit]', b => act(() => { const [sl2, t2] = b.dataset.ofit.split(':'); HSx.orderFit(st, panelArg, sl2, +t2) || toast('Not enough money for that part', 'warn'); })());
  on('[data-job]', b => act(() => HSx.doJob(st, b.dataset.job) || toast('The part is not on the shelf yet, or the server is busy', 'warn'))());
  on('[data-jobsclear]', () => act(() => HSx.cancelJobs(st))());
  on('[data-tab2]', b => { closePanel(); openTablet(b.dataset.tab2); });
  // spares
  on('[data-shelf]', () => act(() => HSx.buyShelf(st) || toast('Not enough money', 'bad'))());
  on('[data-stock]', b => act(() => HSx.stockOrder(st, b.dataset.stock) || toast('The shelves are full', 'warn'))());
  on('[data-sellspare]', b => act(() => HSx.sellSpare(st, b.dataset.sellspare, 1))());
  Pb.querySelectorAll('[data-ordslot]').forEach(s => s.addEventListener('change', () => { ordSlot = s.value; refreshPanel(); }));
  on('[data-ordgo]', () => { const t = +$('ordTier').value, n = +$('ordN').value, p = HSx.PARTS[ordSlot][t].p * n; approve(p, 'spare parts', act(() => HSx.orderPart(st, ordSlot, t, n, curSite) ? toast('Ordered. Delivery to the loading dock.', 'good') : toast('Not enough money', 'bad'))); });
  // remote + power path
  on('[data-failover]', b => act(() => HSx.setFailover(st, b.dataset.failover))());
  on('[data-tx]', b => { const [k, t] = b.dataset.tx.split(':'); approve(HSx.TX[+t].p, 'a transformer', act(() => HSx.buyTransformer(st, curSite, k, +t) || toast('Not enough money', 'bad'))); });
  Pb.querySelectorAll('[data-bk]').forEach(s => s.addEventListener('change', () => { const [k, w] = s.dataset.bk.split(':'); act(() => HSx.setBreaker(st, curSite, k, w, +s.value) || toast('Not enough money', 'bad'))(); }));
  Pb.querySelectorAll('[data-label]').forEach(i => i.addEventListener('change', () => { HSx.setLabel(st, i.dataset.label, i.value); }));
  on('[data-sreset]', b => { const [k, w] = b.dataset.sreset.split(':'); act(() => HSx.resetSide(st, curSite, k, w))(); });
  on('[data-runbuy]', b => { const [k, ...rest] = b.dataset.runbuy.split(':'), from = rest.join(':'), info = HSx.runInfo(st, curSite, k, from, 'swg'); if (!info) return; approve(HSx.runPrice(info), 'a power run', act(() => HSx.buyRun(st, curSite, k, from, 'swg') || toast('Not enough money', 'bad'))); });
  on('[data-lever]', b => act(() => HSx.throwLever(st, curSite, b.dataset.lever))());
  on('[data-ats]', b => approve(HSx.ATS_PRICE, 'an automatic transfer switch', act(() => HSx.buyAts(st, curSite, b.dataset.ats) || toast('Not enough money', 'bad'))));
  on('[data-fuel]', () => approve(HSx.fuelPrice(st, curSite), 'a fuel delivery', act(() => HSx.orderFuel(st, curSite) || toast('Not enough money', 'bad'))));
  on('[data-service]', b => act(() => HSx.serviceGear(st, b.dataset.service) || toast('Not enough money', 'bad'))());
  on('[data-pipe]', b => { const a = HSx.infra(st, b.dataset.pipe); approve(HSx.pipePrice(st, a), 'chilled-water pipes', act(() => HSx.buyPipe(st, a.id) || toast('Not enough money', 'bad'))); });
  on('[data-runups]', () => { const u = HSx.infra(st, panelArg); cableMode = { type: 'run', from: 'ups:' + u.id, side: u.side || 'A' }; closePanel(); showMode(); });
}
// clicking a tag on the open server jumps the parts list to that slot
function pickPart(e) {
  const rc = canvas.getBoundingClientRect(); ray.setFromCamera({ x: (e.clientX - rc.left) / rc.width * 2 - 1, y: -((e.clientY - rc.top) / rc.height) * 2 + 1 }, camera);
  const h = ray.intersectObjects(hitList.filter(o => o.userData.hit && o.userData.hit.kind === 'srvpart'), false)[0]; if (h) { srvSlot = h.object.userData.hit.slot; refreshPanel(); }
}
function bindPanel() {
  const Pb = $('panelBody'); const on = (sel, fn) => Pb.querySelectorAll(sel).forEach(b => b.addEventListener('click', e => { e.preventDefault(); fn(b); }));
  on('[data-close]', closePanel);
  on('[data-tab]', b => { if (b.dataset.shopcat) shopCat = b.dataset.shopcat; panelArg = b.dataset.tab; refreshPanel(); $('panelBody').scrollTop = 0; });
  on('[data-rsel]', b => { rackSel[panelArg] = b.dataset.rsel; refreshPanel(); });
  on('[data-shopcat]:not([data-tab])', b => { shopCat = b.dataset.shopcat; refreshPanel(); $('panelBody').scrollTop = 0; });
  on('[data-setuprack]', b => act(() => toast(HSx.setupAll(st, b.dataset.setuprack, false) + ' servers setting up', 'good'))());
  on('[data-autoall]', () => act(() => { let n = 0; st.racks.forEach(r => { n += HSx.autoAssignRack(st, r.id) || 0; }); toast(n + ' servers routed', 'good'); })());
  Pb.querySelectorAll('[data-bayd]').forEach(d => d.addEventListener('toggle', () => { if (d.open) { openBays.add(d.dataset.bayd); closedBays.delete(d.dataset.bayd); } else { openBays.delete(d.dataset.bayd); closedBays.add(d.dataset.bayd); } }));
  Pb.querySelectorAll('summary select, summary button').forEach(el => el.addEventListener('click', e => e.stopPropagation()));
  const bayBuy = (i, self) => act(() => { const m = $('bmNew').value; const d = HSx.installServer(st, panelArg, m, null, self); if (d) { HSx.autoAssignRack(st, panelArg); openBays.add(d.id); toast(self ? `Building ${HSx.cat(m).name} from parts for ${money(HSx.selfPrice(m))} (${HSx.BUILD_SECS}s). Plug its jacks in at the back of the rack.` : `Installed prebuilt ${HSx.cat(m).name}. Plug its jacks in at the back of the rack, then set it up.`, 'good'); } else toast(HSx.freeU(HSx.rack(st, panelArg), HSx.uOf(m)) < 0 ? 'No free space that size in this rack' : 'Not enough money', 'bad'); })();
  on('[data-buy]', () => bayBuy(0, false)); on('[data-self]', () => bayBuy(0, true));
  on('[data-move]', b => { const u = +$('mv' + b.dataset.move).value; act(() => HSx.moveDevice(st, b.dataset.move, u) || toast('That space is taken', 'warn'))(); });
  on('[data-compact]', () => act(() => HSx.compactRack(st, panelArg))());
  on('[data-rups]', () => approve(HSx.cat('rups1').price, 'a rack UPS', act(() => HSx.buyRackUps(st, panelArg) || toast('No room, or not enough money', 'bad'))));
  on('[data-fwmount]', b => act(() => HSx.mountFirewall(st, b.dataset.fwmount, panelArg) || toast('No free space that size in this rack', 'warn'))());
  on('[data-fwrack]', b => { const m = b.dataset.fwrack; approve(HSx.cat(m).price, HSx.cat(m).name, act(() => HSx.buyFirewall(st, m, curSite, panelArg) || toast('No room, or not enough money', 'bad'))); });
  { const sel = $('bmNew'); if (sel) { const upd = () => { const m = sel.value; const bp = Pb.querySelector('[data-buy]'), bs = Pb.querySelector('[data-self]'); if (bp) bp.textContent = 'Prebuilt ' + money(HSx.cat(m).price) + ' · ' + HSx.uOf(m) + 'U'; if (bs) bs.textContent = 'Build it ' + money(HSx.selfPrice(m)) + ' · ' + HSx.BUILD_SECS + 's'; }; sel.onchange = upd; upd(); } }
  Pb.querySelectorAll('[data-cfg]').forEach(sel => sel.addEventListener('change', () => { const k = sel.dataset.cfg; if (k === 'model') cfg.model = sel.value; else if (k === 'tor') cfg.tor = sel.value || null; else if (k === 'torB') cfg.torB = sel.value || null; refreshPanel(); }));
  on('[data-cfgn]', b => { const [m, k, dlt] = b.dataset.cfgn.split(':'), self = k === '1'; if (+dlt > 0) { if (HSx.cfgUnits(cfg) + HSx.uOf(m) <= HSx.RACK_U) cfg.bays.push({ m, self }); } else { const i = cfg.bays.map(x => x && x.m === m && !!x.self === self).lastIndexOf(true); if (i >= 0) cfg.bays.splice(i, 1); } refreshPanel(); });
  on('[data-cfgfill]', b => { const m = b.dataset.cfgfill.split(':'); cfg.bays = Array(Math.floor((HSx.RACK_U - HSx.cfgUnits({ ...cfg, bays: [] })) / HSx.uOf(m[0]))).fill(0).map(() => ({ m: m[0], self: m[1] === 'self' })); refreshPanel(); });
  Pb.querySelectorAll('[data-cfgmg]').forEach(b => b.addEventListener('change', () => { cfg.mgmt = b.checked; refreshPanel(); }));
  on('[data-order]', () => { const price = HSx.kitPrice(cfg); approve(price, 'a rack kit', act(() => HSx.orderKit(st, cfg, curSite) || toast('Not enough money', 'bad'))); });
  on('[data-tor]', b => { const [m, k] = b.dataset.tor.split(':'); act(() => { const s2 = HSx.installSwitch(st, panelArg, m, k); if (!s2) toast('No free U, or not enough money', 'bad'); else if (k[0] === 'X') rackSel[panelArg] = 'sw' + s2.id; })(); });
  on('[data-auto]', () => act(() => toast(HSx.autoAssignRack(st, panelArg) + ' servers routed', 'good'))());
  on('[data-patchall]', () => act(() => toast(HSx.patchAll(st, panelArg) + ' servers patched at the back', 'good'))());
  on('[data-part]', b => { const [id, sl] = b.dataset.part.split(':'); act(() => HSx.upgradePart(st, id, sl) || toast('Not enough money', 'bad'))(); });
  on('[data-psu]', b => act(() => HSx.addPsu(st, b.dataset.psu) || toast('Not enough money', 'bad'))());
  on('[data-unvm]', b => { const [id, k] = b.dataset.unvm.split(':'); act(() => HSx.removeVM(st, id, +k))(); });
  Pb.querySelectorAll('[data-vm]').forEach(s => s.addEventListener('change', () => { if (!s.value) return; const [c, a] = s.value.split(':'); act(() => HSx.addVM(st, s.dataset.vm, { cust: c, app: +a }) || toast('Could not add that VM', 'warn'))(); }));
  on('[data-uplink]', b => { const [sk, k] = b.dataset.uplink.split(':'); const rid0 = panelArg, ct = $('ct' + sk + k).value; closePanel(); HANDS.startFromPanel(rid0, `u:${sk}:${k}`, ct); });
  on('[data-turn]', () => act(() => HSx.turnRack(st, panelArg))());
  on('[data-blanks]', () => act(() => HSx.fitBlanks(st, panelArg))());
  on('[data-repair]', b => act(() => { if (!HSx.repair(st, b.dataset.repair)) toast('Not enough money', 'bad'); })());
  on('[data-replace]', b => act(() => HSx.replace(st, b.dataset.replace))());
  on('[data-run]', b => { cableMode = { rack: panelArg, type: b.dataset.run }; closePanel(); showMode(); });
  on('[data-unplug]', b => act(() => { const [t, to, k] = b.dataset.unplug.split(':'); HSx.unplug(st, panelArg, t, t === 'net' ? +to : to, k); })());
  on('[data-refuel]', () => act(() => HSx.refuel(st, panelArg))());
  on('[data-gentest]', () => act(() => HSx.testGenerators(st, HSx.infra(st, panelArg).site) && toast('Generator test start: watch it come up', 'good'))());
  on('[data-gentestall]', () => act(() => HSx.testGenerators(st, curSite) && toast('Generator test start: watch them come up', 'good'))());
  on('[data-batt]', () => act(() => HSx.swapBattery(st, panelArg) || toast('Not enough money', 'bad'))());
  on('[data-filter]', () => act(() => HSx.swapFilter(st, panelArg))());
  on('[data-reset]', () => act(() => HSx.resetBreaker(st, panelArg))());
  on('[data-reboot]', () => { const id = panelArg; closePanel(); mini('Reboot ' + id, ok => { if (ok) { HSx.rebootCore(st, id); syncScene(); toast(id + ' back online', 'good'); } else toast('Missed it. Try the reboot again.', 'warn'); }); });
  on('[data-sign]', b => act(() => { HSx.signCustomer(st, b.dataset.sign, curSite); })());
  on('[data-site]', b => { const id = b.dataset.site; const si = HSx.SITES.find(x => x.id === id); approve(si.price, si.name, act(() => HSx.openSite(st, id) || toast('Finish the goals first', 'warn'))); });
  on('[data-fiber]', b => act(() => HSx.buyFiber(st, b.dataset.fiber) || toast('Not enough money', 'bad'))());
  on('[data-drive]', b => { closePanel(); drive(b.dataset.drive); });
  on('[data-tray]', b => act(() => { HSx.buyTray(st, b.dataset.tray) ? SFX.play('buy') : toast('Not enough money', 'bad'); })());
  on('[data-match]', b => act(() => { HSx.matchPoach(st, b.dataset.match) && SFX.play('cash'); })());
  on('[data-winback]', b => { const e = HSx.rivalOf(st).custs.find(c => c.id === b.dataset.winback), site = $('wbSite') ? $('wbSite').value : curSite; if (e) approve(HSx.winBackCost(e), 'Win back ' + e.name, act(() => { HSx.winBack(st, e.id, site) ? SFX.play('level') : toast('They are not ready to come back yet', 'warn'); })); });
  on('[data-buyout]', () => approve(HSx.buyoutPrice(st), 'Buy ' + HSx.RIVAL, act(() => { HSx.buyRival(st) ? SFX.play('level') : toast('Finish the goals first', 'warn'); })));
  on('[data-open]', b => { $('panel').classList.remove('desk'); openTablet(b.dataset.open); });
  on('[data-brandpick]', b => { brandPick = brandPick === b.dataset.brandpick ? null : b.dataset.brandpick; refreshPanel(); });
  on('[data-brand]', b => act(() => { const [id, c] = b.dataset.brand.split('|'); HSx.setBrand(st, id, c); drawWall(); })());
  on('[data-paint]', b => act(() => { const [id, c] = b.dataset.paint.split(':'); HSx.paintRack(st, id, c); })());
  on('[data-nick]', b => act(() => { HSx.nameRack(st, b.dataset.nick, $('rkNick').value); toast('Rack name saved', 'good'); })());
  on('[data-zname]', b => act(() => { HSx.nameZone(st, b.dataset.zname, $('znName').value); toast('Row name saved', 'good'); })());
  on('[data-coname]', () => act(() => { HSx.renameCompany(st, $('coName').value) || toast('Type a name first', 'warn'); })());
  on('[data-subnet]', b => act(() => { const [c, i] = b.dataset.subnet.split(':'); const cu = st.customers.find(x => x.id === c); const a = cu.apps[+i];
    if (pro()) { const v = +$('pv-' + b.dataset.subnet.replace(':', '-')).value, net = $('pn-' + b.dataset.subnet.replace(':', '-')).value.trim();
      const used = []; st.customers.forEach(x => x.apps.forEach(y => { if (y.srcVlan) used.push(y.srcVlan, y.srcNet); y.vlan && used.push(y.vlan); }));
      if (!(v >= 1 && v <= 4094) || used.includes(v)) { toast('Pick a free VLAN between 1 and 4094 (not a wall VLAN)', 'bad'); return; }
      if (!/^10\.\d{1,3}\.\d{1,3}\.0\/24$/.test(net) || used.includes(net)) { toast('Use an unused 10.x.y.0/24 subnet', 'bad'); return; }
      a.srcVlan = v; a.srcNet = net; }
    HSx.createSubnet(st, c, +i); })());
  on('[data-rule]', b => act(() => { const [c, i] = b.dataset.rule.split(':'); HSx.addRule443(st, c, +i) || toast('Buy a firewall at this site first', 'warn'); })());
  on('[data-ssh]', b => act(() => { const [c, i] = b.dataset.ssh.split(':'); HSx.addRuleSsh(st, c, +i) || toast('Buy a firewall at this site first', 'warn'); })());
  on('[data-block]', b => act(() => HSx.blockAttack(st, b.dataset.block))());
  on('[data-unrule]', b => act(() => HSx.removeRule(st, b.dataset.unrule))());
  on('[data-addrule]', () => act(() => { const port = $('r-port').value.trim().toLowerCase() || 'any', src = $('r-src').value.trim() || 'any';
    if (port !== 'any' && !(+port >= 1 && +port <= 65535)) { toast('Port must be 1-65535 or any', 'bad'); return; }
    if (src !== 'any' && !/^\d{1,3}(\.\d{1,3}){3}\/(8|16|24|32)$/.test(src)) { toast('Source must be any or an IP range like 198.51.100.0/24', 'bad'); return; }
    const dst = $('r-dst').value; const cu = dst !== 'any' && st.customers.find(c => c.id === dst.split(':')[0]);
    HSx.addRule(st, { site: curSite, action: $('r-act').value, proto: $('r-proto').value, port: port === 'any' ? 'any' : +port, src, dst, dstName: cu ? cu.name + ' app ' + dst.split(':')[1] : 'any' }); })());
  on('[data-ded]', b => act(() => { const [cid, i] = b.dataset.ded.split(':'); HSx.dedicate(st, cid, +i); const cu = st.customers.find(c => c.id === cid); const rq = cu && cu.reqs.find(r => r.app === +i && r.kind === 'subnet');
    if (rq && rq.need > HSx.dedicatedFor(st, cu, +i)) toast('Not enough servers on this app yet', 'warn'); })());
  on('[data-fw]', b => { const m = b.dataset.fw; approve(HSx.cat(m).price, HSx.cat(m).name, act(() => HSx.buyFirewall(st, m, curSite) || toast('Not enough money', 'bad'))); });
  on('[data-gear]', b => { const m = b.dataset.gear; approve(HSx.cat(m).price, HSx.cat(m).name, act(() => HSx.buyNetGear(st, curSite, m) || toast('Not enough money', 'bad'))); });
  on('[data-ladd]', b => { const [prov, t] = $('isp' + b.dataset.ladd).value.split(':'); const P = HSx.PROVIDERS[prov]; approve(P.setup[t], P.name, act(() => HSx.addLink(st, curSite, prov, +t) || toast(st.pro ? 'Not enough money, or buy the optics in the Shop first' : 'Not enough money', 'bad'))); });
  on('[data-lup]', b => { const [i, t] = b.dataset.lup.split(':'); act(() => HSx.upgradeLink(st, curSite, +i, +t) || toast(st.pro ? 'Not enough money, or buy the optics first' : 'Not enough money', 'bad'))(); });
  on('[data-ldrop]', b => act(() => HSx.dropLink(st, curSite, +b.dataset.ldrop))());
  on('[data-optic]', b => act(() => HSx.buyOptic(st, b.dataset.optic, 2) || toast('Not enough money', 'bad'))());
  on('[data-contain]', b => act(() => HSx.buyContainment(st, b.dataset.contain) || toast('Not enough money', 'bad'))());
  on('[data-infra]', b => { const m = b.dataset.infra, pside = b.dataset.side; approve(HSx.cat(m).price, HSx.cat(m).name, act(() => { const kind = HSx.cat(m).kind; if (kind === 'gen' || kind === 'heat') { HSx.buyInfra(st, m, st.infra.filter(x => x.site === curSite && x.kind === kind).length, curSite) && toast(HSx.cat(m).name + ' set on a pad in the yard', 'good'); return; } const side = kind === 'cool' ? ['cool'] : ['ups', 'solar', 'battery'];
    const used = st.infra.filter(x => side.includes(x.kind) && x.site === curSite).map(x => x.spot); let spot = 0; while (used.includes(spot)) spot++; if (spot > 7) { toast('No more room on that wall', 'warn'); return; } HSx.buyInfra(st, m, spot, curSite, pside); })); });
  on('[data-license]', b => { const k = b.dataset.license, lc = HSx.licenseCost(k); approve(lc.money, licName(k) + ' license', act(() => { if (HSx.buyLicense(st, k)) toast(licName(k) + ' unlocked', 'good'); })); });
  on('[data-floor]', b => { const z = zoneOf(b.dataset.floor), p = HSx.floorPrice(st, z.id); approve(p, z.name + ' floor', act(() => HSx.buyFloor(st, z.id))); });
  on('[data-zone]', b => { const z = zoneOf(b.dataset.zone); approve(z.price, z.name, act(() => HSx.unlockZone(st, z.id))); });
  on('[data-hire]', () => act(() => { const k = HSx.hireTech(st, ($('hireSkill') || {}).value || 'hw', ($('hireSite') || {}).value || curSite); if (k) toast('Hired ' + k.name, 'good'); })());
  Pb.querySelectorAll('[data-techsite]').forEach(el => el.addEventListener('change', () => act(() => HSx.assignTech(st, el.dataset.techsite, el.value))()));
  Pb.querySelectorAll('[data-techskill]').forEach(el => el.addEventListener('change', () => act(() => HSx.trainTech(st, el.dataset.techskill, el.value) || toast('Not enough money to retrain', 'warn'))()));
  on('[data-techfire]', b => act(() => HSx.fireTech(st, b.dataset.techfire))());
  on('[data-grow]', b => { const [cid, yes] = b.dataset.grow.split(':'); act(() => { if (HSx.answerGrowth(st, cid, yes === '1') && yes === '1') SFX.play('cash'); })(); });
  on('[data-moverack]', b => act(() => HSx.moveToRack(st, b.dataset.moverack, $('mr' + b.dataset.moverack).value) ? (rackSel[panelArg] = 'add') : toast('That rack has no room', 'warn'))());
  on('[data-tplsave]', () => act(() => { const t = HSx.saveTemplate(st, panelArg); if (t) toast('Saved template ' + t.name, 'good'); })());
  on('[data-tpldrop]', b => act(() => HSx.dropTemplate(st, b.dataset.tpldrop))());
  on('[data-tpluse]', b => act(() => { const res = HSx.applyTemplate(st, b.dataset.tpluse, panelArg); if (res) toast(`${res.added} servers added for ${money(res.cost)}${res.skipped ? ', ' + res.skipped + ' skipped' : ''}`, res.added ? 'good' : 'warn'); })());
  on('[data-task]', b => act(() => { HSx.addTask(st, b.dataset.task, ($('tkTo') || {}).value || '', me.name, panelArg) ? toast('Job sent to the crew', 'good') : toast('The job list is full', 'warn'); })());
  on('[data-tasknew]', () => act(() => { HSx.addTask(st, ($('tkText') || {}).value, ($('tkTo') || {}).value || '', me.name) || toast('Type what needs doing first', 'warn'); })());
  on('[data-taskdone]', b => act(() => HSx.doneTask(st, b.dataset.taskdone, me.name))());
  on('[data-drill]', () => act(() => { const names = ((NET.info() || {}).seats || []).filter(x => x.connected !== false).map(x => x.name); HSx.startDrill(st, curSite, names.length ? names : [me.name]) ? SFX.play('klaxon') : toast('A drill cannot start right now', 'warn'); })());
  on('[data-perk]', b => act(() => HSx.pickPerk(st, me.name, b.dataset.perk) || toast('No perk pick to use yet', 'warn'))());
  on('[data-taskdrop]', b => act(() => HSx.dropTask(st, b.dataset.taskdrop))());
  on('[data-proj]', b => act(() => HSx.startProject(st, b.dataset.proj) || toast('Not enough free GPU IOPS routed to Agent Ops', 'warn'))());
  on('[data-boost]', b => { const pid = b.dataset.boost; closePanel(); mini('Boost launch', ok => { HSx.boostProject(st, pid, ok ? 1 : 0.2); toast(ok ? 'Perfect boost' : 'Weak boost', ok ? 'good' : 'warn'); }); });
  on('[data-speed]', b => { NET.settings({ speed: +b.dataset.speed }); });
  bindExtras(on, Pb); bindV4(on, Pb);
  Pb.querySelectorAll('[data-assign]').forEach(s => s.addEventListener('change', () => { const v = s.value; act(() => HSx.assign(st, s.dataset.assign, v === 'idle' ? null : v === 'agent' ? 'agent' : { cust: v.split(':')[0], app: +v.split(':')[1] }))(); }));
}

// rack configurator state (kept while the page is open)
const cfg = { model: 'rack1', tor: 'tor1', torB: null, mgmt: true, bays: Array(4).fill(0).map(() => ({ m: 'web1', self: false })) };
const cfgU = () => cfg.bays.reduce((a, b) => a + (b ? HSx.uOf(b.m) : 0), 0);
const cfgCount = m => [cfg.bays.filter(b => b && b.m === m && !b.self).length, cfg.bays.filter(b => b && b.m === m && b.self).length];
const readyKit = () => st.kits && st.kits.find(k => k.site === curSite && st.t >= k.readyAt);

// ---------- goggles: normal / thermal / network ----------
let view = 0; const heatBoxes = [];
function cycleView() { view = (view + 1) % 3; toast(['Normal view', 'Thermal goggles: racks and aisles by temperature', 'Network goggles: traffic on every uplink'][view]); applyView(); }
function applyView() {
  heatBoxes.forEach(b => scene.remove(b)); heatBoxes.length = 0;
  renderer.toneMappingExposure = view ? 0.55 : 1.0; scene.fog.color.set(view === 1 ? '#1a0610' : view === 2 ? '#020a14' : '#15181d'); scene.background.set(view ? '#05070b' : '#15181d');
  world.cables.forEach(c => { c.mesh.material.emissive = new THREE.Color(view === 2 && c.type === 'net' ? c.mesh.material.color : '#000'); c.mesh.material.emissiveIntensity = view === 2 ? 2 : 0; c.mesh.visible = view !== 1; c.balls.forEach(b => b.visible = view === 2); });
  if (view === 1) {
    st.racks.filter(r => r.site === curSite).forEach(r => { const t = Math.max(0, Math.min(1, (r.temp - 20) / 26)); const col = new THREE.Color().setHSL(0.62 - 0.62 * t, 1, 0.5);
      const m = new THREE.Mesh(new THREE.BoxGeometry(RACK_W + 0.05, RACK_H + 0.05, RACK_D + 0.05), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.55, depthWrite: false })); m.position.set(slotX(r.slot, r.zone), RACK_H / 2, zZ(r.zone)); scene.add(m); heatBoxes.push(m);
      const hot = new THREE.Mesh(new THREE.PlaneGeometry(RACK_W, 1.0), new THREE.MeshBasicMaterial({ color: '#ff4020', transparent: true, opacity: 0.25 + 0.4 * t, depthWrite: false })); hot.rotation.x = -Math.PI / 2; hot.position.set(slotX(r.slot, r.zone), 0.02, zZ(r.zone) - r.face * (RACK_D / 2 + 0.5)); scene.add(hot); heatBoxes.push(hot);
      const cold = new THREE.Mesh(new THREE.PlaneGeometry(RACK_W, 1.0), new THREE.MeshBasicMaterial({ color: '#2a7bff', transparent: true, opacity: 0.45, depthWrite: false })); cold.rotation.x = -Math.PI / 2; cold.position.set(slotX(r.slot, r.zone), 0.02, zZ(r.zone) + r.face * (RACK_D / 2 + 0.5)); scene.add(cold); heatBoxes.push(cold); });
    st.infra.filter(x => x.site === curSite && x.kind === 'cool').forEach(x => { const p = infraPos(x); const m = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.2, 1.6), new THREE.MeshBasicMaterial({ color: '#2a7bff', transparent: true, opacity: 0.5, depthWrite: false })); m.position.set(p.x, 1.1, p.z); scene.add(m); heatBoxes.push(m); });
  }
}

// ---------- spending approval, networking mode, travel ----------
const pro = () => !!(st && st.pro);
// Big buys: when the host turned the spending cap on and a Finance player is here, the server holds the
// buy until Finance approves it. The action proxy at the top sends it with this price attached.
function approve(price, what, fn) { approvalCtx = { price, what }; try { fn(); } finally { approvalCtx = null; } }
function drive(to) {
  const far = [to, curSite].some(x => (HSx.SITES.find(q => q.id === x) || {}).far), secs = far ? (HSx.SITES.find(q => q.far) || {}).drive || 12 : 3;
  const ov = $('game-mini'); uiOpen = true; miniOpen = true; if (locked) document.exitPointerLock();
  $('miniBody').innerHTML = `<h2>Driving to ${esc(siteName(to))}</h2><p class="sub">${far ? `It is in another city, so this is a ${secs} second drive. ` : ''}Your other sites keep running. Alerts from them still show in your feed.</p><div class="bar" style="height:12px"><i id="drv" style="width:0%;background:var(--cy);transition:width ${reduce.matches ? 0.8 : secs - 0.2}s linear"></i></div>`;
  ov.classList.add('show'); requestAnimationFrame(() => requestAnimationFrame(() => $('drv').style.width = '100%'));
  setTimeout(() => { curSite = to; resetWorld(); applySiteLook(); P.pos.set(VANPOS.x + 2.2, 1.7, VANPOS.z - 1.5); P.yaw = 0.4; P.pitch = -0.05;
    syncScene(); applyView(); drawWall(); ov.classList.remove('show'); uiOpen = false; miniOpen = false; relockSoon(); toast('Arrived at ' + siteName(to), 'good'); }, reduce.matches ? 900 : secs * 1000);
}

// ---------- catch-the-green mini game (network reboot / boost) ----------
let miniOpen = false;
function mini(title, done) {
  miniOpen = true; uiOpen = true; if (locked) document.exitPointerLock();
  const zone = 0.6 + Math.random() * 3.5, width = 0.7; let a = 0, raf = 0, last = performance.now();
  $('miniBody').innerHTML = `<h2>${esc(title)}</h2><p class="sub">Press E, Space or the button when the needle is in the green.</p><canvas id="mc" width="260" height="260" style="width:220px;height:220px"></canvas><div><button class="pri" id="mbtn" style="min-height:52px;min-width:160px">Catch!</button></div>`;
  $('game-mini').classList.add('show'); const g = $('mc').getContext('2d');
  const draw = (t) => { const dt = (t - last) / 1000; last = t; a = (a + dt * (reduce.matches ? 2.2 : 3.4)) % (Math.PI * 2);
    g.clearRect(0, 0, 260, 260); g.lineWidth = 18; g.strokeStyle = '#1b283b'; g.beginPath(); g.arc(130, 130, 100, 0, 7); g.stroke();
    g.strokeStyle = '#2fe08a'; g.beginPath(); g.arc(130, 130, 100, zone, zone + width); g.stroke();
    g.strokeStyle = '#eaf4ff'; g.lineWidth = 5; g.beginPath(); g.moveTo(130, 130); g.lineTo(130 + Math.cos(a) * 112, 130 + Math.sin(a) * 112); g.stroke();
    raf = requestAnimationFrame(draw); };
  raf = requestAnimationFrame(draw);
  const fin = () => { cancelAnimationFrame(raf); removeEventListener('keydown', kh, true); $('game-mini').classList.remove('show'); miniOpen = false; uiOpen = false; relockSoon(); done(a >= zone && a <= zone + width); };
  const kh = e => { if (e.key === 'e' || e.key === 'E' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); fin(); } };
  addEventListener('keydown', kh, true); $('mbtn').onclick = fin;
}

// ---------- feed / voice ----------
function toast(msg, kind) { const f = $('feed'); const d = document.createElement('div'); d.className = 'ev ' + (kind || ''); d.textContent = msg; f.prepend(d); while (f.children.length > 6) f.lastChild.remove(); setTimeout(() => d.remove(), 7000); }
function drawVoice() {
  const I = NET.info(); const seats = I ? I.seats : [];
  const mode = I && I.settings.voice === 'prox' ? 'proximity voice' : 'whole crew';
  $('voice').innerHTML = seats.map(s => { const self = s.id === me.id, talk = NET.voice.isTalking(s.id, self), inVoice = self ? !!NET.voice.room : NET.voice.people.some(p => p.id === s.id);
    return `<div class="vc ${talk ? 'talk' : ''}" style="${s.connected ? '' : 'opacity:.5'}"><div class="av" style="background:${s.color}">${esc((s.name[0] || '?').toUpperCase())}</div><div><div class="nm">${self ? 'You' : esc(s.name)}</div><div class="rl">${esc(s.role)}${self ? ' · ' + mode : inVoice ? '' : ' · no voice'}</div></div>
    <svg class="mic" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="${!self || NET.voice.micOn ? '#9fb3cc' : '#ff5767'}" stroke-width="2"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>${!self || NET.voice.micOn ? '' : '<path d="M4 4l16 16"/>'}</svg></div>`; }).join('');
  const on = NET.voice.micOn; $('bMic').textContent = on ? 'MIC ON' : 'MIC OFF'; $('bMic').title = NET.voice.room ? '' : 'Voice is not connected'; $('bMic').className = 'pill ' + (on ? 'on' : 'off');
  const cam = NET.voice.camOn; $('bCam').textContent = cam ? 'CAM ON' : 'CAM OFF'; $('bCam').className = 'pill ' + (cam ? 'on' : 'off');
}
$('bMic').onclick = () => { if (!NET.voice.room) { toast('Voice is not connected for this career', 'warn'); return; } void NET.voice.setMic(!NET.voice.micOn); };
$('bCam').onclick = () => { if (!NET.voice.room) return; void NET.voice.setCamera(!NET.voice.camOn).then(() => toast(NET.voice.camOn ? 'Camera on: your crew sees you on your voice card' : 'Camera off')); };
$('bAV').onclick = () => NET.av.open();
// Full screen (desktop): the game's own frame fills the monitor, which hides the launcher's library header.
// Where the browser allows it, Escape stays with the game (closes a menu, then frees the mouse); hold Escape or press F to leave.
const fsOk = !!document.documentElement.requestFullscreen && document.fullscreenEnabled !== false;
function toggleFull() {
  if (!fsOk) return;
  if (document.fullscreenElement) { void document.exitFullscreen().catch(() => {}); return; }
  document.documentElement.requestFullscreen().then(() => { try { if (navigator.keyboard && navigator.keyboard.lock) void navigator.keyboard.lock(['Escape']).catch(() => {}); } catch (e) { /* not supported */ } }).catch(() => toast('This browser would not go full screen.', 'warn'));
}
document.addEventListener('fullscreenchange', () => { const on = !!document.fullscreenElement, b = $('bFs'); if (b) { b.textContent = on ? 'WINDOW' : 'FULL'; b.setAttribute('aria-label', on ? 'Leave full screen' : 'Full screen'); } if (!on) { try { if (navigator.keyboard && navigator.keyboard.unlock) navigator.keyboard.unlock(); } catch (e) { /* not supported */ } } });
if ($('bFs')) { if (!fsOk || touch) $('bFs').style.display = 'none'; $('bFs').onclick = toggleFull; }
$('bTab').onclick = () => openTablet();
$('bEnd').onclick = () => endShift();
$('bPager').onclick = () => openTablet('pager');
const pings = [];
function ping() {
  if (!lookHit) return; ray.setFromCamera({ x: 0, y: 0 }, camera); const h = ray.intersectObjects(hitList, false)[0]; if (!h) return;
  const s = label('PING', '#ffb020', 160, 64); s.position.copy(h.point).add(new THREE.Vector3(0, 0.4, 0)); s.scale.set(0.4, 0.16, 1); scene.add(s); pings.push({ s, until: performance.now() + 6000 }); NET.ping({ x: h.point.x, y: h.point.y, z: h.point.z, site: curSite });
  toast('You pinged ' + (lookHit.kind === 'rack' ? 'Rack ' + HSx.rack(st, lookHit.id).label : lookHit.id || lookHit.rack || lookHit.kind) + ' for your crew', 'warn');
}

let handMode = 'idle';
// ---------- build additions: contracts board, pager, used-gear market, crew ----------
// the colours a customer can have; taking one that is in use swaps the two customers
let brandPick = null;
const brandRow = cu => `<div role="group" aria-label="Color for ${esc(cu.name)}" style="display:flex;flex-wrap:wrap;gap:8px;margin:0 0 8px">${Object.entries(HSx.BRAND_COLORS).map(([k, [n, c]]) => { const who = st.customers.find(x => x !== cu && x.brand === k); return `<button data-brand="${cu.id}|${k}" aria-label="${n}${who ? ', swaps with ' + esc(who.name) : ''}" title="${n}${who ? ' · swaps with ' + esc(who.name) : ''}" aria-pressed="${cu.brand === k}" style="flex:none;width:40px;padding:0;border-radius:50%;background:${c};border:3px solid ${cu.brand === k ? '#fff' : '#0b1524'};color:#0a101a;font-size:11px">${who ? '⇄' : ''}</button>`; }).join('')}</div>`;
function smallCards() {
  const sites = HSx.SITES.filter(s => st.sites[s.id].open);
  return (st.smalls || []).map(f => `<div class="card"><h3 style="display:flex;gap:9px;align-items:center">${cuLogo(f, 40)}${esc(f.name)}</h3><p>${f.apps.map(([t, n]) => shapeSVG(t) + ' ' + n.toLocaleString() + (t === 'S' ? ' TB' : ' IOPS')).join(' &nbsp; ')}</p>
    <p>SLA ${f.sla}% · about ${money(f.apps.reduce((a, [t, n]) => a + (t === 'S' ? 0 : n / 1000 * 0.8), 0) * f.pay * 60)}/min · fixed price · offer ends in ${Math.ceil(Math.max(0, f.expires - st.t) / 60)} min</p>
    <div class="row">${sites.length > 1 ? `<select id="jsite${f.id}" aria-label="Site">${sites.map(s => `<option value="${s.id}" ${s.id === curSite ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select>` : ''}<button class="pri" data-small="${f.id}">Sign</button></div></div>`).join('');
}
const KIND_COL = { game: '#9b5cf0', ai: '#ff3fb4', stream: '#f2a400' };
const kindTag = k => k && HSx.KINDS[k] ? ` <span class="tag" style="border-color:${KIND_COL[k]};color:${KIND_COL[k]}">${HSx.KINDS[k].name}</span>` : '';
// when the next busy spell hits a customer with its own rhythm
function kindLine(cu) { if (!cu.kind) return ''; const e = HSx.nextEvent(st, cu); if (!e) return ''; const nm = HSx.EV_NAME[e.kind] || 'busy spell';
  return `<p style="margin:2px 0;font-size:13px">${e.live ? amb(`${nm} is live now: x${e.mul} traffic for ${fmtSecs(Math.max(0, e.at + e.dur - st.t))} more`) : `Next ${nm}: x${e.mul} traffic in <b>${fmtSecs(Math.max(0, e.at - st.t))}</b> for ${fmtSecs(e.dur)}`}</p>`; }
function poachCard(cu) { return `<div style="margin:8px 0;padding:8px 10px;border:1px solid #ff5767;border-radius:10px;background:#2a1118"><b>${esc(HSx.RIVAL)} made them an offer</b><br><span style="font-size:13px">They leave in <b>${fmtSecs(Math.max(0, cu.poach.expires - st.t))}</b> unless every app is healthy by then, or you match the price (pay drops ${Math.round(cu.poach.cut * 100)}%).</span><div class="row" style="margin-top:6px"><button class="pri" data-match="${cu.id}">Match the price</button></div></div>`; }
// the competitor across the street: how big it is, who it took, and how to take them back
function rivalTab() {
  const rv = HSx.rivalOf(st), H = rv.hist.length > 1 ? rv.hist : [[HSx.companyValue(st), rv.value], [HSx.companyValue(st), rv.value]], all = H.flat(), lo = Math.min(...all), hi = Math.max(...all), sp = Math.max(1, hi - lo);
  const line = k => H.map((v, i) => `${(i / (H.length - 1) * 600).toFixed(1)},${(128 - (v[k] - lo) / sp * 120).toFixed(1)}`).join(' ');
  const mine = HSx.companyValue(st), stage = HSx.rivalStage(st), sites = HSx.SITES.filter(s => st.sites[s.id].open), war = HSx.rivalWar(st);
  const HOW = { bid: 'outbid you', nobid: 'no bid from you', poach: 'poached from you', sla: 'left you after missed SLAs' };
  const rows = rv.custs.slice().reverse().map(e => { const cost = HSx.winBackCost(e), need = HSx.winBackRep(st, e), wait = Math.max(0, HSx.POACH_REST - (st.t - e.at)), ok = !rv.bought && !wait && st.rep >= need && st.money >= cost;
    return `<tr><td>${cuLogo(e, 30)} <b>${esc(e.name)}</b>${kindTag(e.kind)}</td><td>${e.apps.map(([t, n]) => shapeSVG(t) + ' ' + n.toLocaleString()).join(' ')}</td><td>${money(e.perMin)}/min</td><td><span class="tag ${e.how === 'poach' || e.how === 'sla' ? 'no' : ''}">${HOW[e.how] || e.how}</span></td>
      <td style="white-space:nowrap">${rv.bought ? grn('pays you a share') : `<button data-winback="${e.id}" ${ok ? 'class="pri"' : 'disabled'} ${sbtn}>Win back ${money(cost)}</button> <span style="font-size:12px;color:var(--mut)">${wait ? 'just signed, ask in ' + fmtSecs(wait) : st.rep < need ? 'needs reputation ' + need : ''}</span>`}</td></tr>`; }).join('');
  const goals = HSx.buyoutGoals(st);
  return `<p class="sub">${esc(rv.name)} is the other data center company in town. It bids against you, cuts prices every few days and calls any customer you leave short for too long. Look out of the south windows to see its building grow.</p>
  <div class="row" style="align-items:stretch;margin-bottom:12px">
    <div class="card" style="flex:2 1 420px"><h3>Company value</h3><svg viewBox="0 0 600 132" style="width:100%;height:132px" role="img" aria-label="Your company value against ${esc(rv.name)} over time"><polyline points="${line(1)}" fill="none" stroke="#ff5767" stroke-width="2.5"/><polyline points="${line(0)}" fill="none" stroke="#2ee6ff" stroke-width="2.5"/></svg>
      <div class="row" style="justify-content:space-between"><span><span style="color:#2ee6ff">■</span> You ${money(mine)}</span><span><span style="color:#ff5767">■</span> ${esc(rv.name)} ${money(rv.value)}</span></div></div>
    <div class="card" style="flex:1 1 220px"><h3>${esc(rv.name)}${rv.bought ? ' <span class="tag ok">Yours</span>' : ''}</h3><p>Reputation ${Math.round(rv.rep)} (yours ${Math.round(st.rep)})<br>${rv.custs.length} customers · ${money(HSx.rivalIncome(st))}/min<br>Bids won ${rv.wins} · poached from you ${rv.poached} · won back ${rv.wonBack}<br>Building size ${stage} of 5</p>
      ${rv.bought ? `<p>${grn('You own it. A quarter of its income comes to you, and nobody bids against you.')}</p>` : war ? `<p>${red('Price war: its bids are lower for another ' + fmtSecs(rv.war - st.t))}</p>` : '<p style="color:var(--mut);font-size:12px">No price war right now.</p>'}</div></div>
  ${sites.length > 1 ? `<div class="row" style="margin-bottom:8px"><label class="tag" for="wbSite">Won-back customers go to</label><select id="wbSite">${sites.map(s2 => `<option value="${s2.id}" ${s2.id === curSite ? 'selected' : ''}>${esc(s2.name)}</option>`).join('')}</select></div>` : ''}
  <div class="card"><h3>Its customers</h3>${rows ? `<table class="rt" style="width:100%;font-size:13px;border-collapse:collapse"><tbody>${rows}</tbody></table><p class="sub" style="margin-top:8px">Winning one back costs a signing bonus (four minutes of their pay) and needs enough reputation. They return at 5% under their old price.</p>` : '<p class="sub">None yet. It signs every bid you lose or ignore.</p>'}</div>
  ${rv.bought ? '' : `<div class="card" style="margin-top:12px"><h3>Buy them out · ${money(HSx.buyoutPrice(st))}</h3>${goals.map(g => `<div style="font-size:13px;margin:3px 0">${g.ok ? '<span class="tag ok">Done</span>' : '<span class="tag no">Not yet</span>'} ${esc(g.label)}</div>`).join('')}<button class="pri" style="margin-top:8px" data-buyout ${goals.every(g => g.ok) ? '' : 'disabled'}>Buy ${esc(rv.name)}</button></div>`}`;
}
function rfpTab() {
  const open = st.rfps || [], rv = st.rival || { name: HSx.RIVAL, rep: 20, wins: 0 };
  const sites = HSx.SITES.filter(s => st.sites[s.id].open);
  const cards = open.map(f => { const left = Math.max(0, f.expires - st.t), locked = st.rep < f.rep;
    return `<div class="card${locked ? ' lockcard' : ''}"><h3 style="display:flex;flex-wrap:wrap;gap:6px 9px;align-items:center">${cuLogo(f, 40)}${esc(f.name)}${kindTag(f.kind)}${f.war ? ' <span class="tag no">Price war</span>' : ''}</h3>${f.war ? `<p class="sub" style="margin:0 0 4px">${esc(HSx.RIVAL)} is bidding low on this one. You may need to go under list price.</p>` : ''}${f.kind ? `<p class="sub" style="margin:0 0 4px">${esc(HSx.KINDS[f.kind].note)} Pays ${Math.round((HSx.KINDS[f.kind].pay - 1) * 100)}% over a normal contract.</p>` : ''}<p>${f.apps.map(([t, n]) => shapeSVG(t) + ' ' + n.toLocaleString() + (t === 'S' ? ' TB' : ' IOPS')).join(' &nbsp; ')}</p>
      <p>SLA ${f.sla}% · about ${money(f.apps.reduce((a, [t, n]) => a + (t === 'S' ? 0 : n / 1000 * 0.8), 0) * f.pay * 60)}/min at list price · ${f.reqs.length ? f.reqs.length + ' later request' + (f.reqs.length > 1 ? 's' : '') + ' · ' : ''}closes in ${Math.ceil(left / 60)} min${locked ? ' · ' + red('needs reputation ' + f.rep) : ''}</p>
      <div class="row"><label class="tag" for="bid${f.id}">Your price</label><select id="bid${f.id}">${[0.8, 0.9, 1, 1.1, 1.25, 1.4].map(b => `<option value="${b}" ${b === 1 ? 'selected' : ''}>x${b.toFixed(2)} ${b < 1 ? '(under list)' : b > 1 ? '(over list)' : '(list)'}</option>`).join('')}</select>
      ${sites.length > 1 ? `<select id="bsite${f.id}" aria-label="Site">${sites.map(s => `<option value="${s.id}" ${s.id === curSite ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select>` : ''}
      <button class="pri" data-bid="${f.id}" ${locked ? 'disabled' : ''}>Bid</button><button data-decline="${f.id}">Pass</button></div></div>`; }).join('');
  return `<p class="sub">Customers post requests for proposals. You bid a price against <b>${esc(rv.name)}</b> (reputation ${Math.round(rv.rep)}, ${rv.wins} contracts won). A lower price wins, and your reputation counts in your favor: a well-known crew can charge more. Unanswered RFPs go to ${esc(rv.name)}.</p>
    <p class="sub">Want something quick? Small jobs on the <button data-tab="customers" style="min-height:28px">Customers</button> tab sign with no bid.</p>
    <p class="sub">Your reputation ${st.rep.toFixed(0)} · contracts won ${(st.stats || {}).rfpsWon || 0}</p><div class="grid">${cards || '<p class="sub">No open RFPs right now. New ones come in every few minutes.</p>'}</div>`;
}
function pagerTab() {
  const open = (st.tickets || []).filter(t => !t.closed).sort((a, b) => a.due - b.due), done = (st.tickets || []).filter(t => t.closed).slice(-8).reverse();
  const icon = { repair: '🔧', heat: '🌡', power: '⚡', cooling: '❄', security: '🛡', customer: '💬' };
  const row = t => { const left = t.due - st.t, late = left < 0;
    return `<div class="card" style="${late ? 'border-color:#ff5767' : ''}"><h3>${icon[t.kind] || '•'} ${esc(t.label)}</h3><p>${esc(siteName(t.site))} · ${late ? red('overdue ' + Math.ceil(-left / 60) + ' min') : 'respond within ' + Math.ceil(left / 60) + ' min'}${t.claimedBy ? ' · <span class="tag ok">' + esc(t.claimedBy) + ' is on it</span>' : ''}</p>
      <div class="row">${t.claimedBy === me.name ? `<button data-claim="${t.id}:0">Unclaim</button>` : `<button class="pri" data-claim="${t.id}:1">I'm on it</button>`}${t.site !== curSite ? `<button data-drive="${t.site}">Drive there</button>` : ''}</div></div>`; };
  const S = st.stats || {};
  return `<p class="sub">Every problem opens a ticket with a response clock. Claim it so the crew knows who's going, then fix it. On time: +40 XP and a little reputation. Late: reputation -1.</p>
    <p class="sub">Closed on time ${S.ticketsOnTime || 0} · late ${S.ticketsLate || 0}</p>
    <h3>Open</h3><div class="grid" style="margin-bottom:14px">${open.map(row).join('') || '<p class="sub">All quiet. Nothing is broken.</p>'}</div>
    ${done.length ? `<h3>Recently closed</h3><table><tbody>${done.map(t => `<tr><td>${esc(t.label)}</td><td>${t.closedAt <= t.due ? grn('on time') : red('late')}</td></tr>`).join('')}</tbody></table>` : ''}`;
}
function marketTab() {
  const mk = st.market || { G: 1 }, ev = mk.event === 'shortage' ? amb('GPU shortage: used GPUs sell high, refurb GPUs cost more') : mk.event === 'crash' ? grn('GPU price crash: refurb GPUs are cheap') : 'Prices normal';
  const mine = [];
  st.racks.filter(r => r.site === curSite).forEach(r => { r.bays.forEach((d, i) => d && mine.push({ id: d.id, what: `${HSx.cat(d.model).name} · ${r.label} U${i + 1}`, x: d })); HSx.rackSw(r).forEach(s2 => mine.push({ id: s2.id, what: `${HSx.cat(s2.model).name} · ${r.label} U${s2.u}`, x: s2, tor: r })); HSx.panels(r).forEach(x => mine.push({ id: x.id, what: `${HSx.cat(x.model).name} · ${r.label} U${x.u}`, x })); });
  st.infra.filter(x => x.site === curSite).forEach(x => mine.push({ id: x.id, what: `${HSx.cat(x.model).name} (${x.id})`, x }));
  const racks = st.racks.filter(r => r.site === curSite);
  const offers = (st.refurb || []).map(q => { const c = HSx.cat(q.model), lv = st.level >= c.lvl; const fits = c.kind === 'switch' ? racks.filter(r => HSx.freeU(r, 1) >= 0) : racks.filter(r => HSx.freeU(r, HSx.uOf(q.model)) >= 0);
    return `<div class="card"><h3>Refurb ${esc(c.name)}</h3><p>${Math.round(q.wear * 100)}% worn (fails sooner) · new costs ${money(c.price)}</p>${lv ? `<div class="row"><select id="rf${q.id}" aria-label="Rack">${fits.map(r => `<option value="${r.id}">${r.label}</option>`).join('')}</select><button class="pri" data-refurb="${q.id}" ${fits.length && st.money >= q.price ? '' : 'disabled'}>Buy ${money(q.price)}</button></div>` : `<span class="tag">Reach level ${c.lvl}</span>`}</div>`; }).join('');
  return `<p class="sub">Sell old gear for part of its value (worn and broken gear is worth less), or buy refurbished gear at 60% of new. Refurb needs the level but no license. ${ev}.</p>
    <h3>Refurbished stock</h3><div class="grid" style="margin-bottom:14px">${offers || '<p class="sub">Sold out. New stock comes in twice a day.</p>'}</div>
    <h3>Sell gear at ${siteName(curSite)}</h3><table><tbody>${mine.map(m => `<tr><td>${esc(m.what)}${m.x.broken ? ' ' + red('broken') : ''}</td><td>${money(HSx.sellValue(st, m.x))}</td><td><button data-sell="${m.id}" style="min-height:30px">Sell</button></td></tr>`).join('') || '<tr><td>Nothing to sell here.</td></tr>'}</tbody></table>
    <p class="sub" style="margin-top:6px">A switch with servers patched into it, or power and cooling a rack still uses, can't be sold until you unplug them.</p>`;
}
const chatLog = [];
function crewTab() {
  const I = NET.info(), host = NET.isHost(), S = I ? I.settings : {};
  const seats = I ? I.seats : [];
  const trophies = HSx.ACHIEVEMENTS.map(a => { const got = (st.trophies || {})[a.id] != null; return `<div class="card${got ? '' : ' lockcard'}" style="padding:8px 10px"><h3 style="font-size:14px">${got ? '🏆' : '🔒'} ${esc(a.name)}</h3><p style="margin:0">${esc(a.desc)}</p></div>`; }).join('');
  const sel = (k, opts, cur) => `<select data-setting="${k}" ${host ? '' : 'disabled'} aria-label="${k}">${opts.map(([v, l]) => `<option value="${v}" ${String(v) === String(cur) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  return `<div class="grid" style="grid-template-columns:minmax(0,1.2fr) minmax(0,1fr)">
    <div><h3>Crew (${seats.length} of ${I ? I.max : 8})</h3>${seats.map(s => `<div class="seat" style="margin-bottom:6px"><div class="av" style="background:${s.color}">${esc(s.name[0] || '?')}</div><div style="flex:1"><div style="font-weight:800">${esc(s.name)}${s.host ? ' (host)' : ''}${s.id === me.id ? ' · you' : ''}</div><div style="font-size:12px;color:var(--mut)">${s.connected ? esc(s.role) : 'reconnecting…'}</div></div>
      ${s.id === me.id ? `<select data-role aria-label="Your role">${ROLES.map(r => `<option ${r === s.role ? 'selected' : ''}>${r}</option>`).join('')}</select>` : host && !s.host ? `<button data-kick="${s.id}">Remove</button>` : ''}</div>`).join('')}
      <div class="row" style="margin:8px 0">${NET.bridge.inviteButtonHtml('Invite friends', 'pri')}<span class="sub" style="margin:0">Roles are just labels: everyone can do everything. Finance approves big buys when the spending cap is on.</span></div>
      ${perksCard()}
      <h3 style="margin-top:12px">Crew chat</h3><div class="card" id="chatBox" style="height:150px;overflow:auto;font-size:13px">${chatLog.slice(-40).map(l => l.sys ? `<div style="color:var(--mut)">${esc(l.text)}</div>` : `<div><b>${esc(l.name)}</b> ${esc(l.text)}</div>`).join('')}</div>
      <form class="row" id="chatForm" style="margin-top:6px"><input id="chatIn" maxlength="300" placeholder="Message the crew" aria-label="Message the crew" style="flex:1;height:38px;border-radius:9px;border:1px solid #33506f;background:#0b1524;color:var(--ink);padding:0 10px"><button class="pri">Send</button></form></div>
    <div><h3>Career settings ${host ? '' : '<span class="tag">host only</span>'}</h3><div class="card">
      <div class="row" style="margin-bottom:6px"><span style="width:110px">Trouble</span>${sel('failMul', [[0.4, 'Relaxed'], [1, 'Normal'], [2.2, 'Hardcore']], st.failMul || 1)}</div>
      <div class="row" style="margin-bottom:6px"><span style="width:110px">Networking</span>${sel('pro', [['false', 'Simple'], ['true', 'Pro']], !!st.pro)}</div>
      <div class="row" style="margin-bottom:6px"><span style="width:110px">Voice</span>${sel('voice', [['all', 'Whole crew'], ['prox', 'Proximity']], S.voice)}</div>
      <div class="row" style="margin-bottom:6px"><span style="width:110px">Spending cap</span>${sel('spendCap', [['false', 'Anyone, any amount'], ['true', 'Over $10K needs Finance']], !!S.spendCap)}</div>
      <div class="row" style="margin-bottom:6px"><span style="width:110px">Who can join</span>${sel('listed', [['true', 'Family (listed)'], ['false', 'Invite only']], !!S.listed)}</div>
      <div class="row"><span style="width:110px">Game speed</span>${sel('speed', [[1, '1x'], [3, '3x'], [10, '10x']], S.speed || 1)}</div>
      ${host ? '<div class="row" style="margin-top:8px"><button data-savenow>Save now</button></div>' : ''}</div>
      <h3 style="margin-top:12px">Trophy wall · ${Object.keys(st.trophies || {}).length} of ${HSx.ACHIEVEMENTS.length}</h3><div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(160px,1fr))">${trophies}</div></div></div>`;
}
function bindExtras(on, Pb) {
  on('[data-bid]', b => { const f = b.dataset.bid, bid = +$('bid' + f).value, s = $('bsite' + f) ? $('bsite' + f).value : curSite; act(() => { const r = HSx.bidRfp(st, f, bid, s); if (r && r.won) toast('Bid sent', 'good'); })(); });
  on('[data-small]', b => { const f = b.dataset.small, s = $('jsite' + f) ? $('jsite' + f).value : curSite; act(() => { const cu = HSx.signSmall(st, f, s); if (cu) toast('Signed ' + cu.name + '. Point a server at it on the customer wall.', 'good'); })(); });
  on('[data-decline]', b => act(() => HSx.declineRfp(st, b.dataset.decline))());
  on('[data-claim]', b => { const [id, on1] = b.dataset.claim.split(':'); act(() => HSx.claimTicket(st, id, on1 === '1' ? me.name : null))(); });
  on('[data-sell]', b => act(() => HSx.sellDevice(st, b.dataset.sell) || toast("Can't sell that while something still uses it", 'warn'))());
  on('[data-refurb]', b => { const q = b.dataset.refurb, rid = $('rf' + q) && $('rf' + q).value; if (!rid) return; act(() => HSx.buyRefurb(st, q, rid) || toast('No room in that rack, or not enough money', 'bad'))(); });
  on('[data-scrub]', b => act(() => HSx.scrubDdos(st, b.dataset.scrub) || toast('Not enough money', 'bad'))());
  on('[data-kick]', b => NET.kick(b.dataset.kick));
  on('[data-savenow]', () => { NET.save(); toast('Career saved', 'good'); });
  Pb.querySelectorAll('[data-role]').forEach(s => s.addEventListener('change', () => NET.role(s.value)));
  Pb.querySelectorAll('[data-setting]').forEach(s => s.addEventListener('change', () => { const k = s.dataset.setting; let v = s.value; if (v === 'true' || v === 'false') v = v === 'true'; else if (k === 'failMul' || k === 'speed') v = +v; NET.settings({ [k]: v }); }));
  const cf = Pb.querySelector('#chatForm'); if (cf) cf.addEventListener('submit', e => { e.preventDefault(); const i = $('chatIn'); if (i.value.trim()) NET.chat(i.value.trim()); i.value = ''; });
  const cb = Pb.querySelector('#chatBox'); if (cb) cb.scrollTop = cb.scrollHeight;
}

// ======================================================================
// v4 look: graphics quality, lighting, LED glow, living details, doors,
// first-person hands + tools, install animations, outside world + weather
// ======================================================================
const GFX = ['low', 'medium', 'high'];
let gfx = localStorage.getItem('hs-gfx') || (touch ? 'medium' : 'high');
const gq = () => GFX.indexOf(gfx);           // 0 low, 1 medium, 2 high
const fx = { blinkers: [], shimmers: [], anims: [], seen: new Set(), ready: false, readyAt: 0, shadowDirty: true, shadowT: 0, devCache: {}, devT: 0 };
const clamp01 = v => Math.max(0, Math.min(1, v));
const lerpC = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), clamp01(t));

// ---------- reflections: a soft studio-style room baked into an environment map ----------
const pmrem = new THREE.PMREMGenerator(renderer);
const envTex = (() => {
  const es = new THREE.Scene();
  es.add(new THREE.Mesh(new THREE.BoxGeometry(30, 8, 24), new THREE.MeshBasicMaterial({ color: '#4a4f57', side: THREE.BackSide })));
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(30, 24), new THREE.MeshBasicMaterial({ color: '#2a2d31' })); fl.rotation.x = -Math.PI / 2; fl.position.y = -3.9; es.add(fl);
  const lm = new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff4e6').multiplyScalar(3) });
  for (let x = -12; x <= 12; x += 6) for (let z = -9; z <= 9; z += 4.5) { const p = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.5), lm); p.rotation.x = Math.PI / 2; p.position.set(x, 3.95, z); es.add(p); }
  const t = pmrem.fromScene(es, 0.035).texture; es.traverse(o => { if (o.geometry) o.geometry.dispose(); }); return t;
})();

// ---------- shadows: one soft key light over the room; the shadow map only re-renders when something moves ----------
renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
sun.position.set(-5, 12, -8); sun.castShadow = true;
Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 14, bottom: -14, near: 1, far: 40 }); sun.shadow.camera.updateProjectionMatrix();
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
floor.receiveShadow = true;
function shadowTag(root) {
  root.traverse(o => { if (!o.isMesh) return; const g = o.geometry; if (!g.boundingBox) g.computeBoundingBox(); const s = g.boundingBox.getSize(new THREE.Vector3());
    o.castShadow = !o.userData.skip && Math.max(s.x, s.y, s.z) > 0.3 && !(o.material && o.material.transparent); o.receiveShadow = false; });
  fx.shadowDirty = true;
}
function applyGfx() {
  const q = gq();
  renderer.setPixelRatio(Math.min(devicePixelRatio, q === 0 ? 1 : touch ? 1.5 : 2)); resize();
  renderer.shadowMap.enabled = q >= 1; sun.shadow.radius = q === 2 ? 4 : 2;
  const ms = q === 2 ? 2048 : 1024; if (sun.shadow.mapSize.x !== ms) { sun.shadow.mapSize.set(ms, ms); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
  scene.environment = q >= 1 ? envTex : null;
  scene.children[0].intensity = q >= 1 ? 0.7 : 1.35;   // hemisphere: less fill when reflections add light
  sun.intensity = q >= 1 ? 2.8 : 0.55; applySiteLook();
  scene.traverse(o => { if (o.material) [].concat(o.material).forEach(m => m.needsUpdate = true); });
  dust.visible = q >= 1; rays.forEach(r => r.visible = q >= 1);
  fx.shimmers.forEach(s => s.visible = q === 2);
  const b = $('bGfx'); if (b) { b.textContent = 'GFX ' + gfx[0].toUpperCase(); b.title = 'Graphics: ' + gfx; }
  const sel = $('gfx-sel'); if (sel) sel.value = gfx;
  fx.shadowDirty = true;
}
function setGfx(v) { gfx = v; localStorage.setItem('hs-gfx', v); applyGfx(); }

// ---------- LED glow ----------
const glowTex = canvasTex(64, 64, (g, w, h) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }).tex;
const glowMats = {};
function glowMat(col) { const k = '#' + col.getHexString(); return glowMats[k] || (glowMats[k] = new THREE.SpriteMaterial({ map: glowTex, color: col, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.85 })); }
// heat shimmer: a faint moving haze above hot racks' exhaust
const shimTex = canvasTex(64, 128, (g, w, h) => { for (let i = 0; i < 160; i++) { g.strokeStyle = `rgba(255,${140 + Math.random() * 80 | 0},90,${Math.random() * 0.25})`; g.lineWidth = 1 + Math.random() * 2; g.beginPath(); const x = Math.random() * w, y = Math.random() * h; g.moveTo(x, y); g.bezierCurveTo(x + 6, y - 10, x - 6, y - 20, x + 2, y - 30); g.stroke(); } }).tex;
shimTex.wrapS = shimTex.wrapT = THREE.RepeatWrapping;
const shimMat = new THREE.MeshBasicMaterial({ map: shimTex, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });

// called by buildRack after every rebuild
function fxRack(r, g) {
  fx.blinkers = fx.blinkers.filter(b => b.root !== r.id); fx.shimmers = fx.shimmers.filter(s => s.userData.rack !== r.id);
  g.traverse(o => {
    if (!o.isMesh || !o.userData.glow) return;
    const s = new THREE.Sprite(glowMat(o.material.color)); s.scale.setScalar(o.userData.glow === 2 ? 0.3 : 0.045); s.position.z = 0.004; s.visible = gq() >= 1; s.userData.glowSprite = true; o.add(s);
    if (o.userData.blink) fx.blinkers.push({ m: o, dev: o.userData.blink, root: r.id, ph: Math.random() * 100 });
  });
  if (HSx.rackHeat(st, r) > 1.2) { const p = plane(0.55, 1.0, shimMat, 0, RACK_H + 0.45, -RACK_D / 2 - 0.15, g); p.userData.skip = true; p.userData.rack = r.id; p.visible = gq() === 2; fx.shimmers.push(p); }
  if (gq() >= 1) shadowTag(g); else fx.shadowDirty = true;
  // install animations: new racks roll in on a pallet jack, new servers slide in on their rails
  const fresh = !fx.seen.has(r.id); fx.seen.add(r.id);
  if (fx.ready && fresh) {
    const to = g.position.clone(), from = to.clone().add(new THREE.Vector3(0, 0, r.face * 2.4));
    const jack = new THREE.Group(); box(0.5, 0.08, 1.1, M.tape, 0, 0.05, 0, jack); box(0.06, 1.0, 0.06, M.frame, 0, 0.5, r.face * 0.62, jack); box(0.4, 0.04, 0.04, M.frame, 0, 1.0, r.face * 0.62, jack); jack.userData.skip = true;
    scene.add(jack); g.position.copy(from); g.position.y = 0.09;
    fx.anims.push({ t: 0, dur: 1.6, step: k => { const e = 1 - Math.pow(1 - k, 3); g.position.lerpVectors(from, to, e); g.position.y = k < 0.85 ? 0.09 : 0.09 * (1 - (k - 0.85) / 0.15); jack.position.set(g.position.x, 0, g.position.z); }, done: () => { g.position.copy(to); scene.remove(jack); } });
  }
  g.children.forEach(c => { const d = c.userData.dev; if (!d) return; const isNew = !fx.seen.has(d); fx.seen.add(d);
    if (fx.ready && isNew && !fresh) { c.position.z = 0.75; fx.anims.push({ t: 0, dur: 0.8, step: k => { c.position.z = 0.75 * Math.pow(1 - k, 3); }, done: () => { c.position.z = 0; } }); } });
}

// ---------- dust motes drifting in the light ----------
const dust = (() => {
  const n = 700, pos = new Float32Array(n * 3); for (let i = 0; i < n; i++) { pos[i * 3] = (Math.random() - 0.5) * 28; pos[i * 3 + 1] = 0.3 + Math.random() * 3.6; pos[i * 3 + 2] = (Math.random() - 0.5) * 22; }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const p = new THREE.Points(geo, new THREE.PointsMaterial({ color: '#fff7e8', size: 0.018, map: glowTex, transparent: true, opacity: 0.55, depthWrite: false, sizeAttenuation: true }));
  scene.add(p); return p;
})();

// ---------- outside world: south wall with the dock opening + high windows ----------
const WALL_Z = ROOM.z, DOCK = { x0: VANPOS.x - 2.2, x1: VANPOS.x + 2.2, y0: 0, y1: 3.3 };
const WINS = [-2.5, 2.5, 7.5, 12].map(x => ({ x0: x - 1.3, x1: x + 1.3, y0: 2.3, y1: 3.6 }));
(function buildSouthWall() {
  const holes = [DOCK, ...WINS], xs = [...new Set([-ROOM.x, ROOM.x, ...holes.flatMap(h => [h.x0, h.x1])])].sort((a, b) => a - b);
  for (let i = 0; i < xs.length - 1; i++) { const x0 = xs[i], x1 = xs[i + 1], cx = (x0 + x1) / 2, hole = holes.find(h => cx > h.x0 && cx < h.x1);
    const spans = hole ? [[0, hole.y0], [hole.y1, ROOM.h]] : [[0, ROOM.h]];
    spans.forEach(([a, b]) => { if (b - a > 0.01) { const m = box(x1 - x0, b - a, 0.3, wallMat, cx, (a + b) / 2, WALL_Z); m.receiveShadow = true; m.castShadow = true; } }); }
  const glass = new THREE.MeshStandardMaterial({ color: '#a8c8e0', metalness: 0.9, roughness: 0.05, transparent: true, opacity: 0.18, depthWrite: false });
  WINS.forEach(w => { const cx = (w.x0 + w.x1) / 2, cy = (w.y0 + w.y1) / 2, ww = w.x1 - w.x0, wh = w.y1 - w.y0;
    plane(ww, wh, glass, cx, cy, WALL_Z - 0.02).rotation.y = Math.PI;
    [[ww, 0.05, 0, wh / 2], [ww, 0.05, 0, -wh / 2], [0.05, wh, -ww / 2, 0], [0.05, wh, ww / 2, 0], [0.04, wh, 0, 0]].forEach(([a, b, dx, dy]) => box(a, b, 0.12, M.frame, cx + dx, cy + dy, WALL_Z - 0.05)); });
  [-ROOM.x, ROOM.x].forEach(x => {});   // side walls unchanged
})();
// light rays from the windows (fake volumetric shafts) and their warm patches on the floor
const rayMat = new THREE.MeshBasicMaterial({ color: '#ffe9c4', transparent: true, opacity: 0.06, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
const patchTex = canvasTex(64, 64, (g, w, h) => { const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.15, 'rgba(255,255,255,1)'); gr.addColorStop(0.85, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }).tex;
const patchMat = new THREE.MeshBasicMaterial({ color: '#ffe2b0', map: patchTex, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false });
const rays = WINS.map(w => { const g = new THREE.Group(); const cx = (w.x0 + w.x1) / 2, ww = w.x1 - w.x0;
  // a sheared box from the window down and into the room
  const geo = new THREE.BoxGeometry(ww, 1.3, 0.02); const pos = geo.attributes.position;
  const shaft = new THREE.Mesh(new THREE.PlaneGeometry(ww, 3.6), rayMat); shaft.position.set(cx, 1.65, WALL_Z - 1.6); shaft.rotation.x = -0.72; shaft.userData.skip = true; g.add(shaft);
  const shaft2 = shaft.clone(); shaft2.position.z -= 0.4; shaft2.position.y -= 0.1; g.add(shaft2);
  const patch = new THREE.Mesh(new THREE.PlaneGeometry(ww, 1.4), patchMat); patch.rotation.x = -Math.PI / 2; patch.position.set(cx, 0.008, WALL_Z - 3.4); g.add(patch); geo.dispose();
  scene.add(g); return g; });

// sky dome with a day/night gradient
const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { top: { value: new THREE.Color('#4f8fd6') }, hor: { value: new THREE.Color('#bcd6ec') }, sunDir: { value: new THREE.Vector3(0, 0.5, 1) }, sunCol: { value: new THREE.Color('#fff2d0') }, flash: { value: 0 } },
  vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: 'uniform vec3 top; uniform vec3 hor; uniform vec3 sunDir; uniform vec3 sunCol; uniform float flash; varying vec3 vP; void main(){ float h = clamp(vP.y,0.0,1.0); vec3 c = mix(hor, top, pow(h,0.6)); float s = max(dot(vP, normalize(sunDir)),0.0); c += sunCol * (pow(s,600.0)*2.0 + pow(s,8.0)*0.25); c += vec3(flash); gl_FragColor = vec4(c,1.0); }' });
const sky = new THREE.Mesh(new THREE.SphereGeometry(74, 24, 16), skyMat); sky.frustumCulled = false; sky.renderOrder = -1; scene.add(sky);   // follows the camera, inside the far plane
// lot, fence, power line, street lights, a couple of parked cars, distant skyline
const outside = new THREE.Group(); scene.add(outside);
const outMats = [];   // unlit materials we tint by daylight
function outMat(col, extra) { const m = new THREE.MeshBasicMaterial(Object.assign({ color: col }, extra || {})); m.userData.base = new THREE.Color(col); outMats.push(m); return m; }
const lotTex = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#56585b'; g.fillRect(0, 0, w, h); noise(g, w, h, 0.1, 12000); g.strokeStyle = '#e8e2c8'; g.lineWidth = 4; for (let x = 20; x < w; x += 52) { g.beginPath(); g.moveTo(x, 300); g.lineTo(x, 400); g.stroke(); } g.fillStyle = '#d7c14a'; for (let x = 0; x < w; x += 60) g.fillRect(x, 200, 30, 6); });
lotTex.tex.wrapS = lotTex.tex.wrapT = THREE.RepeatWrapping; lotTex.tex.repeat.set(4, 2);
const lot = new THREE.Mesh(new THREE.PlaneGeometry(140, 60), outMat('#ffffff', { map: lotTex.tex })); lot.rotation.x = -Math.PI / 2; lot.position.set(0, -0.01, WALL_Z + 30.2); outside.add(lot);
const apron = new THREE.Mesh(new THREE.PlaneGeometry(12, 6), outMat('#8e8f8f')); apron.rotation.x = -Math.PI / 2; apron.position.set(VANPOS.x, 0.0, WALL_Z + 3.2); outside.add(apron);
const fenceM = outMat('#8b939b'); for (let x = -40; x <= 40; x += 3) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.2, 6), fenceM); p.position.set(x, 1.1, WALL_Z + 22); outside.add(p); }
const mesh = new THREE.Mesh(new THREE.PlaneGeometry(80, 2), outMat('#9aa3ab', { transparent: true, opacity: 0.35, side: THREE.DoubleSide })); mesh.position.set(0, 1.1, WALL_Z + 22); outside.add(mesh);
const poleM = outMat('#6b5a45'), wireM = new THREE.LineBasicMaterial({ color: '#1c1f22' });
const poleX = [-42, -24, -6, 12, 30, 48];
poleX.forEach(x => { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 11, 8), poleM); p.position.set(x, 5.5, WALL_Z + 30); outside.add(p); const arm = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.14, 0.14), poleM); arm.position.set(x, 10.4, WALL_Z + 30); outside.add(arm); });
[-1.1, 0, 1.1].forEach(dx => { const pts = []; for (let i = 0; i < poleX.length - 1; i++) for (let k = 0; k <= 12; k++) { const t = k / 12, x = poleX[i] + (poleX[i + 1] - poleX[i]) * t; pts.push(new THREE.Vector3(x + dx, 10.5 - Math.sin(t * Math.PI) * 0.9, WALL_Z + 30)); }
  outside.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), wireM)); });
const lampHeads = [];
[-20, -4, 12, 28].forEach(x => { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 6, 8), outMat('#7d8790')); p.position.set(x, 3, WALL_Z + 12); outside.add(p);
  const h = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.12, 0.3), outMat('#2b3036')); h.position.set(x + 0.3, 6, WALL_Z + 12); outside.add(h);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: '#ffd9a0', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); glow.scale.setScalar(2.2); glow.position.set(x + 0.3, 5.85, WALL_Z + 12); outside.add(glow); lampHeads.push(glow);
  const pool = new THREE.Mesh(new THREE.CircleGeometry(3.2, 24), new THREE.MeshBasicMaterial({ color: '#ffcf8a', map: glowTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); pool.rotation.x = -Math.PI / 2; pool.position.set(x + 0.3, 0.02, WALL_Z + 12); outside.add(pool); lampHeads.push(pool); });
[[-1, '#9b2335'], [4, '#3d5a80'], [9, '#d7d7d2'], [15, '#2f3e46']].forEach(([x, c]) => { const car = new THREE.Group(); const b = outMat(c);
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.7, 4.2), b); body.position.y = 0.6; car.add(body); const cab = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.55, 2.2), outMat('#20262c')); cab.position.set(0, 1.2, -0.2); car.add(cab);
  car.position.set(x, 0, WALL_Z + 16); outside.add(car); });
// skyline: facades swap to lit windows at night
const facadeDay = canvasTex(128, 256, (g, w, h) => { g.fillStyle = '#9aa3ad'; g.fillRect(0, 0, w, h); g.fillStyle = '#5d6b7a'; for (let y = 8; y < h; y += 16) for (let x = 8; x < w; x += 16) g.fillRect(x, y, 9, 10); }).tex;
const facadeNight = canvasTex(128, 256, (g, w, h) => { g.fillStyle = '#14181f'; g.fillRect(0, 0, w, h); for (let y = 8; y < h; y += 16) for (let x = 8; x < w; x += 16) { g.fillStyle = Math.random() < 0.38 ? (Math.random() < 0.7 ? '#ffd58a' : '#bfe0ff') : '#1d232c'; g.fillRect(x, y, 9, 10); } }).tex;
const towerMat = new THREE.MeshBasicMaterial({ map: facadeDay, color: '#ffffff' });
for (let i = 0; i < 26; i++) { const w = 6 + Math.random() * 8, hh = 10 + Math.random() * 34, d = 6 + Math.random() * 6; const t = new THREE.Mesh(new THREE.BoxGeometry(w, hh, d), towerMat); t.position.set(-60 + i * 5 + Math.random() * 3, hh / 2, WALL_Z + 40 + Math.random() * 12); outside.add(t); }
// the rival's building across the street: it grows a stage at a time as the rival's value climbs
const rivalHQ = new THREE.Group(); rivalHQ.position.set(8, 0, WALL_Z + 33); outside.add(rivalHQ); let rivalKey = '';
function drawRival() {
  if (!st || !st.sites) return; const rv = HSx.rivalOf(st), stage = HSx.rivalStage(st), key = stage + '|' + (rv.bought ? st.name : '');
  if (key === rivalKey) return; rivalKey = key;
  while (rivalHQ.children.length) { const o = rivalHQ.children.pop(); o.traverse(q => { q.geometry && q.geometry.dispose(); q.material && q.material.map && q.material.map !== glowTex && q.material.map.dispose(); }); }
  const wallM = outMat(rv.bought ? '#3b5d7a' : '#5b4a6e'), trimM = outMat('#2a2433'), glassOf = (w, h) => { const tx = facadeNight.clone(); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.repeat.set(Math.max(1, Math.round(w / 6)), Math.max(0.25, h / 12)); tx.needsUpdate = true; return new THREE.MeshBasicMaterial({ map: tx, color: '#ffffff' }); };
  const blk = (w, h, d, x, z, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m || wallM); b.position.set(x, h / 2, z); rivalHQ.add(b); return b; };
  const W = 12 + stage * 5, Hh = 5 + stage * 2.2;
  blk(W, Hh, 10, 0, 0); blk(W + 0.4, 0.5, 10.4, 0, 0, trimM).position.y = Hh + 0.25;
  { const g2 = new THREE.Mesh(new THREE.PlaneGeometry(W - 2, Math.max(1.5, Hh - 3.2)), glassOf(W - 2, Math.max(1.5, Hh - 3.2))); g2.position.set(0, 1.4 + (Hh - 3.2) / 2, -5.02); g2.rotation.y = Math.PI; rivalHQ.add(g2); }
  if (stage >= 2) blk(8, Hh * 0.6, 8, -W / 2 - 4, 1);                                   // west wing
  if (stage >= 3) { blk(8, Hh * 0.75, 8, W / 2 + 4, 1); for (let i = 0; i < stage; i++) blk(1.6, 1.2, 1.6, -W / 2 + 2 + i * 2.6, 0, trimM).position.y = Hh + 1.1; }   // east wing, rooftop coolers
  if (stage >= 4) { const t = blk(7, Hh * 0.9, 7, -2, 1.5); t.position.y = Hh + Hh * 0.45; const g3 = new THREE.Mesh(new THREE.PlaneGeometry(6, Hh * 0.8), glassOf(6, Hh * 0.8)); g3.position.set(-2, Hh + Hh * 0.45, -2.02); g3.rotation.y = Math.PI; rivalHQ.add(g3); }
  if (stage >= 5) { const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 9, 8), trimM); mast.position.set(-2, Hh * 1.9 + 4.5, 1.5); rivalHQ.add(mast); const red2 = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: '#ff3344', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); red2.scale.setScalar(2.4); red2.position.set(-2, Hh * 1.9 + 9, 1.5); rivalHQ.add(red2); }
  const txt = rv.bought ? (st.name || 'Hyperscale Co.').toUpperCase().slice(0, 22) : rv.name.toUpperCase();
  const sg = canvasTex(1024, 160, (g, w, h) => { g.fillStyle = '#0c0812'; g.fillRect(0, 0, w, h); g.fillStyle = rv.bought ? '#2ee6ff' : '#ff3fb4'; g.font = '700 104px "Chakra Petch", Inter'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, w / 2, h / 2 + 6, w - 60); });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(W - 1, 14), Math.min(W - 1, 14) * 0.156), new THREE.MeshBasicMaterial({ map: sg.tex })); sign.position.set(0, Hh + 1.7, -5.1); sign.rotation.y = Math.PI; rivalHQ.add(sign);
  blk(Math.min(W - 1, 14) + 0.4, 0.2, 0.3, 0, -5.1, trimM).position.y = Hh + 0.55;
}
// weather particles (only seen outside)
const wxN = 2200, wxPos = new Float32Array(wxN * 3);
for (let i = 0; i < wxN; i++) { wxPos[i * 3] = (Math.random() - 0.5) * 60; wxPos[i * 3 + 1] = Math.random() * 22; wxPos[i * 3 + 2] = WALL_Z + 0.6 + Math.random() * 30; }
const wxGeo = new THREE.BufferGeometry(); wxGeo.setAttribute('position', new THREE.BufferAttribute(wxPos, 3));
const wx = new THREE.Points(wxGeo, new THREE.PointsMaterial({ color: '#ffffff', size: 0.08, map: glowTex, transparent: true, opacity: 0.9, depthWrite: false })); wx.visible = false; scene.add(wx);
let flash = 0, flashT = 3;
function weather() {
  if (!st) return { name: 'Clear', icon: '☀', rain: 0, snow: 0, cloud: 0, storm: false };
  return HSx.weather(st, curSite);
}
function updateOutside(dt) {
  sky.position.set(camera.position.x, 0, camera.position.z);
  const hr = st ? HSx.hourOf(st) : 15, W = weather();
  const day = clamp01(Math.sin((hr - 6) / 12 * Math.PI) * 1.6), dusk = clamp01(1 - Math.abs(hr - 6.5) / 1.2) + clamp01(1 - Math.abs(hr - 18.5) / 1.2);
  const lightLvl = Math.max(0.08, day * (1 - W.cloud * 0.55));
  skyMat.uniforms.top.value.copy(lerpC('#04070f', '#3f7fd0', day)).lerp(new THREE.Color('#6e7680'), W.cloud * day * 0.8);
  skyMat.uniforms.hor.value.copy(lerpC('#0e1522', '#c4dbef', day)).lerp(new THREE.Color('#ff9a5a'), dusk * 0.55 * (1 - W.cloud)).lerp(new THREE.Color('#8d949b'), W.cloud * day * 0.7);
  const ang = (hr - 6) / 12 * Math.PI; skyMat.uniforms.sunDir.value.set(-Math.cos(ang), Math.sin(ang), 0.9); skyMat.uniforms.sunCol.value.set(day > 0.02 && W.cloud < 0.8 ? '#fff0cc' : '#000000');
  outMats.forEach(m => m.color.copy(m.userData.base).multiplyScalar(0.18 + 0.82 * lightLvl));
  const night = day < 0.25; if ((towerMat.map === facadeNight) !== night) { towerMat.map = night ? facadeNight : facadeDay; towerMat.needsUpdate = true; } towerMat.color.setScalar(night ? 1 : 0.35 + 0.65 * lightLvl);
  lampHeads.forEach(l => { l.visible = day < 0.35; });
  rayMat.opacity = 0.075 * day * (1 - W.cloud); patchMat.opacity = 0.28 * day * (1 - W.cloud);
  if (view === 0) { scene.fog.color.copy(skyMat.uniforms.hor.value); scene.fog.near = 30; scene.fog.far = W.rain || W.snow ? 70 : 120; }
  // particles
  wx.visible = !!(W.rain || W.snow); if (wx.visible) { const spd = W.snow ? 1.3 : 16, a = wxGeo.attributes.position.array, sway = W.snow ? 0.4 : 0.1;
    wx.material.size = W.snow ? 0.2 : 0.07; wx.material.opacity = W.snow ? 0.95 : 0.55; wx.material.color.set(W.snow ? '#ffffff' : '#bfd3e6');
    for (let i = 0; i < wxN; i++) { a[i * 3 + 1] -= spd * dt; a[i * 3] += Math.sin((a[i * 3 + 1] + i) * 0.7) * sway * dt; if (a[i * 3 + 1] < 0) a[i * 3 + 1] += 22; }
    wxGeo.attributes.position.needsUpdate = true; }
  // lightning in storms
  if (W.storm && !reduce.matches) { flashT -= dt; if (flashT <= 0) { flash = 1.4; flashT = 4 + Math.random() * 7; } }
  flash = Math.max(0, flash - dt * 4); skyMat.uniforms.flash.value = flash > 0.7 || (flash > 0.2 && flash < 0.4) ? flash * 0.6 : 0;
  lot.material.color.multiplyScalar(1 + skyMat.uniforms.flash.value * 1.5);
}

// ---------- first-person hands and tools (drawn last so they never clip into racks) ----------
const handScene = new THREE.Scene(); handScene.add(new THREE.HemisphereLight('#f4f6ff', '#3a3f48', 1.6)); const handKey = new THREE.DirectionalLight('#ffffff', 1.2); handKey.position.set(1, 2, 1); handScene.add(handKey);
handScene.environment = envTex;
const rig = new THREE.Group(); handScene.add(rig);
const skin = new THREE.MeshStandardMaterial({ color: '#c8977a', roughness: 0.75 }), sleeve = new THREE.MeshStandardMaterial({ color: '#1f2e44', roughness: 0.9 }), cuff = new THREE.MeshStandardMaterial({ color: '#2ee6ff', roughness: 0.5, emissive: '#0a3a44' });
function makeHand(side) {
  const g = new THREE.Group();
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.05, 0.34, 12), sleeve); arm.rotation.x = Math.PI / 2; arm.position.z = 0.17; g.add(arm);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.02, 12), cuff); band.rotation.x = Math.PI / 2; band.position.z = 0.0; g.add(band);
  const palm = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.03, 0.085), skin); palm.position.set(0, 0, -0.05); g.add(palm);
  for (let f = 0; f < 4; f++) { const fg = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.045, 3, 6), skin); fg.rotation.x = Math.PI / 2 - 0.35; fg.position.set(-0.027 + f * 0.018, -0.01, -0.11); g.add(fg); }
  const th = new THREE.Mesh(new THREE.CapsuleGeometry(0.01, 0.035, 3, 6), skin); th.rotation.set(Math.PI / 2, 0, side * 0.9); th.position.set(side * 0.045, 0.0, -0.06); g.add(th);
  return g;
}
const handR = makeHand(-1), handL = makeHand(1); rig.add(handR, handL);
// tools
const spool = new THREE.Group(); { const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.07, 14), new THREE.MeshStandardMaterial({ color: '#30353b', metalness: 0.4 })); hub.rotation.z = Math.PI / 2; spool.add(hub);
  [-0.036, 0.036].forEach(x => { const f = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.006, 24), new THREE.MeshStandardMaterial({ color: '#d33b2c', roughness: 0.5 })); f.rotation.z = Math.PI / 2; f.position.x = x; spool.add(f); });
  const wind = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.066, 24), new THREE.MeshStandardMaterial({ color: '#4a9ff5', roughness: 0.6 })); wind.rotation.z = Math.PI / 2; spool.add(wind); spool.userData.wind = wind; }
const driver = new THREE.Group(); { const h = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.02, 0.11, 10), new THREE.MeshStandardMaterial({ color: '#f2c230', roughness: 0.5 })); h.rotation.x = Math.PI / 2; driver.add(h);
  const s = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.12, 8), new THREE.MeshStandardMaterial({ color: '#c9ced4', metalness: 1, roughness: 0.25 })); s.rotation.x = Math.PI / 2; s.position.z = -0.11; driver.add(s); }
const tab = new THREE.Group(); { const b = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.01), new THREE.MeshStandardMaterial({ color: '#15181c', metalness: 0.6, roughness: 0.3 })); tab.add(b);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.14), new THREE.MeshBasicMaterial({ color: '#0e2a3a' })); scr.position.z = 0.006; tab.add(scr); }
const carried = new THREE.Group(); { const c = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.09, 0.5), M.chassis); carried.add(c); const f = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.09), faceMat('web1')); f.position.z = -0.251; f.rotation.y = Math.PI; carried.add(f); }
spool.scale.setScalar(0.6); rig.add(spool, driver, tab, carried);
let bobT = 0; const lastPos = new THREE.Vector3();
function needsFix(h) {
  if (!h || !st) return false;
  if (h.kind === 'server' || h.kind === 'rack' || h.kind === 'sw' || h.kind === 'srvback') { const r = HSx.rack(st, h.rack || h.id); return !!(r && (r.bays.some(d => d && (d.broken || d.hung)) || HSx.rackSw(r).some(x => x.broken))); }
  if (['ups', 'gen', 'cool', 'solar', 'battery', 'heat'].includes(h.kind)) { const x = HSx.infra(st, h.id); return !!(x && (x.broken || x.tripped || (x.filter != null && x.filter < 0.3))); }
  if (h.kind === 'core' || h.kind === 'coreface') { const c = st.cores.find(c => c.id === h.id); return !!(c && c.broken); }
  return false;
}
function updateHands(dt, t) {
  rig.visible = playing && gq() >= 0 && !miniOpen;
  if (!rig.visible) return;
  rig.position.copy(camera.position); rig.quaternion.copy(camera.quaternion);
  const moving = P.pos.distanceTo(lastPos) > 0.002; lastPos.copy(P.pos); bobT += moving ? dt * 9 : dt * 1.5;
  const bob = moving ? 0.012 : 0.003, bx = Math.sin(bobT) * bob, by = Math.abs(Math.cos(bobT)) * bob;
  const mode = uiOpen && panelKind === 'tablet' ? 'tablet' : cableMode ? 'cable' : needsFix(lookHit) ? 'fix' : (st && st.kits.some(k => k.site === curSite && st.t >= k.readyAt) && lookHit && lookHit.kind === 'slot') ? 'carry' : 'idle';
  handMode = mode;
  const R = { idle: [0.2, -0.27, -0.36, 0.1, 0.15], cable: [0.17, -0.2, -0.38, 0.2, 0.25], fix: [0.16, -0.19, -0.37, 0.3, 0.1], tablet: [0.12, -0.2, -0.33, 0.5, -0.1], carry: [0.2, -0.22, -0.42, 0.3, 0] }[mode];
  const L = { idle: [-0.22, -0.3, -0.38, 0.1, -0.15], cable: [-0.2, -0.28, -0.4, 0.15, -0.2], fix: [-0.22, -0.3, -0.38, 0.1, -0.15], tablet: [-0.12, -0.2, -0.33, 0.5, 0.1], carry: [-0.2, -0.22, -0.42, 0.3, 0] }[mode];
  const k = 1 - Math.pow(0.0005, dt);
  handR.position.lerp(new THREE.Vector3(R[0] + bx, R[1] - by, R[2]), k); handR.rotation.x += (R[3] - handR.rotation.x) * k; handR.rotation.y += (R[4] - handR.rotation.y) * k;
  handL.position.lerp(new THREE.Vector3(L[0] + bx, L[1] - by, L[2]), k); handL.rotation.x += (L[3] - handL.rotation.x) * k; handL.rotation.y += (L[4] - handL.rotation.y) * k;
  spool.visible = mode === 'cable'; driver.visible = mode === 'fix'; tab.visible = mode === 'tablet'; carried.visible = mode === 'carry';
  if (spool.visible) { spool.position.copy(handR.position).add(new THREE.Vector3(-0.01, 0.04, -0.08)); spool.rotation.x += dt * 2; spool.userData.wind.material.color.set(cableMode.type === 'power' ? '#8d1b1b' : cableMode.type === 'cool' ? '#2f7dd8' : cableCol(cableMode.ctype || 'cat6')); }
  if (driver.visible) { driver.position.copy(handR.position).add(new THREE.Vector3(0, 0.03, -0.1)); driver.rotation.set(0.25, 0, Math.sin(t / 120) * 0.6); }
  if (tab.visible) { tab.position.set((handR.position.x + handL.position.x) / 2, -0.17, -0.36); tab.rotation.set(-0.35, 0, 0); }
  if (carried.visible) { carried.position.set(0, -0.2 - by, -0.5); carried.rotation.set(0.15, 0, 0); }
}

// ---------- living details, doors, animations: once per frame ----------
const doorTmp = new THREE.Vector3();
function fxTick(dt, t) {
  if (!st) return;
  if (!fx.ready && playing && t > fx.readyAt) fx.ready = true;
  // activity LEDs blink faster with load
  fx.devT -= dt; if (fx.devT <= 0) { fx.devT = 0.5; fx.devCache = {}; st.racks.forEach(r => r.bays.forEach(d => { if (d) fx.devCache[d.id] = d.util || 0; })); }
  if (!reduce.matches) fx.blinkers.forEach(b => { const u = fx.devCache[b.dev] || 0; const rate = 2 + u * 16; b.m.visible = Math.sin(t / 1000 * rate + b.ph) + Math.sin(t / 1000 * rate * 2.3 + b.ph * 3) > 1.4 - u * 1.6; });
  fx.shimmers.forEach(s => { s.material.map.offset.y -= dt * 0.35; s.material.map.offset.x = Math.sin(t / 900) * 0.05; });
  // fans spin with load (CRACs, in-row, generators)
  V4.tickRotors(dt); V4.tickPull(dt);
  // shadow casting for other gear, tagged once
  if (gq() >= 1) [...Object.values(world.infra).map(w => w.g), ...Object.values(world.cores), ...world.fws].forEach(g => { if (g && !g.userData.shadowed) { g.userData.shadowed = true; shadowTag(g); } });
  // dust drifts
  if (dust.visible) { dust.rotation.y = Math.sin(t / 40000) * 0.05; dust.position.y = Math.sin(t / 7000) * 0.15; }
  // rack doors swing open as you walk up
  // only the one rack you are standing at (or have open) swings its door, so neighbours stay closed
  let nearId = null, best = 1.6;
  Object.entries(world.racks).forEach(([id, w]) => { if (!w.hinge) return; const r = HSx.rack(st, id); if (!r) return; w.g.getWorldPosition(doorTmp);
    const fx_ = doorTmp.x, fz = doorTmp.z + r.face * (RACK_D / 2 + 0.5), d = Math.hypot(P.pos.x - fx_, P.pos.z - fz); if (d < best && (P.pos.z - doorTmp.z) * r.face > 0.3) { best = d; nearId = id; } });
  if (lookHit && (lookHit.rack || (lookHit.kind === 'rack' && lookHit.id))) { const lid = lookHit.rack || lookHit.id; const w = world.racks[lid]; if (w) { w.g.getWorldPosition(doorTmp); if (P.pos.distanceTo(doorTmp) < 2.6) nearId = lid; } }
  Object.entries(world.racks).forEach(([id, w]) => { if (!w.hinge) return;
    const open = (playing && id === nearId) || (uiOpen && panelKind === 'rack' && panelArg === id) || view !== 0;
    const target = open ? -1.95 : 0; w.hinge.rotation.y += (target - w.hinge.rotation.y) * (1 - Math.pow(0.002, dt)); });
  // install animations
  for (let i = fx.anims.length - 1; i >= 0; i--) { const a = fx.anims[i]; a.t += dt; const k = Math.min(1, a.t / a.dur); a.step(k); if (k >= 1) { a.done && a.done(); fx.anims.splice(i, 1); } fx.shadowDirty = true; }
  // a wrapped pallet waits at the dock while a rack kit is there
  const kitHere = st.kits.filter(k => k.site === curSite);
  pallet.visible = kitHere.length > 0; if (pallet.visible) { const rdy = kitHere.some(k => st.t >= k.readyAt); palletLab.visible = true; palletLab.material.map = rdy ? palletReady.tex : palletWait.tex; }
  updateOutside(dt);
  updateHands(dt, t);
  // shadows refresh: when dirty, else slowly
  fx.shadowT += dt; if (renderer.shadowMap.enabled && (fx.shadowDirty || fx.shadowT > 2)) { renderer.shadowMap.needsUpdate = true; fx.shadowDirty = false; fx.shadowT = 0; }
}
// pallet with a stretch-wrapped rack kit
const pallet = new THREE.Group(); { box(0.9, 0.14, 1.2, new THREE.MeshStandardMaterial({ color: '#a7865a', roughness: 0.9 }), 0, 0.07, 0, pallet); box(0.66, 2.0, 1.1, new THREE.MeshStandardMaterial({ color: '#d9e4ea', roughness: 0.3, metalness: 0.1, transparent: true, opacity: 0.85 }), 0, 1.15, 0, pallet); box(0.6, 1.95, 1.04, M.frame, 0, 1.15, 0, pallet); }
const palletWait = canvasTex(256, 64, (g) => { g.fillStyle = '#16191ee6'; g.fillRect(0, 0, 256, 64); g.fillStyle = '#ffd36a'; g.font = '700 26px Inter, sans-serif'; g.textAlign = 'center'; g.fillText('Rack kit arriving', 128, 42); });
const palletReady = canvasTex(256, 64, (g) => { g.fillStyle = '#16191ee6'; g.fillRect(0, 0, 256, 64); g.fillStyle = '#7dffbe'; g.font = '700 24px Inter, sans-serif'; g.textAlign = 'center'; g.fillText('Kit ready: E on a slot', 128, 42); });
const palletLab = new THREE.Sprite(new THREE.SpriteMaterial({ map: palletWait.tex, depthWrite: false, transparent: true })); palletLab.scale.set(1.2, 0.3, 1); palletLab.position.set(0, 2.55, 0); pallet.add(palletLab);
pallet.position.set(VANPOS.x + 3.3, 0, VANPOS.z + 0.6); pallet.visible = false; scene.add(pallet);

// render the world, then the hands on top
renderer.autoClear = false;
function fxRender() { renderer.clear(); renderer.render(scene, camera); if (rig.visible) { renderer.clearDepth(); renderer.render(handScene, camera); } }
function fxReset(t) { fx.ready = false; fx.readyAt = (t || performance.now()) + 1200; fx.anims.length = 0; fx.blinkers.length = 0; fx.shimmers.length = 0; fx.shadowDirty = true; }
try { V4.WR.setBalls(localStorage.getItem('hs.balls') !== '0'); } catch (e) { /* private mode */ }
if ($('bSnd')) { const setS = () => { $('bSnd').textContent = SFX.on ? 'SND' : 'MUTE'; $('bSnd').className = 'pill' + (SFX.on ? '' : ' off'); }; setS(); $('bSnd').onclick = () => { SFX.toggle(); setS(); SFX.play('ui'); }; }
document.addEventListener('pointerdown', e => { SFX.unlock(); if (e.target.closest && e.target.closest('button,[role=tab],select')) SFX.play('ui'); }, true);
document.addEventListener('keydown', () => SFX.unlock(), true);
$('bGfx').onclick = () => { setGfx(GFX[(gq() + 1) % 3]); toast('Graphics: ' + gfx, 'good'); };
$('gfx-sel').onchange = e => setGfx(e.target.value);
applyGfx();

// ---------- setup presets ----------
// a fully wired rack: ToR, A/B PDUs, cooling, uplinks to Core A (+B), every server patched
// presets (lobby backdrop, demo fill): a finished site with both power sides, busways, three switches per rack and management
function wireRack(r, upsA, upsB, cool, both, ctype, torM) {
  const S = st.sites[r.site]; ['A', 'B'].forEach(k => Object.assign(S.pw[k], { tx: 3, bk: { util: 5, gen: 5 }, run: { tx: true, gen: true }, ats: true })); S.gear.mgmtcore = true; S.tank = 1;
  [upsA, upsB].forEach((u, i) => { if (!u) return; if (u.wired === false) { u.side = i ? 'B' : 'A'; u.wired = true; } const k = r.zone + ':' + (i ? 'B' : 'A'); if (!st.bus[k]) st.bus[k] = { ups: u.id }; });
  r.feeds = [upsA.id, upsB ? upsB.id : null]; cool.pipe = true; HSx.cable(st, r.id, 'cool', cool.id);
  if (!st.infra.some(x => x.site === r.site && x.kind === 'heat')) { HSx.buyInfra(st, 'ch1', 0, r.site); HSx.buyInfra(st, st.level >= 7 ? 'ct1' : 'ch1', 1, r.site); if (st.level >= 7) { HSx.buyInfra(st, 'ct1', 2, r.site); HSx.CATALOG.ct1.kw = Math.max(HSx.CATALOG.ct1.kw, 600); } }
  HSx.installSwitch(st, r.id, torM || 'tor1', 'A'); HSx.cable(st, r.id, 'net', r.site + ':coreA', ctype || 'cat6', null, null, 'A');
  if (both) { HSx.installSwitch(st, r.id, torM || 'tor1', 'B'); HSx.cable(st, r.id, 'net', r.site + ':coreB', ctype || 'cat6', null, null, 'B'); }
  const m = HSx.installSwitch(st, r.id, 'mgmt1'); if (m) m.wired = true;
}
function fill(r, list) { list.forEach(m => { const d = m && HSx.installServer(st, r.id, m); if (d) d.setup = true; }); HSx.patchAll(st, r.id); HSx.autoAssignRack(st, r.id); }
function resetWorld() {
  fxReset();
  Object.values(world.racks).forEach(w => drop(w.g)); Object.values(world.infra).forEach(w => drop(w.g));
  Object.values(world.slots).forEach(drop); world.fws.forEach(drop); world.aisles.forEach(drop);
  world.cables.forEach(c => { scene.remove(c.mesh); c.balls.forEach(b => scene.remove(b)); });
  Object.values(world.cores).forEach(drop);
  Object.assign(world, { racks: {}, infra: {}, cores: {}, slots: {}, cables: [], fws: [], aisles: [], cableSig: '', zoneSig: '', fwSig: '', aisleSig: '', ispSig: '' });
}

// ---------- the real game: careers on the server ----------
// The server runs the clock and every action. Snapshots (about once a second, and right after any
// action) replace our copy of the career; our own actions apply here at once so clicks feel instant.
let careerOn = false, lastSnapAt = 0;
function enterCareer() {
  resetWorld(); curSite = curSite && st.sites[curSite] && st.sites[curSite].open ? curSite : 'garage';
  P.pos.set(0, 1.7, 7.5); P.yaw = 0; P.pitch = -0.1;
  applySiteLook(); syncScene(); drawWall(); drawVoice();
  ['top', 'voice', 'feed', 'cross', 'hint'].forEach(id => $(id).style.display = ''); $('top').style.display = 'flex';
  if (touch) $('touch').style.display = 'block';
  $('lobby').classList.remove('show'); playing = true; careerOn = true;
  if (!st.racks.length) {
    setTimeout(() => toast('Start here: look at a glowing floor slot and press E to place your first rack. The arrow shows which way its front should face.', 'warn'), 600);
    setTimeout(() => toast('Then open it: add a ToR switch and servers, patch each server into a switch port, and run power to the UPS, cooling, and an uplink to a core port.', 'warn'), 4600);
    setTimeout(() => toast('Customers come from the RFP board on your tablet (T): bid against NimbusCore to win them.', 'warn'), 8600);
  }
}
function onSnap(s) {
  const first = !careerOn;
  st = s.st; lastSnapAt = performance.now();
  if (first) enterCareer();
  (s.events || []).forEach(e => {
    if (e.type === 'log' && e.kind && e.kind !== 'info') { toast(e.msg, e.kind); if (e.kind === 'bad') SFX.play('error', 2); if (/reached level|Level \d+ reached|renewed|went viral/.test(e.msg)) SFX.play('level', 1); }
    else if (e.type === 'task' && (!e.to || e.to === me.name)) SFX.play('task', 0.5);
    else if (e.type === 'grow') SFX.play('cash', 1);
    else if (e.type === 'goal' || (e.type === 'drillEnd' && e.ok) || (e.type === 'perk' && e.to === me.name)) SFX.play('level', 1);
    else if (e.type === 'drill') SFX.play('klaxon', 2);
    else if (e.type === 'welcome') toast(e.msg, 'warn');
    else if (e.type === 'page') { toast('📟 ' + e.msg, 'bad'); SFX.play('page', 1); }
    else if (e.type === 'rfp') toast('New RFP on the board: ' + e.msg.replace(/^New RFP: /, ''), 'good');
    if (e.type === 'blackout' && e.site === curSite) { blackout(true); SFX.play('klaxon', 3); }
    if (e.type === 'grid' && e.site === curSite) blackout(false);
  });
  drawApprovals(); hud();
}
function beep() { try { const a = beep.ctx || (beep.ctx = new AudioContext()); const o = a.createOscillator(), g = a.createGain(); o.frequency.value = 880; g.gain.value = 0.04; o.connect(g); g.connect(a.destination); o.start(); o.stop(a.currentTime + 0.12); } catch (e) { /* no audio */ } }
// Finance approvals: the Finance player (or the host) sees a card for each big buy waiting on them
function drawApprovals() {
  const I = NET.info(), el = $('approve'); if (!I || !el) return;
  const mine = I.pending.filter(() => me.role === 'Finance' || NET.isHost());
  const key = mine.map(p => p.id).join(); if (key === drawApprovals.key) return; drawApprovals.key = key;   // never redraw under the pointer
  el.style.display = mine.length ? 'flex' : 'none';
  el.innerHTML = mine.map(p => `<div class="ev warn" style="pointer-events:auto"><b>${esc(p.by)}</b> wants to buy ${esc(p.what)} for <b>${money(p.price)}</b><div class="row" style="margin-top:6px"><button class="pri" data-appr="${p.id}:1" style="min-height:32px">Approve</button><button data-appr="${p.id}:0" style="min-height:32px">Turn down</button></div></div>`).join('');
  el.querySelectorAll('[data-appr]').forEach(b => b.onclick = () => { const [id, ok] = b.dataset.appr.split(':'); NET.approve(id, ok === '1'); b.closest('.ev').remove(); });
}
NET.on('snap', onSnap);
NET.on('chat', l => { chatLog.push(l); if (chatLog.length > 200) chatLog.shift(); if (!l.sys && l.id !== me.id) toast(`${l.name}: ${l.text}`); else if (l.sys && careerOn) toast(l.text); if (uiOpen && panelKind === 'tablet' && tabletTab === 'crew' && !panelBusy()) refreshPanel(); });
NET.on('error', m => toast(m, 'bad'));
NET.on('left', () => { if (!careerOn) return; careerOn = false; playing = false; if (locked) document.exitPointerLock(); closePanel(); crewDrop(); showLobby(); toast('You left the career. It keeps running for anyone still there.'); });
NET.on('ping', p => { if (p.site !== curSite) return; const s = label('PING · ' + p.name, p.color, 300, 64, 24); s.position.set(p.x, p.y + 0.4, p.z); s.scale.set(0.75, 0.16, 1); scene.add(s); pings.push({ s, until: performance.now() + 6000 }); toast(p.name + ' pinged something', 'warn'); });
NET.voice.onChange(() => { drawVoice(); });

// ---------- other players: a simple figure with a name tag, smoothed between updates ----------
const crew = new Map();
const bodyGeo = new THREE.CapsuleGeometry(0.22, 0.95, 4, 12), headGeo = new THREE.SphereGeometry(0.16, 16, 12), visorGeo = new THREE.BoxGeometry(0.22, 0.07, 0.06);
function crewMesh(c) {
  const g = new THREE.Group(), mat = new THREE.MeshStandardMaterial({ color: c.color, roughness: 0.6, metalness: 0.1 });
  const body = new THREE.Mesh(bodyGeo, new THREE.MeshStandardMaterial({ color: '#2b3442', roughness: 0.8 })); body.position.y = 0.8; g.add(body);
  const vest = new THREE.Mesh(new THREE.CapsuleGeometry(0.235, 0.45, 4, 12), mat); vest.position.y = 1.05; g.add(vest);
  const head = new THREE.Mesh(headGeo, new THREE.MeshStandardMaterial({ color: '#d9b99b', roughness: 0.7 })); head.position.y = 1.58; g.add(head);
  const visor = new THREE.Mesh(visorGeo, new THREE.MeshBasicMaterial({ color: '#0b1220' })); visor.position.set(0, 1.6, -0.14); g.add(visor);
  const tag = label(c.name, c.color, 300, 64, 28); tag.position.y = 2.05; tag.scale.set(0.75, 0.16, 1); g.add(tag);
  const talk = label('🔊', '#2fe08a', 64, 64, 34); talk.position.set(0.48, 2.05, 0); talk.scale.set(0.16, 0.16, 1); talk.visible = false; g.add(talk);
  scene.add(g); return { g, tag, talk, name: c.name, color: c.color, target: new THREE.Vector3(c.x, 0, c.z), yaw: c.yaw };
}
NET.on('crew', list => {
  const seen = new Set();
  list.forEach(c => { if (c.id === me.id) return; seen.add(c.id);
    let m = crew.get(c.id); if (m && (m.name !== c.name || m.color !== c.color)) { scene.remove(m.g); m = null; }
    if (!m) { m = crewMesh(c); crew.set(c.id, m); m.g.position.set(c.x, 0, c.z); }
    m.target.set(c.x, 0, c.z); m.yaw = c.yaw; m.site = c.site; m.g.visible = careerOn && c.site === curSite; m.talk.visible = NET.voice.isTalking(c.id, false); });
  crew.forEach((m, id) => { if (!seen.has(id)) { scene.remove(m.g); crew.delete(id); } });
  proximity();
});
function crewDrop() { crew.forEach(m => scene.remove(m.g)); crew.clear(); }
function crewTick(dt) {
  crew.forEach(m => { m.g.position.lerp(m.target, Math.min(1, dt * 10)); let d = m.yaw - m.g.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); m.g.rotation.y += d * Math.min(1, dt * 10); });
}
// proximity voice: full volume within 3 m, silent past 18 m or at another site
function proximity() {
  const I = NET.info(); if (!I) return;
  if (I.settings.voice !== 'prox') { NET.voice.setGains(new Map()); return; }
  const g = new Map(); crew.forEach((m, id) => { const d = m.site === curSite ? m.g.position.distanceTo(new THREE.Vector3(P.pos.x, 0, P.pos.z)) : 99; g.set(id, Math.max(0, Math.min(1, 1 - (d - 3) / 15))); });
  NET.voice.setGains(g);
}
let posT = 0;
function sendPos(dt) {
  posT += dt; if (posT < 0.1 || !careerOn) return; posT = 0;
  NET.pos({ x: +P.pos.x.toFixed(2), y: +P.pos.y.toFixed(2), z: +P.pos.z.toFixed(2), yaw: +P.yaw.toFixed(3), pitch: +P.pitch.toFixed(3), site: curSite, tool: handMode, talk: NET.voice.micOn });
}

// ---------- the career picker (lobby) ----------
function showLobby() {
  ['top', 'voice', 'feed', 'cross', 'hint', 'touch', 'approve'].forEach(id => $(id) && ($(id).style.display = 'none'));
  $('lobby').classList.add('show'); drawRunning.last = null; void drawCareers(); drawRunning();
}
const ago = t => { const m = Math.round((Date.now() - t) / 60000); return m < 2 ? 'just now' : m < 60 ? m + ' min ago' : m < 48 * 60 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' days ago'; };
const troubleName = f => f <= 0.5 ? 'Relaxed' : f >= 2 ? 'Hardcore' : 'Normal';
async function drawCareers() {
  const box = $('myCareers'); box.innerHTML = '<p class="sub">Loading your careers…</p>';
  try {
    const { careers, max } = await NET.listCareers();
    box.innerHTML = careers.length ? careers.map(c => `<div class="seat" style="margin-bottom:8px"><div class="av" style="background:#2ee6ff">${c.level}</div><div style="flex:1"><div style="font-weight:800">${esc(c.name)}</div>
      <div style="font-size:12px;color:var(--mut)">Day ${c.day} · level ${c.level} · ${money(c.companyValue)} · ${c.racks} rack${c.racks === 1 ? "" : "s"} · ${c.customers} customer${c.customers === 1 ? "" : "s"} · ${troubleName(c.failMul)} · saved ${ago(c.savedAt)}${c.crew.length > 1 ? ' · crew: ' + esc(c.crew.slice(-5).join(', ')) : ''}</div></div>
      ${c.roomId ? `<button class="pri" data-joinroom="${c.roomId}">Rejoin</button>` : `<button class="pri" data-open="${c.id}">Continue</button><button data-del="${c.id}" aria-label="Delete ${esc(c.name)}">Delete</button>`}</div>`).join('')
      : '<p class="sub">No careers yet. Start one: you get an empty garage, $25,000 and a starter UPS, generator and air handler.</p>';
    $('newCareer').disabled = careers.length >= max;
    box.querySelectorAll('[data-open]').forEach(b => b.onclick = () => go(() => NET.open(b.dataset.open)));
    box.querySelectorAll('[data-joinroom]').forEach(b => b.onclick = () => go(() => NET.join(b.dataset.joinroom)));
    box.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => { if (b.dataset.sure) { await NET.deleteCareer(b.dataset.del).catch(e => lobbyMsg(e.message)); void drawCareers(); } else { b.dataset.sure = 1; b.textContent = 'Really delete?'; b.className = 'bad'; } });
  } catch (e) { box.innerHTML = `<p class="sub">Could not load your careers: ${esc(e.message)}</p>`; }
}
function drawRunning() {
  const box = $('runCareers'); const list = NET.running().filter(r => r.hostId !== me.id);
  const html = list.length ? list.map(r => `<div class="seat" style="margin-bottom:8px"><div class="av" style="background:#ff3fb4">${r.crew.length}</div><div style="flex:1"><div style="font-weight:800">${esc(r.name)}</div><div style="font-size:12px;color:var(--mut)">Host ${esc(r.host)} · day ${r.day} · level ${r.level} · crew: ${esc(r.crew.join(', '))}</div></div>
    <button class="pri" data-join="${r.roomId}" ${r.crew.length >= r.max ? 'disabled' : ''}>${r.crew.length >= r.max ? 'Full' : 'Join'}</button></div>`).join('') : '<p class="sub">Nobody else is running a career right now. When a family member opens one, it shows here. Friends can also invite you from the launcher.</p>';
  if (html === drawRunning.last) return; drawRunning.last = html; box.innerHTML = html;   // only redraw when something changed, never under the pointer
  box.querySelectorAll('[data-join]').forEach(b => b.onclick = () => go(() => NET.join(b.dataset.join)));
}
NET.on('rooms', () => { if ($('lobby').classList.contains('show')) drawRunning(); });
const lobbyMsg = m => { $('lobbyMsg').textContent = m || ''; };
async function go(fn) { lobbyMsg('Connecting…'); document.querySelectorAll('#lobby button').forEach(b => b.disabled = true);
  try { await fn(); lobbyMsg(''); } catch (e) { lobbyMsg(e.message || String(e)); }
  document.querySelectorAll('#lobby button').forEach(b => b.disabled = false); }
$('newCareer').onclick = () => go(() => NET.create({ name: $('careerName').value.trim(), failMul: +$('diff-sel').value, failover: $('fo-sel').value, pro: $('net-sel').value === 'pro',
  settings: { voice: $('voice-sel').value, spendCap: $('spend-sel').value === 'cap', listed: $('vis-sel').value === 'family' } }));
$('lobbyAV').onclick = () => NET.av.open();

function endShift() {
  playing = false; if (locked) document.exitPointerLock();
  const val = HSx.companyValue(st); const titles = [[0, 'Garage startup'], [100000, 'Colo shop'], [400000, 'Regional host'], [1500000, 'Cloud provider'], [5000000, 'Hyperscaler']];
  const rank = titles.filter(t => val >= t[0]).pop()[1]; const up = st.upHist.length ? st.upHist.reduce((a, b) => a + b, 0) / st.upHist.length * 100 : 0;
  openPanel('end', null, `<h2>${NET.isHost() ? 'Career saved' : 'Shift summary'}</h2><p class="sub">Company value <b style="font-size:22px;color:var(--cy)">${money(val)}</b> · rank <span class="tag ok">${rank}</span> · level ${st.level} · ${HSx.SITES.filter(x => st.sites[x.id].open).length} site(s) · ${st.customers.length} customers · uptime ${up.toFixed(1)}% today · average PUE ${HSx.avgPue(st).toFixed(2)}</p>
  <p class="sub">${NET.isHost() ? 'Saved. Only you can reopen this career; your crew joins when you invite them.' : 'The host keeps the save. You can rejoin while the career is running.'} The launcher ranks careers by company value and by the best-run score (uptime and PUE). While nobody is playing, the business earns capped idle pay (up to 8 hours at a reduced rate) and a few things may break.</p><div class="row"><button class="pri" id="again">Leave to the lobby</button><button id="keepPlaying">Keep playing</button></div>`);
  $('again').onclick = () => { closePanel(); careerOn = false; crewDrop(); void NET.leave(); showLobby(); };
  $('keepPlaying').onclick = () => { closePanel(); playing = true; };
  if (NET.isHost()) NET.save();
}

// ---------- loop ----------
let acc = 0, last = performance.now(), slow = 0, wallT = 0;
const fwd = new THREE.Vector3(), right = new THREE.Vector3();
function step(dt, t) {
  if (playing && st) {
    if (!uiOpen) {
      const run = crouch ? 1.8 : keys['shift'] ? 6 : 3.6;
      let mx = (keys['d'] ? 1 : 0) - (keys['a'] ? 1 : 0) + stickV.x, mz = (keys['w'] ? 1 : 0) - (keys['s'] ? 1 : 0) - stickV.y;
      if (keys['arrowleft']) P.yaw += dt * 2; if (keys['arrowright']) P.yaw -= dt * 2; if (keys['arrowup']) mz += 1; if (keys['arrowdown']) mz -= 1;
      fwd.set(-Math.sin(P.yaw), 0, -Math.cos(P.yaw)); right.set(Math.cos(P.yaw), 0, -Math.sin(P.yaw));
      const mv = fwd.multiplyScalar(mz).add(right.multiplyScalar(mx)); if (mv.lengthSq() > 1) mv.normalize();
      P.pos.addScaledVector(mv, run * dt); const c = { x: P.pos.x, z: P.pos.z }; collide(c); P.pos.x = c.x; P.pos.z = c.z;
    }
    poseTick(dt); sendPos(dt); crewTick(dt); soundTick(dt); { const col = cableMode && cableMode.ctype ? cableCol(cableMode.ctype) : null; V4.WR.drawHeld(playing ? cableMode : null, col); CAB.handTick(dt, playing ? cableMode : null, camera, lookPoint, col); V4.WR.tickBalls(dt, reduce.matches); if (!uiOpen) HANDS.tick(dt, !!keys.x, lookHit); }
    slow += dt; if (slow > 0.25) { slow = 0; syncScene(); V4.tickLod(); OFFICE.tick(); hud(); if (view === 1 && Math.random() < 0.2) applyView(); panelTick += 0.25; if (uiOpen && panelKind !== 'end' && panelTick >= 1 && !panelBusy()) { panelTick = 0; refreshPanel(); } }
    wallT += dt; if (wallT > 1) { wallT = 0; drawWall(); drawVoice(); proximity(); }
    if (view === 2) world.cables.forEach(c => c.balls.forEach(b => { b.userData.u = (b.userData.u + dt * 0.18 * (reduce.matches ? 0.3 : 1)) % 1; b.position.copy(c.path.getPointAt(b.userData.u)); }));
    const pulse = 0.5 + 0.5 * Math.sin(t / 180);
    Object.values(world.cores).forEach(g => g.userData.warn.material.opacity = pulse);
    if (dark) roomLights.forEach((p, i) => { p.color.set('#ff2a2a'); p.intensity = i % 3 ? 0 : 9 + 6 * Math.sin(t / 250); });
    for (let i = pings.length - 1; i >= 0; i--) if (t > pings[i].until) { scene.remove(pings[i].s); pings.splice(i, 1); }
    updateLook();
  } else { P.yaw += dt * 0.06; }
  camera.position.copy(P.pos); camera.rotation.set(0, 0, 0); camera.rotateY(P.yaw); camera.rotateX(P.pitch);
  fxTick(dt, t); fxRender();
}
let dark = false;
function blackout(on) { dark = on; if (!on) { roomLights.forEach(p => { p.color.set('#fff6ea'); }); applySiteLook(); } toast(on ? 'Grid down: red emergency lights. UPS batteries are carrying the racks until the generators start.' : 'Grid restored', on ? 'bad' : 'good'); }
function frame(t) { const dt = Math.min(0.05, (t - last) / 1000); last = t; step(dt, t); if (!window.__noLoop) requestAnimationFrame(frame); }
// ---------- sound: hum by distance and load, footsteps, a soft alarm while the pager has open tickets ----------
let stepFrom = null, stepAcc = 0, alarmT = 0, humT = 0;
function soundTick(dt) {
  if (!SFX.on) return;
  if (stepFrom) { const dx = P.pos.x - stepFrom.x, dz = P.pos.z - stepFrom.z, dd = Math.hypot(dx, dz); if (dd < 2 && !uiOpen) { stepAcc += dd; if (stepAcc > 0.8) { stepAcc = 0; SFX.play('step'); } } }
  stepFrom = { x: P.pos.x, z: P.pos.z };
  humT += dt; if (humT < 0.3) return; humT = 0;
  let near = 0, load = 0, n = 0;
  st.racks.forEach(r => { if (r.site !== curSite || HSx.rackStatus(st, r)) return; const p = rackPoint(r, [0, 1, 0]), d = Math.hypot(p.x - P.pos.x, p.z - P.pos.z); near = Math.max(near, 1 / (1 + (d / 2.5) ** 2)); r.bays.forEach(x => { if (x && x.links) { load += x.util || 0; n++; } }); });
  SFX.hum(Math.min(1, 0.25 + near), n ? load / n : 0, dark);
  alarmT += 0.3; const late = (st.tickets || []).some(t => !t.closed && !t.claimedBy && t.site === curSite);
  if (late && alarmT > 9) { alarmT = 0; SFX.play('alarm', 5); }
}
// ---------- crew jobs: a short list on screen and a marker over each rack that has an open job ----------
const taskMarks = {};
function drawTasks() {
  const el = $('jobs'); if (!el) return; const mine = careerOn ? (st.tasks || []).filter(taskMine) : [];
  const D = careerOn && st.drill;
  if (D) { const left = D.items.filter(it => !it.done); el.style.display = 'block'; drawTasks.key = 'drill';
    el.innerHTML = `<b style="color:#ff8a96">DRILL · ${fmtSecs(D.ends - st.t)}</b>${D.items.map(it => `<div style="${it.done ? 'opacity:.45;text-decoration:line-through' : ''}">${it.to === me.name ? '<span class="tag no">you</span> ' : ''}${esc(it.text)}</div>`).join('')}<div style="color:var(--mut);font-size:11px;margin-top:3px">${left.length} left · tablet, Operations, Goals and drills</div>`; }
  const key = D ? 'drill' : mine.map(t => t.id).join(); if (!D && key !== drawTasks.key) { drawTasks.key = key; el.style.display = mine.length ? 'block' : 'none';
    el.innerHTML = mine.length ? `<b>Crew jobs</b>${mine.slice(0, 4).map(t => { const r = t.rack && HSx.rack(st, t.rack); return `<div>${r ? '<span class="tag">' + esc(r.label) + '</span> ' : ''}${esc(t.text)}${t.to ? '' : ' <span style="color:var(--mut)">(anyone)</span>'}</div>`; }).join('')}<div style="color:var(--mut);font-size:11px;margin-top:3px">Tablet, Home to mark one done</div>` : ''; }
  const want = {}; (careerOn ? st.tasks || [] : []).forEach(t => { if (!t.done && t.rack && t.site === curSite && HSx.rack(st, t.rack)) want[t.id] = t; });
  if (D && D.site === curSite) D.items.forEach((it, i) => { if (!it.done && HSx.rack(st, it.rack)) want['drill' + D.start + ':' + i] = { id: 'drill' + D.start + ':' + i, rack: it.rack, to: it.to, text: it.kind === 'tap' ? 'RESET TAP ' + it.side : 'REBOOT SERVER' }; });
  Object.keys(taskMarks).forEach(id => { if (!want[id]) { scene.remove(taskMarks[id]); delete taskMarks[id]; } });
  Object.values(want).forEach(t => { if (taskMarks[t.id]) return; const r = HSx.rack(st, t.rack), s = label((String(t.id).startsWith('drill') ? 'DRILL · ' : 'JOB · ') + t.text.slice(0, 22), String(t.id).startsWith('drill') ? '#ff5767' : taskMine(t) ? '#ffb020' : '#8fa3bd', 420, 64, 26); s.position.copy(rackPoint(r, [0, 2.3 + 0.2 * (Object.keys(taskMarks).filter(k => want[k] && want[k].rack === t.rack).length), 0])); s.scale.set(1.05, 0.16, 1); scene.add(s); taskMarks[t.id] = s; });
}
function hud() {
  drawTasks(); drawRival(); if (siteSign.mesh && st && siteSign.name !== st.name) applySiteLook();
  $('sMoney').textContent = money(st.money); $('sInc').textContent = (st.lastNet >= 0 ? '+' : '') + money((st.lastNet || 0) * 60) + '/min net';
  if (!careerOn) return;
  $('sLvl').textContent = 'Level ' + st.level + ' · ' + Math.floor(st.sp || 0).toLocaleString() + ' XP'; const lo = HSx.LEVEL_XP[st.level], hi = HSx.LEVEL_XP[st.level + 1] || lo + 1; $('sXp').style.width = Math.min(100, (st.xp - lo) / (hi - lo) * 100) + '%';
  $('sRep').textContent = st.rep.toFixed(0);
  const S = st.sites[curSite]; const upsKw = st.infra.filter(x => x.site === curSite && x.kind === 'ups' && !x.broken).reduce((a, u) => a + HSx.cat(u.model).kw, 0);
  let heat = 0, cool = 0; st.infra.filter(x => x.site === curSite && x.kind === 'cool').forEach(x => { heat += x.heat || 0; cool += x.cap || 0; });
  $('sPow').textContent = `${S.grid.up ? '' : '⚠ '}${(S.load || 0).toFixed(1)}/${upsKw} kW`; $('sPowM').style.width = pct(S.load, upsKw) + '%'; $('sPowM').style.background = !S.grid.up || (S.load || 0) > upsKw * 0.85 ? '#ff5767' : '#ffb020';
  $('sCool').textContent = `PUE ${(S.pue || 0).toFixed(2)}`; $('sCoolM').style.width = pct(heat, cool) + '%'; $('sCoolM').style.background = heat > cool ? '#ff5767' : '#7fd3ff';
  const d = Math.floor(st.t / HSx.DAY), hr = Math.floor(HSx.hourOf(st)); $('sClock').textContent = `Day ${d + 1} · ${String(hr).padStart(2, '0')}:00`; const W = weather(); $('sSite').textContent = `${siteName(curSite)} · ${HSx.season(st).name} ${W.icon}`; $('sSite').title = W.name + ' · ' + HSx.touName(st);
  const nT = (st.tickets || []).filter(t => !t.closed).length; $('bPager').textContent = nT ? `PAGER ${nT}` : 'PAGER'; $('bPager').className = 'pill' + (nT ? ' off' : '');
}
// lobby backdrop: a busy, well-run warehouse
st = HSx.create({}); st.trays = Object.fromEntries(HSx.ZONES.map(z => [z.id, 2])); st.freeUnlock = true; st.money = 1e7; st.level = 6; st.sites.warehouse.open = true; st.sites.warehouse.isp = [{ prov: 'summit', gbps: 10, up: true, left: 0 }]; st.sites.warehouse.gear.agg1 = true; st.zones.WA = st.zones.WB = true; st.contain.WA = true; curSite = 'warehouse';
{ const u = HSx.buyInfra(st, 'ups2', 0, 'warehouse'), u2 = HSx.buyInfra(st, 'ups2', 1, 'warehouse'), g = HSx.buyInfra(st, 'gen2', 2, 'warehouse'), a = HSx.buyInfra(st, 'air2', 0, 'warehouse'), a2 = HSx.buyInfra(st, 'air2', 1, 'warehouse');
  HSx.buyFirewall(st, 'fw2', 'warehouse'); HSx.buyFirewall(st, 'fw2', 'warehouse');
  HSx.signCustomer(st, 'c1', 'warehouse');
  [['WA', 0], ['WA', 1], ['WA', 2], ['WA', 3], ['WA', 4], ['WB', 0], ['WB', 1], ['WB', 2], ['WB', 3]].forEach(([z, s2], k) => { const r = HSx.buyRack(st, z, s2); wireRack(r, u, u2, k % 2 ? a : a2, true, k % 3 ? 'mmf' : 'cat6', 'tor2'); r.blanks = true; fill(r, Array(14).fill(0).map((_, i) => ['web2', 'db1', 'web1', 'sto1'][(i + k) % 4])); });
  HSx.tick(st); }
applySiteLook(); syncScene(); drawWall(); P.pos.set(2.4, 1.75, -3.3); P.yaw = 1.2; P.pitch = -0.08;
function fillAll() { st.freeUnlock = true; st.money = 1e7; st.level = 12; st.rep = 100; curSite = 'hall'; Object.assign(st.sites.hall, { open: true, isp: [{ prov: 'backbone', gbps: 400, up: true, left: 0 }, { prov: 'summit', gbps: 100, up: true, left: 0 }], gear: { agg1: true, spine1: true, spine2: true } }); ['HA', 'HB', 'HC'].forEach(z => { st.zones[z] = true; st.contain[z] = true; }); resetWorld();
  const u = HSx.buyInfra(st, 'ups2', 0, 'hall'), u2 = HSx.buyInfra(st, 'ups2', 1, 'hall'), u3 = HSx.buyInfra(st, 'ups2', 2, 'hall'), g = HSx.buyInfra(st, 'gen3', 3, 'hall'), a = HSx.buyInfra(st, 'liq1', 0, 'hall'), a2 = HSx.buyInfra(st, 'row1', 1, 'hall'), a3 = HSx.buyInfra(st, 'air2', 2, 'hall');
  HSx.CATALOG.ups2.kw = 9999; [a, a2, a3].forEach(x => HSx.CATALOG[x.model].kw = 9999);
  HSx.buyFirewall(st, 'fw3', 'hall'); HSx.buyFirewall(st, 'fw3', 'hall');
  ['c6', 'c7', 'c8'].forEach(c => st.leads.includes(c) && HSx.signCustomer(st, c, 'hall'));
  ['HA', 'HB', 'HC'].forEach((z, zi) => { for (let s2 = 0; s2 < 6; s2++) { const r = HSx.buyRack(st, z, s2, 'rack2'); wireRack(r, [u, u2, u3][(s2 + zi) % 3], [u2, u3, u][(s2 + zi) % 3], [a, a2, a3][zi], true, 'smf', 'tor2');
    fill(r, Array(14).fill(0).map((_, i) => ['web2', 'db1', 'gpu2', 'sto1', 'web1'][(i + s2 + zi) % 5])); r.bays.forEach(d => d && !d.assign && HSx.cat(d.model).app === 'G' && HSx.assign(st, d.id, 'agent')); } });
  HSx.tick(st); applySiteLook(); syncScene(); drawWall(); }
function aimAt(pt, normal, dist) { const eye = pt.clone().add(normal.clone().multiplyScalar(dist || 0.6)); P.pos.copy(eye); const d = pt.clone().sub(eye); P.yaw = Math.atan2(-d.x, -d.z); P.pitch = Math.atan2(d.y, Math.hypot(d.x, d.z)); }
const aimCore = (id, port) => aimAt(corePortPoint(id, port), new THREE.Vector3(0, 0, 1), 0.7);
window.__hs = { net: NET, HSx, SFX, openDesk, OFFICE, drawRival, CAB, syncScene, setCable: m => { cableMode = m; }, onSnap, world, aimCore, V4, openServer, fillAll, renderer, scene, camera, get st() { return st; }, openTablet, openRack, openInfra, P, use, step, setLook: (y, p) => { P.yaw = y; P.pitch = p; }, get look() { return { hit: lookHit, port: lookPort }; }, get mode() { return cableMode; } };
void drawCareers(); drawRunning();
requestAnimationFrame(frame);
}
