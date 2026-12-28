// Hyperscale rules engine v4. Plain JS, no DOM. One tick = one game second.
// Customer walls with per-app IOPS / TB targets, VLAN routes, service requests
// (-25% income each), SLA contracts, hardware aging and A/B redundancy;
// servers built from parts (CPU, RAM, drives, GPU, PSU) whose load drives
// watts and heat; grid + UPS + generator power with A/B PDUs, a power bill
// and PUE; hot/cold aisles, blanking panels, containment and cooling tiers;
// ISPs, uplink tiers, cable and optic types, ToR/aggregation/spine switches,
// firewall tiers with HA pairs and rules; VMs from level 4; Agent Ops.
// v4: rear network jacks into a primary and a backup ToR, network cards 1G-800G,
// a separate management network with remote tools, spare parts on shelves with
// slide-out upgrades, and a yard: transformers, switchgear with a transfer lever,
// busways with tap boxes, a chilled-water loop, a fuel tank and weather wear.
import { BRAND_COLORS, favColor, nextBrand, brandAll, setBrand } from './brands.js';
const root = {};
{

  const APPS = {
    W: { name: 'Web', shape: 'hexagon', color: '#ffc928' },
    D: { name: 'Database', shape: 'circle', color: '#3d8bff' },
    G: { name: 'AI compute', shape: 'triangle', color: '#ff3fb4' },
    S: { name: 'Storage', shape: 'square', color: '#2fe08a' },
  };

  // Hardware catalog. lvl = company level that unlocks it.
  const CATALOG = {
    rack1:  { kind: 'rack', name: 'Rack 42U open frame', price: 2000, lvl: 1, heatMul: 1.0, blanks: false, life: 99999 },
    rack2:  { kind: 'rack', name: 'Rack 48U sealed, blanked', price: 4500, lvl: 5, heatMul: 0.8, blanks: true, life: 99999 },
    tor1:   { kind: 'switch', name: 'ToR switch 48x 10G + 4 uplinks', price: 900, lvl: 1, watts: 150, gbps: 10, ports: 48, life: 1500 },
    tor2:   { kind: 'switch', name: 'ToR switch 32x 100G + 4 uplinks', price: 4200, lvl: 5, watts: 350, gbps: 100, ports: 32, life: 1800 },
    tor3:   { kind: 'switch', name: 'ToR switch 32x 800G + 4 uplinks', price: 16000, lvl: 10, watts: 650, gbps: 800, ports: 32, life: 2000 },
    mgmt1:  { kind: 'mgmt', name: 'Management switch 48x 1G', price: 400, lvl: 1, watts: 60, gbps: 1, ports: 48, life: 2200 },
    web1:   { kind: 'server', app: 'W', name: 'Edge Web 1U', u: 1, price: 1800, lvl: 1, iops: 5000, watts: 300, life: 1400 },
    db1:    { kind: 'server', app: 'D', name: 'Vault DB 2U', u: 2, price: 2600, lvl: 2, iops: 4000, watts: 380, life: 1500, nic: 0 },
    gpu1:   { kind: 'server', app: 'G', name: 'Tensor Node 4U', u: 4, price: 6500, lvl: 3, iops: 8000, watts: 900, life: 1100, nic: 1 },
    sto1:   { kind: 'server', app: 'S', name: 'Disk Shelf 4U', u: 4, price: 5200, lvl: 4, tb: 64, iops: 0, watts: 300, life: 1800, nic: 1 },
    web2:   { kind: 'server', app: 'W', name: 'Edge Web Gen2 1U', u: 1, price: 3900, lvl: 6, iops: 11000, watts: 380, life: 1700, nic: 1 },
    db2:    { kind: 'server', app: 'D', name: 'Vault DB Gen2 2U', u: 2, price: 5800, lvl: 6, iops: 9000, watts: 450, life: 1700, nic: 1 },
    sto2:   { kind: 'server', app: 'S', name: 'Disk Shelf Gen2 4U', u: 4, price: 11000, lvl: 7, tb: 160, iops: 0, watts: 380, life: 2000, nic: 1 },
    web3:   { kind: 'server', app: 'W', name: 'Edge Web Gen3 1U', u: 1, price: 8200, lvl: 9, iops: 22000, watts: 460, life: 1900, nic: 2 },
    gpu2:   { kind: 'server', app: 'G', name: 'Tensor Node Gen2 4U', u: 4, price: 14000, lvl: 8, iops: 19000, watts: 1500, life: 1300, nic: 2 },
    // power: UPS units feed racks (A/B PDUs); generators back up the grid; the reactor is prime power
    solar1: { kind: 'solar', name: 'Rooftop solar array 60 kW', price: 30000, lvl: 4, kw: 60, life: 99999 },
    batt1:  { kind: 'battery', name: 'Battery bank 200 kWh / 50 kW', price: 40000, lvl: 6, kw: 50, kwh: 200, life: 5000 },
    ups1:   { kind: 'ups', name: 'UPS 20 kW, 5 min battery', price: 2000, lvl: 1, kw: 20, batt: 300, life: 2400 },
    ups2:   { kind: 'ups', name: 'UPS 80 kW, 8 min battery', price: 9000, lvl: 5, kw: 80, batt: 480, life: 3000 },
    ups3:   { kind: 'ups', name: 'UPS 250 kW, 10 min battery', price: 26000, lvl: 8, kw: 250, batt: 600, life: 3400 },
    gen1:   { kind: 'gen', name: 'Diesel generator 30 kW', price: 2500, lvl: 1, kw: 30, fuelUse: 0.004, start: 12, life: 1600 },
    gen2:   { kind: 'gen', name: 'Gas turbine 120 kW', price: 11000, lvl: 5, kw: 120, fuelUse: 0.003, start: 20, life: 2200 },
    gen3:   { kind: 'gen', name: 'Micro reactor 400 kW', price: 60000, lvl: 10, kw: 400, fuelUse: 0, start: 0, prime: true, life: 6000 },
    // cooling: dens = most kW one rack can shed on this gear; pue = cooling kW per kW of heat
    air1:   { kind: 'cool', cls: 'Room air', name: 'CRAC air handler 10 kW', price: 1500, lvl: 1, kw: 10, dens: 8, pue: 0.45, life: 1500 },
    air2:   { kind: 'cool', cls: 'Room air', name: 'Chiller + CRAH 35 kW', price: 9000, lvl: 5, kw: 35, dens: 10, pue: 0.35, life: 2400 },
    row1:   { kind: 'cool', cls: 'In-row', name: 'In-row cooler 25 kW', price: 7000, lvl: 4, kw: 25, dens: 20, pue: 0.28, life: 2200 },
    liq1:   { kind: 'cool', cls: 'Liquid', name: 'Liquid CDU 80 kW (direct-to-chip)', price: 24000, lvl: 8, kw: 80, dens: 60, pue: 0.15, liquid: true, life: 2600 },
    imm1:   { kind: 'cool', cls: 'Immersion', name: 'Immersion tank 150 kW', price: 52000, lvl: 11, kw: 150, dens: 150, pue: 0.06, liquid: true, life: 3200 },
    // outdoor heat rejection for the chilled-water loop: indoor coolers can only shed what the yard can reject
    cond1:  { kind: 'heat', name: 'Condenser unit 30 kW', price: 1200, lvl: 1, kw: 30, life: 2000 },
    ch1:    { kind: 'heat', name: 'Air-cooled chiller 250 kW', price: 16000, lvl: 4, kw: 250, life: 2800 },
    ct1:    { kind: 'heat', name: 'Cooling tower 600 kW', price: 34000, lvl: 7, kw: 600, life: 3400 },
    mgmtcore: { kind: 'netgear', name: 'Management core switch (NOC desk)', price: 1500, lvl: 1, life: 99999 },
    // site network gear and firewalls
    agg1:   { kind: 'netgear', name: 'Aggregation switch pair 40G', price: 4000, lvl: 2, life: 99999 },
    spine1: { kind: 'netgear', name: 'Spine switches 100G', price: 18000, lvl: 7, life: 99999 },
    spine2: { kind: 'netgear', name: 'Spine switches 400G', price: 50000, lvl: 10, life: 99999 },
    fw1:    { kind: 'firewall', name: 'Edge firewall 2 Gbps', u: 1, watts: 80, price: 3000, lvl: 2, gbps: 2, life: 2500 },
    fw2:    { kind: 'firewall', name: 'Branch firewall 20 Gbps', u: 1, watts: 180, price: 12000, lvl: 5, gbps: 20, life: 2800 },
    fw3:    { kind: 'firewall', name: 'Datacenter firewall 100 Gbps', u: 3, watts: 450, price: 45000, lvl: 9, gbps: 100, life: 3200 },
    panel1: { kind: 'panel', name: 'Patch panel 2U, 12 pairs', u: 2, price: 80, lvl: 1, life: 99999, pairs: 12 },
    rups1:  { kind: 'rackups', name: 'Rack UPS 2U, 3 kW', u: 2, price: 900, lvl: 2, kw: 3, batt: 180, life: 2000 },
  };

  // Server parts. Tier 0 is what a server ships with. perf multiplies speed.
  const PARTS = {
    cpu:  [{ n: '16-core CPU', perf: 1, w: 0, p: 0, l: 1 }, { n: '32-core CPU', perf: 1.5, w: 120, p: 900, l: 3 }, { n: '64-core CPU', perf: 2.1, w: 260, p: 2200, l: 6 }],
    ram:  [{ n: '64 GB RAM', perf: 1, w: 0, p: 0, l: 1, vms: 2 }, { n: '256 GB RAM', perf: 1.15, w: 25, p: 600, l: 2, vms: 4 }, { n: '1 TB RAM', perf: 1.3, w: 60, p: 1800, l: 5, vms: 8 }],
    disk: [{ n: '2x NVMe', s: '12x HDD', perf: 1, tb: 1, w: 0, p: 0, l: 1 }, { n: '8x NVMe', s: '24x HDD', perf: 1.4, tb: 1.5, w: 35, p: 800, l: 3 }, { n: '24x NVMe', s: '48x HDD', perf: 1.9, tb: 2, w: 80, p: 2100, l: 6 }],
    gpu:  [{ n: 'GPUs as shipped', perf: 1, w: 0, p: 0, l: 1 }, { n: '+2 GPUs', perf: 1.8, w: 700, p: 6000, l: 6 }, { n: '+6 GPUs', perf: 3.2, w: 1800, p: 15000, l: 9 }],
    // network card: every jack on the server runs at this speed. A link runs at the slowest of card, cable and switch port.
    nic:  [{ n: '1G network card', gbps: 1, w: 0, p: 0, l: 1 }, { n: '10G network card', gbps: 10, w: 10, p: 250, l: 2 }, { n: '25G network card', gbps: 25, w: 15, p: 600, l: 4 },
           { n: '100G network card', gbps: 100, w: 25, p: 1800, l: 6 }, { n: '400G network card', gbps: 400, w: 40, p: 6000, l: 9 }, { n: '800G network card', gbps: 800, w: 60, p: 14000, l: 11 }],
    fan:  [{ n: 'Stock fans', heat: 1, w: 0, p: 0, l: 1 }, { n: 'High-flow fans', heat: 0.9, w: 15, p: 200, l: 3 }, { n: 'Counter-rotating fans', heat: 0.8, w: 35, p: 600, l: 6 }],
  };
  const HOT_SWAP = { disk: true, fan: true };          // these swap live; the rest need the server shut down
  const SHELF_PARTS = 16, SHELF_PRICE = 500, SHELF_MAX = 8, PART_DELIVERY = 20;
  // yard power: utility transformer -> switchgear (transfer lever or ATS) -> UPS -> busway -> tap box -> rack strip, once per side (A and B)
  const TX = [{ n: 'Pad transformer 75 kVA', kw: 60, p: 2500, l: 1 }, { n: 'Pad transformer 300 kVA', kw: 240, p: 9000, l: 3 }, { n: 'Substation transformer 1 MVA', kw: 800, p: 30000, l: 6 }, { n: 'Substation transformer 2.5 MVA', kw: 2000, p: 80000, l: 9 }];
  const BREAKERS = [{ a: 100, kw: 30, p: 0 }, { a: 250, kw: 80, p: 800 }, { a: 600, kw: 200, p: 2500 }, { a: 1600, kw: 550, p: 7000 }, { a: 4000, kw: 1400, p: 18000 }, { a: 6300, kw: 2200, p: 32000 }];
  const TAPS = [{ a: 16, kw: 5, p: 40 }, { a: 32, kw: 10, p: 150 }, { a: 63, kw: 20, p: 400 }, { a: 125, kw: 40, p: 900 }, { a: 250, kw: 80, p: 2000 }];
  const ATS_PRICE = 6000, ATS_LVL = 4, RUN_PER_M = 40, BUS_PER_M = 120, PIPE_PER_M = 30, SERVICE_PRICE = 150, FUEL_PRICE = 600, FUEL_SECS = 30;
  const RUN_LEN = { garage: { tx: 6, gen: 8, ups: 5, pipe: 8 }, warehouse: { tx: 14, gen: 18, ups: 10, pipe: 16 }, hall: { tx: 24, gen: 30, ups: 16, pipe: 26 }, edge: { tx: 6, gen: 8, ups: 5, pipe: 8 } };
  const TANK_KW = { garage: 150, warehouse: 700, hall: 2500, edge: 200 };   // generator kW one full tank can fill once
  const START_TX = { garage: 0, warehouse: 1, hall: 2, edge: 0 };
  const PSU_PRICE = 150, PART_SECS = 0, VM_LEVEL = 4, SETUP_SECS = 10, REBOOT_SECS = 8, FAILOVER_SECS = 5;

  // Network: providers, uplink tiers, cable types, optics.
  const PROVIDERS = {
    prairie:  { name: 'Prairie Broadband', kind: 'Cable', lvl: 1, tiers: [1, 10], out: 1.0, fee: { 1: 0.6, 10: 3 }, setup: { 1: 0, 10: 1500 }, note: 'Cheap and everywhere. Drops more often.' },
    skylink:  { name: 'SkyLink Sat', kind: 'Satellite', lvl: 2, tiers: [1], out: 0.5, fee: { 1: 1.2 }, setup: { 1: 800 }, note: 'Backup that does not share ground lines.' },
    summit:   { name: 'Summit Fiber', kind: 'Fiber', lvl: 3, tiers: [10, 40, 100], out: 0.4, fee: { 10: 2.5, 40: 8, 100: 18 }, setup: { 10: 3000, 40: 8000, 100: 20000 }, note: 'Solid fiber with good prices.' },
    backbone: { name: 'Backbone One', kind: 'Carrier', lvl: 7, tiers: [100, 400], out: 0.15, fee: { 100: 15, 400: 50 }, setup: { 100: 25000, 400: 80000 }, sites: ['warehouse', 'hall'], note: 'Carrier-grade. Needs a building with a fiber entrance.' },
  };
  const TIERS = { 1: { lvl: 1, gear: null }, 10: { lvl: 2, gear: 'agg1' }, 40: { lvl: 4, gear: 'agg1' }, 100: { lvl: 7, gear: 'spine1' }, 400: { lvl: 10, gear: 'spine2' } };
  const CABLES = {
    cat6: { name: 'Cat6 copper', gbps: 10, price: 20, optic: null, color: '#3d8bff' },
    dac:  { name: 'DAC twinax', gbps: 25, price: 45, optic: null, color: '#1b1f27' },
    mmf:  { name: 'Multimode fiber OM4', gbps: 100, price: 90, optic: 'q100', color: '#22d3c5' },
    smf:  { name: 'Single-mode fiber OS2', gbps: 800, price: 180, optic: 'q400', color: '#ffd400' },
  };
  const OPTICS = { s10: { name: 'SFP+ 10G', price: 40 }, q100: { name: 'QSFP28 100G', price: 250 }, q400: { name: 'QSFP-DD 400G', price: 900 } };
  const ISP_OPTIC = { 1: null, 10: 's10', 40: 'q100', 100: 'q100', 400: 'q400' };

  // Original customers. apps: [type, IOPS or TB]. reqs show up after signing. sla = uptime target %.
  const CUSTOMERS = [
    { id: 'c1', name: 'Pebble Pizza Co', rep: 0, pay: 1.0, sla: 99, apps: [['W', 20000]], reqs: [] },
    { id: 'c2', name: 'Moonlight Memes', rep: 5, pay: 1.0, sla: 99, apps: [['W', 30000]], reqs: [{ kind: 'internet', app: 0 }] },
    { id: 'c3', name: 'Gnome Garden Supply', rep: 10, pay: 1.05, sla: 99, apps: [['W', 25000], ['D', 16000]], reqs: [] },
    { id: 'c4', name: 'CloudCuckoo Travel', rep: 20, pay: 1.1, sla: 99.9, apps: [['W', 40000], ['D', 24000]], reqs: [{ kind: 'subnet', app: 0, need: 20000 }, { kind: 'ssh', app: 1 }] },
    { id: 'c5', name: 'Byte Me Bakery', rep: 30, pay: 1.1, sla: 99.9, apps: [['D', 32000], ['S', 128]], reqs: [{ kind: 'storage', app: 1 }] },
    { id: 'c6', name: 'Robo Rodeo AI', rep: 40, pay: 1.2, sla: 99.9, apps: [['G', 48000], ['W', 20000]], reqs: [{ kind: 'internet', app: 1 }] },
    { id: 'c7', name: 'Sneaky Socks Inc', rep: 55, pay: 1.2, sla: 99.99, apps: [['W', 60000], ['D', 40000]], reqs: [{ kind: 'subnet', app: 1, need: 20000 }, { kind: 'ssh', app: 0 }] },
    { id: 'c8', name: 'Quantum Quiche', rep: 70, pay: 1.3, sla: 99.99, apps: [['G', 96000], ['S', 256], ['D', 40000]], reqs: [{ kind: 'storage', app: 1 }, { kind: 'internet', app: 0 }] },
  ];

  const AGENT_OPS = {
    ecom:    { name: 'E-commerce agent', secs: 90, pay: 3200, recurring: 0, fail: 0.12, needG: 8000 },
    content: { name: 'Content agent', secs: 60, pay: 2100, recurring: 0, fail: 0.15, needG: 8000, viral: 0.18 },
    saas:    { name: 'SaaS agent', secs: 120, pay: 4600, recurring: 4, fail: 0.10, needG: 16000 },
  };

  const LEVEL_XP = [0, 0, 300, 800, 1600, 2800, 4500, 7000, 10000, 14000, 19000, 25000, 32000]; // index = level
  const SITES = [
    { id: 'garage', name: 'Garage', short: 'G', lvl: 1, price: 0 },
    { id: 'warehouse', name: 'Old Warehouse', short: 'W', lvl: 3, price: 25000 },
    { id: 'hall', name: 'Data Hall', short: 'H', lvl: 7, price: 150000 },
    // a small stand-alone site in another city: a long drive, no fiber backbone, and local customers who pay more for being close
    { id: 'edge', name: 'Edge Site', short: 'E', lvl: 5, price: 60000, far: true, drive: 12, premium: 1.2 },
  ];
  // slots = floor you start with, max = floor you can grow to by buying 2 more slots at a time
  const ZONES = [
    { id: 'GA', site: 'garage', row: 0, name: 'Garage bay', slots: 4, max: 8, lvl: 1, price: 0 },
    { id: 'GB', site: 'garage', row: 1, name: 'Garage back wall', slots: 2, max: 8, lvl: 2, price: 6000 },
    { id: 'WA', site: 'warehouse', row: 0, name: 'Warehouse row A', slots: 6, max: 12, lvl: 3, price: 0 },
    { id: 'WB', site: 'warehouse', row: 1, name: 'Warehouse row B', slots: 6, max: 12, lvl: 4, price: 12000 },
    { id: 'HA', site: 'hall', row: 0, name: 'Hall row A', slots: 6, max: 14, lvl: 7, price: 0 },
    { id: 'HB', site: 'hall', row: 1, name: 'Hall row B', slots: 6, max: 14, lvl: 8, price: 40000 },
    { id: 'HC', site: 'hall', row: 2, name: 'Hall row C', slots: 6, max: 14, lvl: 10, price: 90000 },
    { id: 'EA', site: 'edge', row: 0, name: 'Edge row A', slots: 4, max: 8, lvl: 5, price: 0 },
    { id: 'EB', site: 'edge', row: 1, name: 'Edge row B', slots: 2, max: 8, lvl: 6, price: 15000 },
  ];
  const FLOOR_STEP = 2;                                   // slots added per purchase
  const FLOOR_BASE = { garage: 2500, warehouse: 6000, hall: 15000, edge: 5000 };
  const zoneSlots = (st, zid) => { const z = ZONES.find(x => x.id === zid); return z ? z.slots + ((st.extra || {})[zid] || 0) : 0; };
  const floorPrice = (st, zid) => { const z = ZONES.find(x => x.id === zid); if (!z) return 0; const bought = ((st.extra || {})[zid] || 0) / FLOOR_STEP; return Math.round(FLOOR_BASE[z.site] * (1 + 0.5 * bought) / 100) * 100; };
  const floorLeft = (st, zid) => { const z = ZONES.find(x => x.id === zid); return z ? z.max - zoneSlots(st, zid) : 0; };
  // which way rack fronts should point, so rows 0 and 1 share a cold aisle and rows 1 and 2 share a hot aisle
  const ROW_FACE = [1, -1, 1];
  const CONTAIN_PRICE = 3000, CONTAIN_LVL = 3, BLANK_PRICE = 40;
  const FIBER_PRICE = 8000;
  const DAY = 600;               // one game day = 10 real minutes at 1x
  const zoneSite = z => (ZONES.find(x => x.id === z) || {}).site;
  const PAY_PER_KIOPS = 0.8;     // $ per 1,000 delivered IOPS per second
  const PAY_PER_TB = 0.04;       // $ per TB per second
  const SPOT_RATE = 0.2;         // idle servers rent at 20% of contract rate
  const TECH_SALARY = 3;         // $ per second
  const POWER_RATE = 0.5;        // $ per kW per second of grid power
  const SLA_TERM = 2 * DAY, SLA_GRACE = 150;
  // A rack is 42U and every unit is open to servers, switches, patch panels, firewalls and rack UPSes.
  // r.bays[i] holds the server whose bottom edge sits at U(i+1). Switches and r.gear carry their own bottom unit in .u.
  const RACK_UNITS = 42, RACK_U = 42, SLOTS_PER_RACK = RACK_U;
  // every switch in the rack: primary, backup, any extra ones, then the management switch
  const rackSw = r => [r.tor, r.torB].concat(r.xsw || [], [r.mgmt]).filter(Boolean);
  const uOf = m => cat(m).u || 1;
  function uMap(r, skipId) { const m = Array(RACK_U).fill(null);
    r.bays.forEach((d, i) => { if (!d || d.id === skipId) return; for (let k = 0; k < uOf(d.model) && i + k < RACK_U; k++) m[i + k] = d.id; });
    (r.gear || []).concat(rackSw(r)).forEach(x => { if (x.id === skipId || !x.u) return; for (let k = 0; k < uOf(x.model) && x.u - 1 + k < RACK_U; k++) m[x.u - 1 + k] = x.id; });
    return m; }
  function fitsAt(r, i, n, skipId) { if (!(i >= 0) || i + n > RACK_U) return false; const m = uMap(r, skipId); for (let k = 0; k < n; k++) if (m[i + k]) return false; return true; }
  function freeU(r, n, skipId) { const m = uMap(r, skipId); for (let i = 0; i + n <= RACK_U; i++) { let ok = true; for (let k = 0; k < n; k++) if (m[i + k]) { ok = false; i += k; break; } if (ok) return i; } return -1; }
  // the highest free space that fits: network gear goes to the top of the rack
  function freeUTop(r, n, skipId) { const m = uMap(r, skipId); for (let i = RACK_U - n; i >= 0; i--) { let ok = true; for (let k = 0; k < n; k++) if (m[i + k]) { ok = false; break; } if (ok) return i; } return -1; }
  const usedU = r => uMap(r).filter(Boolean).length;
  const rackFreeU = r => RACK_U - usedU(r);
  const SEASONS = [
    { name: 'Spring', out: 16, cool: 0.9, cap: 1 }, { name: 'Summer', out: 33, cool: 1.25, cap: 0.9 },
    { name: 'Autumn', out: 14, cool: 0.85, cap: 1 }, { name: 'Winter', out: -2, cool: 0.55, cap: 1.05, free: true }];

  function rng(seed) { let s = seed >>> 0 || 1; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }
  const pwSide = (tx) => ({ tx, bk: { util: 0, gen: 0 }, run: { tx: tx >= 0, gen: false }, ats: false, pos: 'grid', trip: { util: false, gen: false }, load: 0, in: tx >= 0 ? 1 : 0 });
  const siteState = (open, sid) => ({ pw: { A: pwSide(open ? START_TX[sid] || 0 : -1), B: pwSide(-1) }, tank: 0.5, open, fiber: 0, grid: { up: true, left: 0 }, isp: open ? [{ prov: 'prairie', gbps: 1, up: true, left: 0 }] : [], gear: {}, bill: 0, it: 0, fac: 0 });

  function create(opts) {
    opts = opts || {};
    return {
      v: 4, failover: 'standby', spares: {}, orders: [], shelves: 1, jobs: [], bus: {}, labels: {}, t: 0, money: opts.money ?? 25000, xp: 0, level: 1, rep: 0, nextId: 1, pro: false,
      zones: { GA: true }, trays: { GA: 1 }, extra: {}, licensed: {}, sp: 0, xpSeen: 0, contain: {}, sites: { garage: siteState(true, 'garage'), warehouse: siteState(false, 'warehouse'), hall: siteState(false, 'hall'), edge: siteState(false, 'edge') }, upHist: [],
      racks: [], infra: [], customers: [], leads: CUSTOMERS.map(c => c.id), fws: [], optics: { s10: 0, q100: 0, q400: 0 },
      cables: [], kits: [], rules: [], attacks: [], projects: [], recurring: 0,
      staff: { techs: 0 }, log: [], ledger: { contracts: 0, spot: 0, agent: 0, spent: 0, salary: 0, power: 0, isp: 0, credits: 0 },
      cores: SITES.flatMap(si => ['A', 'B'].map(k => ({ id: si.id + ':core' + k, site: si.id, name: si.name + ' core ' + k, broken: false, age: 0, life: 2600 }))),
      rs: ((opts.seed ?? 7) >>> 0) || 1, events: [], stats: {}, tickets: [], rfps: [], rival: { name: 'NimbusCore', rep: 20, wins: 0 }, market: { G: 1, event: null, until: 0 }, trophies: {}, traffic: [], ddos: [],
    };
  }

  const id = (st, p) => p + (st.nextId++);
  // ids made by the clock (tickets, RFPs, events) use their own counter, so a player's action makes the same id on the client and the server
  const sid = (st, p) => p + '_' + (st.sysId = (st.sysId || 0) + 1);
  function say(st, msg, kind) { st.log.unshift({ t: st.t, msg, kind: kind || 'info' }); st.log.length = Math.min(st.log.length, 40); st.events.push({ type: 'log', msg, kind }); }
  function spend(st, amt) { if (st.money < amt) return false; st.money -= amt; st.ledger.spent += amt; return true; }
  function cat(k) { return CATALOG[k]; }
  // Level 1 gear is in the starter kit. Everything else must be licensed in the Shop with money + XP once you reach its level.
  // XP still counts toward your level when you spend it: spending uses the "XP to spend" pool (st.sp), never your level.
  function licenseCost(k) { const [kind, slot, tier] = k.split(':');
    if (kind === 'part') { const t = PARTS[slot][+tier]; return { money: Math.max(300, Math.round(t.p * 0.6 / 100) * 100), xp: t.l * 90, lvl: t.l }; }
    const c = cat(k); return { money: Math.max(500, Math.round(c.price * 0.5 / 100) * 100), xp: c.lvl * 120, lvl: c.lvl }; }
  const licensed = (st, k) => !!st.freeUnlock || !!(st.licensed || {})[k];
  function unlocked(st, k) { const c = cat(k); return st.level >= c.lvl && (c.lvl <= 1 || licensed(st, k)); }
  function partOk(st, slot, tier) { const t = PARTS[slot][tier]; return !!t && st.level >= t.l && (t.l <= 1 || tier === 0 || licensed(st, 'part:' + slot + ':' + tier)); }
  function licenseState(st, k) { const lc = licenseCost(k); if (lc.lvl <= 1 || licensed(st, k)) return 'owned'; if (st.level < lc.lvl) return 'level'; if ((st.sp || 0) < lc.xp) return 'xp'; if (st.money < lc.money) return 'money'; return 'ready'; }
  function buyLicense(st, k) {
    if (licenseState(st, k) !== 'ready') return false; const lc = licenseCost(k);
    if (!spend(st, lc.money)) return false; st.sp -= lc.xp; st.licensed = st.licensed || {}; st.licensed[k] = true;
    const [kind, slot, tier] = k.split(':'); say(st, `Unlocked ${kind === 'part' ? PARTS[slot][+tier].n : cat(k).name}. It is in the Shop now.`, 'good'); return true;
  }
  // every lockable thing, for the Shop's Unlocks list
  function licenseList() { return Object.keys(CATALOG).filter(k => cat(k).lvl > 1).concat(Object.keys(PARTS).flatMap(sl => PARTS[sl].map((t, i) => i > 0 && t.l > 1 ? 'part:' + sl + ':' + i : null).filter(Boolean))); }
  function licenseUpTo(st, lvl, except) { licenseList().forEach(k => { if (licenseCost(k).lvl <= lvl && !(except || []).includes(k)) { st.licensed = st.licensed || {}; st.licensed[k] = true; } }); }
  const siteLabel = s => SITES.find(x => x.id === s).name;

  // ---- time of day, season, traffic ---------------------------------
  const hourOf = st => (st.t % DAY) / DAY * 24;
  const season = st => SEASONS[Math.floor(st.t / DAY / 3) % 4];
  // traffic: quiet overnight, lunch bump, evening peak around 19:00
  function traffic(st) { const h = hourOf(st); return Math.min(1, 0.45 + 0.4 * Math.max(0, Math.sin((h - 7) / 14 * Math.PI)) + 0.12 * Math.exp(-((h - 12.5) ** 2) / 2)); }

  // ---- servers from parts ---------------------------------------------
  function spec(d) {
    const c = cat(d.model); if (c.kind !== 'server') return { iops: 0, tb: 0, watts: c.watts || 0, vms: 1 };
    const p = Object.assign({ cpu: 0, ram: 0, disk: 0, gpu: 0, nic: 0, fan: 0 }, d.parts);
    const cpu = PARTS.cpu[p.cpu], ram = PARTS.ram[p.ram], disk = PARTS.disk[p.disk], gpu = PARTS.gpu[p.gpu];
    let mult = 1;
    if (c.app === 'W') mult = cpu.perf * ram.perf * (1 + (disk.perf - 1) * 0.2);
    else if (c.app === 'D') mult = disk.perf * ram.perf * (1 + (cpu.perf - 1) * 0.3);
    else if (c.app === 'G') mult = gpu.perf * (1 + (cpu.perf - 1) * 0.15) * (1 + (ram.perf - 1) * 0.3);
    const watts = c.watts + cpu.w + ram.w + disk.w + (c.app === 'G' ? gpu.w : 0) + (d.psu === 2 ? 15 : 0) + PARTS.nic[p.nic].w + PARTS.fan[p.fan].w;
    return { iops: Math.round(c.iops * mult), tb: c.tb ? Math.round(c.tb * disk.tb) : 0, watts, vms: ram.vms };
  }
  const partSlots = d => cat(d.model).app === 'G' ? ['cpu', 'ram', 'disk', 'gpu', 'nic', 'fan'] : ['cpu', 'ram', 'disk', 'nic', 'fan'];
  function partName(d, slot, tier) { const t = PARTS[slot][tier != null ? tier : (d.parts || {})[slot] || 0]; return slot === 'disk' && cat(d.model).app === 'S' ? t.s : t.n; }
  function upgradePart(st, devId, slot) {
    const d = device(st, devId); if (!d || d.broken || d.buildLeft > 0 || !PARTS[slot]) return false;
    const next = (d.parts[slot] || 0) + 1, t = PARTS[slot][next]; if (!t || !partOk(st, slot, next)) return false;
    if (!spend(st, t.p)) return false; d.parts[slot] = next;
    say(st, `Fitted ${partName(d, slot)}`); return true;
  }
  function addPsu(st, devId) { const d = device(st, devId); if (!d || d.psu === 2 || !spend(st, PSU_PRICE)) return false; d.psu = 2; say(st, 'Second power supply fitted. This server now rides through losing one PDU.', 'good'); return true; }

  // ---- building -------------------------------------------------------
  function slotFree(st, zone, slot) { const z = ZONES.find(x => x.id === zone); return !!(z && st.zones[zone] && st.sites[z.site].open && slot < zoneSlots(st, zone)) && !st.racks.some(r => r.zone === zone && r.slot === slot); }
  function newRack(st, model, zone, slot) {
    const z = ZONES.find(x => x.id === zone);
    return { id: id(st, 'R'), model, zone, site: zoneSite(zone), slot, bays: Array(RACK_U).fill(null), gear: [], tor: null, torB: null, xsw: [], mgmt: null, wires: [], mods: {}, taps: {},
      feeds: [], cool: null, net: [], netType: {}, temp: 22, hot: false, face: ROW_FACE[z.row], blanks: cat(model).blanks, label: zone + (slot + 1) };
  }
  function buyRack(st, zone, slot, model) {
    model = model || 'rack1';
    if (!unlocked(st, model) || !slotFree(st, zone, slot)) return null;
    if (!spend(st, cat(model).price)) return null;
    const r = newRack(st, model, zone, slot); st.racks.push(r); say(st, 'Placed rack ' + r.label);
    return r;
  }
  function mkDevice(st, model, self) { const c = cat(model); const d = { id: id(st, 'd'), model, age: 0, broken: false, assign: null, vms: [], pool: 'shared', parts: { cpu: 0, ram: 0, disk: 0, gpu: 0, nic: c.nic || 0, fan: 0 }, psu: self ? 1 : 2, util: 0, patch: null };
    if (c.kind === 'switch') { d.ports = Array(c.ports).fill(null); d.up = [null, null, null, null]; }
    else if (c.kind === 'mgmt') { d.ports = Array(c.ports).fill(null); d.wired = false; }
    else if (c.kind === 'server') { d.links = Array(jackCount(model)).fill(null); d.mg = null; d.setup = false; }
    return d; }
  // ---- network cables -------------------------------------------------
  // Every network cable is a wire in its rack: r.wires = [{ i, c, a, b, h, p }].
  //   c     cable type (CABLES)
  //   a, b  what each end is plugged into, or null for an end that hangs loose. End keys:
  //         j:<server>:<n> server jack        s:<switch>:<n> switch port     u:<switch>:<n> switch uplink port
  //         n:<panel>:<n>  patch panel port   c:<core>:<n>   core switch port
  //         <switch> is A (primary), B (backup) or the id of an extra switch.
  //   h     hooks it runs through, in order from a (left out = the tidy automatic path)
  //   p     what was paid for it, paid back when it is taken out (left out when it came free in a kit or an old save)
  // rewire() follows the wires and works out what the rest of the rules read: d.links, switch ports and up, r.net, st.cables.
  const CORE_PORTS = 32, PATCH = { cat6: 10, dac: 25, mmf: 60, smf: 120 }, MGMT_PATCH = 8;
  const WIRE_PRICE = (k, c) => (/^[uc]:/.test(k || '') ? CABLES[c].price : PATCH[c]);
  const jackCount = m => ['G', 'S'].includes(cat(m).app) ? 4 : 2;
  const swKeyOf = (r, k) => { if (r.tor && r.tor.id === k) return 'A'; if (k === 'B' || (r.torB && r.torB.id === k)) return 'B'; return (r.xsw || []).some(s => s.id === k) ? k : 'A'; };
  const sw = (r, k) => { k = swKeyOf(r, k); return k === 'A' ? r.tor : k === 'B' ? r.torB : r.xsw.find(s => s.id === k); };
  const swSide = (r, k) => { k = swKeyOf(r, k); return k === 'A' || k === 'B' ? k : sw(r, k).side || 'B'; };
  // [key, switch] pairs that work as primary (A) or backup (B)
  const sideSw = (r, side) => [['A', r.tor], ['B', r.torB]].concat((r.xsw || []).map(s => [s.id, s])).filter(([k, s]) => s && swSide(r, k) === side);
  const panels = r => (r.gear || []).filter(x => cat(x.model).kind === 'panel');
  const coreOk = (st, cid) => { const c = st.cores.find(x => x.id === cid); return !!c && !c.broken; };
  const swUp = (st, r, k) => { const s = sw(r, k); return !!s && !s.broken && s.up.some(u => u && coreOk(st, u.core)); };
  const rackUp = (st, r) => allSw(r).some(s => !s.broken && s.up.some(u => u && coreOk(st, u.core)));
  const nicGbps = d => PARTS.nic[(d.parts || {}).nic || 0].gbps;
  const bestCable = g => g <= 10 ? 'cat6' : g <= 25 ? 'dac' : g <= 100 ? 'mmf' : 'smf';
  function linkGbps(r, d, L) { const s = sw(r, L.sw); return s ? Math.min(nicGbps(d), CABLES[L.ctype].gbps, cat(s.model).gbps) : 0; }
  function syncPatch(d) { const L = (d.links || []).find(x => x); d.patch = L ? L.port : null; if (L) d.nic = L.ctype; }

  // --- ends ---
  const splitEnd = k => { const i = k.indexOf(':'), j = k.lastIndexOf(':'); return { t: k.slice(0, i), id: k.slice(i + 1, j), n: +k.slice(j + 1) }; };
  const endDev = k => (k ? splitEnd(k).id : null);
  const isEnd = (w, pre) => !!((w.a && w.a.startsWith(pre)) || (w.b && w.b.startsWith(pre)));
  const wireAt = (r, k) => (r.wires || []).find(w => w.a === k || w.b === k) || null;
  const wireBy = (r, wid) => (r.wires || []).find(w => w.i === wid) || null;
  // is this a real port on this rack (or on a core at its site)?
  function endOk(st, r, k) {
    if (typeof k !== 'string' || !/^[jsunc]:.+:\d+$/.test(k)) return false; const { t, id: q, n } = splitEnd(k);
    if (t === 'j') { const d = r.bays.find(x => x && x.id === q); return !!d && n < jackCount(d.model); }
    if (t === 's' || t === 'u') { const s = q === 'A' ? r.tor : q === 'B' ? r.torB : (r.xsw || []).find(x => x.id === q); return !!s && n < (t === 's' ? s.ports.length : s.up.length); }
    if (t === 'n') { const x = panels(r).find(y => y.id === q); return !!x && n < cat(x.model).pairs * 2; }
    return st.cores.some(c => c.id === q && c.site === r.site) && n < CORE_PORTS;
  }
  const freePort = (st, r, k) => endOk(st, r, k) && (k[0] === 'c' ? corePortFree(st, splitEnd(k).id, splitEnd(k).n) : !wireAt(r, k));
  // which kinds of port a cable may join: servers to switches, uplinks to cores, and either one through a patch panel
  const JOIN = { j: 'sn', s: 'jn', u: 'cn', c: 'un', n: 'jsucn' };
  const joins = (a, b) => !!a && !!b && a !== b && JOIN[a[0]].includes(b[0]) && !(a[0] === 'n' && b[0] === 'n' && panelMate(a) === b);
  // a patch panel port on the top row is joined to the port right under it
  function panelMate(k) { const e = splitEnd(k), p = CATALOG.panel1.pairs; return `n:${e.id}:${e.n < p ? e.n + p : e.n - p}`; }

  // --- SFP modules: fiber needs one clicked into every port it plugs into. Copper and DAC need none, and panels take fiber bare. ---
  const needMod = (k, ctype) => (k && k[0] !== 'n' && CABLES[ctype] ? CABLES[ctype].optic : null);
  function modHome(st, r, k) { if (k[0] === 'c') { const e = splitEnd(k), c = st.cores.find(x => x.id === e.id); if (!c) return [null]; return [c.mods = c.mods || {}, e.n]; } return [r.mods = r.mods || {}, k]; }
  const modAt = (st, r, k) => { if (k[0] === 'c') { const e = splitEnd(k), c = st.cores.find(x => x.id === e.id); return (c && c.mods && c.mods[e.n]) || null; } return (r.mods || {})[k] || null; };
  // click a module into an empty port: from your stock, or bought on the spot (Pro networking only uses stock)
  function fitModule(st, rackId, k, kind) {
    const r = rack(st, rackId); if (!r || !['q100', 'q400'].includes(kind) || !freePort(st, r, k) || k[0] === 'n' || modAt(st, r, k) === kind) return false;
    if (st.optics[kind] > 0) st.optics[kind]--; else if (st.pro || !spend(st, OPTICS[kind].price)) return false;
    const [home, slot] = modHome(st, r, k); if (home[slot]) st.optics[home[slot]]++; home[slot] = kind; return true;
  }
  function pullModule(st, rackId, k) { const r = rack(st, rackId); if (!r || !freePort(st, r, k)) return false; const [home, slot] = modHome(st, r, k); if (!home || !home[slot]) return false; st.optics[home[slot]]++; delete home[slot]; return true; }
  // modules left in ports that go away return to your stock
  function modsBack(st, r, pre) { Object.keys(r.mods || {}).forEach(k => { if (k.startsWith(pre)) { st.optics[r.mods[k]]++; delete r.mods[k]; } }); }

  // --- plugging and unplugging ---
  const cleanHooks = h => (Array.isArray(h) ? h.filter(x => /^([LR][0-6]|T:\w{1,4}:\d{1,3})$/.test(x)).slice(0, 24) : undefined);
  /** '' when a cable of this type can plug into port k with its other end in `other` (null = nothing yet), else the reason. */
  function canPlug(st, r, k, other, ctype) {
    if (!endOk(st, r, k)) return 'no port'; if (!freePort(st, r, k)) return 'in use';
    if (other && !joins(other, k)) return 'wrong port';
    const m = needMod(k, ctype); return m && modAt(st, r, k) !== m ? 'module' : '';
  }
  /** Plug in a cable that runs from port a to port b through hooks. b may be null: that end hangs loose. */
  function plugWire(st, rackId, a, b, ctype, hooks) { return addWire(st, rackId, a, b, ctype, hooks); }
  function addWire(st, rackId, a, b, ctype, hooks, free) {
    const r = rack(st, rackId); if (!r || !CABLES[ctype]) return null; if (canPlug(st, r, a, null, ctype)) return null; if (b != null && canPlug(st, r, b, a, ctype)) return null;
    const p = WIRE_PRICE(/^[uc]/.test(b || '') ? b : a, ctype); if (!free && !spend(st, p)) return null;
    const w = { i: id(st, 'w'), c: ctype, a, b: b == null ? null : b }, h = cleanHooks(hooks); if (h && h.length) w.h = h; if (!free) w.p = p;
    (r.wires = r.wires || []).push(w); rewire(st, r, [a, b]); return w;
  }
  /** Pull one end ('a' or 'b') out of its port. The other end stays plugged in and the loose end hangs from the last hook. */
  function unplugEnd(st, rackId, wid, end) {
    const r = rack(st, rackId), w = r && wireBy(r, wid); if (!w || (end !== 'a' && end !== 'b') || !w[end]) return false;
    const was = [w.a, w.b]; if (!w[end === 'a' ? 'b' : 'a']) return removeWire(st, rackId, wid);
    w[end] = null; rewire(st, r, was); return true;
  }
  /** Plug the loose end of a cable into port k. hooks is its whole new path from end a, or left out to keep the old one. */
  function replugWire(st, rackId, wid, k, hooks) {
    const r = rack(st, rackId), w = r && wireBy(r, wid); if (!w || (w.a && w.b)) return false; const other = w.a || w.b;
    if (canPlug(st, r, k, other, w.c)) return false; if (w.a) w.b = k; else w.a = k;
    if (hooks !== undefined) { const h = cleanHooks(hooks); if (h && h.length) w.h = h; else delete w.h; } rewire(st, r, [w.a, w.b]); return true;
  }
  /** Take a whole cable out. It goes back on the reel, so you get back what you paid for it. */
  function removeWire(st, rackId, wid) {
    const r = rack(st, rackId), w = r && wireBy(r, wid); if (!w) return false; dropWires(st, r, x => x === w); return true;
  }
  function dropWires(st, r, test) {
    const gone = (r.wires || []).filter(test); if (!gone.length) return 0; r.wires = r.wires.filter(w => !gone.includes(w));
    gone.forEach(w => { if (w.p) { st.money += w.p; st.ledger.spent -= w.p; } });
    rewire(st, r, gone.flatMap(w => [w.a, w.b])); return gone.length;
  }
  // follow the wires from one port to the switch port or core port at the far end; the slowest cable on the way sets the speed
  function wireTrace(r, k) {
    const seen = new Set(); let at = k, ctype = null; const ids = [];
    for (let i = 0; i < 24; i++) {
      const w = wireAt(r, at); if (!w || seen.has(w.i)) return null; seen.add(w.i); ids.push(w.i);
      if (!ctype || CABLES[w.c].gbps < CABLES[ctype].gbps) ctype = w.c; const far = w.a === at ? w.b : w.a; if (!far) return null;
      if (far[0] !== 'n') return { end: far, ctype, ids }; at = panelMate(far);
    }
    return null;
  }
  /** Work out links, switch ports and uplinks from the wires. touched: ends that just changed (those servers lose their old-save network pass). */
  function rewire(st, r, touched) {
    (touched || []).forEach(k => { if (k && k[0] === 'j') { const d = r.bays.find(x => x && x.id === endDev(k)); if (d) delete d.legacyNet; } });
    allSw(r).forEach(s => { s.ports.fill(null); s.up.fill(null); });
    r.bays.forEach(d => { if (!d || cat(d.model).kind !== 'server') return; const n = jackCount(d.model); d.links = Array(n).fill(null);
      for (let j = 0; j < n; j++) { const t = wireTrace(r, `j:${d.id}:${j}`); if (!t || t.end[0] !== 's') continue; const e = splitEnd(t.end), s = sw(r, e.id); if (!s) continue; d.links[j] = { sw: e.id, port: e.n, ctype: t.ctype }; s.ports[e.n] = d.id; }
      syncPatch(d); });
    st.cables = st.cables.filter(c => !(c.rack === r.id && c.type === 'net'));
    [['A', r.tor], ['B', r.torB]].concat((r.xsw || []).map(s => [s.id, s])).forEach(([k, s]) => { if (!s) return; for (let n = 0; n < s.up.length; n++) { const t = wireTrace(r, `u:${k}:${n}`); if (!t || t.end[0] !== 'c') continue; const e = splitEnd(t.end);
      s.up[n] = { core: e.id, port: e.n, ctype: t.ctype }; st.cables.push({ rack: r.id, type: 'net', to: e.id, ctype: t.ctype, up: n, port: e.n, sw: k }); } });
    syncNet(r);
  }
  // panel buttons, kits and moves: put modules in the ports that still need one, then plug the cable in.
  // buy: may buy missing modules (not in Pro networking). free: everything is in the box.
  function runWire(st, r, a, b, ctype, o) {
    o = o || {}; if (!endOk(st, r, a) || !endOk(st, r, b) || !freePort(st, r, a) || !freePort(st, r, b) || !joins(a, b)) return false;
    const m = needMod('s', ctype), miss = [a, b].filter(k => needMod(k, ctype) && modAt(st, r, k) !== m), from = m ? Math.min(miss.length, st.optics[m]) : 0, short = miss.length - from;
    if (!o.free && short && (st.pro || o.stockOnly)) return false;
    if (!o.free && st.money < WIRE_PRICE(b, ctype) + (short ? short * OPTICS[m].price : 0)) return false;
    miss.forEach(k => { const [home, slot] = modHome(st, r, k); if (o.free) { if (home[slot]) st.optics[home[slot]]++; home[slot] = m; } else fitModule(st, r.id, k, m); });
    return !!addWire(st, r.id, a, b, ctype, null, o.free);
  }
  function patchJack(st, devId, jack, k, port, ctype) { return patchPort(st, devId, jack, k, port, ctype, {}); }
  function patchPort(st, devId, jack, k, port, ctype, o) {
    const r = rackOf(st, devId), d = device(st, devId); if (!r || !d || cat(d.model).kind !== 'server') return false;
    k = swKeyOf(r, k); const s = sw(r, k); if (!s) return false; const key = j => `j:${d.id}:${j}`, pk = n => `s:${k}:${n}`;
    if (jack == null) jack = d.links.findIndex((L, j) => !wireAt(r, key(j))); if (!(jack >= 0 && jack < jackCount(d.model))) return false;
    if (port == null) port = s.ports.findIndex((p, n) => !wireAt(r, pk(n))); if (!(port >= 0 && port < s.ports.length) || wireAt(r, pk(port))) return false;
    const old = wireAt(r, key(jack)); if (old) removeWire(st, r.id, old.i);
    if (CABLES[ctype]) return runWire(st, r, key(jack), pk(port), ctype, o);
    // no type named: the fastest cable that works with the modules you have, else DAC, which needs none
    const best = bestCable(Math.min(nicGbps(d), cat(s.model).gbps));
    if (!CABLES[best].optic) return runWire(st, r, key(jack), pk(port), best, o);
    return runWire(st, r, key(jack), pk(port), best, Object.assign({ stockOnly: true }, o)) || runWire(st, r, key(jack), pk(port), 'dac', o);
  }
  function unpatchJack(st, devId, jack) { const r = rackOf(st, devId), w = r && wireAt(r, `j:${devId}:${jack}`); return w ? removeWire(st, r.id, w.i) : false; }
  // older one-cable calls: jack 1 into the primary switch
  function patchServer(st, devId, port, ctype) { return patchJack(st, devId, 0, 'A', port, ctype); }
  function unpatchServer(st, devId) { const r = rackOf(st, devId); return !!r && dropWires(st, r, w => isEnd(w, 'j:' + devId + ':')) > 0; }
  // management cables are purple, run by themselves and cost nothing
  function patchMgmt(st, devId, port) {
    const r = rackOf(st, devId), d = device(st, devId); if (!r || !r.mgmt || !d || cat(d.model).kind !== 'server') return false;
    if (port == null) port = r.mgmt.ports.indexOf(null); if (!(port >= 0 && port < r.mgmt.ports.length) || r.mgmt.ports[port]) return false;
    unpatchMgmt(st, devId); r.mgmt.ports[port] = d.id; d.mg = port; return true;
  }
  function unpatchMgmt(st, devId) { const r = rackOf(st, devId), d = device(st, devId); if (!r || !d || d.mg == null) return false; if (r.mgmt && r.mgmt.ports[d.mg] === d.id) r.mgmt.ports[d.mg] = null; d.mg = null; return true; }
  function mgmtUplink(st, rackId) { const r = rack(st, rackId); if (!r || !r.mgmt || r.mgmt.wired || !st.sites[r.site].gear.mgmtcore) return false; r.mgmt.wired = true; return true; }
  // plug in every management cable this rack is missing, and its line to the management core
  function autoMgmt(st, r) { if (!r.mgmt) return; r.bays.forEach(d => { if (d && d.mg == null) patchMgmt(st, d.id); }); mgmtUplink(st, r.id); }
  // even jacks go to a primary switch, odd jacks to a backup (when there is one). Extra switches take over when the first is full.
  function patchAll(st, rackId) { return patchRack(st, rackId); }
  function patchRack(st, rackId, free) { const r = rack(st, rackId); if (!r) return 0; let n = 0; const o = free ? { free: true } : {}; autoMgmt(st, r); if (!allSw(r).length) return 0;
    r.bays.forEach(d => { if (!d || cat(d.model).kind !== 'server') return; let did = false;
      for (let j = 0; j < jackCount(d.model); j++) { if (wireAt(r, `j:${d.id}:${j}`)) continue;
        const to = sideSw(r, j % 2 ? 'B' : 'A').find(([k, s]) => s.ports.some((p, q) => !wireAt(r, `s:${k}:${q}`))); if (to && patchPort(st, d.id, j, to[0], null, null, o)) did = true; }
      if (did) n++; }); return n; }
  // what the network gives one server right now
  function netOf(st, r, d) {
    if (d.legacyNet) { const up = rackUp(st, r); return { up, gbps: up ? Infinity : 0, dual: true, a: 1, b: 1 }; }
    let a = 0, b = 0; (d.links || []).forEach(L => { if (!L || !swUp(st, r, L.sw)) return; const g = linkGbps(r, d, L); if (swSide(r, L.sw) === 'A') a += g; else b += g; });
    const gbps = st.failover === 'share' ? a + b : a > 0 ? a : r.fo > 0 ? 0 : b;
    return { up: gbps > 0, gbps, dual: a > 0 && b > 0, a, b };
  }
  // Gbps a server needs to deliver everything its parts can do
  function bwNeed(d) { const s = spec(d), a = cat(d.model).app; return a === 'G' ? s.iops / 1000 : a === 'S' ? s.tb / 8 : s.iops / 5000; }
  function netFactor(st, r, d) { const n = netOf(st, r, d), need = bwNeed(d); return !n.up ? 0 : need > n.gbps ? n.gbps / need : 1; }
  function setFailover(st, mode) { if (!['standby', 'share'].includes(mode)) return false; st.failover = mode; say(st, mode === 'share' ? 'Network: primary and backup switches now share the load (double speed, half when one dies)' : 'Network: backup switches now wait on standby and take over after a few seconds'); return true; }
  // management: a server is managed when its purple cable reaches a powered management switch that is linked to the management core
  function managed(st, r, d) { return !!d && d.mg != null && !!r.mgmt && !r.mgmt.broken && !!r.mgmt.wired && !!st.sites[r.site].gear.mgmtcore && liveFeeds(st, r).length > 0; }
  function serverOp(st, devId, op, remote) {
    const r = rackOf(st, devId), d = device(st, devId); if (!r || !d || cat(d.model).kind !== 'server') return false;
    if (remote && !managed(st, r, d)) return false;
    if (op === 'reboot') { if (d.broken || d.buildLeft > 0) return false; d.hung = false; d.buildLeft = REBOOT_SECS; d.buildWhat = 'reboot'; }
    else if (op === 'off') { if (d.off) return false; d.off = true; } else if (op === 'on') { if (!d.off) return false; d.off = false; }
    else if (op === 'setup') { if (d.setup !== false || d.buildLeft > 0 || d.broken) return false; d.setup = true; d.buildLeft = perkOn(st, 'hands') ? Math.ceil(SETUP_SECS * 0.6) : SETUP_SECS; d.buildWhat = 'setup'; }
    else if (op === 'diag') { if (!d.broken || d.diag) return false; d.diag = true; say(st, `Diagnosed ${cat(d.model).name} in ${r.label}: the repair will cost half`, 'good'); }
    else return false;
    return true;
  }
  function setupAll(st, rackId, remote) { const r = rack(st, rackId); if (!r) return 0; let n = 0; r.bays.forEach(d => { if (d && serverOp(st, d.id, 'setup', remote)) n++; }); return n; }
  const allSw = r => [r.tor, r.torB].concat(r.xsw || []).filter(Boolean);
  function corePortFree(st, coreId, port) { if (!(port >= 0 && port < CORE_PORTS)) return false; const k = 'c:' + coreId + ':' + port; return !st.racks.some(r => wireAt(r, k)); }
  const nextCorePort = (st, coreId) => { for (let p = 0; p < CORE_PORTS; p++) if (corePortFree(st, coreId, p)) return p; return -1; };
  function syncNet(r) { r.net = []; r.netType = {}; allSw(r).forEach(s => s.up.forEach(u => { if (u && !r.net.includes(u.core)) { r.net.push(u.core); r.netType[u.core] = u.ctype; } })); }
  // Prebuilt servers cost the catalog price and ship with dual PSUs. Self-built: 75%, single PSU, assembled on site.
  const SELF_COST = 0.75, BUILD_SECS = 45;
  const selfPrice = m => Math.round(cat(m).price * SELF_COST);
  function installServer(st, rackId, model, bay, self, free) {
    const r = rack(st, rackId); if (!r || !unlocked(st, model)) return null;
    const n = uOf(model); if (bay == null) bay = freeU(r, n);
    if (bay < 0 || !fitsAt(r, bay, n)) return null;
    if (!free && !spend(st, self ? selfPrice(model) : cat(model).price)) return null;
    const d = mkDevice(st, model, self); if (self) { d.buildLeft = BUILD_SECS; d.buildWhat = 'build'; } r.bays[bay] = d; autoMgmt(st, r); return d;
  }
  const torModel = t => t === true ? 'tor1' : t;
  const cfgUnits = cfg => cfg.bays.reduce((a, b) => a + (b ? uOf(b.m) : 0), 0) + (cfg.tor ? 1 : 0) + (cfg.torB ? 1 : 0) + (cfg.mgmt ? 1 : 0);
  function kitPrice(cfg) { return cat(cfg.model).price + (cfg.tor ? cat(torModel(cfg.tor)).price : 0) + (cfg.torB ? cat(torModel(cfg.torB)).price : 0) + (cfg.mgmt ? cat('mgmt1').price : 0) + cfg.bays.reduce((a, b) => a + (b ? (b.self ? selfPrice(b.m) : cat(b.m).price) : 0), 0) + 150; }
  function orderKit(st, cfg, site) {
    if (!unlocked(st, cfg.model) || cfg.bays.some(b => b && !unlocked(st, b.m)) || cfgUnits(cfg) > RACK_U) return null;
    if (!spend(st, kitPrice(cfg))) return null;
    const k = { id: id(st, 'K'), cfg: JSON.parse(JSON.stringify(cfg)), site, readyAt: st.t + 20 }; st.kits.push(k);
    say(st, 'Rack kit ordered. Delivery to the loading dock in 20 s.'); return k;
  }
  function placeKit(st, kid, zone, slot) {
    const k = st.kits.find(x => x.id === kid); if (!k || st.t < k.readyAt || !slotFree(st, zone, slot) || zoneSite(zone) !== k.site) return null;
    const r = newRack(st, k.cfg.model, zone, slot); r.blanks = true; st.racks.push(r);
    [['tor', torModel(k.cfg.tor)], ['torB', torModel(k.cfg.torB)], ['mgmt', k.cfg.mgmt && 'mgmt1']].forEach(([key, m]) => { if (m) { r[key] = mkDevice(st, m); r[key].u = 0; r[key].u = freeUTop(r, 1) + 1; } });
    k.cfg.bays.forEach(b => { if (b) installServer(st, r.id, b.m, null, b.self, true); });
    patchRack(st, r.id, true);   // kit cables and modules are in the box
    st.kits = st.kits.filter(x => x !== k); say(st, 'Rack kit unpacked into ' + r.label + ' (blanking panels included)', 'good'); return r;
  }
  // side: 'A' primary (default) or 'B' backup, swapped in place when that switch is already there. 'XA' and 'XB' add one more
  // primary or backup switch. A management switch model has its own role. u = the unit to mount it in (left out = the highest free one).
  function installSwitch(st, rackId, model, side, u) {
    model = model || 'tor1'; const r = rack(st, rackId); if (!r || !unlocked(st, model)) return null; const mg = cat(model).kind === 'mgmt';
    if (mg ? r.mgmt : cat(model).kind !== 'switch') return null;
    const extra = !mg && (side === 'XA' || side === 'XB'), key = mg ? 'mgmt' : side === 'B' ? 'torB' : 'tor', k = side === 'B' ? 'B' : 'A', old = !extra && r[key];
    if (old && old.model === model) return null;
    const at = old ? old.u - 1 : u != null ? Math.round(u) - 1 : freeUTop(r, uOf(model)); if (!old && !fitsAt(r, at, uOf(model))) return null;
    if (!spend(st, cat(model).price)) return null;
    const s = mkDevice(st, model); s.u = at + 1; if (extra) { s.side = side[1]; (r.xsw = r.xsw || []).push(s); } else r[key] = s;
    if (mg) { autoMgmt(st, r); return s; }
    // a swap keeps every cable whose port exists on the new switch
    if (old) { const gone = e => e && e.startsWith(`s:${k}:`) && +e.split(':')[2] >= s.ports.length; dropWires(st, r, w => gone(w.a) || gone(w.b)); Object.keys(r.mods || {}).forEach(m => { if (gone(m)) modsBack(st, r, m); }); }
    rewire(st, r); return s;
  }
  // extra switches can work on the primary or the backup side
  function setSwitchSide(st, rackId, sid2, side) { const r = rack(st, rackId), s = r && (r.xsw || []).find(x => x.id === sid2); if (!s || !['A', 'B'].includes(side) || s.side === side) return false; s.side = side; return true; }
  /** Mount a 2U patch panel: the port on top is joined to the port under it, so a server and a switch can meet there. */
  function buyPanel(st, rackId, u, model) { model = model || 'panel1'; const r = rack(st, rackId); if (!r || !CATALOG[model] || cat(model).kind !== 'panel') return null; const n = uOf(model), at = u != null ? Math.round(u) - 1 : freeUTop(r, n);
    if (!fitsAt(r, at, n) || !spend(st, cat(model).price)) return null; const x = { id: id(st, 'N'), model, u: at + 1, age: 0 }; (r.gear = r.gear || []).push(x); say(st, `${cat(model).name} mounted in ${r.label} at U${at + 1}`, 'good'); return x; }
  function fitBlanks(st, rackId) { const r = rack(st, rackId); if (!r || r.blanks || !spend(st, BLANK_PRICE)) return false; r.blanks = true; say(st, 'Blanking panels fitted in ' + r.label); return true; }
  function turnRack(st, rackId) { const r = rack(st, rackId); if (!r || !spend(st, 100)) return false; r.face = -r.face; say(st, `Rack ${r.label} turned around`); return true; }
  function buyContainment(st, zid) { const z = ZONES.find(x => x.id === zid); if (!z || st.contain[zid] || st.level < CONTAIN_LVL || !st.zones[zid] || !spend(st, CONTAIN_PRICE)) return false; st.contain[zid] = true; say(st, z.name + ': cold-aisle containment doors installed', 'good'); return true; }
  function buyInfra(st, model, spot, site, side) {
    site = site || 'garage';
    if (!unlocked(st, model) || !st.sites[site].open) return null;
    if (!spend(st, cat(model).price)) return null;
    const c = cat(model);
    const x = { id: id(st, { ups: 'U', gen: 'G', cool: 'C', solar: 'P', battery: 'B', heat: 'H' }[c.kind]), model, kind: c.kind, age: 0, broken: false, tripped: false, fuel: 1, filter: 1, charge: c.kind === 'battery' ? 0.5 : 1, health: 1, state: c.prime ? 'run' : 'off', startLeft: 0, spot: spot || 0, site, load: 0 };
    if (c.kind === 'ups') { x.side = side === 'B' ? 'B' : 'A'; x.wired = false; } if (c.kind === 'cool') x.pipe = false; if (c.kind === 'gen' || c.kind === 'heat') x.wear = 0;
    st.infra.push(x); say(st, 'Installed ' + c.name); return x;
  }
  function buyNetGear(st, site, model) {
    const S = st.sites[site]; if (!S.open || !unlocked(st, model) || S.gear[model]) return false;
    if (model === 'spine2' && !S.gear.spine1) return false;
    if (!spend(st, cat(model).price)) return false; S.gear[model] = true; if (model === 'mgmtcore') st.racks.forEach(r => r.site === site && autoMgmt(st, r)); say(st, `${siteLabel(site)}: ${cat(model).name} installed`, 'good'); return true;
  }
  function buyFirewall(st, model, site, rackId, u) {
    model = model || 'fw1'; site = site || 'garage';
    const nu = uOf(model); let at = -1;
    // no rack named: pick one at this site by itself (one with a switch first, then the emptiest); the demarc wall is the fallback
    if (!rackId) { const pick = st.racks.filter(q => q.site === site && freeUTop(q, nu) >= 0).sort((a, b) => (b.tor ? 1 : 0) - (a.tor ? 1 : 0) || rackFreeU(b) - rackFreeU(a))[0]; if (pick) rackId = pick.id; }
    const r = rackId ? rack(st, rackId) : null;
    if (rackId) { if (!r || r.site !== site) return null; at = u != null ? u - 1 : freeUTop(r, nu); if (!fitsAt(r, at, nu)) return null; }
    if (!unlocked(st, model) || !st.sites[site].open || st.fws.filter(f => f.site === site).length >= 2 || !spend(st, cat(model).price)) return null;
    const f = { id: id(st, 'F'), model, site, broken: false, age: 0 }; st.fws.push(f);
    if (r) { f.rack = r.id; (r.gear = r.gear || []).push({ id: f.id, model, u: at + 1 }); say(st, `${cat(model).name} mounted in ${r.label} at U${at + 1}, cabled and powered from the rack`, 'good'); }
    const n = st.fws.filter(x => x.site === site).length; say(st, n === 2 ? `${cat(model).name} added: HA pair, the standby takes over if one fails` : `${cat(model).name} online`, 'good'); return f;
  }
  /** Mount a firewall that sits on the demarc wall into a rack (free), or take it back out. */
  function mountFirewall(st, fid, rackId, u) { const f = st.fws.find(x => x.id === fid), r = rack(st, rackId); if (!f || !r || r.site !== f.site) return false; const n = uOf(f.model);
    const at = u != null ? u - 1 : freeUTop(r, n, f.id); if (!fitsAt(r, at, n, f.id)) return false;
    st.racks.forEach(q => { if (q.gear) q.gear = q.gear.filter(x => x.id !== f.id); });
    f.rack = r.id; (r.gear = r.gear || []).push({ id: f.id, model: f.model, u: at + 1 }); say(st, `${cat(f.model).name} mounted in ${r.label} at U${at + 1}`, 'good'); return true; }
  function buyRackUps(st, rackId, u, model) { model = model || 'rups1'; const r = rack(st, rackId), n = uOf(model); if (!r || !unlocked(st, model) || rackUps(r).length >= 2) return null;
    const at = u != null ? u - 1 : freeU(r, n); if (!fitsAt(r, at, n) || !spend(st, cat(model).price)) return null;
    const x = { id: id(st, 'Y'), model, u: at + 1, charge: 1, age: 0, broken: false }; (r.gear = r.gear || []).push(x); say(st, `${cat(model).name} mounted in ${r.label} at U${at + 1}`, 'good'); return x; }
  /** Slide a server, firewall or rack UPS to another free spot in the same rack. u is the new bottom U (1 = lowest); leave it out for the lowest free space. */
  function moveDevice(st, devId, u) {
    for (const r of st.racks) {
      const i = r.bays.findIndex(d => d && d.id === devId), gx = (r.gear || []).find(x => x.id === devId); if (i < 0 && !gx) continue;
      const model = i >= 0 ? r.bays[i].model : gx.model, n = uOf(model), at = u != null ? Math.round(u) - 1 : freeU(r, n, devId);
      if (!fitsAt(r, at, n, devId)) return false; if (i >= 0) { if (at === i) return true; const d = r.bays[i]; r.bays[i] = null; r.bays[at] = d; } else gx.u = at + 1;
      say(st, `Moved ${cat(model).name} in ${r.label} to U${at + 1}`); return true; }
    for (const r of st.racks) { const s = rackSw(r).find(x => x.id === devId); if (!s) continue; const n = uOf(s.model), at = u != null ? Math.round(u) - 1 : freeUTop(r, n, devId);
      if (!fitsAt(r, at, n, devId)) return false; s.u = at + 1; say(st, `Moved ${cat(s.model).name} in ${r.label} to U${s.u}`); return true; }
    return false; }
  /** Slide servers, firewalls and rack UPSes down into the lowest gaps. Switches and patch panels stay where you mounted them. */
  function compactRack(st, rackId) { const r = rack(st, rackId); if (!r) return false; const items = [], stay = [];
    r.bays.forEach((d, i) => d && items.push({ at: i, d })); (r.gear || []).forEach(x => (cat(x.model).kind === 'panel' ? stay.push(x) : items.push({ at: x.u - 1, x }))); items.sort((a, b) => a.at - b.at);
    r.bays = Array(RACK_U).fill(null); r.gear = stay; items.forEach(it => { const at = freeU(r, uOf((it.d || it.x).model)); if (it.d) r.bays[at] = it.d; else { it.x.u = at + 1; r.gear.push(it.x); } }); return true; }
  function unlockZone(st, zid) {
    const z = ZONES.find(z => z.id === zid); if (!z || st.zones[zid] || st.level < z.lvl || !st.sites[z.site].open) return false;
    if (!spend(st, z.price)) return false; st.zones[zid] = true; say(st, z.name + ' unlocked', 'good'); return true;
  }
  function buyFloor(st, zid) {
    const z = ZONES.find(x => x.id === zid); if (!z || !st.zones[zid] || !st.sites[z.site].open || floorLeft(st, zid) < FLOOR_STEP) return false;
    if (!spend(st, floorPrice(st, zid))) return false;
    st.extra = st.extra || {}; st.extra[zid] = (st.extra[zid] || 0) + FLOOR_STEP;
    say(st, `${z.name}: floor extended to ${zoneSlots(st, zid)} rack slots`, 'good'); return true;
  }
  function buyOptic(st, kind, n) { n = n || 1; const o = OPTICS[kind]; if (!o || !spend(st, o.price * n)) return false; st.optics[kind] += n; return true; }
  // internet links. Pro networking: optics come from your stock. Simple: their price is added to the link.
  function useOptics(st, kind, n) {
    if (!kind) return true;
    if (st.pro) { if (st.optics[kind] < n) return false; st.optics[kind] -= n; return true; }
    return spend(st, OPTICS[kind].price * n);
  }
  const opticCost = (st, kind, n) => !kind || st.pro ? 0 : OPTICS[kind].price * n;

  // Cables: power (rack -> UPS, A then B), cool (rack -> cooler), net (rack -> core A/B, with a cable type).
  function cable(st, rackId, type, targetId, ctype, upPort, corePort, side) {
    const r = rack(st, rackId); if (!r) return false;
    if (type === 'power') { const u = infra(st, targetId); if (!u || u.kind !== 'ups' || u.site !== r.site) return false; const b = st.bus[r.zone + ':' + (u.side || 'A')]; if (!b || b.ups !== u.id) return false; return tapRack(st, rackId, u.side || 'A'); }
    else if (type === 'cool') { const a = infra(st, targetId); if (!a || a.kind !== 'cool' || a.site !== r.site) return false; if (!spend(st, 40)) return false; r.cool = targetId; st.cables = st.cables.filter(c => !(c.rack === rackId && c.type === 'cool')); }
    else if (type === 'net') {
      ctype = ctype || 'cat6'; const C = CABLES[ctype]; if (!C) return false;
      const T = sw(r, side); if (!T || !st.cores.some(c => c.id === targetId && c.site === r.site)) return false;
      const k = swKeyOf(r, side), up = upPort != null ? upPort : T.up.findIndex((u, i) => !wireAt(r, `u:${k}:${i}`)); if (!(up >= 0 && up < T.up.length)) return false;
      const cp = corePort != null ? corePort : nextCorePort(st, targetId);
      return runWire(st, r, `u:${k}:${up}`, `c:${targetId}:${cp}`, ctype);
    } else return false;
    st.cables.push({ rack: rackId, type, to: targetId });
    return true;
  }
  function unplug(st, rackId, type, targetId, side) {
    const r = rack(st, rackId); if (!r) return;
    if (type === 'power') { [0, 1].forEach(i => { if (r.feeds[i] === targetId) untapRack(st, rackId, i ? 'B' : 'A'); }); return; } else if (type === 'cool') r.cool = null;
    else { const T = sw(r, side); if (!T) return; const up = typeof targetId === 'number' ? targetId : T.up.findIndex(u => u && u.core === targetId), w = up >= 0 && wireAt(r, `u:${swKeyOf(r, side)}:${up}`); if (w) removeWire(st, rackId, w.i); return; }
    st.cables = st.cables.filter(c => !(c.rack === rackId && c.type === type && (type === 'cool' || c.to === targetId)));
  }

  // ---- ISPs -------------------------------------------------------------
  const hasGear = (S, g) => !g || S.gear[g] || (g === 'agg1' && (S.gear.spine1 || S.gear.spine2)) || (g === 'spine1' && S.gear.spine2);
  function linkCheck(st, site, prov, gbps) {
    const P = PROVIDERS[prov], S = st.sites[site], T = TIERS[gbps], why = [];
    if (!P || !T || !P.tiers.includes(gbps)) return { ok: false, why: ['Not sold by this provider'] };
    if (P.sites && !P.sites.includes(site)) why.push('Not available at this site');
    if (st.level < P.lvl) why.push('Provider needs level ' + P.lvl);
    if (st.level < T.lvl) why.push(gbps + 'G needs level ' + T.lvl);
    if (!hasGear(S, T.gear)) why.push('Needs ' + cat(T.gear).name);
    return { ok: !why.length, why };
  }
  function addLink(st, site, prov, gbps) {
    const S = st.sites[site]; if (!S.open || S.isp.length >= 2) return false;
    if (!linkCheck(st, site, prov, gbps).ok) return false;
    const P = PROVIDERS[prov]; if (st.money < P.setup[gbps] + opticCost(st, ISP_OPTIC[gbps], 2)) return false;
    if (!useOptics(st, ISP_OPTIC[gbps], 2)) return false; spend(st, P.setup[gbps]);
    S.isp.push({ prov, gbps, up: true, left: 0 }); say(st, `${P.name} ${gbps}G lit at ${siteLabel(site)}`, 'good'); return true;
  }
  function upgradeLink(st, site, i, gbps) {
    const L = st.sites[site].isp[i]; if (!L || gbps <= L.gbps || !linkCheck(st, site, L.prov, gbps).ok) return false;
    const P = PROVIDERS[L.prov]; if (st.money < P.setup[gbps] + opticCost(st, ISP_OPTIC[gbps], 2)) return false; if (!useOptics(st, ISP_OPTIC[gbps], 2)) return false; spend(st, P.setup[gbps]);
    L.gbps = gbps; say(st, `${P.name} upgraded to ${gbps}G`, 'good'); return true;
  }
  function dropLink(st, site, i) { const S = st.sites[site]; if (!S.isp[i]) return false; const L = S.isp.splice(i, 1)[0]; say(st, `Cancelled ${PROVIDERS[L.prov].name} ${L.gbps}G`); return true; }
  const siteCap = (st, site) => st.sites[site].isp.reduce((a, L) => a + (L.up ? L.gbps : 0), 0);
  const fwPowered = (st, f) => { if (!f.rack) return true; const r = rack(st, f.rack); return !!r && (feedLive(st, r, 0) || feedLive(st, r, 1)); };
  const fwUp = (st, site) => st.fws.filter(f => f.site === site && !f.broken && fwPowered(st, f));
  const fwGbps = (st, site) => { const up = fwUp(st, site); return up.length ? Math.max(...up.map(f => cat(f.model).gbps)) : 0; };
  // racks over 4 at a site need aggregation, over 12 need spine
  function gearRackLimit(st, site) { const G = st.sites[site].gear; return G.spine1 || G.spine2 ? 999 : G.agg1 ? 12 : 4; }

  // ---- sites -----------------------------------------------------------
  function siteGoals(st, sid) {
    const online = site => st.racks.filter(r => r.site === site && !rackStatus(st, r)).length;
    const up = st.upHist.length ? st.upHist.reduce((a, b) => a + b, 0) / st.upHist.length : 0;
    if (sid === 'warehouse') return [
      { label: 'Company level 3', ok: st.level >= 3 }, { label: '$25,000 to buy the lease', ok: st.money >= 25000 },
      { label: '2 racks online in the Garage', ok: online('garage') >= 2 }, { label: '1 customer at 100%', ok: st.customers.some(c => c.apps.every(a => a.ok)) } ];
    if (sid === 'edge') return [
      { label: 'Company level 5', ok: st.level >= 5 }, { label: '$60,000 to buy the site', ok: st.money >= 60000 },
      { label: 'A technician on the team (it is a long drive)', ok: (st.staff.techs || 0) >= 1 }, { label: '4 racks online across sites', ok: st.racks.filter(r => !rackStatus(st, r)).length >= 4 } ];
    if (sid === 'hall') return [
      { label: 'Company level 7', ok: st.level >= 7 }, { label: '$150,000 to buy the hall', ok: st.money >= 150000 },
      { label: '8 racks online across sites', ok: st.racks.filter(r => !rackStatus(st, r)).length >= 8 }, { label: '99% uptime over the last day (' + (up * 100).toFixed(1) + '%)', ok: up >= 0.99 && st.upHist.length >= DAY } ];
    return [];
  }
  function openSite(st, sid) {
    const si = SITES.find(x => x.id === sid); if (!si || st.sites[sid].open) return false;
    if (!siteGoals(st, sid).every(g => g.ok)) return false; if (!spend(st, si.price)) return false;
    Object.assign(st.sites[sid], siteState(true, sid), { fiber: st.sites[sid].fiber }); ZONES.filter(z => z.site === sid && !z.price).forEach(z => st.zones[z.id] = true);
    say(st, si.name + ' is yours. Your other sites keep running.', 'good'); return true;
  }
  function buyFiber(st, sid) { const s2 = st.sites[sid]; if ((SITES.find(x => x.id === sid) || {}).far) return false; if (!s2.open || s2.fiber >= 2 || !spend(st, FIBER_PRICE)) return false; s2.fiber++; say(st, `${siteLabel(sid)}: fiber backbone ${s2.fiber === 1 ? 'A' : 'B'} lit`, 'good'); return true; }

  // ---- customers & network -------------------------------------------
  function signCustomer(st, cid, site) {
    site = site || 'garage';
    const def = CUSTOMERS.find(c => c.id === cid); if (!def || !st.leads.includes(cid) || st.rep < def.rep) return null;
    const n = (st.custN = (st.custN || 0) + 1);
    const cu = { id: cid, name: def.name, pay: def.pay, signedAt: st.t, n, site,
      apps: def.apps.map(([type, need], i) => ({ type, need, vlan: 100 + ((n * 37 + i * 211) % 800), net: `${[69, 172, 59, 48, 25][(n + i) % 5]}.${n * 3 + i}.${10 + i}.0/27`, delivered: 0, ok: false, subnet: false, ruleOk: false, sshOk: false })),
      reqs: def.reqs.map(r => Object.assign({ open: false, done: false, appearAt: st.t + 90 }, r)), unmetFor: 0,
      office: `203.0.113.${10 + n * 7}/32`,
      sla: { target: def.sla, start: st.t + SLA_GRACE, upT: 0, totT: 0, renewals: 0, misses: 0, income: 0 } };
    cu.brand = nextBrand(st, cu.name); st.customers.push(cu); st.leads = st.leads.filter(x => x !== cid); st.stats.signed = (st.stats.signed || 0) + 1;
    say(st, `Signed ${def.name} (${cu.apps.map(a => APPS[a.type].name).join(', ')}) · SLA ${def.sla}% for ${SLA_TERM / DAY} days`, 'good');
    return cu;
  }
  function serverIp(cu, appIdx, k) { return `10.${cu.n}.${(appIdx + 1) * 10}.${11 + k}`; }
  const targetsOf = d => [d.assign, ...(d.vms || [])].filter(Boolean);
  const servesApp = (d, cid, ai) => targetsOf(d).some(t => t !== 'agent' && t.cust === cid && t.app === ai);
  // assign a device: target = {cust, app} | 'agent' | null (idle, rents on spot market)
  function assign(st, devId, target, pool) {
    const d = device(st, devId); if (!d) return false;
    if (target && target !== 'agent') { const cu = st.customers.find(c => c.id === target.cust); if (!cu || !cu.apps[target.app]) return false; if (cu.apps[target.app].type !== cat(d.model).app) return false; }
    if (target === 'agent' && cat(d.model).app !== 'G') return false;
    d.assign = target; if (target === 'agent' || !target) d.vms = []; d.pool = pool || 'shared'; return true;
  }
  // VMs: from level 4 a server can be split across several customer apps (up to its RAM's VM count)
  function addVM(st, devId, target) {
    const d = device(st, devId); if (!d || st.level < VM_LEVEL || !d.assign || d.assign === 'agent') return false;
    if (targetsOf(d).length >= spec(d).vms) return false;
    const cu = st.customers.find(c => c.id === target.cust); if (!cu || !cu.apps[target.app] || cu.apps[target.app].type !== cat(d.model).app) return false;
    if (servesApp(d, target.cust, target.app)) return false;
    d.vms.push(target); return true;
  }
  function removeVM(st, devId, i) { const d = device(st, devId); if (!d || !d.vms[i]) return false; d.vms.splice(i, 1); return true; }
  function autoAssignRack(st, rackId) {
    const r = rack(st, rackId); let n = 0;
    r.bays.forEach(d => { if (!d || d.assign) return; const ty = cat(d.model).app;
      for (const cu of st.customers) { if (!reach(st, r.site, cu.site)) continue; const i = cu.apps.findIndex((a, k) => a.type === ty && supplyFor(st, cu, k, true, true) < a.need); if (i >= 0) { d.assign = { cust: cu.id, app: i }; d.pool = 'shared'; n++; return; } }
    });
    return n;
  }
  function createSubnet(st, cid, appIdx) { const cu = st.customers.find(c => c.id === cid); if (!cu) return false; cu.apps[appIdx].subnet = true; say(st, `Router: new subnet VLAN ${1000 + cu.n * 10 + appIdx} -> wall VLAN ${cu.apps[appIdx].vlan}`); return true; }

  // ---- firewall rules ---------------------------------------------------
  // rule: { site, action: 'allow'|'deny', proto: 'tcp'|'udp'|'any', port: number|'any', src: cidr|'any', dst: 'cust:app'|'any' }
  function addRule(st, rule) {
    if (!st.fws.some(f => f.site === rule.site)) return null;
    const r = Object.assign({ id: id(st, 'r') }, rule); st.rules.push(r);
    say(st, `Firewall ${siteLabel(rule.site)}: ${r.action.toUpperCase()} ${r.proto.toUpperCase()} ${r.port} from ${r.src} to ${r.dst === 'any' ? 'any' : r.dstName || r.dst}`);
    st.attacks.filter(a => a.open && a.site === rule.site && r.action === 'deny' && r.src === a.src && (r.proto === 'any' || r.proto === a.proto)).forEach(a => { a.open = false; st.money += 1500; st.xp += 100; say(st, `Blocked the scan from ${a.src}: +$1,500`, 'good'); });
    refreshRuleFlags(st); return r;
  }
  function removeRule(st, rid) { st.rules = st.rules.filter(r => r.id !== rid); refreshRuleFlags(st); }
  function hasRule(st, site, w) { return st.rules.some(r => r.site === site && r.action === w.action && (r.proto === w.proto || r.proto === 'any') && (r.port === w.port || r.port === 'any') && (r.src === w.src || (r.src === 'any' && w.src === 'any')) && r.dst === w.dst); }
  function refreshRuleFlags(st) {
    st.customers.forEach(cu => cu.apps.forEach((a, i) => {
      a.ruleOk = hasRule(st, cu.site, { action: 'allow', proto: 'tcp', port: 443, src: 'any', dst: cu.id + ':' + i });
      a.sshOk = hasRule(st, cu.site, { action: 'allow', proto: 'tcp', port: 22, src: cu.office, dst: cu.id + ':' + i });
    }));
  }
  function addRule443(st, cid, appIdx) { const cu = st.customers.find(c => c.id === cid); if (!cu) return false; return !!addRule(st, { site: cu.site, action: 'allow', proto: 'tcp', port: 443, src: 'any', dst: cid + ':' + appIdx, dstName: cu.name + ' app ' + appIdx }); }
  function addRuleSsh(st, cid, appIdx) { const cu = st.customers.find(c => c.id === cid); if (!cu) return false; return !!addRule(st, { site: cu.site, action: 'allow', proto: 'tcp', port: 22, src: cu.office, dst: cid + ':' + appIdx, dstName: cu.name + ' app ' + appIdx }); }
  function blockAttack(st, aid) { const a = st.attacks.find(x => x.id === aid); if (!a || !a.open) return false; return !!addRule(st, { site: a.site, action: 'deny', proto: a.proto, port: 'any', src: a.src, dst: 'any' }); }

  // ---- AI products (Agent Ops) ----------------------------------------
  // Agent Ops drives its GPU nodes over the management network, so it skips unmanaged servers
  function gpuAgentSupply(st) { let s = 0; eachOnline(st, (d, r) => { if (d.assign === 'agent' && managed(st, r, d)) s += spec(d).iops * netFactor(st, r, d); }); return s; }
  function startProject(st, kind) {
    const p = AGENT_OPS[kind]; if (!p) return null;
    const busy = st.projects.filter(x => !x.done).reduce((a, x) => a + AGENT_OPS[x.kind].needG, 0);
    if (gpuAgentSupply(st) - busy < p.needG) return null;
    const pr = { id: id(st, 'P'), kind, left: p.secs, boost: 0, done: false, failed: false }; st.projects.push(pr);
    say(st, 'Agent Ops: started ' + p.name); return pr;
  }
  function boostProject(st, pid, quality) { const p = st.projects.find(x => x.id === pid); if (p && !p.done) p.boost = Math.min(1, p.boost + quality * 0.5); }

  // ---- upkeep ---------------------------------------------------------
  function repairCost(model) { return Math.round(cat(model).price * 0.15); }
  function rackGear(st, did) { for (const r of st.racks) { const x = (r.gear || []).find(q => q.id === did && cat(q.model).kind === 'rackups'); if (x) return x; } return null; }
  function findAny(st, did) { return device(st, did) || rackGear(st, did) || infra(st, did) || st.cores.find(c => c.id === did) || st.fws.find(f => f.id === did); }
  function repair(st, devId) {
    const d = findAny(st, devId); if (!d || !d.broken) return false;
    const cost = Math.round((d.model ? repairCost(d.model) : 400) * (d.diag ? 0.5 : 1)); if (!spend(st, cost)) return false; delete d.diag;
    d.broken = false; st.stats.repairs = (st.stats.repairs || 0) + 1; d.age = Math.round(d.age * 0.5); if (d.tripped !== undefined) d.tripped = false; say(st, 'Repaired ' + (d.model ? cat(d.model).name : d.name), 'good'); return true;
  }
  // a core switch that locked up comes back with a reboot (the crew catches the green on the client, the fix happens here)
  function rebootCore(st, coreId) {
    const c = st.cores.find(x => x.id === coreId); if (!c || !c.broken) return false;
    c.broken = false; c.age = 0; delete c.diag; say(st, c.name + ' rebooted and back online', 'good'); return true;
  }
  function replace(st, devId) { const d = findAny(st, devId); if (!d || !d.model) return false; if (!spend(st, Math.round(cat(d.model).price * 0.6))) return false; d.broken = false; d.age = 0; if (d.fuel !== undefined) { d.fuel = 1; d.filter = 1; d.tripped = false; d.health = 1; } say(st, 'Replaced ' + cat(d.model).name + ' with new stock', 'good'); return true; }
  // top a generator up from the site's yard tank right now (it also refills by itself, slowly)
  function refuel(st, gid) { const g = infra(st, gid); if (!g || g.kind !== 'gen' || !cat(g.model).fuelUse) return false; const S = st.sites[g.site], per = cat(g.model).kw / TANK_KW[g.site]; const take = Math.min(1 - g.fuel, S.tank / per); if (take <= 0) return false; g.fuel += take; S.tank = Math.max(0, S.tank - take * per); return true; }
  function swapFilter(st, aid) { const a = infra(st, aid); if (!a || a.kind !== 'cool' || !spend(st, 60)) return false; a.filter = 1; return true; }
  function swapBattery(st, uid) { const u = infra(st, uid); if (!u || u.kind !== 'ups' || !spend(st, Math.round(cat(u.model).price * 0.2))) return false; u.health = 1; say(st, 'Fresh battery strings in ' + uid, 'good'); return true; }
  function resetBreaker(st, xid) { const x = infra(st, xid); if (!x || !x.tripped) return false; x.tripped = false; return true; }
  const resetGenerator = resetBreaker;
  function testGenerators(st, site) { const gs = st.infra.filter(g => g.site === site && g.kind === 'gen' && !g.broken && !cat(g.model).prime); gs.forEach(g => { g.state = 'starting'; g.startLeft = cat(g.model).start; g.test = 30 + cat(g.model).start; }); return gs.length > 0; }
  // ---- technicians: each one has a skill, a home site and a level that grows with every repair ----
  const TECH_SKILLS = { hw: 'Hardware', net: 'Network', pwr: 'Power and cooling' }, TECH_NAMES = ['Riley', 'Sam', 'Jordan', 'Casey', 'Morgan', 'Alex', 'Taylor', 'Quinn', 'Avery', 'Drew', 'Jamie', 'Reese'];
  const TECH_MAX_LVL = 5, TECH_XP = 4, TECH_RETRAIN = 1500, TECH_MAX = 12;
  function team(st) { const S = st.staff; S.team = S.team || []; while (S.team.length < (S.techs || 0)) { const n = (S.teamN = (S.teamN || 0) + 1); S.team.push({ id: 'K' + n, name: TECH_NAMES[(n - 1) % TECH_NAMES.length], skill: ['hw', 'net', 'pwr'][(n - 1) % 3], site: 'any', xp: 0, lvl: 1 }); } S.techs = S.team.length; return S.team; }
  function hireTech(st, skill, site) { const T = team(st); if (T.length >= TECH_MAX) return null; const n = (st.staff.teamN = (st.staff.teamN || 0) + 1);
    const k = { id: 'K' + n, name: TECH_NAMES[(n - 1) % TECH_NAMES.length], skill: TECH_SKILLS[skill] ? skill : 'hw', site: st.sites[site] && st.sites[site].open ? site : 'any', xp: 0, lvl: 1 };
    T.push(k); st.staff.techs = T.length; say(st, `Hired ${k.name}, a ${TECH_SKILLS[k.skill].toLowerCase()} technician ($${TECH_SALARY}/s)`); return k; }
  function assignTech(st, tid, site) { const k = team(st).find(x => x.id === tid); if (!k || !(site === 'any' || (st.sites[site] && st.sites[site].open))) return false; k.site = site; return true; }
  function trainTech(st, tid, skill) { const k = team(st).find(x => x.id === tid); if (!k || !TECH_SKILLS[skill] || k.skill === skill || !spend(st, TECH_RETRAIN)) return false; k.skill = skill; say(st, `${k.name} retrained as a ${TECH_SKILLS[skill].toLowerCase()} technician`, 'good'); return true; }
  function fireTech(st, tid) { const T = team(st), i = T.findIndex(x => x.id === tid); if (i < 0) return false; const k = T[i]; T.splice(i, 1); st.staff.techs = T.length; st.techJobs = (st.techJobs || []).filter(j => j.tech !== tid); say(st, `${k.name} left the company`); return true; }
  // seconds one technician needs for one repair: the right skill and a higher level are faster, covering every site is slower
  function techSecs(k, kind) { return Math.max(5, Math.round((k.skill === kind ? 12 : 20) * (1 - 0.1 * (k.lvl - 1)) + (k.site === 'any' ? 4 : 0))); }
  function tickTechs(st, broken) {
    const T = team(st); st.techJobs = (st.techJobs || []).filter(j => T.some(k => k.id === j.tech));
    st.techJobs = st.techJobs.filter(j => { if (--j.left > 0) return true; const k = T.find(x => x.id === j.tech);
      if (repair(st, j.id) && k) { k.xp++; k.jobs = (k.jobs || 0) + 1; if (perkOn(st, 'mentor')) k.xp += 0.5; if (k.lvl < TECH_MAX_LVL && k.xp >= TECH_XP * k.lvl) { k.xp = 0; k.lvl++; say(st, `${k.name} reached level ${k.lvl}: repairs are faster`, 'good'); } } return false; });
    const open = broken.filter(b => !st.techJobs.some(j => j.id === b.id));
    // first every free technician takes a job in their own skill, then the rest take whatever is left
    [true, false].forEach(own => T.filter(k => !st.techJobs.some(j => j.tech === k.id)).sort((a, b) => b.lvl - a.lvl).forEach(k => {
      const b = open.find(x => !x.taken && (k.site === 'any' || k.site === x.site) && (!own || x.kind === k.skill)); if (!b) return;
      b.taken = true; st.techJobs.push({ id: b.id, left: techSecs(k, b.kind), tech: k.id }); }));
  }

  // ---- lookups --------------------------------------------------------
  function rack(st, rid) { return st.racks.find(r => r.id === rid); }
  function infra(st, iid) { return st.infra.find(x => x.id === iid); }
  function device(st, did) { for (const r of st.racks) { for (const s of rackSw(r)) if (s.id === did) return s; for (const d of r.bays) if (d && d.id === did) return d; } return null; }
  function rackOf(st, did) { return st.racks.find(r => rackSw(r).some(s => s.id === did) || r.bays.some(d => d && d.id === did)); }
  const upsLive = u => !!u && !u.broken && !u.tripped && !u.out;
  // feeds: [A, B]. A dual-PSU server runs on either; a single-PSU server only on A.
  const rawFeed = (st, r, i) => upsLive(infra(st, r.feeds[i])) && !((r.taps || {})[i ? 'B' : 'A'] || {}).trip;
  // a rack UPS that is holding the rack counts as a live A feed
  const feedLive = (st, r, i) => rawFeed(st, r, i) || (i === 0 && !!r.hold);
  const liveFeeds = (st, r) => [0, 1].filter(i => feedLive(st, r, i)).map(i => infra(st, r.feeds[i]));
  const rackUps = r => (r.gear || []).filter(x => cat(x.model).kind === 'rackups');
  function tickRackUps(st, r) { const list = rackUps(r); if (!list.length) { r.hold = false; return; }
    const fed = rawFeed(st, r, 0) || rawFeed(st, r, 1), was = r.hold;
    const ok = list.filter(x => !x.broken && x.charge > 0), cap = ok.reduce((a, x) => a + cat(x.model).kw, 0);
    if (fed) { r.hold = false; list.forEach(x => { if (!x.broken) x.charge = Math.min(1, x.charge + 1 / (cat(x.model).batt * 4)); }); return; }
    r.hold = false; const kw = rackWatts(r) / 1000;   // measured with the hold off, so servers that are down do not count
    if (r.feeds.some(f => f) && ok.length && kw <= cap) { r.hold = true; ok.forEach(x => { x.charge = Math.max(0, x.charge - 1 / cat(x.model).batt); }); if (!was) say(st, `Rack ${r.label}: feed lost, the rack UPS is holding it for a few minutes`, 'warn'); }
    else if (was) say(st, `Rack ${r.label}: rack UPS is empty`, 'bad'); }
  function powered(st, r, d) { const A = feedLive(st, r, 0), B = feedLive(st, r, 1); return d && d.psu === 1 ? A : A || B; }

  // Why is a rack down? '' = online.
  function rackStatus(st, r) {
    if (!r.feeds.some(f => f)) return 'No power cable';
    if (!liveFeeds(st, r).length) { const u = infra(st, r.feeds[0] || r.feeds[1]); if (Object.values(r.taps || {}).some(t => t && t.trip)) return 'Tap box breaker tripped'; return u && u.tripped ? 'UPS tripped (overload)' : u && u.broken ? 'UPS failed' : 'Power lost (UPS battery empty)'; }
    if (!r.cool) return 'No cooling line';
    if (r.hot) return 'Thermal shutdown';
    if (!allSw(r).length) return 'No ToR switch'; if (allSw(r).every(s => s.broken)) return 'ToR switch failed';
    if (!r.net.length) return 'No network uplink';
    if (!rackUp(st, r)) return 'Uplink core down';
    const order = st.racks.filter(x => x.site === r.site && x.net.length && allSw(x).length && x.feeds.some(f => f) && x.cool); const lim = gearRackLimit(st, r.site);
    if (order.indexOf(r) >= lim) return lim === 4 ? 'Needs an aggregation switch (over 4 racks)' : 'Needs spine switches (over 12 racks)';
    return '';
  }
  function devWatts(d) { if (!d || d.broken || d.off || (d.buildLeft > 0 && d.buildWhat !== 'reboot' && d.buildWhat !== 'setup')) return 0; return spec(d).watts * (0.35 + 0.65 * (d.util || 0)); }
  const swWatts = r => rackSw(r).reduce((a, s) => a + (!s.broken ? cat(s.model).watts : 0), 0);
  const gearWatts = (st, r) => (r.gear || []).reduce((a, x) => { const c = cat(x.model); if (c.kind !== 'firewall') return a; const f = st && st.fws.find(q => q.id === x.id); return a + (f && f.broken ? 0 : c.watts || 0); }, 0);
  function rackWatts(r) { let w = swWatts(r) + gearWatts(null, r); r.bays.forEach(d => { w += devWatts(d); }); return w; }
  const rackWrong = r => r.face !== ROW_FACE[ZONES.find(x => x.id === r.zone).row];
  function rackHeat(st, r) { // heat kW this rack sheds, after airflow effects
    const used = usedU(r), empty = RACK_U - used;
    const blank = r.blanks || !used ? 1 : 1 + 0.4 * empty / RACK_U;
    const cont = st.contain[r.zone] ? 1 / 1.3 : 1;
    const fans = r.bays.reduce((a, d) => a + devWatts(d) * (1 - PARTS.fan[(d && d.parts && d.parts.fan) || 0].heat), 0);
    return (rackWatts(r) - fans) / 1000 * cat(r.model).heatMul * blank * (rackWrong(r) ? 1.4 : 1) * cont;
  }
  function eachOnline(st, fn) { st.racks.forEach(r => { if (rackStatus(st, r)) return; r.bays.forEach((d, i) => { if (d && !d.broken && !(d.buildLeft > 0) && d.setup !== false && !d.off && !d.hung && powered(st, r, d) && netOf(st, r, d).up) fn(d, r, i); }); }); }
  function reach(st, a, b) { return a === b || (st.sites[a].fiber > 0 && st.sites[b].fiber > 0); }
  const sitePremium = site => (SITES.find(x => x.id === site) || {}).premium || 1;
  // what one device gives one app: VMs split it evenly; rack and site network bottlenecks slow it
  function supplyFor(st, cu, ai, includeOffline, raw) {
    let s = 0; const a = cu.apps[ai], ty = a.type;
    const strict = !raw && cu.sla && cu.sla.target >= 99.99 && !cu.legacy;   // top customers only accept servers wired to both switches
    const add = (d, r) => { if (r && !reach(st, r.site, cu.site)) return; if (!servesApp(d, cu.id, ai)) return; if (strict && !netOf(st, r, d).dual) return;
      const sp = spec(d), n = Math.max(1, targetsOf(d).length); let v = (ty === 'S' ? sp.tb : sp.iops) / n;
      if (!raw) { v *= netFactor(st, r, d) * (r.netF ?? 1) * (st.sites[r.site].netF ?? 1); if (a.ruleOk) v *= fwUp(st, cu.site).length ? (st.sites[cu.site].fwF ?? 1) : 0; }
      s += v; };
    if (includeOffline) st.racks.forEach(r => r.bays.forEach(d => d && add(d, r))); else eachOnline(st, add);
    return Math.round(s);
  }
  function dedicatedFor(st, cu, ai) { let s = 0; eachOnline(st, (d, r) => { if (reach(st, r.site, cu.site) && d.assign && d.assign.cust === cu.id && d.assign.app === ai && d.pool === 'dedicated') s += spec(d).iops; }); return s; }

  // move a customer's servers into a dedicated pool until the subnet request's IOPS are covered
  function dedicate(st, cid, ai) {
    const cu = st.customers.find(c => c.id === cid); if (!cu) return false; const rq = cu.reqs.find(r => r.app === +ai && r.kind === 'subnet'); if (!rq) return false;
    let need = rq.need - dedicatedFor(st, cu, +ai);
    st.racks.forEach(r => r.bays.forEach(d => { if (need > 0 && d && d.assign && d.assign.cust === cid && d.assign.app === +ai && d.pool !== 'dedicated') { d.pool = 'dedicated'; need -= spec(d).iops; } }));
    return true;
  }
  function reqMet(st, cu, rq) {
    const a = cu.apps[rq.app]; const fw = fwUp(st, cu.site).length > 0;
    if (rq.kind === 'internet') return { route: a.subnet, rule: a.ruleOk, reach: fw, ok: a.subnet && a.ruleOk && fw };
    if (rq.kind === 'ssh') return { rule: a.sshOk, reach: fw, ok: a.sshOk && fw };
    if (rq.kind === 'subnet') { const ded = dedicatedFor(st, cu, rq.app); return { route: a.subnet, iops: ded, ok: a.subnet && ded >= rq.need }; }
    if (rq.kind === 'storage') { return { tb: a.delivered, ok: a.delivered >= a.need }; }
    return { ok: true };
  }

  function levelFor(xp) { let l = 1; for (let i = 1; i < LEVEL_XP.length; i++) if (xp >= LEVEL_XP[i]) l = i; return l; }

  // ---- the tick -------------------------------------------------------
  function tick(st) {
    if (st.v !== 4) migrate(st);
    if (!st.sites.edge) addSites(st);
    if (!st.trays) { st.trays = {}; ZONES.forEach(z => { if (st.zones[z.id]) st.trays[z.id] = 2; }); }   // older saves keep full trays over the rows they already run
    st.t++; st.events = st.events || [];
    st.stats = st.stats || {}; if (!st.rs) st.rs = 7;
    const R = () => (st.rs = (Math.imul(st.rs, 1664525) + 1013904223) >>> 0) / 4294967296, fm = st.failMul || 1, SE = season(st), TR = traffic(st);
    tickEvents(st, R);
    st.racks.forEach(r => r.bays.forEach((d, i) => { if (d && d.buildLeft > 0 && --d.buildLeft === 0) say(st, `${cat(d.model).name} in ${r.label} U${i + 1} ${{ upgrade: 'upgraded', reboot: 'rebooted', setup: 'set up and ready' }[d.buildWhat] || 'assembled'}`, d.buildWhat === 'reboot' ? 'info' : 'good'); }));
    tickYard(st);
    (st.kits || []).forEach(k => { if (st.t === k.readyAt) say(st, 'Rack kit delivered to the loading dock', 'good'); });

    // 1. server load: customer demand follows the time of day
    st.racks.forEach(r => r.bays.forEach(d => { if (d) d.util = 0; }));
    st.customers.forEach(cu => cu.apps.forEach((a, i) => { const sup = supplyFor(st, cu, i, true, true); const u = sup ? Math.min(1, a.need * TR / sup) : 0; a.util = u;
      st.racks.forEach(r => r.bays.forEach(d => { if (d && servesApp(d, cu.id, i)) d.util = Math.min(1, d.util + u / Math.max(1, targetsOf(d).length)); })); }));
    const agentBusy = st.projects.some(p => !p.done);
    st.racks.forEach(r => r.bays.forEach(d => { if (!d) return; if (d.assign === 'agent') d.util = agentBusy ? 0.95 : 0.3; else if (!d.assign) d.util = 0.5; }));

    // 2. power, per site: grid -> UPS (batteries) -> racks; generators start when the grid drops
    SITES.forEach(si => {
      const S = st.sites[si.id]; if (!S.open) return;
      const gens = st.infra.filter(g => g.site === si.id && g.kind === 'gen'), upsList = st.infra.filter(u => u.site === si.id && u.kind === 'ups');
      if (S.grid.up) { if (R() < 0.00035 * fm * (fm > 2 ? 2 : 1)) { S.grid.up = false; S.grid.left = 40 + Math.floor(R() * 80); say(st, `${si.name}: utility grid outage! UPS batteries are holding the load`, 'bad'); st.events.push({ type: 'blackout', site: si.id });
          gens.filter(g => !g.broken && !cat(g.model).prime && g.state === 'off').forEach(g => { g.state = 'starting'; g.startLeft = cat(g.model).start; }); } }
      else if (--S.grid.left <= 0) { S.grid.up = true; say(st, `${si.name}: grid power is back`, 'good'); st.events.push({ type: 'grid', site: si.id }); }
      upsList.forEach(u => u.load = 0);
      st.racks.filter(r => r.site === si.id).forEach(r => { tickRackUps(st, r); const live = [0, 1].filter(i => rawFeed(st, r, i)); if (!live.length) return;
        let w = swWatts(r) + gearWatts(st, r), onA = 0; const aLive = live.includes(0);
        r.bays.forEach(d => { if (!d) return; if (d.psu === 1) { if (aLive) onA += devWatts(d); } else w += devWatts(d); });
        live.forEach(i => { const kw = (w / live.length + (i === 0 ? onA : 0)) / 1000, k = i ? 'B' : 'A', tap = (r.taps || {})[k]; infra(st, r.feeds[i]).load += kw;
          if (tap && kw > TAPS[tap.t].kw) { tap.trip = true; say(st, `Rack ${r.label}: tap box ${k} tripped (${kw.toFixed(1)} of ${TAPS[tap.t].kw} kW). Fit a bigger tap box or move load.`, 'bad'); } }); });
      const load = upsList.reduce((a, u) => a + u.load, 0), PW = S.pw;
      const onGen = ['A', 'B'].some(k => PW[k].pos === 'gen');
      gens.forEach(g => { if (g.broken) { g.state = 'off'; return; } const c = cat(g.model);
        if (g.state === 'starting' && --g.startLeft <= 0) { if (g.fuel <= 0) { g.state = 'off'; say(st, `${c.name} won't start: no fuel`, 'bad'); } else if ((g.wear || 0) > 0.8 && R() < 0.5) { g.state = 'off'; say(st, `${c.name} (${g.id}) failed to start: weather-worn, it needs a service`, 'bad'); } else { g.state = 'run'; say(st, `${c.name} running${g.test ? ' (test)' : ''}`, 'good'); } }
        if (g.test > 0 && --g.test === 0) { if (S.grid.up && !c.prime && !onGen) g.state = 'off'; say(st, `Generator test passed: ${c.name}`, 'good'); }
        if (S.grid.up && g.state === 'run' && !c.prime && !(g.test > 0) && !onGen) g.state = 'off';
        if (!S.grid.up && g.state === 'off' && !c.prime && g.fuel > 0 && !g.retry) { g.retry = 30; } if (g.retry > 0 && --g.retry === 0 && !S.grid.up && g.state === 'off') { g.state = 'starting'; g.startLeft = c.start; } });
      const running = gens.filter(g => g.state === 'run' && !g.broken && g.fuel > 0);
      const genKw = running.reduce((a, g) => a + cat(g.model).kw, 0);
      // each side: the automatic transfer switch moves by itself, the manual lever waits for a player
      const mech = PW.A.tx >= 0 || PW.B.tx < 0 ? 'A' : 'B'; let genLoad = 0;
      ['A', 'B'].forEach(k => { const sd = PW[k];
        if (sd.ats) { if (!S.grid.up && genKw > 0 && sd.run.gen && sd.pos === 'grid') { sd.pos = 'gen'; say(st, `${si.name}: automatic transfer switch ${k} moved to generator power`, 'good'); } else if (S.grid.up && sd.pos === 'gen') { sd.pos = 'grid'; say(st, `${si.name}: automatic transfer switch ${k} back on utility power`, 'good'); } }
        sd.load = upsList.filter(u => (u.side || 'A') === k && !u.broken && u.wired !== false).reduce((a, u) => a + u.load, 0) + (k === mech ? (S.cool || 0) : 0);
        if (sd.pos === 'grid') { const lim = sd.tx >= 0 ? Math.min(TX[sd.tx].kw, BREAKERS[sd.bk.util].kw) : 0;
          if (sd.tx >= 0 && S.grid.up && sd.load > lim && !sd.trip.util) { sd.trip.util = true; say(st, `${si.name}: utility breaker ${k} tripped (${sd.load.toFixed(0)} of ${lim} kW). Fit a bigger breaker or transformer, then reset it.`, 'bad'); }
          sd.in = S.grid.up && sd.tx >= 0 && sd.run.tx && !sd.trip.util ? 1 : 0; }
        else { const lim = BREAKERS[sd.bk.gen].kw;
          if (genKw > 0 && sd.load > lim && !sd.trip.gen) { sd.trip.gen = true; say(st, `${si.name}: generator breaker ${k} tripped (${sd.load.toFixed(0)} of ${lim} kW)`, 'bad'); }
          sd.in = genKw > 0 && sd.run.gen && !sd.trip.gen ? 1 : 0; if (sd.in) genLoad += sd.load; } });
      const genShort = genLoad > genKw && genLoad ? 1 - genKw / genLoad : 0;
      running.forEach(g => { const c = cat(g.model); g.load = genKw ? Math.min(c.kw, genLoad * c.kw / genKw) : 0; if (!S.grid.up || g.test > 0 || onGen) g.fuel = Math.max(0, g.fuel - c.fuelUse * (0.3 + g.load / c.kw)); if (g.fuel <= 0 && c.fuelUse) { g.state = 'off'; say(st, c.name + ' ran out of fuel', 'bad'); } });
      gens.filter(g => g.state !== 'run').forEach(g => g.load = 0);
      // the yard tank tops generators up through the fuel line
      gens.forEach(g => { const c = cat(g.model); if (!c.fuelUse || g.fuel >= 1 || S.tank <= 0) return; const per = c.kw / TANK_KW[si.id], take = Math.min(1 - g.fuel, 0.004, S.tank / per); g.fuel += take; S.tank = Math.max(0, S.tank - take * per); });
      let worst = 0;
      upsList.forEach(u => { const c = cat(u.model); if (u.broken) return; const sd = PW[u.side || 'A'];
        const short = !sd.in || u.wired === false ? 1 : sd.pos === 'gen' ? genShort : 0; if (u.load > 0) worst = Math.max(worst, short);
        if (u.load > c.kw && !u.tripped) { u.tripped = true; say(st, `${u.id} tripped: ${u.load.toFixed(1)} of ${c.kw} kW`, 'bad'); }
        u.drain = short > 0 && !u.tripped && u.load > 0; // true while its racks run on the battery (the front screen shows ON BATTERY)
        if (short > 0 && !u.tripped) { if (u.load > 0) { u.charge = Math.max(0, u.charge - short / (c.batt * u.health)); u.health = Math.max(0.3, u.health - 0.00008); } if (u.charge <= 0 && !u.out) { u.out = true; say(st, `${u.id} battery empty: its racks lost power`, 'bad'); } }
        else { u.charge = Math.min(1, u.charge + 1 / (c.batt * 3)); if (u.out && u.charge > 0.05) { u.out = false; say(st, `${u.id} back on line`, 'good'); } }
        u.health = Math.max(0.3, u.health - 0.00001); });
      S.genKw = genKw; S.load = load; S.short = worst; S.powerIn = PW.A.in || PW.B.in ? 1 : 0;
      if (!S.grid.up && genKw > 0 && ['A', 'B'].some(k => PW[k].pos === 'grid' && !PW[k].ats && PW[k].tx >= 0 && PW[k].run.gen) && !S.leverWarn) { S.leverWarn = true; say(st, `${si.name}: generators are running. Throw the transfer lever at the switchgear to put the building on them.`, 'warn'); st.events.push({ type: 'lever', site: si.id }); }
      if (S.grid.up && onGen && !S.backWarn) { S.backWarn = true; say(st, `${si.name}: the grid is back. Throw the transfer lever back to utility to stop burning fuel.`, 'warn'); }
      if (S.grid.up && !onGen) { S.leverWarn = false; S.backWarn = false; }
    });

    // 3. cooling: hot/cold aisles, blanking panels, containment, rack density
    const capMul = SE.cap * (fm > 2 && SE.name === 'Summer' ? 0.85 : 1);
    // the yard has to reject what the indoor coolers pick up: short outdoor capacity scales every cooler on the loop down
    SITES.forEach(si => { const S = st.sites[si.id]; if (!S.open) return;
      S.heatCap = st.infra.filter(x => x.site === si.id && x.kind === 'heat' && !x.broken).reduce((a, x) => a + cat(x.model).kw * (1 - 0.5 * (x.wear || 0)), 0) * capMul;
      S.heatLoad = st.infra.filter(x => x.site === si.id && x.kind === 'cool' && x.pipe).reduce((a, x) => a + (x.heat || 0), 0);
      S.loopF = S.heatLoad > S.heatCap ? (S.heatCap > 0 ? S.heatCap / S.heatLoad : 0) : 1;
      if (S.loopF < 1 && !S.loopWarn) { S.loopWarn = true; say(st, `${si.name}: the yard can only reject ${S.heatCap.toFixed(0)} of ${S.heatLoad.toFixed(0)} kW of heat. Add a chiller or cooling tower outside.`, 'warn'); } if (S.loopF >= 1) S.loopWarn = false; });
    st.infra.filter(a => a.kind === 'cool').forEach(a => {
      const c = cat(a.model); const racks = st.racks.filter(r => r.cool === a.id), S = st.sites[a.site];
      const heats = racks.map(r => rackStatus(st, Object.assign({}, r, { hot: false })) ? 0 : rackHeat(st, r));
      const heat = heats.reduce((s2, h) => s2 + h, 0);
      const cap = a.broken || !a.pipe || !S.powerIn ? 0 : c.kw * (c.liquid ? 1 : (0.4 + 0.6 * a.filter)) * capMul * (S.loopF ?? 1);
      a.heat = heat; a.cap = cap;
      if (!c.liquid) a.filter = Math.max(0, a.filter - 0.0006 * (0.5 + heat / c.kw));
      const over = cap <= 0 ? 2 : heat / cap;
      racks.forEach((r, k) => { r.dens = heats[k]; const dOver = heats[k] / c.dens; const o = Math.max(over, dOver); r.hotSpot = dOver > 1; const target = 20 + 16 * Math.min(o, 2.2) + (rackWrong(r) ? 3 : 0); r.temp += (target - r.temp) * 0.05; });
    });
    st.racks.forEach(r => {
      if (!r.cool) r.temp += (48 - r.temp) * 0.05;
      if (!r.hot && r.temp > 45) { r.hot = true; say(st, `Rack ${r.label} thermal shutdown at ${r.temp.toFixed(0)}°C${r.hotSpot ? ' (too dense for its cooling)' : ''}`, 'bad'); }
      else if (r.hot && r.temp < 38) { r.hot = false; say(st, `Rack ${r.label} cooled down, back online`, 'good'); }
    });

    // 4. network: rack uplinks, site ISP links, firewalls, scans
    SITES.forEach(si => { const S = st.sites[si.id]; if (!S.open) return;
      S.isp.forEach(L => { const P = PROVIDERS[L.prov];
        if (L.up && R() < 0.00025 * P.out * fm) { L.up = false; L.left = 30 + Math.floor(R() * 60); say(st, `${si.name}: ${P.name} link down`, 'bad'); }
        else if (!L.up && --L.left <= 0) { L.up = true; say(st, `${si.name}: ${P.name} link restored`, 'good'); } });
      let siteT = 0, pubT = 0;
      st.racks.filter(r => r.site === si.id).forEach(r => { let t = 0, pub = 0;
        r.bays.forEach(d => { if (!d || d.broken || d.buildLeft > 0) return; const s = spec(d); const g = (s.iops / 60000 + s.tb / 800) * (d.util || 0); t += g;
          if (targetsOf(d).some(x => { if (x === 'agent') return false; const c = st.customers.find(y => y.id === x.cust); return c && c.apps[x.app] && c.apps[x.app].ruleOk; })) pub += g; });
        const upOf = k => sideSw(r, k).reduce((q, [, T]) => q + (T.broken ? 0 : T.up.reduce((a, u) => a + (u && coreOk(st, u.core) ? Math.min(CABLES[u.ctype].gbps, cat(T.model).gbps * 4) : 0), 0)), 0);
        const la = upOf('A'), lb = upOf('B'); const aUp = la > 0;
        if (r.aWas && !aUp && lb > 0 && st.failover !== 'share') { r.fo = FAILOVER_SECS; say(st, `Rack ${r.label}: primary switch lost. The backup takes over in ${FAILOVER_SECS} s.`, 'warn'); } else if (r.fo > 0) r.fo--; r.aWas = aUp;
        const link = Math.min(trayCap(st, r.zone), st.failover === 'share' ? la + lb : la > 0 ? la : lb);
        r.gbps = t; r.link = link; r.netF = t > link && link > 0 ? link / t : 1; siteT += Math.min(t, link); pubT += pub * r.netF; });
      siteT += ddosGbps(st, si.id);
      const cap = siteCap(st, si.id); S.traffic = siteT; S.cap = cap; S.netF = siteT > cap ? (cap > 0 ? cap / siteT : 0) : 1;
      const fg = fwGbps(st, si.id); S.pub = pubT; S.fwF = pubT > fg && fg > 0 ? fg / pubT : 1;
      if (S.netF < 1 && !S.capWarn) { S.capWarn = true; say(st, `${si.name}: internet uplink full (${siteT.toFixed(1)} of ${cap} Gbps). Every customer here is slowed.`, 'warn'); } if (S.netF >= 1) S.capWarn = false;
      const hasPub = st.customers.some(c => c.site === si.id && c.apps.some(a => a.ruleOk));
      if (hasPub && st.fws.some(f => f.site === si.id) && !st.attacks.some(a => a.open && a.site === si.id) && R() < 0.0004 * fm) {
        const a = { id: sid(st, 'A'), site: si.id, src: `198.51.${Math.floor(R() * 90) + 100}.0/24`, proto: R() < 0.5 ? 'tcp' : 'udp', open: true, at: st.t };
        st.attacks.push(a); say(st, `${si.name}: port scan from ${a.src} (${a.proto.toUpperCase()}). Public customers -25% until you block it.`, 'bad'); }
    });

    // 5. aging and failures (hot racks wear out twice as fast)
    const fail = (d, life, label) => { if (d.broken) return; d.age++; const p = 0.00012 * fm * (1 + 3 * Math.max(0, d.age / life - 0.6)) * (d.hotRun ? 2 : 1); if (R() < p) { d.broken = true; say(st, label + ' failed', 'bad'); st.events.push({ type: 'fail', id: d.id }); } };
    st.racks.forEach(r => { if (r.tor) fail(r.tor, cat(r.tor.model).life, `ToR switch in ${r.label}`); if (r.torB) fail(r.torB, cat(r.torB.model).life, `Backup ToR switch in ${r.label}`); (r.xsw || []).forEach(s => fail(s, cat(s.model).life, `Switch at U${s.u} in ${r.label}`)); if (r.mgmt) fail(r.mgmt, cat(r.mgmt.model).life, `Management switch in ${r.label}`); r.bays.forEach((d, i) => { if (d) { d.hotRun = r.temp > 38; fail(d, cat(d.model).life, `${cat(d.model).name} in ${r.label} U${i + 1}`);
      if (!d.broken && !d.hung && d.setup !== false && !d.off && R() < 0.00005 * fm) { d.hung = true; say(st, `${cat(d.model).name} in ${r.label} U${i + 1} stopped responding. It needs a reboot.`, 'bad'); } } }); });
    st.infra.forEach(x => fail(x, cat(x.model).life, `${cat(x.model).name} (${x.id})`));
    st.cores.forEach(c => fail(c, c.life, c.name));
    st.racks.forEach(r => rackUps(r).forEach(x => fail(x, cat(x.model).life, `Rack UPS in ${r.label}`)));
    st.fws.forEach(f => { const was = f.broken; fail(f, cat(f.model).life, `${cat(f.model).name} at ${siteLabel(f.site)}`); if (!was && f.broken && fwUp(st, f.site).length) say(st, 'HA failover: the standby firewall took over', 'good'); });
    if (st.staff.techs) {
      const brokenIds = [];
      // technicians work from the management network: servers without a live management cable are skipped
      st.racks.forEach(r => { rackSw(r).forEach(s2 => s2.broken && brokenIds.push({ id: s2.id, site: r.site, kind: 'net' })); r.bays.forEach(d => d && d.broken && managed(st, r, d) && brokenIds.push({ id: d.id, site: r.site, kind: 'hw' })); });
      techChores(st);
      st.infra.forEach(x => x.broken && brokenIds.push({ id: x.id, site: x.site, kind: 'pwr' })); st.cores.forEach(c => c.broken && brokenIds.push({ id: c.id, site: c.site, kind: 'net' })); st.fws.forEach(f => f.broken && brokenIds.push({ id: f.id, site: f.site, kind: 'net' }));
      tickTechs(st, brokenIds);
      st.money -= TECH_SALARY * st.staff.techs; st.ledger.salary += TECH_SALARY * st.staff.techs;
    }

    // 6. customers: delivered vs needed, requests, SLA, income
    let income = 0;
    st.customers.slice().forEach(cu => {
      let full = true, base = 0;
      cu.apps.forEach((a, i) => { a.delivered = supplyFor(st, cu, i); a.ok = a.delivered >= a.need; if (!a.ok) full = false;
        const got = Math.min(a.delivered, a.need); base += a.type === 'S' ? got * PAY_PER_TB : got / 1000 * PAY_PER_KIOPS; });
      cu.reqs.forEach(rq => { if (!rq.open && !rq.done && st.t >= rq.appearAt) { rq.open = true; say(st, `${cu.name} opened a service request (-25% income until done)`, 'warn'); }
        if (rq.open && reqMet(st, cu, rq).ok) { rq.open = false; rq.done = true; st.money += 2500; st.xp += 150; say(st, `${cu.name} request complete: +$2,500`, 'good'); } });
      const open = cu.reqs.filter(r => r.open).length + (cu.apps.some(a => a.ruleOk) && st.attacks.some(x => x.open && x.site === cu.site) ? 1 : 0);
      const pay = base * cu.pay * Math.max(0, 1 - 0.25 * open) * (perkOn(st, 'deal') ? 1.03 : 1) * sitePremium(cu.site);
      cu.rate = pay; income += pay;
      if (full) { st.rep = Math.min(100, st.rep + 0.02); cu.unmetFor = 0; cu.happyFor = (cu.happyFor || 0) + 1; }
      else if (st.drill && st.drill.site === cu.site) { /* a drill is running here: no blame */ }
      else { cu.happyFor = 0; cu.unmetFor++; if (cu.unmetFor > 120) st.rep = Math.max(0, st.rep - 0.03); }
      const S2 = cu.sla; if (st.t >= S2.start && !(st.drill && st.drill.site === cu.site)) { S2.totT++; if (full) S2.upT++; S2.income += pay;
        if (S2.totT >= SLA_TERM) { const pct = S2.upT / S2.totT * 100;
          if (pct >= S2.target) { S2.renewals++; cu.pay = +(cu.pay * 1.08).toFixed(3); st.rep = Math.min(100, st.rep + 3); st.money += 3000; st.xp += 250; say(st, `${cu.name} renewed: ${pct.toFixed(2)}% uptime beat the ${S2.target}% SLA. Pay +8%, +$3,000`, 'good'); }
          else { const credit = Math.round(S2.income * 0.1); st.money -= credit; st.ledger.credits += credit; S2.misses++;
            if (S2.misses >= 2) { say(st, `${cu.name} left: ${pct.toFixed(2)}% uptime missed the ${S2.target}% SLA. Service credit -$${credit.toLocaleString()}`, 'bad'); leave(st, cu); return; }
            say(st, `${cu.name} SLA missed (${pct.toFixed(2)}% of ${S2.target}%). Service credit -$${credit.toLocaleString()}. Miss again and they leave.`, 'bad'); }
          Object.assign(S2, { start: st.t, upT: 0, totT: 0, income: 0 }); } }
    });
    tickGrowth(st); tickGoals(st); tickDrill(st); tickRival(st);
    if (st.customers.length) { st.upHist.push(st.customers.every(c => c.apps.every(a => a.ok)) ? 1 : 0); if (st.upHist.length > DAY) st.upHist.shift(); }
    st.ledger.contracts += income;
    let spot = 0; eachOnline(st, d => { if (!d.assign && spec(d).iops) spot += spec(d).iops / 1000 * PAY_PER_KIOPS * SPOT_RATE; });
    st.ledger.spot += spot;

    // 7. power bill + PUE, ISP fees
    let bill = 0, ispFee = 0;
    SITES.forEach(si => { const S = st.sites[si.id]; if (!S.open) return;
      const it = st.racks.filter(r => r.site === si.id && r.feeds.length).reduce((a, r) => a + rackWatts(r), 0) / 1000;
      const cool = st.infra.filter(a => a.site === si.id && a.kind === 'cool').reduce((a, x) => a + (x.heat || 0) * cat(x.model).pue * SE.cool, 0);
      const fac = it + cool + it * 0.05 + (st.infra.some(u => u.site === si.id && u.kind === 'ups') ? it * 0.04 : 0);
      const prime = st.infra.filter(g => g.site === si.id && g.kind === 'gen' && cat(g.model).prime && g.state === 'run' && !g.broken).reduce((a, g) => a + cat(g.model).kw, 0);
      const gridKw = S.grid.up ? ownPower(st, si, Math.max(0, fac - prime)) : 0;
      S.it = it; S.cool = cool; S.fac = fac; S.pue = it > 0 ? fac / it : 0; S.bill = gridKw * POWER_RATE * touMul(st); S.gridKw = gridKw; bill += S.bill;
      S.isp.forEach(L => ispFee += PROVIDERS[L.prov].fee[L.gbps]); });
    if (perkOn(st, 'power')) bill *= 0.95;
    st.money -= bill + ispFee; st.ledger.power += bill; st.ledger.isp += ispFee; st.lastBill = bill; st.lastIsp = ispFee;
    const itAll = SITES.reduce((a, si) => a + (st.sites[si.id].it || 0), 0), facAll = SITES.reduce((a, si) => a + (st.sites[si.id].fac || 0), 0);
    st.pue = itAll ? facAll / itAll : 0; st.pueHist = st.pueHist || []; if (itAll) { st.pueHist.push(st.pue); if (st.pueHist.length > DAY) st.pueHist.shift(); }

    // 8. Agent Ops
    let agent = st.recurring;
    st.projects.forEach(p => { if (p.done) return; const def = AGENT_OPS[p.kind];
      if (gpuAgentSupply(st) < def.needG) return;
      p.left--; if (p.left <= 0) { p.done = true;
        if (R() < def.fail * (1 - p.boost)) { p.failed = true; say(st, def.name + ' launch failed (try a boost next time)', 'bad'); }
        else { let pay = def.pay * (1 + p.boost * 0.4); if (def.viral && R() < def.viral) { pay *= 3; say(st, def.name + ' went viral! x3', 'good'); }
          agent += pay; st.recurring += def.recurring; st.xp += 120; say(st, `${def.name} launched: +$${Math.round(pay).toLocaleString()}`, 'good'); } } });
    st.ledger.agent += agent;
    st.money += income + spot + agent; st.lastIncome = income + spot + st.recurring; st.lastNet = st.lastIncome - bill - ispFee - TECH_SALARY * st.staff.techs;
    st.xp += (income + spot) / 10;
    if (st.xpSeen == null) st.xpSeen = st.xp; if (st.xp > st.xpSeen) { st.sp = (st.sp || 0) + st.xp - st.xpSeen; st.xpSeen = st.xp; }
    const lv = levelFor(st.xp); if (lv > st.level) { st.level = lv; const n = licenseList().filter(k => licenseCost(k).lvl === lv).length; say(st, 'Company level ' + lv + '!' + (n ? ` ${n} new item${n > 1 ? 's' : ''} ready to unlock in the Shop` : '') + (lv === VM_LEVEL ? '. Hypervisor: servers can now host VMs for several customers' : ''), 'good'); st.events.push({ type: 'level', lv }); }
    tickPager(st); tickRfps(st, R); tickSmalls(st); tickMarket(st, R); tickAchievements(st);
    return st;
  }
  function leave(st, cu, how) {
    if (!rivalOf(st).bought) rivalTake(st, cu, how || 'sla');
    st.racks.forEach(r => r.bays.forEach(d => { if (!d) return; d.vms = (d.vms || []).filter(t => t.cust !== cu.id); if (d.assign && d.assign !== 'agent' && d.assign.cust === cu.id) d.assign = d.vms.shift() || null; }));
    st.customers = st.customers.filter(c => c !== cu); if (CUSTOMERS.some(c => c.id === cu.id) && !st.leads.includes(cu.id)) st.leads.push(cu.id); st.rep = Math.max(0, st.rep - 8);
  }

  function companyValue(st) { let v = st.money; st.racks.forEach(r => { v += cat(r.model).price * 0.5; r.bays.forEach(d => d && (v += cat(d.model).price * 0.5)); }); st.infra.forEach(x => v += cat(x.model).price * 0.5); SITES.forEach(si => { if (st.sites[si.id].open) v += si.price; }); return Math.round(v); }
  function score(st) { const worth = st.money + st.racks.length * 1000; return Math.round(worth / 10 + st.rep * 50 + st.customers.reduce((a, c) => a + c.reqs.filter(r => r.done).length, 0) * 300); }
  const avgPue = st => st.pueHist && st.pueHist.length ? st.pueHist.reduce((a, b) => a + b, 0) / st.pueHist.length : 0;


  // ====================================================================
  // Build additions (Cade 2026-12-21): pager tickets, traffic events, RFP
  // bidding against a rival, used-gear market, solar + battery + time-of-day
  // power rates, achievements. Everything here is called from tick() or is
  // a player action the server runs.
  // ====================================================================
  const RIVAL = 'NimbusCore';
  const NAME_A = ['Pebble', 'Moonlight', 'Gnome', 'Byte', 'Robo', 'Sneaky', 'Quantum', 'Tidal', 'Maple', 'Comet', 'Pixel', 'Rusty', 'Velvet', 'Echo', 'Lucky', 'Polar', 'Sunny', 'Juniper', 'Rocket', 'Cosmo'];
  const NAME_B = ['Pizza Co', 'Memes', 'Garden Supply', 'Bakery', 'Rodeo AI', 'Socks Inc', 'Labs', 'Streaming', 'Credit Union', 'Games', 'Health', 'Logistics', 'Travel', 'Robotics', 'Music', 'News', 'Shoes', 'Analytics'];
  const HRS = 24 / DAY; // game hours per tick
  const RFP_EVERY = 150, RFP_LIFE = 420, RFP_MAX = 4;

  // ---- weather and time of day (shared with the client's sky) ----
  function weather(st, site) {
    const sn = season(st).name, day = Math.floor(st.t / DAY), S = st.sites[site || 'garage'], storm = !!(S && S.open && !S.grid.up);
    if (sn === 'Winter') return { name: 'Snow', icon: '❄', rain: 0, snow: 1, cloud: 0.6, storm: false };
    if (storm) return { name: 'Storm', icon: '⛈', rain: 1, snow: 0, cloud: 0.9, storm: true };
    if ((day * 37 + 3) % 5 === 0) return { name: 'Rain', icon: '🌧', rain: 0.7, snow: 0, cloud: 0.7, storm: false };
    return { name: day % 3 === 1 ? 'Cloudy' : 'Clear', icon: day % 3 === 1 ? '☁' : '☀', rain: 0, snow: 0, cloud: day % 3 === 1 ? 0.45 : 0, storm: false };
  }
  const sunFactor = st => { const h = hourOf(st); return h < 6 || h > 18 ? 0 : Math.sin((h - 6) / 12 * Math.PI); };
  // grid price by hour: cheap at night, peak in the late afternoon and evening
  const touMul = st => { const h = hourOf(st); return h < 6 ? 0.6 : h >= 16 && h < 21 ? 1.6 : 1.0; };
  const touName = st => { const m = touMul(st); return m < 1 ? 'Night rate' : m > 1 ? 'Peak rate' : 'Day rate'; };

  // ---- pager tickets: every problem gets a ticket with a response clock ----
  function problems(st) {
    const out = [];
    const add = (key, kind, label, site, mins) => out.push({ key, kind, label, site, mins });
    st.racks.forEach(r => {
      if (r.tor && r.tor.broken) add('dev:' + r.tor.id, 'repair', `ToR switch failed in ${r.label}`, r.site, 3);
      if (r.torB && r.torB.broken) add('dev:' + r.torB.id, 'repair', `Backup ToR switch failed in ${r.label}`, r.site, 5);
      (r.xsw || []).forEach(s => { if (s.broken) add('dev:' + s.id, 'repair', `Switch at U${s.u} failed in ${r.label}`, r.site, 5); });
      if (r.mgmt && r.mgmt.broken) add('dev:' + r.mgmt.id, 'repair', `Management switch failed in ${r.label}`, r.site, 6);
      Object.keys(r.taps || {}).forEach(k => { if (r.taps[k] && r.taps[k].trip) add('tap:' + r.id + k, 'power', `Rack ${r.label} tap box ${k} tripped`, r.site, 2); });
      r.bays.forEach((d, i) => { if (d && d.hung && !d.broken) add('hung:' + d.id, 'repair', `${cat(d.model).name} not responding in ${r.label} U${i + 1}`, r.site, 3); });
      r.bays.forEach((d, i) => { if (d && d.broken) add('dev:' + d.id, 'repair', `${cat(d.model).name} failed in ${r.label} U${i + 1}`, r.site, 4); });
      if (r.hot) add('hot:' + r.id, 'heat', `Rack ${r.label} thermal shutdown`, r.site, 2);
    });
    st.infra.forEach(x => {
      if (x.broken) add('dev:' + x.id, 'repair', `${cat(x.model).name} (${x.id}) failed`, x.site, 3);
      else if (x.tripped) add('trip:' + x.id, 'power', `${x.id} breaker tripped`, x.site, 2);
      else if (x.kind === 'gen' && x.fuel < 0.2 && cat(x.model).fuelUse) add('fuel:' + x.id, 'power', `${x.id} fuel low`, x.site, 6);
      else if (x.kind === 'cool' && x.filter < 0.25 && !cat(x.model).liquid) add('filter:' + x.id, 'cooling', `${x.id} filter clogged`, x.site, 6);
    });
    st.infra.forEach(x => { if (!x.broken && (x.wear || 0) > 0.7) add('wear:' + x.id, x.kind === 'gen' ? 'power' : 'cooling', `${cat(x.model).name} (${x.id}) is weather-worn and needs a service`, x.site, 8); });
    SITES.forEach(si => { const S = st.sites[si.id]; if (!S.open) return;
      ['A', 'B'].forEach(k => { const sd = S.pw[k]; if (sd.trip.util) add('bk:' + si.id + k + 'u', 'power', `${si.name} utility breaker ${k} tripped`, si.id, 2); if (sd.trip.gen) add('bk:' + si.id + k + 'g', 'power', `${si.name} generator breaker ${k} tripped`, si.id, 2);
        if (!S.grid.up && sd.pos === 'grid' && !sd.ats && sd.tx >= 0 && sd.run.gen && S.genKw > 0) add('lever:' + si.id + k, 'power', `${si.name}: throw transfer lever ${k} to generator`, si.id, 2); });
      if (S.tank < 0.2 && st.infra.some(g => g.site === si.id && g.kind === 'gen' && cat(g.model).fuelUse) && !S.truck) add('tank:' + si.id, 'power', `${si.name} fuel tank low: order a delivery`, si.id, 8); });
    st.cores.forEach(c => { if (c.broken && st.sites[c.site].open) add('dev:' + c.id, 'repair', `${c.name} down`, c.site, 2); });
    st.fws.forEach(f => { if (f.broken) add('dev:' + f.id, 'repair', `${cat(f.model).name} failed`, f.site, 4); });
    st.attacks.filter(a => a.open).forEach(a => add('atk:' + a.id, 'security', `Port scan from ${a.src}`, a.site, 4));
    (st.ddos || []).filter(a => a.open).forEach(a => add('ddos:' + a.id, 'security', `DDoS on ${siteLabel(a.site)}: ${a.gbps} Gbps of junk`, a.site, 3));
    st.customers.forEach(cu => cu.reqs.forEach((rq, i) => { if (rq.open) add('req:' + cu.id + ':' + i, 'customer', `${cu.name}: ${rq.kind === 'internet' ? 'open TCP 443' : rq.kind === 'subnet' ? 'dedicated subnet' : rq.kind === 'ssh' ? 'SSH from office' : 'storage'} request`, cu.site, 8); }));
    return out;
  }
  function tickPager(st) {
    st.tickets = st.tickets || []; st.stats = st.stats || {}; const now = problems(st), keys = new Set(now.map(p => p.key));
    now.forEach(p => { if (!st.tickets.some(t => t.key === p.key && !t.closed)) {
      const t = { id: sid(st, 'T'), key: p.key, kind: p.kind, label: p.label, site: p.site, opened: st.t, due: st.t + p.mins * 60, claimedBy: null, closed: false };
      st.tickets.push(t); st.events.push({ type: 'page', ticket: t.id, msg: t.label, site: t.site }); } });
    st.tickets.forEach(t => {
      if (t.closed) return;
      if (!keys.has(t.key)) { t.closed = true; t.closedAt = st.t; const ontime = st.t <= t.due;
        if (ontime) { st.xp += 40; st.rep = Math.min(100, st.rep + 0.4); st.stats.ticketsOnTime = (st.stats.ticketsOnTime || 0) + 1; }
        else st.stats.ticketsLate = (st.stats.ticketsLate || 0) + 1;
        return; }
      if (st.t === t.due + 1) { st.rep = Math.max(0, st.rep - 1); say(st, `Ticket overdue: ${t.label}. Reputation -1`, 'bad'); }
    });
    st.tickets = st.tickets.filter(t => !t.closed || st.t - t.closedAt < 300).slice(-60);
  }
  function claimTicket(st, tid, who) { const t = (st.tickets || []).find(x => x.id === tid && !x.closed); if (!t) return false; t.claimedBy = who ? String(who).slice(0, 24) : null; return true; }

  // ---- traffic events: viral spikes, booked launches, DDoS ----
  function tickEvents(st, R) {
    st.traffic = st.traffic || []; st.ddos = st.ddos || []; const fm = st.failMul || 1;
    // end or start each spike; a spike multiplies one app's need
    st.traffic.forEach(ev => { const cu = st.customers.find(c => c.id === ev.cust); if (!cu || !cu.apps[ev.app]) { ev.done = true; return; } const a = cu.apps[ev.app];
      if (!ev.live && st.t >= ev.at) { ev.live = true; ev.base = a.need; a.need = Math.round(a.need * ev.mul); ev.kept = 0; ev.len = 0;
        say(st, ev.kind === 'viral' ? `${cu.name} just went viral! ${APPS[a.type].name} traffic x${ev.mul} for ${Math.round(ev.dur / 60)} min. Keep up for a bonus.` : `${cu.name}'s ${EV_NAME[ev.kind] || 'product launch'} is live: x${ev.mul} traffic for ${Math.round(ev.dur / 60 * 10) / 10} min`, 'warn'); }
      if (ev.live && !ev.done) { ev.len++; if (a.delivered >= a.need) ev.kept++;
        if (st.t >= ev.at + ev.dur) { ev.done = true; a.need = ev.base; const pct = ev.kept / Math.max(1, ev.len);
          if (pct >= 0.9) { const bonus = Math.round(ev.base / 1000 * 60 * ev.mul * (EV_BONUS[ev.kind] ?? 1)); st.money += bonus; st.xp += 200; st.rep = Math.min(100, st.rep + 2); st.stats.spikesKept = (st.stats.spikesKept || 0) + 1; say(st, `${cu.name}: you kept up with the ${EV_NAME[ev.kind] || 'launch'} (${Math.round(pct * 100)}%). Bonus +$${bonus.toLocaleString()}`, 'good'); }
          else { const loss = ev.kind === 'peak' ? 0.5 : 2; st.rep = Math.max(0, st.rep - loss); say(st, `${cu.name}: the ${EV_NAME[ev.kind] || 'launch'} overwhelmed you (${Math.round(pct * 100)}% served). Reputation -${loss}`, 'bad'); } } } });
    tickKinds(st);
    st.traffic = st.traffic.filter(e => !e.done || st.t - e.at < DAY);
    if (st.customers.length && !st.traffic.some(e => !e.done && !e.own)) {
      if (R() < 0.0009) { const cu = st.customers[Math.floor(R() * st.customers.length)], app = Math.floor(R() * cu.apps.length);
        if (cu.apps[app].type !== 'S') st.traffic.push({ id: sid(st, 'V'), kind: 'viral', cust: cu.id, app, at: st.t + 5, dur: 300, mul: 3 }); }
      else if (R() < 0.0008) { const cu = st.customers[Math.floor(R() * st.customers.length)], app = Math.floor(R() * cu.apps.length);
        if (cu.apps[app].type !== 'S') { const ev = { id: sid(st, 'V'), kind: 'launch', cust: cu.id, app, at: st.t + DAY, dur: 450, mul: 2 }; st.traffic.push(ev); say(st, `${cu.name} booked a product launch for tomorrow at this time: x2 traffic for ${Math.round(ev.dur / 60)} min. Get capacity ready.`, 'warn'); } }
    }
    // DDoS: junk traffic eats the site's uplink until scrubbing is on or it burns out
    SITES.forEach(si => { const S = st.sites[si.id]; if (!S.open) return; const open = st.ddos.find(a => a.open && a.site === si.id);
      if (open) { if (--open.left <= 0) { open.open = false; say(st, `${si.name}: the DDoS stopped on its own`, 'info'); } return; }
      const pub = st.customers.some(c => c.site === si.id && c.apps.some(a => a.ruleOk));
      if (pub && st.level >= 3 && R() < 0.0003 * fm) { const cap = siteCap(st, si.id); const a = { id: sid(st, 'D'), site: si.id, gbps: Math.max(1, Math.round(cap * (0.8 + R()))), left: 240, open: true, at: st.t };
        st.ddos.push(a); say(st, `${si.name}: DDoS attack! ${a.gbps} Gbps of junk is filling your uplink. Turn on scrubbing or ride it out.`, 'bad'); }
    });
    st.ddos = st.ddos.filter(a => a.open || st.t - a.at < DAY);
  }
  const SCRUB_PRICE = 2500;
  function scrubDdos(st, site) { const a = (st.ddos || []).find(x => x.open && x.site === site); if (!a || !spend(st, SCRUB_PRICE)) return false; a.open = false; st.stats.ddosStopped = (st.stats.ddosStopped || 0) + 1; st.xp += 150; say(st, `${siteLabel(site)}: DDoS scrubbing on. Junk traffic dropped.`, 'good'); return true; }
  const ddosGbps = (st, site) => (st.ddos || []).filter(a => a.open && a.site === site).reduce((s, a) => s + a.gbps * (fwUp(st, site).some(f => f.model === 'fw3') ? 0.4 : fwUp(st, site).some(f => f.model === 'fw2') ? 0.7 : 1), 0);

  // ---- RFP board: customers ask for bids, NimbusCore bids too ----
  function tickRfps(st, R) {
    st.rfps = st.rfps || []; st.rival = st.rival || { name: RIVAL, rep: 20, wins: 0 };
    st.rfps = st.rfps.filter(f => { if (st.t < f.expires) return true; if (st.rival.bought) return false; st.rival.wins++; st.rival.rep = Math.min(100, st.rival.rep + 1); rivalTake(st, f, 'nobid'); say(st, `${RIVAL} won ${f.name}'s contract (no bid from you)`, 'info'); return false; });
    if (st.rfps.length < RFP_MAX && (st.t % RFP_EVERY === 0 || !st.rfps.length && st.t % 30 === 0)) {
      const pool = CUSTOMERS.filter(c => c.rep <= st.rep + 15); const def = pool[Math.floor(R() * pool.length)] || CUSTOMERS[0];
      const scale = 0.8 + R() * 0.6 + st.level * 0.04;
      const n = (st.rfpN = (st.rfpN || 0) + 1);
      const name = n <= CUSTOMERS.length && !st.customers.some(c => c.def === def.id || c.id === def.id) && !st.rfps.some(f => f.def === def.id) ? def.name : `${NAME_A[(n * 7 + def.id.length) % NAME_A.length]} ${NAME_B[(n * 5) % NAME_B.length]}`;
      const kind = specialKind(st, n);
      if (kind) { const f2 = specialRfp(st, kind, n, scale, R); st.rfps.push(f2); st.events.push({ type: 'rfp', id: f2.id, msg: `New RFP: ${f2.name}` }); return; }
      const f = { id: sid(st, 'F'), def: def.id, name, rep: def.rep, sla: def.sla, pay: def.pay, apps: def.apps.map(([t, need]) => [t, Math.round(need * scale / (t === 'S' ? 1 : 1000)) * (t === 'S' ? 1 : 1000)]),
        reqs: def.reqs.map(r => Object.assign({}, r)), expires: st.t + RFP_LIFE, rivalBid: +(0.85 + R() * 0.3).toFixed(2) };
      st.rfps.push(f); st.events.push({ type: 'rfp', id: f.id, msg: `New RFP: ${f.name}` });
    }
  }
  // bid = price multiplier (0.7 = 30% under list, 1.4 = 40% over). Lower price and higher reputation win.
  function signFrom(st, f, bid, site) {
    const n = (st.custN = (st.custN || 0) + 1);
    const cu = { id: f.def + '-' + n, def: f.def, kind: f.kind, name: f.name, pay: +(f.pay * bid).toFixed(3), signedAt: st.t, n, site, bid,
      apps: f.apps.map(([type, need], i) => ({ type, need, vlan: 100 + ((n * 37 + i * 211) % 800), net: `${[69, 172, 59, 48, 25][(n + i) % 5]}.${n * 3 + i}.${10 + i}.0/27`, delivered: 0, ok: false, subnet: false, ruleOk: false, sshOk: false })),
      reqs: f.reqs.map(r => Object.assign({ open: false, done: false, appearAt: st.t + 90 }, r)), unmetFor: 0, office: `203.0.113.${(10 + n * 7) % 250}/32`,
      sla: { target: f.sla, start: st.t + SLA_GRACE, upT: 0, totT: 0, renewals: 0, misses: 0, income: 0 } };
    cu.brand = nextBrand(st, cu.name); st.customers.push(cu); return cu;
  }
  function bidRfp(st, fid, bid, site) {
    const f = (st.rfps || []).find(x => x.id === fid); bid = Math.max(0.7, Math.min(1.5, +bid || 1)); site = site || 'garage';
    if (!f || st.rep < f.rep || !st.sites[site] || !st.sites[site].open) return null;
    const ours = bid * (1 - st.rep / 250), theirs = f.rivalBid * (1 - st.rival.rep / 250);
    st.rfps = st.rfps.filter(x => x !== f);
    if (ours > theirs) { st.rival.wins++; st.rival.rep = Math.min(100, st.rival.rep + 1); rivalTake(st, f, 'bid'); say(st, `${RIVAL} won ${f.name} at x${f.rivalBid.toFixed(2)}. Your x${bid.toFixed(2)} was too high for your reputation.`, 'bad'); return { won: false, rival: f.rivalBid }; }
    const cu = signFrom(st, f, bid, site);
    st.stats.rfpsWon = (st.stats.rfpsWon || 0) + 1; st.xp += 100;
    say(st, `Won ${f.name} at x${bid.toFixed(2)} (${RIVAL} bid x${f.rivalBid.toFixed(2)}) · SLA ${f.sla}%`, 'good'); return { won: true, cu };
  }
  // ---- small jobs: tiny walk-in contracts with a fixed price. No bid, no rival, no reputation needed. ----
  const SMALL_EVERY = 90, SMALL_LIFE = 600, SMALL_MAX = 3, SMALL_PAY = 0.9;
  const SMALL_B = ['Blog', 'Food Truck', 'Barber Shop', 'Book Club', 'Bike Repair', 'Dog Walkers', 'Flower Stand', 'Yoga Studio', 'Comic Shop', 'Lemonade Stand', 'Chess Club', 'Taco Cart'];
  // offers come from the clock and a counter (not the dice), so adding them never changes how a saved career replays
  function tickSmalls(st) {
    st.smalls = (st.smalls || []).filter(f => st.t < f.expires);
    if (st.smalls.length >= SMALL_MAX || !(st.t % SMALL_EVERY === 0 || !st.smalls.length && st.t % 20 === 0)) return;
    const n = (st.smallN = (st.smallN || 0) + 1), db = st.level >= 2 && n % 3 === 0;
    const need = db ? [2000, 4000][n % 2] : [2000, 3000, 5000, 4000][n % 4];
    st.smalls.push({ id: sid(st, 'J'), name: `${NAME_A[(n * 11 + 3) % NAME_A.length]} ${SMALL_B[(n * 5 + 1) % SMALL_B.length]}`, sla: 99, pay: SMALL_PAY, apps: [[db ? 'D' : 'W', need]], expires: st.t + SMALL_LIFE });
  }
  function signSmall(st, jid, site) {
    const f = (st.smalls || []).find(x => x.id === jid); site = site || 'garage';
    if (!f || !st.sites[site] || !st.sites[site].open) return null;
    st.smalls = st.smalls.filter(x => x !== f);
    const n = (st.custN = (st.custN || 0) + 1);
    const cu = { id: 'small-' + n, def: 'small', small: true, name: f.name, pay: f.pay, signedAt: st.t, n, site,
      apps: f.apps.map(([type, need], i) => ({ type, need, vlan: 100 + ((n * 37 + i * 211) % 800), net: `${[69, 172, 59, 48, 25][(n + i) % 5]}.${n * 3 + i}.${10 + i}.0/27`, delivered: 0, ok: false, subnet: false, ruleOk: false, sshOk: false })),
      reqs: [], unmetFor: 0, office: `203.0.113.${(10 + n * 7) % 250}/32`,
      sla: { target: f.sla, start: st.t + SLA_GRACE, upT: 0, totT: 0, renewals: 0, misses: 0, income: 0 } };
    cu.brand = nextBrand(st, cu.name); st.customers.push(cu); st.stats.smallJobs = (st.stats.smallJobs || 0) + 1; st.stats.signed = (st.stats.signed || 0) + 1; st.xp += 25;
    say(st, `Signed small job ${f.name} (${APPS[f.apps[0][0]].name}) · SLA ${f.sla}%`, 'good'); return cu;
  }
  function declineRfp(st, fid) { const n = (st.rfps || []).length; st.rfps = (st.rfps || []).filter(f => f.id !== fid); return st.rfps.length < n; }

  // ---- used-gear market: sell old gear, buy refurbished ----
  const mkt = (st, model) => { const c = cat(model), m = st.market || {}; return c.app === 'G' ? (m.G || 1) : 1; };
  function sellValue(st, x) { const c = cat(x.model); return Math.round(c.price * (perkOn(st, 'scrounge') ? 0.65 : 0.55) * Math.max(0.15, 1 - (x.age || 0) / (c.life || 2000)) * mkt(st, x.model) * (x.broken ? 0.3 : 1)); }
  function sellDevice(st, devId) {
    for (const r of st.racks) {
      const i = r.bays.findIndex(d => d && d.id === devId);
      if (i >= 0) { const d = r.bays[i], v = sellValue(st, d); dropWires(st, r, w => endDev(w.a) === d.id || endDev(w.b) === d.id); modsBack(st, r, 'j:' + d.id + ':'); unpatchMgmt(st, d.id); st.jobs = (st.jobs || []).filter(j => j.dev !== d.id); r.bays[i] = null; st.money += v; st.ledger.sold = (st.ledger.sold || 0) + v; say(st, `Sold ${cat(d.model).name} for $${v.toLocaleString()}`, 'good'); return v; }
      const T = rackSw(r).find(s => s.id === devId);
      if (T) { const k = swKeyOf(r, T.id), mg = T === r.mgmt; if (mg ? T.ports.some(p => p) : r.wires.some(w => isEnd(w, 's:' + k + ':'))) return 0;
        const v = sellValue(st, T); if (!mg) { dropWires(st, r, w => isEnd(w, 'u:' + k + ':')); modsBack(st, r, 's:' + k + ':'); modsBack(st, r, 'u:' + k + ':'); }
        if (T === r.tor) r.tor = null; else if (T === r.torB) r.torB = null; else if (mg) r.mgmt = null; else r.xsw = r.xsw.filter(s => s !== T);
        rewire(st, r); st.money += v; st.ledger.sold = (st.ledger.sold || 0) + v; say(st, `Sold the ${mg ? 'management' : 'ToR'} switch for $${v.toLocaleString()}`, 'good'); return v; }
    }
    for (const r of st.racks) { const gx = (r.gear || []).find(x => x.id === devId && ['rackups', 'panel'].includes(cat(x.model).kind)); if (gx) { if ((r.wires || []).some(w => isEnd(w, 'n:' + gx.id + ':'))) return 0; const v = sellValue(st, gx); r.gear = r.gear.filter(x => x !== gx); st.money += v; say(st, `Sold ${cat(gx.model).name} for $${v.toLocaleString()}`, 'good'); return v; } }
    const xi = st.infra.findIndex(x => x.id === devId);
    if (xi >= 0) { const x = st.infra[xi]; if (st.racks.some(r => r.feeds.includes(x.id) || r.cool === x.id) || Object.values(st.bus || {}).some(b => b.ups === x.id)) return 0; const v = sellValue(st, x); st.infra.splice(xi, 1); st.money += v; say(st, `Sold ${cat(x.model).name} for $${v.toLocaleString()}`, 'good'); return v; }
    return 0;
  }
  function tickMarket(st, R) {
    st.market = st.market || { G: 1, event: null, until: 0 };
    const fm = st.failMul || 1;
    if (st.market.event && st.t >= st.market.until) { say(st, st.market.event === 'shortage' ? 'GPU shortage is over: prices back to normal' : 'GPU prices recovered', 'info'); st.market = { G: 1, event: null, until: 0 }; }
    if (!st.market.event && st.t % DAY === 300 && R() < (fm > 2 ? 0.35 : 0.18)) {
      const shortage = R() < 0.65; st.market = { G: shortage ? 1.6 : 0.7, event: shortage ? 'shortage' : 'crash', until: st.t + DAY };
      say(st, shortage ? 'GPU shortage! Used GPU nodes sell for 60% more today, refurb GPUs cost more.' : 'GPU price crash: refurb GPU nodes are cheap today.', 'warn'); }
    if (!st.refurb || st.t % (DAY / 2) === 0) {
      const models = Object.keys(CATALOG).filter(k => ['server', 'switch'].includes(cat(k).kind) && cat(k).lvl <= st.level + 1);
      st.refurb = Array.from({ length: 4 }, () => { const m = models[Math.floor(R() * models.length)], c = cat(m);
        return { id: sid(st, 'Q'), model: m, price: Math.round(c.price * 0.6 * mkt(st, m) / 10) * 10, wear: +(0.45 + R() * 0.25).toFixed(2) }; });
    }
  }
  // refurbished gear skips the license (it's used, not new), but needs the company level
  function buyRefurb(st, qid, rackId, bay) {
    const q = (st.refurb || []).find(x => x.id === qid); const r = rack(st, rackId); if (!q || !r) return null; const c = cat(q.model); if (st.level < c.lvl) return null;
    if (c.kind === 'switch') { const at = freeUTop(r, uOf(q.model)); if (at < 0 || !spend(st, q.price)) return null; const s = mkDevice(st, q.model); s.u = at + 1; s.age = Math.round(c.life * q.wear); s.refurb = true;
      if (!r.tor) r.tor = s; else if (!r.torB) r.torB = s; else { s.side = 'B'; (r.xsw = r.xsw || []).push(s); } rewire(st, r); }
    else { if (bay == null) bay = freeU(r, uOf(q.model)); if (bay < 0 || !fitsAt(r, bay, uOf(q.model)) || !spend(st, q.price)) return null; const d = mkDevice(st, q.model, false); d.age = Math.round(c.life * q.wear); d.refurb = true; r.bays[bay] = d; autoMgmt(st, r); }
    st.refurb = st.refurb.filter(x => x !== q); say(st, `Refurbished ${c.name} installed in ${r.label} (${Math.round(q.wear * 100)}% worn)`, 'good'); return true;
  }

  // ---- achievements ----
  const ACHIEVEMENTS = [
    { id: 'first-rack', name: 'Hello, world', desc: 'Place your first rack', test: st => st.racks.length >= 1 },
    { id: 'first-customer', name: 'Open for business', desc: 'Sign your first customer', test: st => st.customers.length >= 1 },
    { id: 'racks-10', name: 'Row by row', desc: 'Run 10 racks', test: st => st.racks.length >= 10 },
    { id: 'racks-50', name: 'Server farm', desc: 'Run 50 racks', test: st => st.racks.length >= 50 },
    { id: 'racks-100', name: 'Hyperscaler', desc: 'Run 100 racks', test: st => st.racks.length >= 100 },
    { id: 'four-nines', name: 'Four nines', desc: 'Renew a 99.99% SLA contract', test: st => st.customers.some(c => c.sla.target >= 99.99 && c.sla.renewals > 0) },
    { id: 'pue-13', name: 'Cool customer', desc: 'Average PUE under 1.30 over a full day', test: st => (st.pueHist || []).length >= DAY && avgPue(st) < 1.3 },
    { id: 'level-5', name: 'Growing up', desc: 'Reach company level 5', test: st => st.level >= 5 },
    { id: 'level-10', name: 'Big league', desc: 'Reach company level 10', test: st => st.level >= 10 },
    { id: 'three-sites', name: 'Campus', desc: 'Open all three sites', test: st => SITES.every(s => st.sites[s.id].open) },
    { id: 'million', name: 'Seven figures', desc: 'Company value over $1,000,000', test: st => companyValue(st) >= 1e6 },
    { id: 'win-back', name: 'Welcome back', desc: `Win a customer back from ${RIVAL}`, test: st => ((st.rival || {}).wonBack || 0) >= 1 },
    { id: 'takeover', name: 'Hostile takeover', desc: `Buy out ${RIVAL}`, test: st => !!(st.rival || {}).bought },
    { id: 'rfp-5', name: 'Deal maker', desc: `Win 5 RFPs against ${RIVAL}`, test: st => (st.stats.rfpsWon || 0) >= 5 },
    { id: 'pager-25', name: 'On call', desc: 'Close 25 tickets on time', test: st => (st.stats.ticketsOnTime || 0) >= 25 },
    { id: 'ddos', name: 'Scrubbed', desc: 'Stop a DDoS attack', test: st => (st.stats.ddosStopped || 0) >= 1 },
    { id: 'viral', name: 'Went viral, stayed up', desc: 'Keep up with a viral spike or launch', test: st => (st.stats.spikesKept || 0) >= 1 },
    { id: 'solar', name: 'Sun powered', desc: 'Run on rooftop solar', test: st => st.infra.some(x => x.kind === 'solar') },
  ];
  function tickAchievements(st) {
    if (st.t % 5) return; st.trophies = st.trophies || {};
    ACHIEVEMENTS.forEach(a => { if (!st.trophies[a.id] && a.test(st)) { st.trophies[a.id] = st.t; st.xp += 100; say(st, `Achievement: ${a.name}. ${a.desc}.`, 'good'); st.events.push({ type: 'trophy', id: a.id, msg: a.name }); } });
  }

  // ---- solar + battery + time-of-day rates (applied in the power bill step) ----
  // returns the grid kW actually bought after solar and battery, and books the savings
  function ownPower(st, si, needKw) {
    const S = st.sites[si.id], W = weather(st, si.id), sun = sunFactor(st) * (1 - W.cloud * 0.7);
    const solarKw = st.infra.filter(x => x.site === si.id && x.kind === 'solar' && !x.broken).reduce((a, x) => a + cat(x.model).kw, 0) * sun;
    let left = Math.max(0, needKw - solarKw), battKw = 0; const m = touMul(st);
    st.infra.filter(x => x.site === si.id && x.kind === 'battery' && !x.broken).forEach(b => { const c = cat(b.model);
      if (m > 1 && b.charge > 0 && left > 0) { const k = Math.min(c.kw, left, b.charge * c.kwh / HRS); b.charge = Math.max(0, b.charge - k * HRS / c.kwh); left -= k; battKw -= k; }
      else if (m < 1 && b.charge < 1) { const k = Math.min(c.kw, (1 - b.charge) * c.kwh / HRS); b.charge = Math.min(1, b.charge + k * HRS / c.kwh); left += k; battKw += k; } });
    S.solar = solarKw; S.batt = battKw; S.tou = m;
    return left;
  }
  const solarStats = st => ({ solar: SITES.reduce((a, s) => a + (st.sites[s.id].solar || 0), 0) });

  // career stats for launcher results
  function careerStats(st) {
    const up = st.upHist && st.upHist.length ? st.upHist.reduce((a, b) => a + b, 0) / st.upHist.length * 100 : 0;
    const pue = avgPue(st) || st.pue || 0;
    return { companyValue: Math.round(companyValue(st)), level: st.level, racks: st.racks.length, customers: st.customers.length,
      uptimePct: +up.toFixed(2), pue: +pue.toFixed(2), opsScore: Math.round(up * 100 + (pue ? Math.max(0, 300 - pue * 100) : 0)),
      trophies: Object.keys(st.trophies || {}).length, rfpsWon: (st.stats || {}).rfpsWon || 0, ticketsOnTime: (st.stats || {}).ticketsOnTime || 0, day: Math.floor(st.t / DAY) + 1 };
  }

  // offline time: the career clock kept running at a reduced rate (capped at 8 hours), with a couple of failures
  function resumeIdle(st, secs) {
    secs = Math.max(0, Math.min(8 * 3600, Math.floor(secs || 0))); if (secs < 60) return null;
    let R = () => (st.rs = (Math.imul(st.rs, 1664525) + 1013904223) >>> 0) / 4294967296;
    const pay = Math.round(Math.max(0, st.lastNet || 0) * secs * 0.25); st.money += pay;
    const devs = []; st.racks.forEach(r => r.bays.forEach(d => d && !d.broken && devs.push([r, d])));
    const n = Math.min(devs.length, Math.floor(secs / 3600 * 0.5 * (st.failMul || 1)));
    const broke = []; for (let i = 0; i < n; i++) { const [r, d] = devs[Math.floor(R() * devs.length)]; if (!d.broken) { d.broken = true; broke.push(`${cat(d.model).name} in ${r.label}`); } }
    const msg = `Welcome back! While the crew was away (${Math.round(secs / 360) / 10} h): +$${pay.toLocaleString()} idle pay at the reduced rate.${broke.length ? ' Broke while you were gone: ' + broke.join(', ') + '.' : ''}`;
    say(st, msg, broke.length ? 'warn' : 'good'); return { pay, broke, msg };
  }

  // ====================================================================
  // v4 additions: spare parts and slide-out upgrades, the yard power path,
  // the chilled-water loop, fuel and weather, and the old-save upgrade.
  // ====================================================================

  // ---- spare parts: order to the dock, stock on shelves, fit from the shelf ----
  const spareKey = (slot, tier) => slot + ':' + tier;
  const spareCount = st => Object.values(st.spares || {}).reduce((a, n) => a + n, 0);
  const shelfRoom = st => (st.shelves || 0) * SHELF_PARTS - spareCount(st);
  const onOrder = (st, key) => (st.orders || []).reduce((a, o) => a + (spareKey(o.slot, o.tier) === key ? o.n : 0), 0);
  function buyShelf(st) { if ((st.shelves || 0) >= SHELF_MAX || !spend(st, SHELF_PRICE)) return false; st.shelves = (st.shelves || 0) + 1; say(st, `Built a spares shelf at the workbench: room for ${st.shelves * SHELF_PARTS} parts`, 'good'); return true; }
  function orderPart(st, slot, tier, n, site) {
    tier = +tier; n = Math.max(1, Math.min(32, Math.floor(+n || 1))); const t = (PARTS[slot] || [])[tier]; if (!t || !partOk(st, slot, tier)) return null;
    if (!spend(st, t.p * n)) return null;
    const o = { id: id(st, 'O'), slot, tier, n, site: site || 'garage', readyAt: st.t + PART_DELIVERY }; st.orders.push(o);
    say(st, `Ordered ${n} x ${t.n}. Delivery to the loading dock in ${PART_DELIVERY} s.`); return o;
  }
  // carry a delivered tote from the dock to the shelves
  function stockOrder(st, oid) {
    const o = (st.orders || []).find(x => x.id === oid); if (!o || st.t < o.readyAt) return false;
    const room = shelfRoom(st); if (room <= 0) return false; const n = Math.min(room, o.n), k = spareKey(o.slot, o.tier);
    st.spares[k] = (st.spares[k] || 0) + n; o.n -= n; if (o.n <= 0) st.orders = st.orders.filter(x => x !== o); return true;
  }
  // swap a part with the server slid out on its rails. Every part swaps at once, with no wait and no downtime.
  function fitPart(st, devId, slot, tier) {
    tier = +tier; const d = device(st, devId); if (!d || !d.parts || d.broken || d.buildLeft > 0 || !partSlots(d).includes(slot) || !PARTS[slot][tier]) return false;
    const cur = d.parts[slot] || 0, k = spareKey(slot, tier); if (tier === cur || !(st.spares[k] > 0)) return false;
    if (--st.spares[k] <= 0) delete st.spares[k];
    const back = spareKey(slot, cur); st.spares[back] = (st.spares[back] || 0) + 1;     // the old part goes on the shelf (it may overflow the shelf until sold)
    d.parts[slot] = tier;
    st.jobs = (st.jobs || []).filter(j => !(j.dev === devId && j.slot === slot && j.tier === tier));
    say(st, `Fitted ${partName(d, slot)}`); return true;
  }
  const spareValue = (st, slot, tier) => Math.round(PARTS[slot][tier].p * 0.5 * (slot === 'gpu' ? (st.market || {}).G || 1 : 1)) || 5;
  function sellSpare(st, key, n) { const [slot, tier] = String(key).split(':'); if (!PARTS[slot] || !PARTS[slot][+tier]) return 0; n = Math.min(Math.max(1, +n || 1), st.spares[key] || 0); if (n <= 0) return 0;
    const v = spareValue(st, slot, +tier) * n; st.spares[key] -= n; if (st.spares[key] <= 0) delete st.spares[key]; st.money += v; st.ledger.sold = (st.ledger.sold || 0) + v; say(st, `Sold ${n} x used ${PARTS[slot][+tier].n} for $${v.toLocaleString()}`, 'good'); return v; }
  // queued part swaps fit themselves: from the shelf if the part is there, else straight from a delivered order (no shelf room or technician needed)
  function runJobs(st) {
    if (!(st.jobs || []).length) return 0; let done = 0;
    st.jobs.slice().forEach(j => { const d = device(st, j.dev);
      if (!d || !d.parts || (d.parts[j.slot] || 0) === j.tier) { st.jobs = st.jobs.filter(x => x !== j); return; }
      if (d.broken || d.buildLeft > 0) return; const k = spareKey(j.slot, j.tier);
      if (!(st.spares[k] > 0)) { const o = (st.orders || []).find(x => x.n > 0 && st.t >= x.readyAt && spareKey(x.slot, x.tier) === k); if (!o) return; o.n--; st.spares[k] = (st.spares[k] || 0) + 1; }
      if (fitPart(st, j.dev, j.slot, j.tier)) done++; });
    st.orders = (st.orders || []).filter(o => o.n > 0); return done;
  }
  // order what the queued swaps still lack; swaps that cannot be paid for are dropped. Returns { cost, short }
  function orderForJobs(st, site) {
    const want = {}; let cost = 0, short = 0; st.jobs.forEach(j => { const k = spareKey(j.slot, j.tier); want[k] = (want[k] || 0) + 1; });
    Object.keys(want).forEach(k => { const [slot, t] = k.split(':'), tier = +t, price = PARTS[slot][tier].p; let lack = want[k] - (st.spares[k] || 0) - onOrder(st, k); if (lack <= 0) return;
      const can = partOk(st, slot, tier) ? Math.min(lack, price > 0 ? Math.floor(st.money / price) : lack) : 0;
      if (can > 0 && orderPart(st, slot, tier, can, site)) { cost += price * can; lack -= can; }
      for (let i = st.jobs.length - 1; i >= 0 && lack > 0; i--) if (spareKey(st.jobs[i].slot, st.jobs[i].tier) === k) { st.jobs.splice(i, 1); lack--; short++; } });
    return { cost, short };
  }
  // give every other server in the same rack the same parts as this one: fitted at once from the shelf, the rest ordered and fitted when delivered
  function copySetup(st, devId) {
    const src = device(st, devId), r = src && rackOf(st, devId); if (!src || !src.parts || !r) return null; st.jobs = st.jobs || []; let jobs = 0;
    r.bays.forEach(d => { if (!d || d === src || !d.parts) return;
      partSlots(d).forEach(slot => { const tier = src.parts[slot]; if (tier == null || (d.parts[slot] || 0) >= tier) return;       // never swaps a better part for a worse one
        st.jobs = st.jobs.filter(j => !(j.dev === d.id && j.slot === slot)); st.jobs.push({ id: id(st, 'J'), dev: d.id, slot, tier }); jobs++; }); });
    const fitted = runJobs(st), o = orderForJobs(st, r.site), waiting = jobs - fitted - o.short;
    if (jobs) say(st, `Copy parts in ${r.label}: ${fitted} fitted from the shelf${waiting > 0 ? `, ${waiting} ordered and will fit themselves on delivery` : ''}${o.short ? `, ${o.short} skipped (not enough money or not unlocked)` : ''}`, 'good');
    return { jobs, fitted, waiting: Math.max(0, waiting), short: o.short, cost: o.cost };
  }
  // order one part for one server; it fits itself when the delivery arrives
  function orderFit(st, devId, slot, tier) {
    tier = +tier; const d = device(st, devId), r = d && rackOf(st, devId); if (!d || !d.parts || !r || !partSlots(d).includes(slot) || !(PARTS[slot] || [])[tier] || (d.parts[slot] || 0) === tier) return false;
    st.jobs = (st.jobs || []).filter(j => !(j.dev === devId && j.slot === slot)); st.jobs.push({ id: id(st, 'J'), dev: devId, slot, tier });
    if (runJobs(st)) return true; const o = orderForJobs(st, r.site); return !o.short;
  }
  function doJob(st, jid) { const j = (st.jobs || []).find(x => x.id === jid); if (!j) return false; const d = device(st, j.dev); if (!d) { st.jobs = st.jobs.filter(x => x !== j); return false; } return fitPart(st, j.dev, j.slot, j.tier); }
  function cancelJobs(st, devId) { const n = (st.jobs || []).length; st.jobs = (st.jobs || []).filter(j => devId && j.dev !== devId); return n - st.jobs.length; }
  // what technicians do between repairs: reboot and set up managed servers, shelve deliveries, fit queued parts
  function techChores(st) {
    st.racks.forEach(r => r.bays.forEach(d => { if (!d || !managed(st, r, d)) return; if (d.hung && !d.broken) serverOp(st, d.id, 'reboot', true); else if (d.setup === false) serverOp(st, d.id, 'setup', true); }));
    (st.orders || []).slice().forEach(o => { if (st.t >= o.readyAt + 10) stockOrder(st, o.id); });
      }

  // ---- yard power: transformers, switchgear, runs, busways, tap boxes ----
  const pw = (st, site, side) => { const S = st.sites[site]; return S && S.open && S.pw[side === 'B' ? 'B' : 'A']; };
  function buyTransformer(st, site, side, tier) { const sd = pw(st, site, side); tier = +tier; if (!sd || !TX[tier] || tier <= sd.tx || st.level < TX[tier].l || !spend(st, TX[tier].p)) return false; sd.tx = tier; say(st, `${siteLabel(site)} side ${side === 'B' ? 'B' : 'A'}: ${TX[tier].n} set on its pad in the yard`, 'good'); return true; }
  function setBreaker(st, site, side, which, tier) { const sd = pw(st, site, side); tier = +tier; if (!sd || !['util', 'gen'].includes(which) || !BREAKERS[tier] || tier === sd.bk[which]) return false; if (tier > sd.bk[which] && !spend(st, BREAKERS[tier].p)) return false; sd.bk[which] = tier; sd.trip[which] = false; return true; }
  // big feeds: pick both ends, pay by the metre. ends: 'tx' | 'gen' | 'swg' | 'ups:<id>'
  function runInfo(st, site, side, a, b) {
    const sd = pw(st, site, side); if (!sd) return null; const ends = [a, b].map(String); if (!ends.includes('swg')) return null; const o = ends.find(e => e !== 'swg') || '';
    if (o === 'tx') return { key: 'tx', len: RUN_LEN[site].tx, done: sd.run.tx, ok: sd.tx >= 0 };
    if (o === 'gen') return { key: 'gen', len: RUN_LEN[site].gen, done: sd.run.gen, ok: st.infra.some(g => g.site === site && g.kind === 'gen') };
    if (o.startsWith('ups:')) { const u = infra(st, o.slice(4)); if (!u || u.kind !== 'ups' || u.site !== site || (u.side || 'A') !== (side === 'B' ? 'B' : 'A')) return null; return { key: 'ups', u, len: RUN_LEN[site].ups + (u.spot || 0) * 2, done: u.wired !== false, ok: true }; }
    return null;
  }
  const runPrice = info => info.len * RUN_PER_M;
  function buyRun(st, site, side, a, b) { const info = runInfo(st, site, side, a, b); if (!info || info.done || !info.ok || !spend(st, runPrice(info))) return false; const sd = pw(st, site, side);
    if (info.key === 'ups') info.u.wired = true; else sd.run[info.key] = true; say(st, `${siteLabel(site)}: ${info.len} m power run pulled (${info.key === 'tx' ? 'transformer to switchgear' : info.key === 'gen' ? 'generators to switchgear' : 'switchgear to ' + info.u.id})`, 'good'); return true; }
  function buyAts(st, site, side) { const sd = pw(st, site, side); if (!sd || sd.ats || st.level < ATS_LVL || !spend(st, ATS_PRICE)) return false; sd.ats = true; say(st, `${siteLabel(site)} side ${side === 'B' ? 'B' : 'A'}: automatic transfer switch fitted. No more running to the lever.`, 'good'); return true; }
  function throwLever(st, site, side, pos) { const sd = pw(st, site, side); if (!sd || sd.ats) return false; pos = pos || (sd.pos === 'grid' ? 'gen' : 'grid'); if (!['grid', 'gen'].includes(pos) || pos === sd.pos) return false; sd.pos = pos; say(st, `${siteLabel(site)}: transfer lever ${side === 'B' ? 'B' : 'A'} thrown to ${pos === 'gen' ? 'GENERATOR' : 'UTILITY'}`); return true; }
  function resetSide(st, site, side, which) { const sd = pw(st, site, side); if (!sd || !sd.trip[which]) return false; sd.trip[which] = false; return true; }
  const busLen = zid => (ZONES.find(z => z.id === zid) || { max: 8 }).max * 0.6 + 3;
  const busPrice = zid => Math.round(busLen(zid) * BUS_PER_M / 10) * 10;
  function buyBusway(st, zid, side, upsId) { side = side === 'B' ? 'B' : 'A'; const z = ZONES.find(x => x.id === zid), u = infra(st, upsId), k = zid + ':' + side;
    if (!z || !st.zones[zid] || !u || u.kind !== 'ups' || u.site !== z.site || (u.side || 'A') !== side) return false;
    if (st.bus[k]) { st.bus[k].ups = upsId; st.racks.forEach(r => { if (r.zone === zid && r.feeds[side === 'B' ? 1 : 0]) r.feeds[side === 'B' ? 1 : 0] = upsId; }); return true; }
    if (!spend(st, busPrice(zid))) return false; st.bus[k] = { ups: upsId }; say(st, `${z.name}: overhead busway ${side} hung, fed from ${upsId}`, 'good'); return true; }
  const tapFor = r => { const kw = (swWatts(r) + gearWatts(null, r) + r.bays.reduce((a, d) => a + (d ? spec(d).watts : 0), 0)) / 1000 * 1.25; const i = TAPS.findIndex(t => t.kw >= kw); return i < 0 ? TAPS.length - 1 : i; };
  // clip a tap box onto the busway above the rack and plug that side's power strip into it
  function tapRack(st, rackId, side, tier) { const r = rack(st, rackId); side = side === 'B' ? 'B' : 'A'; if (!r) return false; const b = st.bus[r.zone + ':' + side], i = side === 'B' ? 1 : 0; if (!b) return false;
    tier = tier == null ? Math.max(tapFor(r), 0) : +tier; if (!TAPS[tier]) return false; r.taps = r.taps || {}; const cur = r.taps[side];
    if (cur && cur.t === tier && r.feeds[i]) return false; if (!spend(st, TAPS[tier].p)) return false;
    r.taps[side] = { t: tier, trip: false }; while (r.feeds.length < 2) r.feeds.push(null); r.feeds[i] = b.ups;
    st.cables = st.cables.filter(c => !(c.rack === rackId && c.type === 'power' && c.side === side)); st.cables.push({ rack: rackId, type: 'power', to: b.ups, side }); return true; }
  function untapRack(st, rackId, side) { const r = rack(st, rackId); side = side === 'B' ? 'B' : 'A'; if (!r) return false; const i = side === 'B' ? 1 : 0; if (!r.feeds[i]) return false; r.feeds[i] = null; if (r.taps) delete r.taps[side]; if (!r.feeds.some(f => f)) r.feeds = [];
    st.cables = st.cables.filter(c => !(c.rack === rackId && c.type === 'power' && (c.side ? c.side === side : true))); return true; }
  function resetTap(st, rackId, side) { const r = rack(st, rackId), t = r && r.taps && r.taps[side === 'B' ? 'B' : 'A']; if (!t || !t.trip) return false; t.trip = false; return true; }
  function setLabel(st, key, text) { st.labels = st.labels || {}; key = String(key).slice(0, 40); text = String(text || '').replace(/[<>&"']/g, '').slice(0, 24); if (text) st.labels[key] = text; else delete st.labels[key]; return true; }

  // ---- chilled-water loop, fuel tank, weather wear ----
  const pipeLen = (st, a) => RUN_LEN[a.site].pipe + (a.spot || 0) * 3;
  const pipePrice = (st, a) => pipeLen(st, a) * PIPE_PER_M * 2;       // supply and return
  function buyPipe(st, coolerId) { const a = infra(st, coolerId); if (!a || a.kind !== 'cool' || a.pipe || !spend(st, pipePrice(st, a))) return false; a.pipe = true; say(st, `${a.id}: ${pipeLen(st, a)} m of supply and return pipe run to the yard loop`, 'good'); return true; }
  function serviceGear(st, xid) { const x = infra(st, xid); if (!x || !(x.wear > 0.05) || !spend(st, SERVICE_PRICE)) return false; x.wear = 0; say(st, `Serviced ${cat(x.model).name} (${x.id})`, 'good'); return true; }
  const fuelPrice = (st, site) => Math.round((1 - st.sites[site].tank) * FUEL_PRICE * TANK_KW[site] / 150);
  function orderFuel(st, site) { const S = st.sites[site]; if (!S || !S.open || S.truck || S.tank > 0.95 || !spend(st, fuelPrice(st, site))) return false; S.truck = st.t + FUEL_SECS; say(st, `${siteLabel(site)}: fuel truck on its way (${FUEL_SECS} s)`); st.events.push({ type: 'truck', site }); return true; }
  function tickYard(st) {
    (st.orders || []).forEach(o => { if (st.t === o.readyAt) { say(st, `Parts delivered to the loading dock: ${o.n} x ${PARTS[o.slot][o.tier].n}`, 'good'); st.events.push({ type: 'parts', id: o.id }); } });
    runJobs(st);
    SITES.forEach(si => { const S = st.sites[si.id]; if (!S.open) return;
      if (S.truck && st.t >= S.truck) { S.truck = 0; S.tank = 1; say(st, `${si.name}: fuel delivered, the yard tank is full`, 'good'); }
      const W = weather(st, si.id), k = 0.00002 * (1 + W.rain * 2 + W.snow * 2 + (W.storm ? 3 : 0));
      st.infra.forEach(x => { if (x.site === si.id && (x.kind === 'gen' || x.kind === 'heat')) x.wear = Math.min(1, (x.wear || 0) + k); }); });
  }

  // ---- old saves: bring a pre-v4 career up to date without taking anything away ----
  // v3: racks fill by rack unit. Old racks had 8 fixed bays; their servers keep everything and slide down to close the gaps.
  function migrateUnits(st) { st.racks.forEach(r => { r.gear = r.gear || []; if (r.bays.length >= 38) return; const devs = r.bays.filter(Boolean); r.bays = Array(38).fill(null); let p = 0;
      devs.forEach(d => { const n = uOf(d.model); if (p + n <= 38) { r.bays[p] = d; p += n; } }); }); st.v = 3; return migrateWires(st); }
  // v4: every rack unit is open, and network cables become wires. Cables, ports and modules that were in use stay in use.
  function migrateWires(st) {
    st.racks.forEach(r => {
      while (r.bays.length < RACK_U) r.bays.push(null); r.gear = r.gear || []; r.xsw = r.xsw || []; r.wires = []; r.mods = {};
      if (r.tor && !r.tor.u) r.tor.u = 42; if (r.torB && !r.torB.u) r.torB.u = 40; if (r.mgmt && !r.mgmt.u) r.mgmt.u = 39;
      const keep = (a, b, c) => { if (wireAt(r, a) || wireAt(r, b)) return; r.wires.push({ i: id(st, 'w'), c, a, b }); [a, b].forEach(k => { const m = needMod(k, c); if (m) { const [home, slot] = modHome(st, r, k); home[slot] = m; } }); };
      r.bays.forEach(d => (d && d.links || []).forEach((L, j) => { if (L && sw(r, L.sw)) keep(`j:${d.id}:${j}`, `s:${L.sw}:${L.port}`, L.ctype); }));
      [['A', r.tor], ['B', r.torB]].forEach(([k, s]) => s && s.up.forEach((u, n) => { if (u) keep(`u:${k}:${n}`, `c:${u.core}:${u.port}`, u.ctype); }));
      rewire(st, r); autoMgmt(st, r);
    });
    st.v = 4; return st;
  }
  // ---- customer growth: a customer who has been fully served for a while asks for more; a small job can become a full contract ----
  const GROW_AFTER = 240, GROW_LIFE = 300, GROW_MAX = 4, GROW_GRACE = 120;
  const roundNeed = (type, v) => type === 'S' ? Math.max(5, Math.round(v / 5) * 5) : Math.max(500, Math.round(v / 500) * 500);
  function tickGrowth(st) {
    st.customers.forEach(cu => {
      if (cu.grow) { if (st.t >= cu.grow.expires) { say(st, `${cu.name} withdrew the request for more capacity`); delete cu.grow; cu.happyFor = 0; } return; }
      if ((cu.happyFor || 0) < GROW_AFTER) return;
      if (cu.small) { const a = cu.apps[0]; cu.grow = { kind: 'contract', app: 0, add: roundNeed(a.type, a.need), pay: 1.1, sla: 99.9, bonus: 1500, expires: st.t + GROW_LIFE };
        say(st, `${cu.name} is happy and offers a full contract: ${a.type === 'S' ? cu.grow.add + ' TB' : cu.grow.add.toLocaleString() + ' IOPS'} more, better pay, 99.9% SLA`, 'good'); st.events.push({ type: 'grow', cust: cu.id }); return; }
      if ((cu.grown || 0) >= GROW_MAX) return;
      let i = 0; cu.apps.forEach((a, j) => { if (a.need > cu.apps[i].need && a.type !== 'S') i = j; }); i = ((cu.grown || 0) + i) % cu.apps.length; const a = cu.apps[i];
      cu.grow = { kind: 'grow', app: i, add: roundNeed(a.type, a.need * 0.25), pay: +(cu.pay * 1.04).toFixed(3), bonus: 500, expires: st.t + GROW_LIFE };
      say(st, `${cu.name} is growing and wants ${a.type === 'S' ? cu.grow.add + ' TB' : cu.grow.add.toLocaleString() + ' IOPS'} more ${APPS[a.type].name}`, 'good'); st.events.push({ type: 'grow', cust: cu.id });
    });
  }
  function answerGrowth(st, cid, yes) {
    const cu = st.customers.find(c => c.id === cid); if (!cu || !cu.grow) return false; const g = cu.grow; delete cu.grow; cu.happyFor = 0;
    if (!yes) { say(st, `Told ${cu.name} not right now. They will ask again later.`); return true; }
    st.stats.grows = (st.stats.grows || 0) + 1; const a = cu.apps[g.app]; a.need += g.add; cu.pay = g.pay; cu.grown = (cu.grown || 0) + 1; st.money += g.bonus; st.xp += 100; st.rep = Math.min(100, st.rep + 1);
    cu.sla.start = Math.max(cu.sla.start, st.t + GROW_GRACE);                     // time to add the servers before the SLA clock runs again
    if (g.kind === 'contract') { cu.small = false; cu.wasSmall = true; cu.sla.target = g.sla; st.stats.upsells = (st.stats.upsells || 0) + 1; say(st, `${cu.name} signed a full contract: +$${g.bonus.toLocaleString()}. Add capacity within ${GROW_GRACE} s.`, 'good'); }
    else say(st, `${cu.name} grew: +$${g.bonus}. Add capacity within ${GROW_GRACE} s.`, 'good');
    return true;
  }

  // ---- move a server to another rack; its cables come off and are run again in the new rack ----
  function moveToRack(st, devId, rackId) {
    const from = rackOf(st, devId), to = rack(st, rackId), d = device(st, devId); if (!from || !to || !d || from === to || !d.links) return false;
    const n = uOf(d.model), at = freeU(to, n); if (at < 0) return false;
    dropWires(st, from, w => endDev(w.a) === devId || endDev(w.b) === devId); modsBack(st, from, 'j:' + devId + ':'); unpatchMgmt(st, devId); from.bays[from.bays.indexOf(d)] = null; to.bays[at] = d; delete d.legacyNet; autoMgmt(st, to); const wired = patchAll(st, to.id);
    say(st, `Moved ${cat(d.model).name} from ${from.label} to ${to.label} U${at + 1}${wired ? ', cabled' : '. Cable it to a switch there.'}`, 'good'); return true;
  }

  // ---- rack templates: save a rack's servers, parts and switches, then stamp them onto another rack ----
  const TPL_MAX = 8;
  function saveTemplate(st, rackId, name) {
    const r = rack(st, rackId); if (!r) return null; st.templates = st.templates || [];
    const items = []; r.bays.forEach((d, i) => { if (d && d.links) items.push({ m: d.model, u: i, parts: Object.assign({}, d.parts), psu: d.psu }); }); if (!items.length) return null;
    if (st.templates.length >= TPL_MAX) st.templates.shift();
    const t = { id: sid(st, 'P'), name: String(name || 'Rack ' + r.label).slice(0, 24), items, tor: r.tor ? r.tor.model : null, torB: r.torB ? r.torB.model : null, mgmt: r.mgmt ? r.mgmt.model : null,
      us: { A: r.tor && r.tor.u, B: r.torB && r.torB.u, M: r.mgmt && r.mgmt.u }, x: (r.xsw || []).map(s => ({ m: s.model, side: s.side, u: s.u })), p: panels(r).map(x => ({ m: x.model, u: x.u })) };
    st.templates.push(t); say(st, `Saved rack template "${t.name}" (${items.length} servers)`, 'good'); return t;
  }
  function dropTemplate(st, tid) { const n = (st.templates || []).length; st.templates = (st.templates || []).filter(t => t.id !== tid); return st.templates.length < n; }
  function templateCost(st, tid, rackId) {
    const t = (st.templates || []).find(x => x.id === tid), r = rack(st, rackId); if (!t) return 0; let c = 0;
    if (!r || !r.tor) c += t.tor ? cat(t.tor).price : 0; if (!r || !r.torB) c += t.torB ? cat(t.torB).price : 0; if (!r || !r.mgmt) c += t.mgmt ? cat(t.mgmt).price : 0;
    (t.x || []).concat(t.p || []).forEach(q => { c += cat(q.m).price; });
    t.items.forEach(it => { c += cat(it.m).price; const base = { nic: cat(it.m).nic || 0 }; Object.keys(it.parts).forEach(sl => { const tier = it.parts[sl]; if (PARTS[sl] && tier > (base[sl] || 0) && PARTS[sl][tier]) c += PARTS[sl][tier].p; }); });
    return c;
  }
  function applyTemplate(st, tid, rackId) {
    const t = (st.templates || []).find(x => x.id === tid), r = rack(st, rackId); if (!t || !r) return null; let added = 0, skipped = 0; const m0 = st.money;
    const us = t.us || {}, spot = (m, u) => u && fitsAt(r, u - 1, uOf(m)) ? u : undefined;
    if (t.tor && !r.tor) installSwitch(st, r.id, t.tor, 'A', spot(t.tor, us.A)); if (t.torB && !r.torB) installSwitch(st, r.id, t.torB, 'B', spot(t.torB, us.B)); if (t.mgmt && !r.mgmt) installSwitch(st, r.id, t.mgmt, 'M', spot(t.mgmt, us.M));
    (t.x || []).forEach(q => installSwitch(st, r.id, q.m, 'X' + q.side, spot(q.m, q.u))); (t.p || []).forEach(q => buyPanel(st, r.id, spot(q.m, q.u), q.m));
    st.jobs = st.jobs || [];
    t.items.forEach(it => { const n = uOf(it.m), at = fitsAt(r, it.u, n) ? it.u : freeU(r, n); const d = at >= 0 ? installServer(st, r.id, it.m, at) : null; if (!d) { skipped++; return; } added++;
      partSlots(d).forEach(sl => { const tier = it.parts[sl] || 0; if (tier > (d.parts[sl] || 0)) st.jobs.push({ id: id(st, 'J'), dev: d.id, slot: sl, tier }); }); });
    const fitted = runJobs(st), o = orderForJobs(st, r.site); patchAll(st, r.id);
    say(st, `Template "${t.name}" on ${r.label}: ${added} server${added === 1 ? '' : 's'} added${skipped ? `, ${skipped} skipped (no room, locked or no money)` : ''}${o.cost ? ', upgrade parts ordered and will fit themselves' : ''}`, added ? 'good' : 'warn');
    return { added, skipped, fitted, short: o.short, cost: m0 - st.money };
  }

  // ---- crew tasks: ask a crewmate to do something at a rack; everyone sees the list ----
  const TASK_MAX = 20;
  function addTask(st, text, to, by, rackId) {
    text = String(text || '').trim().slice(0, 60); if (!text) return null; st.tasks = st.tasks || []; const r = rackId ? rack(st, rackId) : null;
    st.tasks = st.tasks.filter(t => !t.done || st.t - t.doneAt < 120); if (st.tasks.filter(t => !t.done).length >= TASK_MAX) return null;
    const t = { id: sid(st, 'Q'), text, to: String(to || '').slice(0, 24), by: String(by || '').slice(0, 24), rack: r ? r.id : null, site: r ? r.site : null, at: st.t, done: false };
    st.tasks.push(t); say(st, `${t.by || 'Someone'} asked ${t.to || 'the crew'}: ${text}${r ? ' (rack ' + r.label + ')' : ''}`, 'warn'); st.events.push({ type: 'task', id: t.id, to: t.to }); return t;
  }
  function doneTask(st, tid, who) { const t = (st.tasks || []).find(x => x.id === tid && !x.done); if (!t) return false; t.done = true; t.doneAt = st.t; t.doneBy = String(who || '').slice(0, 24); st.xp += 15; st.stats.tasksDone = (st.stats.tasksDone || 0) + 1; crewXp(st, t.doneBy, 15); say(st, `${t.doneBy || 'Someone'} finished: ${t.text}`, 'good'); return true; }
  function dropTask(st, tid) { const n = (st.tasks || []).length; st.tasks = (st.tasks || []).filter(t => t.id !== tid); return st.tasks.length < n; }


  // ---- crew goals: three shared goals at a time and one bigger weekly challenge; everyone works on them together ----
  const WEEK = 7 * DAY, GOAL_LIFE = DAY;
  const GOAL_DEFS = {
    sign:   { text: n => `Sign ${n} new customer${n > 1 ? 's' : ''}`, of: st => st.stats.signed || 0, n: [1, 2, 3], delta: true },
    repair: { text: n => `Repair ${n} broken device${n > 1 ? 's' : ''}`, of: st => st.stats.repairs || 0, n: [2, 4, 8], delta: true },
    earn:   { text: n => `Earn $${n.toLocaleString()} from contracts`, of: st => Math.floor(st.ledger.contracts || 0), n: [3000, 12000, 40000], delta: true },
    jobs:   { text: n => `Finish ${n} crew job${n > 1 ? 's' : ''}`, of: st => st.stats.tasksDone || 0, n: [2, 3, 5], delta: true },
    grow:   { text: n => `Accept ${n} customer growth offer${n > 1 ? 's' : ''}`, of: st => st.stats.grows || 0, n: [1, 2, 3], delta: true },
    racks:  { text: n => `Have ${n} racks online`, of: st => st.racks.filter(r => !rackStatus(st, r)).length, n: [2, 5, 10] },
    happy:  { text: n => `Keep every customer at full service for ${Math.round(n / 60)} min in a row`, of: st => st.fullFor || 0, n: [180, 300, 480] },
    drill:  { text: n => `Pass ${n} emergency drill${n > 1 ? 's' : ''}`, of: st => st.stats.drills || 0, n: [1, 1, 2], delta: true },
  };
  const GOAL_IDS = Object.keys(GOAL_DEFS);
  const goalTier = st => st.level >= 7 ? 2 : st.level >= 3 ? 1 : 0;
  function mkGoal(st, gid, mult) { const D = GOAL_DEFS[gid], n = Math.round(D.n[goalTier(st)] * (mult || 1)); return { id: gid, n, base: D.delta ? D.of(st) : 0, done: false }; }
  const goalNow = (st, g) => Math.max(0, Math.min(g.n, GOAL_DEFS[g.id].of(st) - g.base));
  const goalText = g => GOAL_DEFS[g.id].text(g.n);
  const goalPay = (st, weekly) => ({ money: (weekly ? 6000 : 800) * (1 + goalTier(st) * 1.5), xp: weekly ? 600 : 120 });
  function newGoals(st) { const k = (st.goalN = (st.goalN || 0) + 1), pick = [0, 1, 2].map(i => GOAL_IDS[(k * 3 + i * 3 + (i ? k : 0)) % GOAL_IDS.length]).filter((x, i, a) => a.indexOf(x) === i);
    st.goals = { set: k, until: st.t + GOAL_LIFE, items: pick.map(gid => mkGoal(st, gid)) }; }
  function tickGoals(st) {
    st.fullFor = st.customers.length && st.customers.every(c => c.apps.every(a => a.ok)) ? (st.fullFor || 0) + 1 : 0;
    if (!st.goals || st.t >= st.goals.until || st.goals.items.every(g => g.done)) { if (st.goals && st.goals.items.every(g => g.done)) { const P = goalPay(st); st.money += P.money; st.xp += P.xp; say(st, `All three crew goals done: bonus +$${P.money.toLocaleString()}`, 'good'); } newGoals(st); }
    st.goals.items.forEach(g => { if (g.done || goalNow(st, g) < g.n) return; g.done = true; const P = goalPay(st); st.money += P.money; st.xp += P.xp; st.stats.goals = (st.stats.goals || 0) + 1; say(st, `Crew goal done: ${goalText(g)} · +$${P.money.toLocaleString()}`, 'good'); st.events.push({ type: 'goal' }); });
    const wk = Math.floor(st.t / WEEK);
    if (!st.weekly || st.weekly.week !== wk) { if (st.weekly && !st.weekly.done) say(st, `Weekly challenge missed: ${goalText(st.weekly)}`); const gid = ['earn', 'happy', 'racks', 'sign', 'repair'][wk % 5]; st.weekly = Object.assign(mkGoal(st, gid, gid === 'happy' ? 2 : 3), { week: wk, ends: (wk + 1) * WEEK }); say(st, `New weekly challenge: ${goalText(st.weekly)}`, 'good'); }
    const W = st.weekly; if (!W.done && goalNow(st, W) >= W.n) { W.done = true; const P = goalPay(st, true); st.money += P.money; st.xp += P.xp; st.stats.weeklies = (st.stats.weeklies || 0) + 1; say(st, `Weekly challenge won: ${goalText(W)} · +$${P.money.toLocaleString()}`, 'good'); st.events.push({ type: 'goal', weekly: true }); }
  }

  // ---- emergency drills: a timed practice emergency at one site. Tap boxes trip and servers lock up; the crew clears them. SLAs are paused meanwhile. ----
  const DRILL_SECS = 180, DRILL_EVERY = DAY, DRILL_MEDAL = [[60, 'gold', 3], [120, 'silver', 2], [DRILL_SECS, 'bronze', 1]];
  function drillReady(st, site) { return !st.drill && st.t >= (st.drillNext || 0) && st.racks.some(r => r.site === site && !rackStatus(st, r)); }
  function startDrill(st, site, names) {
    if (!drillReady(st, site)) return null; const items = [], who = (Array.isArray(names) ? names : []).map(x => String(x).slice(0, 24)).filter(Boolean).slice(0, 8);
    const racks = st.racks.filter(r => r.site === site && !rackStatus(st, r));
    racks.slice(0, 4).forEach((r, i) => { const k = ['A', 'B'].find(q => r.taps && r.taps[q] && !r.taps[q].trip && r.feeds[q === 'B' ? 1 : 0]); if (k && i % 2 === 0) { r.taps[k].trip = true; items.push({ kind: 'tap', rack: r.id, side: k, text: `Reset tap box ${k} on rack ${r.label}` }); } });
    racks.forEach(r => r.bays.forEach((d, i) => { if (items.length < 6 && d && d.links && !d.broken && !d.hung && d.setup !== false && !(d.buildLeft > 0) && (i + r.slot) % 3 === 0) { d.hung = true; items.push({ kind: 'hung', rack: r.id, dev: d.id, text: `Reboot the ${cat(d.model).name} in rack ${r.label} U${i + 1}` }); } }));
    if (!items.length) return null;
    items.forEach((it, i) => { it.to = who.length ? who[i % who.length] : ''; });
    st.drill = { site, start: st.t, ends: st.t + DRILL_SECS, items }; st.drillNext = st.t + DRILL_EVERY;
    say(st, `EMERGENCY DRILL at ${siteLabel(site)}: ${items.length} things to fix in ${DRILL_SECS / 60} minutes. Customer SLAs are paused.`, 'warn'); st.events.push({ type: 'drill', site }); return st.drill;
  }
  const drillDone = (st, it) => { const r = rack(st, it.rack); if (!r) return true; if (it.kind === 'tap') return !(r.taps && r.taps[it.side] && r.taps[it.side].trip); const d = device(st, it.dev); return !d || !d.hung; };
  function tickDrill(st) {
    const D = st.drill; if (!D) return; D.items.forEach(it => { if (!it.done && drillDone(st, it)) { it.done = true; it.at = st.t - D.start; } });
    const all = D.items.every(it => it.done), over = st.t >= D.ends; if (!all && !over) return;
    if (all) { const secs = st.t - D.start, [, medal, mult] = DRILL_MEDAL.find(m => secs <= m[0]) || DRILL_MEDAL[2], pay = 500 * mult * (1 + goalTier(st));
      st.money += pay; st.xp += 150 * mult; st.rep = Math.min(100, st.rep + mult); st.stats.drills = (st.stats.drills || 0) + 1; st.lastDrill = { medal, secs, pay, at: st.t };
      D.items.forEach(it => it.to && crewXp(st, it.to, 20)); say(st, `Drill passed in ${secs} s: ${medal} medal, +$${pay.toLocaleString()}`, 'good'); }
    else { D.items.forEach(it => { if (it.done) return; const r = rack(st, it.rack); if (!r) return; if (it.kind === 'tap') { if (r.taps && r.taps[it.side]) r.taps[it.side].trip = false; } else { const d = device(st, it.dev); if (d) d.hung = false; } });
      st.lastDrill = { medal: 'none', secs: DRILL_SECS, pay: 0, at: st.t }; say(st, 'Drill failed: time ran out. Everything was put back. Try again tomorrow.', 'warn'); }
    st.events.push({ type: 'drillEnd', ok: all }); delete st.drill;
  }

  // ---- crew perks: every player earns their own XP by doing things, and picks perks that help the whole company ----
  const PERKS = {
    hands:    { name: 'Fast hands', desc: 'New servers set up 40% faster.' },
    deal:     { name: 'Negotiator', desc: 'Every contract pays 3% more.' },
    scrounge: { name: 'Scrounger', desc: 'Used gear sells for about 18% more.' },
    power:    { name: 'Power saver', desc: 'The power bill is 5% lower.' },
    mentor:   { name: 'Mentor', desc: 'Technicians level up 50% faster.' },
  };
  const PERK_XP = [150, 500, 1200], crewKey = n => String(n || '').slice(0, 24);
  function crewOf(st, name) { const k = crewKey(name); if (!k) return null; st.crew = st.crew || {}; return st.crew[k] || (st.crew[k] = { xp: 0, perks: [] }); }
  function crewXp(st, name, n) { const c = crewOf(st, name); if (!c) return 0; const was = perkSlots(c); c.xp += n; if (perkSlots(c) > was) { say(st, `${crewKey(name)} earned a perk pick (tablet, Company, Crew)`, 'good'); st.events.push({ type: 'perk', to: crewKey(name) }); } return c.xp; }
  const perkSlots = c => PERK_XP.filter(x => c.xp >= x).length;
  function pickPerk(st, name, pid) { const c = crewOf(st, name); if (!c || !PERKS[pid] || c.perks.includes(pid) || c.perks.length >= perkSlots(c)) return false; c.perks.push(pid); say(st, `${crewKey(name)} picked the perk ${PERKS[pid].name}: ${PERKS[pid].desc}`, 'good'); return true; }
  function perkOn(st, pid) { const C = st.crew; if (!C) return false; for (const k in C) if (C[k].perks.includes(pid)) return true; return false; }


  // ---- overhead cable trays: uplinks need somewhere to run. No tray = cables on the floor and a slow link ----
  const TRAYS = [{ name: 'No tray: cables lie on the floor', gbps: 10, price: 0 }, { name: 'Ladder cable tray', gbps: 100, price: 600 }, { name: 'Ladder tray with fiber duct', gbps: Infinity, price: 1400 }];
  const trayLvl = (st, zid) => (st.trays || {})[zid] || 0;
  const trayCap = (st, zid) => (st.trays ? TRAYS[trayLvl(st, zid)].gbps : Infinity);
  function buyTray(st, zid) { const lvl = trayLvl(st, zid), nx = TRAYS[lvl + 1]; if (!nx || !st.zones[zid] || st.money < nx.price) return false;
    st.trays = st.trays || {}; st.money -= nx.price; st.ledger.spent += nx.price; st.trays[zid] = lvl + 1; say(st, `${zoneName(st, zid)}: ${nx.name.toLowerCase()} fitted`, 'good'); return true; }

  // ---- the rival: NimbusCore grows, undercuts bids, courts unhappy customers, and can be bought out in the end ----
  const POACH_AFTER = 150, POACH_SECS = 150, POACH_CUT = 0.1, POACH_REST = DAY / 2, WAR_CUT = 0.88, BUYOUT_LVL = 10;
  const RIVAL_STAGES = [0, 60000, 150000, 400000, 1000000];
  function rivalOf(st) { const r = st.rival = st.rival || { name: RIVAL, rep: 20, wins: 0 }; if (r.value == null) Object.assign(r, { value: 20000, hist: [], custs: [], war: 0, poached: 0, wonBack: 0 }); return r; }
  const perMinOf = (apps, pay) => Math.round(apps.reduce((a, [t, n]) => a + (t === 'S' ? n * 0.02 : n / 1000 * 0.8), 0) * pay * 60);
  // the rival signs a customer: from a bid it won, a bid nobody answered, or one of yours that walked
  function rivalTake(st, src, how) { const rv = rivalOf(st), apps = src.apps.map(a => (Array.isArray(a) ? a.slice() : [a.type, a.need]));
    rv.custs.push({ id: sid(st, 'N'), name: src.name, kind: src.kind, def: src.def || src.id, apps, pay: src.pay, sla: typeof src.sla === 'object' ? src.sla.target : src.sla, perMin: perMinOf(apps, src.pay), how, at: st.t });
    if (rv.custs.length > 40) rv.custs.shift(); }
  const rivalIncome = st => rivalOf(st).custs.reduce((a, c) => a + c.perMin, 0);
  const rivalStage = st => { const rv = rivalOf(st); let k = 1; RIVAL_STAGES.forEach((v, i) => { if (rv.value >= v) k = i + 1; }); return k; };
  const rivalWar = st => !rivalOf(st).bought && rivalOf(st).war > st.t;
  function tickRival(st) {
    const rv = rivalOf(st), mine = companyValue(st);
    (st.rfps || []).forEach(f => { if (f.rv) return; f.rv = 1; if (rv.bought) f.rivalBid = 9; else if (rivalWar(st)) { f.rivalBid = +(f.rivalBid * WAR_CUT).toFixed(2); f.war = true; } });
    if (st.t % 10 === 0) { const inc = rivalIncome(st);
      if (rv.bought) { const div = Math.round(inc * 0.25 / 6); if (div) { st.money += div; st.ledger.contracts += div; } }
      else rv.value += Math.round(inc * 0.35 / 6 + (20 + 10 * st.level) * (rv.value < mine * 0.5 ? 3 : 1)); }
    if (st.t % 60 === 0) { rv.hist.push([Math.round(mine), Math.round(rv.value)]); if (rv.hist.length > 80) rv.hist.shift(); }
    if (rv.bought) return;
    // every third day the rival cuts its prices for a day, once you are big enough to notice
    if (st.t % DAY === 0 && Math.floor(st.t / DAY) % 3 === 2 && st.customers.length >= 3) { rv.war = st.t + DAY; say(st, `${RIVAL} started a price war: its bids are ${Math.round((1 - WAR_CUT) * 100)}% lower until this time tomorrow`, 'warn'); }
    // an unhappy customer gets a call from the rival
    st.customers.slice().forEach(cu => {
      if (st.drill && st.drill.site === cu.site) return;
      if (!cu.wasOk && cu.apps.every(x => x.ok)) cu.wasOk = 1;     // only customers you once served well get the call; ones you never got running fall under the SLA rules
      if (!cu.poach) { if (cu.wasOk && Math.min(cu.unmetFor || 0, st.t - cu.sla.start) >= POACH_AFTER && st.t >= (cu.poachRest || 0)) { cu.poach = { expires: st.t + POACH_SECS, cut: POACH_CUT };
          say(st, `${RIVAL} is courting ${cu.name}. Fix their service or match the offer within ${Math.round(POACH_SECS / 60 * 10) / 10} min, or they leave.`, 'bad'); st.events.push({ type: 'poach', id: cu.id }); } return; }
      if (st.t < cu.poach.expires) return;
      delete cu.poach; cu.poachRest = st.t + POACH_REST;
      if (cu.apps.every(a => a.ok)) { say(st, `${cu.name} turned ${RIVAL} down: their service is healthy again`, 'good'); return; }
      rv.poached++; rv.rep = Math.min(100, rv.rep + 2); say(st, `${cu.name} left for ${RIVAL}. You can try to win them back from the Rival page.`, 'bad'); leave(st, cu, 'poach'); });
  }
  // keep a courted customer by matching the rival's price
  function matchPoach(st, cid) { const cu = st.customers.find(c => c.id === cid); if (!cu || !cu.poach) return false;
    cu.pay = +(cu.pay * (1 - cu.poach.cut)).toFixed(3); delete cu.poach; cu.poachRest = st.t + POACH_REST; cu.unmetFor = 0; say(st, `${cu.name} stays: you matched ${RIVAL}'s price (pay -${Math.round(POACH_CUT * 100)}%)`, 'warn'); return true; }
  const winBackCost = e => e.perMin * 4;
  const winBackRep = (st, e) => Math.max(0, Math.min(90, Math.round(rivalOf(st).rep - (e.how === 'poach' || e.how === 'sla' ? 0 : 5))));
  function winBack(st, nid, site) { const rv = rivalOf(st), e = rv.custs.find(c => c.id === nid); site = site || 'garage';
    if (!e || rv.bought || !st.sites[site] || !st.sites[site].open || st.t - e.at < POACH_REST || st.rep < winBackRep(st, e) || st.money < winBackCost(e)) return null;
    st.money -= winBackCost(e); st.ledger.spent += winBackCost(e); rv.custs = rv.custs.filter(c => c !== e); rv.wonBack++; rv.rep = Math.max(0, rv.rep - 1); st.rep = Math.min(100, st.rep + 2);
    const cu = signFrom(st, { def: e.def, kind: e.kind, name: e.name, pay: e.pay, sla: e.sla, apps: e.apps, reqs: [] }, 0.95, site);
    say(st, `${e.name} came back from ${RIVAL} for a $${winBackCost(e).toLocaleString()} signing bonus`, 'good'); return cu; }
  const buyoutPrice = st => Math.round(rivalOf(st).value * 1.2 / 1000) * 1000;
  function buyoutGoals(st) { const rv = rivalOf(st), p = buyoutPrice(st);
    return [{ label: 'Company level ' + BUYOUT_LVL, ok: st.level >= BUYOUT_LVL }, { label: `Your company is worth 1.5 times ${RIVAL} ($${Math.round(rv.value * 1.5).toLocaleString()})`, ok: companyValue(st) >= rv.value * 1.5 },
      { label: `$${p.toLocaleString()} in the bank`, ok: st.money >= p }]; }
  function buyRival(st) { const rv = rivalOf(st); if (rv.bought || !buyoutGoals(st).every(g => g.ok)) return false; const p = buyoutPrice(st);
    st.money -= p; st.ledger.spent += p; rv.bought = st.t; rv.war = 0; st.rep = Math.min(100, st.rep + 10); st.xp += 2000; st.customers.forEach(cu => { delete cu.poach; });
    (st.rfps || []).forEach(f => { f.rivalBid = 9; f.war = false; });
    say(st, `You bought ${RIVAL} for $${p.toLocaleString()}. Its customers now pay you a share, and nobody bids against you.`, 'good'); return true; }

  // ---- customer types with their own rhythm: game studios peak every evening, AI labs run short heavy bursts, streamers book live shows ----
  const KINDS = {
    game:   { name: 'Game studio', note: 'Players around the clock, steady traffic.', pay: 1.05, app: 'W', names: ['Pixel Forge', 'Dragon Byte Games', 'Lucky Loot Studio', 'Turbo Turtle Games', 'Mighty Meeple'] },
    ai:     { name: 'AI lab', note: 'Training jobs that run day and night at a steady load.', pay: 1.05, app: 'G', names: ['Neuron Noodle Labs', 'Deep Dish AI', 'Tensor Toast', 'Gradient Goose', 'Synapse Soup'] },
    stream: { name: 'Streaming service', note: 'Video on demand with steady traffic.', pay: 1.05, app: 'W', names: ['Couch Concerts', 'Popcorn Live', 'Big Match TV', 'Midnight Marathon', 'Front Row Now'] },
  };
  const EV_NAME = { viral: 'viral spike', launch: 'product launch', peak: 'evening peak', burst: 'training burst', show: 'live show' }, EV_BONUS = { peak: 0.2, burst: 0.5, show: 2 };
  function specialKind(st, n) { if (st.level < 2 || n % 3 !== 0) return null; const k = ['game', 'stream', 'ai'][(n / 3) % 3]; return k === 'ai' && !unlocked(st, 'gpu1') ? 'game' : k; }
  function specialRfp(st, kind, n, scale, R) { const K = KINDS[kind], need = Math.round((kind === 'ai' ? 16000 : 20000) * scale * (1 + st.level * 0.15) / 1000) * 1000;
    return { id: sid(st, 'F'), def: 'k-' + kind, kind, name: K.names[Math.floor(n / 3) % K.names.length], rep: Math.min(60, Math.max(0, Math.round(st.rep * 0.6))), sla: kind === 'stream' ? 99.9 : 99, pay: K.pay, apps: [[K.app, need]], reqs: [], expires: st.t + RFP_LIFE, rivalBid: +(0.85 + R() * 0.3).toFixed(2) }; }
  // keep one upcoming event booked for every customer of a special type
  // Cade 2026-12-22: the surges (evening peaks, training bursts, live shows) made the start too hard, so these
  // customers now have steady traffic. Any surge an older save already booked is cancelled and its demand put back.
  function tickKinds(st) {
    if (!(st.traffic || []).some(e => e.own)) return;
    st.traffic.forEach(e => { if (!e.own || !e.live || e.done) return; const cu = st.customers.find(c => c.id === e.cust), a = cu && cu.apps[e.app]; if (a && e.base) a.need = e.base; });
    st.traffic = st.traffic.filter(e => !e.own);
  }
  const nextEvent = (st, cu) => (st.traffic || []).filter(e => e.cust === cu.id && !e.done).sort((a, b) => a.at - b.at)[0] || null;
  function addSites(st) { SITES.forEach(si => { if (!st.sites[si.id]) st.sites[si.id] = siteState(false, si.id); ['A', 'B'].forEach(k => { const cid = si.id + ':core' + k; if (!st.cores.some(c => c.id === cid)) st.cores.push({ id: cid, site: si.id, name: si.name + ' core ' + k, broken: false, age: 0, life: 2600 }); }); }); }

  // ---- make it yours: paint and name racks, name rows, rename the company ----
  const PAINTS = { none: '', red: '#d13b2e', orange: '#f26a1b', yellow: '#f2c200', green: '#2aa860', blue: '#2e7bd1', purple: '#9b5cf0', pink: '#ff3fb4', white: '#e8ecef' };
  const cleanName = (t, n) => String(t || '').replace(/[<>&"'`]/g, '').replace(/\s+/g, ' ').trim().slice(0, n).trim();
  function paintRack(st, rackId, color) { const r = rack(st, rackId); if (!r || !(color in PAINTS)) return false; if (color === 'none') delete r.paint; else r.paint = color; return true; }
  function nameRack(st, rackId, name) { const r = rack(st, rackId); if (!r) return false; const n = cleanName(name, 14); if (n) r.nick = n; else delete r.nick; return true; }
  function nameZone(st, zid, name) { if (!ZONES.some(z => z.id === zid)) return false; st.zoneNames = st.zoneNames || {}; const n = cleanName(name, 20); if (n) st.zoneNames[zid] = n; else delete st.zoneNames[zid]; return true; }
  const zoneName = (st, zid) => (st.zoneNames || {})[zid] || (ZONES.find(z => z.id === zid) || {}).name || zid;
  function renameCompany(st, name) { const n = cleanName(name, 40); if (!n) return false; st.name = n; say(st, `The company is now called ${n}`, 'good'); return true; }


  function migrate(st) { return brandAll(migrateYard(st)); }
  function migrateYard(st) {
    if (st.v === 4) return st; if (st.v === 3) return migrateWires(st); if (st.v === 2) return migrateUnits(st);
    st.failover = st.failover || 'standby'; st.spares = st.spares || {}; st.orders = st.orders || []; st.jobs = st.jobs || []; st.bus = st.bus || {}; st.labels = st.labels || {}; if (st.shelves == null) st.shelves = 1;
    const top = BREAKERS.length - 1;
    SITES.forEach(si => { const S = st.sites[si.id]; if (!S || S.pw) return; const side = () => Object.assign(pwSide(S.open ? TX.length - 1 : -1), S.open ? { bk: { util: top, gen: top }, run: { tx: true, gen: true }, ats: true } : {});
      S.pw = { A: side(), B: side() }; S.tank = 1; if (S.open) { S.gear = S.gear || {}; S.gear.mgmtcore = true; } });
    const sideOf = {}; st.racks.forEach(r => r.feeds.forEach((f, i) => { if (f && !sideOf[f]) sideOf[f] = i ? 'B' : 'A'; }));
    st.infra.forEach(x => { if (x.kind === 'ups') { if (!x.side) x.side = sideOf[x.id] || 'A'; if (x.wired == null) x.wired = true; } if (x.kind === 'cool' && x.pipe == null) x.pipe = true; if ((x.kind === 'gen' || x.kind === 'heat') && x.wear == null) x.wear = 0; });
    SITES.forEach(si => { const kw = st.infra.filter(x => x.site === si.id && x.kind === 'cool').reduce((a, x) => a + cat(x.model).kw, 0), have = st.infra.filter(x => x.site === si.id && x.kind === 'heat').reduce((a, x) => a + cat(x.model).kw, 0);
      for (let need = kw * 1.3 - have, n = 0; need > 0 && n < 12; n++) { const m = need > 250 ? 'ct1' : need > 30 ? 'ch1' : 'cond1'; st.infra.push({ id: id(st, 'H'), model: m, kind: 'heat', age: 0, broken: false, tripped: false, fuel: 1, filter: 1, charge: 1, health: 1, state: 'off', startLeft: 0, spot: n, site: si.id, load: 0, wear: 0 }); need -= cat(m).kw; } });
    st.racks.forEach(r => { if (r.torB === undefined) r.torB = null; r.taps = r.taps || {};
      r.feeds.forEach((f, i) => { if (!f) return; const k = r.zone + ':' + (i ? 'B' : 'A'); if (!st.bus[k]) st.bus[k] = { ups: f }; });
      if (r.mgmt === undefined) { r.mgmt = null; if (r.tor) { r.mgmt = mkDevice(st, 'mgmt1'); r.mgmt.wired = true; } }
      r.bays.forEach(d => { if (!d) return; d.parts = Object.assign({ cpu: 0, ram: 0, disk: 0, gpu: 0, nic: cat(d.model).nic || 0, fan: 0 }, d.parts);
        if (!d.links) { d.links = Array(jackCount(d.model)).fill(null); if (d.patch != null) { d.links[0] = { sw: 'A', port: d.patch, ctype: d.nic || 'cat6' }; d.legacyNet = true; } }
        if (d.setup == null) d.setup = true;
        if (d.mg === undefined) { d.mg = null; if (r.mgmt) { const p = r.mgmt.ports.indexOf(null); if (p >= 0) { r.mgmt.ports[p] = d.id; d.mg = p; } } } }); });
    st.customers.forEach(cu => { cu.legacy = true; });
    return migrateUnits(st);
  }

  // a brand-new career: an empty garage with a starter UPS and air handler inside, and a small pad outside with the
  // utility transformer, a generator and a condenser. Side A is wired; the transfer lever is manual; side B is yours to build.
  function newCareer(opts) {
    opts = opts || {};
    const st = create({ seed: opts.seed, money: 25000 });
    st.failMul = [0.4, 1, 2.2].includes(+opts.failMul) ? +opts.failMul : 1; st.pro = !!opts.pro; st.failover = opts.failover === 'share' ? 'share' : 'standby';
    st.name = String(opts.name || 'Hyperscale Co.').slice(0, 40);
    const u = buyInfra(st, 'ups1', 0, 'garage', 'A'); buyInfra(st, 'gen1', 1, 'garage'); const a = buyInfra(st, 'air1', 0, 'garage'); buyInfra(st, 'cond1', 0, 'garage');
    u.wired = true; a.pipe = true; st.sites.garage.pw.A.run.gen = true; st.bus['GA:A'] = { ups: u.id };
    st.money = 25000; st.ledger.spent = 0; st.log = []; st.events = [];
    return st;
  }

  root.HS = { selfPrice, kitPrice, orderKit, placeKit, BUILD_SECS, PART_SECS, PSU_PRICE, VM_LEVEL, SITES, DAY, FIBER_PRICE, zoneSite, reach, siteGoals, openSite, buyFiber, companyValue, avgPue,
    APPS, CATALOG, PARTS, PROVIDERS, TIERS, CABLES, OPTICS, ISP_OPTIC, CUSTOMERS, AGENT_OPS, ZONES, ROW_FACE, CONTAIN_PRICE, CONTAIN_LVL, BLANK_PRICE, LEVEL_XP, SLOTS_PER_RACK, SLA_TERM, SEASONS, POWER_RATE,
    create, tick, buyRack, installServer, installSwitch, buyInfra, buyNetGear, buyFirewall, unlockZone, cable, unplug, fitBlanks, turnRack, buyContainment, buyOptic, opticCost,
    linkCheck, addLink, upgradeLink, dropLink, siteCap, fwUp, fwGbps, gearRackLimit,
    signCustomer, assign, addVM, removeVM, targetsOf, autoAssignRack, createSubnet, addRule, removeRule, addRule443, addRuleSsh, blockAttack, startProject, boostProject,
    spec, partSlots, partName, upgradePart, addPsu, powered, rackHeat, rackWrong, traffic, season, hourOf,
    repair, replace, refuel, swapFilter, swapBattery, resetBreaker, resetGenerator, testGenerators, hireTech, rack, infra, device, rackOf, findAny,
    patchServer, unpatchServer, patchAll, corePortFree, nextCorePort, CORE_PORTS, PATCH, rackStatus, rackWatts, licenseCost, licenseState, buyLicense, licenseList, licenseUpTo, partOk, zoneSlots, floorPrice, floorLeft, buyFloor, FLOOR_STEP, devWatts, supplyFor, dedicatedFor, reqMet, serverIp, repairCost, score, levelFor, cat, unlocked, slotFree,
    weather, touMul, touName, sunFactor, problems, tickPager, claimTicket, tickEvents, scrubDdos, SCRUB_PRICE, ddosGbps, tickRfps, bidRfp, declineRfp, tickSmalls, signSmall, rebootCore, freeUTop, RIVAL,
    sellValue, sellDevice, tickMarket, buyRefurb, ACHIEVEMENTS, tickAchievements, ownPower, solarStats, careerStats, resumeIdle, newCareer, siteLabel, dedicate,
    // v4
    migrate, RACK_UNITS, RACK_U, uOf, uMap, fitsAt, freeU, usedU, rackFreeU, moveDevice, compactRack, buyRackUps, mountFirewall, rackUps, fwPowered, HOT_SWAP, SHELF_PARTS, SHELF_PRICE, SHELF_MAX, PART_DELIVERY, TX, BREAKERS, TAPS, ATS_PRICE, ATS_LVL, SERVICE_PRICE, FUEL_PRICE, RUN_LEN, TANK_KW, MGMT_PATCH, SETUP_SECS, REBOOT_SECS, FAILOVER_SECS,
    jackCount, sw, swUp, swSide, swKeyOf, rackSw, sideSw, panels, wireAt, rewire, needMod, modAt, fitModule, pullModule, canPlug, freePort, plugWire, unplugEnd, replugWire, removeWire, wireTrace, buyPanel, setSwitchSide, cfgUnits, WIRE_PRICE, nicGbps, bestCable, linkGbps, patchJack, unpatchJack, patchMgmt, unpatchMgmt, mgmtUplink, netOf, bwNeed, netFactor, setFailover, managed, serverOp, setupAll, allSw, feedLive, liveFeeds, swWatts,
    spareKey, spareCount, shelfRoom, onOrder, buyShelf, orderPart, stockOrder, fitPart, spareValue, sellSpare, copySetup, orderFit, runJobs, doJob, cancelJobs,
    buyTransformer, setBreaker, runInfo, runPrice, buyRun, buyAts, throwLever, resetSide, busLen, busPrice, buyBusway, tapFor, tapRack, untapRack, resetTap, setLabel,
    pipeLen, pipePrice, buyPipe, serviceGear, fuelPrice, orderFuel,
    TECH_SKILLS, TECH_RETRAIN, TECH_MAX, TECH_MAX_LVL, TECH_SALARY, team, assignTech, trainTech, fireTech, techSecs, tickGrowth, answerGrowth, GROW_AFTER, GROW_GRACE, moveToRack, saveTemplate, dropTemplate, templateCost, applyTemplate, addTask, doneTask, dropTask,
    GOAL_DEFS, goalNow, goalText, goalPay, tickGoals, WEEK, DRILL_SECS, drillReady, startDrill, tickDrill, PERKS, PERK_XP, crewOf, crewXp, perkSlots, pickPerk, perkOn,
    KINDS, EV_NAME, nextEvent, tickKinds, sitePremium, addSites, PAINTS, paintRack, nameRack, nameZone, zoneName, renameCompany, BRAND_COLORS, favColor, nextBrand, brandAll, setBrand,
    TRAYS, trayLvl, trayCap, buyTray, rivalOf, rivalTake, rivalIncome, rivalStage, rivalWar, tickRival, matchPoach, winBack, winBackCost, winBackRep, buyoutPrice, buyoutGoals, buyRival, POACH_SECS, POACH_REST, BUYOUT_LVL };
}
export const HS = root.HS;
export default HS;
