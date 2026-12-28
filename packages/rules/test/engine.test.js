import { describe, expect, it } from 'vitest';
import { ACTIONS, HS } from '../src/index.js';

/** A garage rack with a switch, four web servers, power, cooling and an uplink. */
function wiredGarage(seed = 11) {
  const st = HS.newCareer({ seed });
  const ups = st.infra.find(x => x.kind === 'ups'), air = st.infra.find(x => x.kind === 'cool');
  const r = HS.buyRack(st, 'GA', 0);
  HS.installSwitch(st, r.id, 'tor1');
  HS.cable(st, r.id, 'power', ups.id); HS.cable(st, r.id, 'cool', air.id); HS.cable(st, r.id, 'net', 'garage:coreA', 'cat6');
  for (let i = 0; i < 4; i++) HS.installServer(st, r.id, 'web1', i);
  HS.patchAll(st, r.id); HS.setupAll(st, r.id);
  for (let i = 0; i < HS.SETUP_SECS + 1; i++) HS.tick(st);
  return { st, r, ups, air };
}
const run = (st, n) => { for (let i = 0; i < n; i++) HS.tick(st); };

describe('career state', () => {
  it('starts in the garage with a starter kit', () => {
    const st = HS.newCareer({ seed: 3, name: 'Test Co' });
    expect(st.money).toBe(25000);
    expect(st.infra.map(x => x.kind).sort()).toEqual(['cool', 'gen', 'heat', 'ups']);
    expect(st.sites.garage.open).toBe(true);
    expect(st.name).toBe('Test Co');
  });

  it('is plain JSON and replays exactly after a save and load', () => {
    const { st } = wiredGarage();
    run(st, 300);
    const copy = JSON.parse(JSON.stringify(st));
    run(st, 700); run(copy, 700);
    st.events = []; copy.events = [];
    expect(JSON.stringify(copy)).toBe(JSON.stringify(st));
  });

  it('clock-made ids never take a player id, so actions match on client and server', () => {
    const a = HS.newCareer({ seed: 9 }), b = JSON.parse(JSON.stringify(a));
    run(b, 400); // the server ran the clock, the client did not
    expect(b.nextId).toBe(a.nextId);
    expect(HS.buyRack(a, 'GA', 1).id).toBe(HS.buyRack(b, 'GA', 1).id);
  });

  it('lists only real engine functions as player actions', () => {
    for (const op of ACTIONS) expect(typeof HS[op], op).toBe('function');
    expect(ACTIONS).not.toContain('tick');
    expect(ACTIONS).not.toContain('create');
  });
});

describe('a working rack', () => {
  it('wins an RFP and earns money from it', () => {
    const { st, r } = wiredGarage();
    run(st, 60);
    const f = st.rfps[0];
    expect(f).toBeTruthy();
    f.rep = 0; f.sla = 99;
    // a cheap bid with the rival made expensive always wins
    f.rivalBid = 1.5;
    const res = HS.bidRfp(st, f.id, 0.8, 'garage');
    expect(res.won).toBe(true);
    expect(st.customers).toHaveLength(1);
    expect(st.customers[0].pay).toBeCloseTo(f.pay * 0.8, 3);
    HS.autoAssignRack(st, r.id);
    const before = st.ledger.contracts;
    run(st, 30);
    expect(st.ledger.contracts).toBeGreaterThan(before);
    expect(st.trophies['first-customer']).toBeTruthy();
  });

  it('loses an RFP to NimbusCore when the bid is too high', () => {
    const { st } = wiredGarage();
    run(st, 60);
    const f = st.rfps[0]; f.rivalBid = 0.8; f.rep = 0;
    expect(HS.bidRfp(st, f.id, 1.5, 'garage').won).toBe(false);
    expect(st.rival.wins).toBeGreaterThan(0);
    expect(st.customers).toHaveLength(0);
  });

  it('opens a pager ticket for a broken server and closes it on time after a repair', () => {
    const { st, r } = wiredGarage();
    run(st, 5);
    r.bays[0].broken = true;
    HS.tick(st);
    const t = st.tickets.find(x => !x.closed && x.label.includes('GA1 U1'));
    expect(t).toBeTruthy();
    expect(HS.claimTicket(st, t.id, 'Sam')).toBe(true);
    expect(t.claimedBy).toBe('Sam');
    HS.repair(st, r.bays[0].id);
    HS.tick(st);
    expect(t.closed).toBe(true);
    expect(st.stats.ticketsOnTime).toBe(1);
  });

  it('sells used gear for part of its value', () => {
    const { st, r } = wiredGarage();
    const d = r.bays[3], money = st.money;
    const v = HS.sellDevice(st, d.id);
    expect(v).toBeGreaterThan(0);
    expect(v).toBeLessThan(HS.cat('web1').price);
    expect(st.money).toBeCloseTo(money + v + HS.PATCH.cat6, 6);   // its cable goes back on the reel
    expect(r.bays[3]).toBeNull();
  });

  it('installs refurbished gear worn but without a license', () => {
    const { st, r } = wiredGarage();
    st.money = 1e6;
    st.refurb = [{ id: 'Q_1', model: 'web1', price: 1000, wear: 0.5 }];
    expect(HS.buyRefurb(st, 'Q_1', r.id, 5)).toBe(true);
    expect(r.bays[5].refurb).toBe(true);
    expect(r.bays[5].age).toBe(Math.round(HS.cat('web1').life * 0.5));
  });
});

describe('power', () => {
  it('prices grid power by the hour', () => {
    const st = HS.newCareer({});
    st.t = HS.DAY * 2 / 24; expect(HS.touMul(st)).toBe(0.6);
    st.t = HS.DAY * 12 / 24; expect(HS.touMul(st)).toBe(1);
    st.t = HS.DAY * 18 / 24; expect(HS.touMul(st)).toBe(1.6);
  });

  it('solar covers part of the load at noon but not at night', () => {
    const { st } = wiredGarage();
    st.level = 6; st.freeUnlock = true; st.money = 1e6;
    expect(HS.buyInfra(st, 'solar1', 3, 'garage')).toBeTruthy();
    const si = HS.SITES.find(s => s.id === 'garage');
    st.t = Math.round(HS.DAY * 12 / 24) + HS.DAY; // day 2 noon (clear)
    expect(HS.ownPower(st, si, 40)).toBeLessThan(40);
    st.t = Math.round(HS.DAY * 2 / 24) + HS.DAY;
    expect(HS.ownPower(st, si, 40)).toBe(40);
  });

  it('a battery charges on cheap night power and helps at the peak', () => {
    const st = HS.newCareer({}); st.freeUnlock = true; st.level = 6; st.money = 1e6;
    const b = HS.buyInfra(st, 'batt1', 3, 'garage');
    expect(b.charge).toBe(0.5);
    const si = HS.SITES.find(s => s.id === 'garage');
    st.t = Math.round(HS.DAY * 2 / 24);
    expect(HS.ownPower(st, si, 10)).toBeGreaterThan(10); // buying extra to charge
    expect(b.charge).toBeGreaterThan(0.5);
    st.t = Math.round(HS.DAY * 18 / 24);
    expect(HS.ownPower(st, si, 30)).toBeLessThan(30);
  });
});

describe('traffic, idle pay and results', () => {
  it('a DDoS fills the uplink until it is scrubbed', () => {
    const { st } = wiredGarage();
    run(st, 2);
    st.ddos.push({ id: 'D_1', site: 'garage', gbps: 5, left: 200, open: true, at: st.t });
    expect(HS.ddosGbps(st, 'garage')).toBe(5);
    expect(HS.scrubDdos(st, 'garage')).toBe(true);
    expect(HS.ddosGbps(st, 'garage')).toBe(0);
    expect(st.stats.ddosStopped).toBe(1);
  });

  it('pays capped idle money for time away', () => {
    const st = HS.newCareer({}); st.lastNet = 10;
    const r1 = HS.resumeIdle(st, 2 * 3600);
    expect(r1.pay).toBe(Math.round(10 * 2 * 3600 * 0.25));
    const r2 = HS.resumeIdle(st, 48 * 3600);
    expect(r2.pay).toBe(Math.round(10 * 8 * 3600 * 0.25));
    expect(HS.resumeIdle(st, 10)).toBeNull();
  });

  it('reports career stats for the launcher', () => {
    const { st } = wiredGarage();
    run(st, 50);
    const s = HS.careerStats(st);
    for (const k of ['companyValue', 'level', 'racks', 'customers', 'uptimePct', 'pue', 'opsScore', 'trophies', 'rfpsWon', 'ticketsOnTime', 'day']) expect(typeof s[k], k).toBe('number');
    expect(s.racks).toBe(1);
  });

  it('runs a long career without errors', () => {
    const { st, r } = wiredGarage(21);
    st.money = 1e6;
    for (let d = 0; d < 6; d++) {
      run(st, HS.DAY);
      st.rfps.filter(f => f.rep <= st.rep).forEach(f => HS.bidRfp(st, f.id, 1, 'garage'));
      HS.autoAssignRack(st, r.id);
      st.racks.forEach(rk => rk.bays.forEach(x => x && x.broken && HS.repair(st, x.id)));
      st.infra.forEach(x => x.broken && HS.repair(st, x.id));
    }
    expect(st.t).toBe(6 * HS.DAY + HS.SETUP_SECS + 1);
    expect(Number.isFinite(st.money)).toBe(true);
  });
});

describe('rear network jacks and two switches', () => {
  it('gives web servers 2 jacks and GPU and storage servers 4', () => {
    expect(HS.jackCount('web1')).toBe(2);
    expect(HS.jackCount('gpu1')).toBe(4);
    expect(HS.jackCount('sto1')).toBe(4);
  });

  it('runs a link at the slowest of card, cable and switch port', () => {
    const { st, r } = wiredGarage();
    const d = r.bays[0];
    expect(HS.linkGbps(r, d, d.links[0])).toBe(1);           // 1G card into a 10G port
    d.parts.nic = 3;                                           // 100G card, still a 10G switch
    expect(HS.linkGbps(r, d, d.links[0])).toBe(10);
    d.parts.cpu = 2; d.parts.ram = 2; d.parts.nic = 0;         // fast parts behind a 1G card are throttled
    expect(HS.netFactor(st, r, d)).toBeLessThan(1);
  });

  it('fails over to the backup switch after a few seconds, or shares the load when the host says so', () => {
    const { st, r } = wiredGarage();
    st.money = 1e6;
    HS.installSwitch(st, r.id, 'tor1', 'B');
    expect(HS.cable(st, r.id, 'net', 'garage:coreB', 'cat6', null, null, 'B')).toBe(true);
    expect(HS.patchAll(st, r.id)).toBe(4);
    const d = r.bays[0];
    expect(d.links.map(L => L.sw)).toEqual(['A', 'B']);
    expect(HS.netOf(st, r, d).dual).toBe(true);
    HS.tick(st);
    r.tor.broken = true; HS.tick(st);
    expect(r.fo).toBeGreaterThan(0);
    expect(HS.netOf(st, r, d).up).toBe(false);                 // the gap while the backup takes over
    run(st, HS.FAILOVER_SECS + 1);
    expect(HS.netOf(st, r, d).up).toBe(true);
    expect(HS.rackStatus(st, r)).toBe('');
    r.tor.broken = false; HS.setFailover(st, 'share');
    expect(HS.netOf(st, r, d).gbps).toBe(2);                   // both 1G jacks carry traffic
  });

  it('counts only servers wired to both switches for a 99.99% customer', () => {
    const { st, r } = wiredGarage();
    st.money = 1e6; st.rep = 100;
    const cu = HS.signCustomer(st, 'c7', 'garage');
    r.bays.forEach(d => d && HS.assign(st, d.id, { cust: cu.id, app: 0 }));
    HS.tick(st);
    expect(cu.apps[0].delivered).toBe(0);
    HS.installSwitch(st, r.id, 'tor1', 'B'); HS.cable(st, r.id, 'net', 'garage:coreB', 'cat6', null, null, 'B'); HS.patchAll(st, r.id);
    HS.tick(st);
    expect(cu.apps[0].delivered).toBeGreaterThan(0);
  });
});

describe('management network', () => {
  it('plugs the purple cables in by itself; remote tools need the management switch and the management core', () => {
    const { st, r } = wiredGarage();
    const d = r.bays[0];
    expect(HS.serverOp(st, d.id, 'reboot', true)).toBe(false);
    const m0 = st.money; HS.installSwitch(st, r.id, 'mgmt1');
    expect(m0 - st.money).toBe(HS.cat('mgmt1').price);         // the cables are free
    expect(r.bays.filter(Boolean).every(x => x.mg != null)).toBe(true);
    expect(HS.managed(st, r, d)).toBe(false);
    HS.buyNetGear(st, 'garage', 'mgmtcore'); expect(r.mgmt.wired).toBe(true);
    expect(HS.managed(st, r, HS.installServer(st, r.id, 'web1'))).toBe(true);
    expect(HS.managed(st, r, d)).toBe(true);
    d.hung = true; HS.tick(st);
    expect(st.tickets.some(t => t.key === 'hung:' + d.id)).toBe(true);
    expect(HS.serverOp(st, d.id, 'reboot', true)).toBe(true);
    run(st, HS.REBOOT_SECS + 1);
    expect(d.hung).toBe(false);
  });

  it('new servers need setting up, at the rack or remotely, and technicians skip unmanaged servers', () => {
    const { st, r } = wiredGarage();
    const d = HS.installServer(st, r.id, 'web1', 5);
    expect(d.setup).toBe(false);
    HS.hireTech(st); r.bays[0].broken = true;
    run(st, 60);
    expect(r.bays[0].broken).toBe(true);                       // no management cable: the technician never sees it
    expect(d.setup).toBe(false);
    HS.installSwitch(st, r.id, 'mgmt1'); HS.buyNetGear(st, 'garage', 'mgmtcore'); HS.mgmtUplink(st, r.id); HS.patchAll(st, r.id);
    run(st, 60);
    expect(r.bays[0].broken).toBe(false);
    expect(d.setup).toBe(true);
  });
});

describe('spare parts and upgrades', () => {
  it('orders parts to the dock, shelves them, fits them and keeps the old part', () => {
    const { st, r } = wiredGarage();
    st.money = 1e6; st.level = 6; st.freeUnlock = true;
    const d = r.bays[0];
    expect(HS.fitPart(st, d.id, 'cpu', 1)).toBe(false);        // nothing on the shelf yet
    const o = HS.orderPart(st, 'cpu', 1, 2, 'garage');
    expect(HS.stockOrder(st, o.id)).toBe(false);               // still on the truck
    run(st, HS.PART_DELIVERY);
    expect(HS.stockOrder(st, o.id)).toBe(true);
    expect(st.spares['cpu:1']).toBe(2);
    expect(HS.fitPart(st, d.id, 'cpu', 1)).toBe(true);
    expect(d.buildLeft || 0).toBe(0);                          // no wait and no downtime for any part
    expect(st.spares['cpu:0']).toBe(1);
    HS.orderPart(st, 'disk', 1, 1, 'garage'); run(st, HS.PART_DELIVERY + 16); st.orders.slice().forEach(x => HS.stockOrder(st, x.id));
    d.broken = false;
    expect(HS.fitPart(st, d.id, 'disk', 1)).toBe(true);
    expect(d.buildLeft || 0).toBe(0);                          // drives swap live
    expect(HS.sellSpare(st, 'cpu:0', 1)).toBeGreaterThan(0);
  });

  it('copies one server\'s parts to every server in the rack, ordering what is missing and fitting it on delivery', () => {
    const { st, r } = wiredGarage();
    st.money = 1e6; st.level = 6; st.freeUnlock = true;
    const others = r.bays.filter((d, i) => d && i > 0), n = others.length;
    r.bays[0].parts.ram = 1; st.spares['ram:1'] = 1; st.shelves = 0;   // no shelf room is needed for parts that go straight into servers
    const res = HS.copySetup(st, r.bays[0].id);
    expect(res.jobs).toBe(n);
    expect(res.fitted).toBe(1);                                // one was on the shelf: fitted at once
    expect(res.waiting).toBe(n - 1);
    expect(st.orders[0].n).toBe(n - 1);                        // the rest are ordered
    run(st, HS.PART_DELIVERY + 1);
    expect(others.every(d => d.parts.ram === 1)).toBe(true);   // fitted by themselves on delivery
    expect(others.every(d => !(d.buildLeft > 0))).toBe(true);
    expect(st.jobs).toHaveLength(0);
    expect(st.orders).toHaveLength(0);
  });

  it('orders one part for one server and fits it on delivery, and skips what the company cannot pay for', () => {
    const { st, r } = wiredGarage();
    st.money = 1e6; st.level = 6; st.freeUnlock = true;
    const d = r.bays[0];
    expect(HS.orderFit(st, d.id, 'cpu', 1)).toBe(true);
    expect(d.parts.cpu || 0).toBe(0);
    run(st, HS.PART_DELIVERY + 1);
    expect(d.parts.cpu).toBe(1);
    st.money = 0;
    const res = HS.copySetup(st, d.id);
    expect(res.short).toBeGreaterThan(0);
    expect(st.jobs).toHaveLength(0);
  });
});

describe('yard power and chilled water', () => {
  it('needs a busway and a tap box to power a rack, and trips a tap box that is too small', () => {
    const { st, r, ups } = wiredGarage();
    expect(r.taps.A.t).toBe(0);
    const r2 = HS.buyRack(st, 'GA', 1);
    delete st.bus['GA:A'];
    expect(HS.cable(st, r2.id, 'power', ups.id)).toBe(false);
    expect(HS.buyBusway(st, 'GA', 'A', ups.id)).toBe(true);
    expect(HS.tapRack(st, r2.id, 'A', 1)).toBe(true);
    HS.TAPS[0].kw = 0.5; HS.tick(st); HS.TAPS[0].kw = 5;
    expect(r.taps.A.trip).toBe(true);
    expect(HS.rackStatus(st, r)).toBe('Tap box breaker tripped');
    expect(HS.resetTap(st, r.id, 'A')).toBe(true);
  });

  it('holds on UPS batteries in an outage until someone throws the transfer lever', () => {
    const { st, ups } = wiredGarage();
    const S = st.sites.garage;
    S.grid.up = false; S.grid.left = 500; st.infra.find(x => x.kind === 'gen').state = 'starting';
    run(st, 40);
    expect(S.pw.A.pos).toBe('grid');
    expect(ups.charge).toBeLessThan(1);
    expect(st.tickets.some(t => t.key === 'lever:garageA' && !t.closed)).toBe(true);
    const low = ups.charge;
    expect(HS.throwLever(st, 'garage', 'A', 'gen')).toBe(true);
    run(st, 30);
    expect(ups.charge).toBeGreaterThan(low);
    expect(S.pw.A.in).toBe(1);
  });

  it('an automatic transfer switch moves to the generators by itself', () => {
    const { st } = wiredGarage();
    const S = st.sites.garage; st.money = 1e6; st.level = 5;
    expect(HS.buyAts(st, 'garage', 'A')).toBe(true);
    S.grid.up = false; S.grid.left = 200; st.infra.find(x => x.kind === 'gen').state = 'starting';
    run(st, 30);
    expect(S.pw.A.pos).toBe('gen');
    S.grid.left = 1; run(st, 3);
    expect(S.pw.A.pos).toBe('grid');
  });

  it('caps indoor cooling at what the yard can reject, and needs pipes to the loop', () => {
    const { st, r, air } = wiredGarage();
    run(st, 5);
    expect(air.cap).toBeGreaterThan(0);
    st.infra.find(x => x.kind === 'heat').broken = true;
    run(st, 3);
    expect(st.sites.garage.loopF).toBeLessThan(1);
    st.money = 1e6;
    const a2 = HS.buyInfra(st, 'air1', 1, 'garage');
    HS.cable(st, r.id, 'cool', a2.id); HS.tick(st);
    expect(a2.cap).toBe(0);
    expect(HS.buyPipe(st, a2.id)).toBe(true);
  });

  it('refills the yard tank by fuel truck and wears outdoor gear with the weather', () => {
    const { st } = wiredGarage();
    const S = st.sites.garage; S.tank = 0.1; st.money = 1e6;
    expect(HS.orderFuel(st, 'garage')).toBe(true);
    run(st, 31);
    expect(S.tank).toBe(1);
    const g = st.infra.find(x => x.kind === 'gen');
    run(st, 200);
    expect(g.wear).toBeGreaterThan(0);
    g.wear = 0.9; expect(HS.serviceGear(st, g.id)).toBe(true);
    expect(g.wear).toBe(0);
  });
});

describe('old saves', () => {
  it('upgrades a career from before the yard without taking anything offline', () => {
    const { st, r } = wiredGarage();
    // strip it back to the old shape
    const old = JSON.parse(JSON.stringify(st));
    delete old.v; delete old.bus; delete old.spares; delete old.orders; delete old.jobs; delete old.shelves;
    Object.values(old.sites).forEach(S => { delete S.pw; delete S.tank; });
    old.infra = old.infra.filter(x => x.kind !== 'heat'); old.infra.forEach(x => { delete x.side; delete x.wired; delete x.pipe; delete x.wear; });
    old.racks.forEach(q => { delete q.torB; delete q.mgmt; delete q.taps; q.feeds = q.feeds.filter(Boolean); q.bays.forEach(d => { if (d) { delete d.links; delete d.mg; delete d.setup; delete d.parts.nic; delete d.parts.fan; } }); });
    HS.migrate(old);
    const q = old.racks[0];
    expect(old.v).toBe(4);
    expect(q.mgmt.wired).toBe(true);
    expect(q.bays[0].links[0]).toMatchObject({ sw: 'A' });
    expect(old.sites.garage.pw.A.ats).toBe(true);
    expect(old.infra.some(x => x.kind === 'heat')).toBe(true);
    run(old, 20);
    expect(HS.rackStatus(old, q)).toBe('');
    expect(HS.managed(old, q, q.bays[0])).toBe(true);
    let n = 0; old.racks.forEach(x => x.bays.forEach(d => { if (d && HS.powered(old, x, d) && HS.netOf(old, x, d).up) n++; }));
    expect(n).toBe(4);
  });
});

describe('true 42U racks', () => {
  it('fills by rack unit: 42 one-U servers fill an empty rack, the 43rd does not fit', () => {
    const st = HS.create({ seed: 5, money: 1e6 }); st.freeUnlock = true;
    const r = HS.buyRack(st, 'GA', 0, 'rack1');
    for (let i = 0; i < 42; i++) expect(HS.installServer(st, r.id, 'web1')).toBeTruthy();
    expect(HS.installServer(st, r.id, 'web1')).toBeNull();
    expect(HS.usedU(r)).toBe(42);
    expect(HS.rackFreeU(r)).toBe(0);
  });
  it('stacks new servers from the bottom at their real height', () => {
    const st = HS.create({ seed: 5, money: 1e6 }); st.freeUnlock = true; st.level = 12;
    const r = HS.buyRack(st, 'GA', 0, 'rack1');
    const a = HS.installServer(st, r.id, 'gpu1'), b = HS.installServer(st, r.id, 'db1'), c = HS.installServer(st, r.id, 'web1');
    expect(r.bays.indexOf(a)).toBe(0);   // U1 to U4
    expect(r.bays.indexOf(b)).toBe(4);   // U5 to U6
    expect(r.bays.indexOf(c)).toBe(6);   // U7
    expect(HS.installServer(st, r.id, 'web1', 2)).toBeNull();   // inside the 4U node
    for (let i = 0; i < 8; i++) HS.installServer(st, r.id, 'sto1');   // 32U more: 39 used
    expect(HS.installServer(st, r.id, 'gpu1')).toBeNull();     // only 3U left
    expect(HS.installServer(st, r.id, 'db1')).toBeTruthy();
  });
  it('moves a server to any free U and keeps its cables', () => {
    const { st, r } = wiredGarage();
    const d = r.bays[0], links = JSON.stringify(d.links);
    expect(HS.moveDevice(st, d.id, 2)).toBe(false);            // U2 is taken
    expect(HS.moveDevice(st, d.id, 20)).toBe(true);
    expect(r.bays[19]).toBe(d); expect(r.bays[0]).toBeNull();
    expect(JSON.stringify(d.links)).toBe(links);
    expect(HS.moveDevice(st, d.id)).toBe(true);                // back to the lowest free space
    expect(r.bays[0]).toBe(d);
    HS.moveDevice(st, d.id, 30); HS.compactRack(st, r.id);
    expect(r.bays.slice(0, 4).every(Boolean)).toBe(true);
    expect(HS.moveDevice(st, d.id, 42)).toBe(false);           // the switch is there
    expect(HS.moveDevice(st, d.id, 41)).toBe(true);
  });
  it('mounts firewalls and a rack UPS in the rack, using its space and power', () => {
    const { st, r } = wiredGarage(); st.freeUnlock = true; st.money = 1e6; st.level = 12;
    const w0 = HS.rackWatts(r), f = HS.buyFirewall(st, 'fw3', 'garage', r.id);
    expect(f.rack).toBe(r.id);
    expect(HS.usedU(r)).toBe(4 + 1 + 3);
    expect(HS.rackWatts(r)).toBe(w0 + HS.cat('fw3').watts);
    const y = HS.buyRackUps(st, r.id);
    expect(r.gear.find(x => x.id === f.id).u).toBe(39);          // network gear goes to the top (U39 to U41, under the switch)
    expect(y.u).toBe(5); expect(HS.usedU(r)).toBe(10);
    expect(HS.moveDevice(st, y.id, 34)).toBe(true);
    expect(HS.moveDevice(st, f.id, 33)).toBe(false);           // 3U does not fit over the rack UPS
    const f2 = HS.buyFirewall(st, 'fw1', 'garage');             // no rack named: it picks one and mounts itself
    expect(f2.rack).toBe(r.id);
    run(st, 3);
    expect(HS.fwPowered(st, f)).toBe(true);
    // the big UPS dies: the rack UPS holds the rack, so servers and the firewall stay up
    HS.infra(st, r.feeds[0]).broken = true; run(st, 2);
    expect(r.hold).toBe(true);
    expect(HS.powered(st, r, r.bays[0])).toBe(true);
    expect(HS.fwPowered(st, f)).toBe(true);
    run(st, HS.cat('rups1').batt + 5);
    expect(r.hold).toBe(false);
    expect(HS.powered(st, r, r.bays[0])).toBe(false);
    expect(HS.fwPowered(st, f)).toBe(false);
  });
  it('old saves keep their servers and close the gaps', () => {
    const { st, r } = wiredGarage();
    const devs = r.bays.filter(Boolean), old = JSON.parse(JSON.stringify(st));
    const q = old.racks[0], eight = Array(8).fill(null); q.bays.filter(Boolean).forEach((d, i) => { eight[i * 2] = d; }); q.bays = eight; delete q.gear; old.v = 2;
    HS.migrate(old);
    expect(old.v).toBe(4);
    expect(q.bays.length).toBe(HS.RACK_U);
    expect(q.bays.slice(0, 4).map(d => d.id)).toEqual(devs.map(d => d.id));
    expect(HS.rackFreeU(q)).toBe(42 - 5);
    run(old, 5);
    expect(HS.rackStatus(old, q)).toBe('');
  });
  it('a rack kit may hold as much as fits in 42U with its switch', () => {
    const st = HS.create({ seed: 5, money: 1e6 }); st.freeUnlock = true;
    const many = { model: 'rack1', tor: 'tor1', bays: Array(42).fill({ m: 'web1', self: false }) };
    expect(HS.orderKit(st, many, 'garage')).toBeNull();
    const k = HS.orderKit(st, Object.assign({}, many, { bays: Array(20).fill({ m: 'web1', self: false }) }), 'garage');
    run(st, 21);
    const r = HS.placeKit(st, k.id, 'GA', 0);
    expect(r.bays.filter(Boolean).length).toBe(20);
    expect(r.bays[19]).toBeTruthy();
  });
});


describe('core reboot and small jobs', () => {
  it('a rebooted core stays fixed', () => {
    const { st } = wiredGarage();
    const c = st.cores[0]; c.broken = true; c.age = 900;
    expect(HS.rebootCore(st, c.id)).toBe(true);
    expect(c.broken).toBe(false); expect(c.age).toBe(0);
    expect(HS.rebootCore(st, c.id)).toBe(false);
    expect(ACTIONS).toContain('rebootCore');
  });
  it('offers small jobs that sign with no bid and pay', () => {
    const { st } = wiredGarage();
    run(st, 30);
    expect(st.smalls.length).toBeGreaterThan(0);
    const f = st.smalls[0];
    expect(f.apps[0][1]).toBeLessThanOrEqual(5000);
    st.rep = 0;
    const cu = HS.signSmall(st, f.id, 'garage');
    expect(cu && cu.small).toBe(true);
    expect(st.smalls.some(x => x.id === f.id)).toBe(false);
    expect(HS.signSmall(st, f.id, 'garage')).toBe(null);
    expect(ACTIONS).toContain('signSmall');
    run(st, 400);
    expect(st.smalls.length).toBeLessThanOrEqual(3);
  });
});

describe('game improvements: staff, growth, moving, templates, tasks', () => {
  it('gives each technician a skill, a site and levels, and the right skill repairs faster', () => {
    const { st, r } = wiredGarage();
    st.money = 1e6;
    const hw = HS.hireTech(st, 'hw', 'garage'), net = HS.hireTech(st, 'net', 'garage');
    expect(st.staff.techs).toBe(2);
    expect(HS.techSecs(hw, 'hw')).toBeLessThan(HS.techSecs(hw, 'net'));
    expect(HS.techSecs({ skill: 'hw', lvl: 3, site: 'garage' }, 'hw')).toBeLessThan(HS.techSecs(hw, 'hw'));
    r.mgmt = r.mgmt || HS.installSwitch(st, r.id, 'mgmt1'); HS.patchAll(st, r.id); HS.mgmtUplink(st, r.id);
    r.tor.broken = true; HS.tick(st);
    expect(st.techJobs.find(j => j.id === r.tor.id).tech).toBe(net.id);      // the network technician takes the switch
    run(st, 25);
    expect(r.tor.broken).toBe(false);
    expect(net.xp + (net.lvl - 1) * 4).toBeGreaterThan(0);
    expect(HS.assignTech(st, hw.id, 'hall')).toBe(false);                     // that site is not open
    expect(HS.trainTech(st, hw.id, 'pwr')).toBe(true);
    expect(HS.fireTech(st, net.id)).toBe(true);
    expect(st.staff.techs).toBe(1);
    const old = HS.create({}); old.staff.techs = 3; expect(HS.team(old)).toHaveLength(3);   // old saves get named technicians
  });

  it('lets a happy customer grow and a small job become a full contract', () => {
    const { st } = wiredGarage();
    run(st, 25);
    const cu = HS.signSmall(st, st.smalls[0].id, 'garage');
    st.racks[0].bays.forEach(d => d && HS.assign(st, d.id, { cust: cu.id, app: 0 }));
    run(st, HS.GROW_AFTER + 30);
    expect(cu.apps[0].ok).toBe(true);
    expect(cu.grow && cu.grow.kind).toBe('contract');
    const need = cu.apps[0].need, pay = cu.pay;
    expect(HS.answerGrowth(st, cu.id, true)).toBe(true);
    expect(cu.small).toBe(false);
    expect(cu.apps[0].need).toBeGreaterThan(need);
    expect(cu.pay).toBeGreaterThan(pay);
    expect(cu.sla.target).toBe(99.9);
    cu.happyFor = HS.GROW_AFTER; HS.tickGrowth(st);
    expect(cu.grow.kind).toBe('grow');
    expect(HS.answerGrowth(st, cu.id, false)).toBe(true);
    expect(cu.grow).toBeUndefined();
  });

  it('moves a server to another rack and re-cables it', () => {
    const { st, r } = wiredGarage();
    st.money = 1e6;
    const r2 = HS.buyRack(st, 'GA', 1); HS.installSwitch(st, r2.id, 'tor1');
    const d = r.bays[0];
    expect(HS.moveToRack(st, d.id, r2.id)).toBe(true);
    expect(r.bays[0]).toBe(null);
    expect(r2.bays[0]).toBe(d);
    expect(d.links.some(Boolean)).toBe(true);
    expect(r.tor.ports.includes(d.id)).toBe(false);
  });

  it('saves a rack as a template and stamps it onto an empty rack, ordering the upgrade parts', () => {
    const { st, r } = wiredGarage();
    st.money = 1e6; st.level = 6; st.freeUnlock = true;
    r.bays[0].parts.ram = 1;
    const t = HS.saveTemplate(st, r.id, 'Web rack');
    expect(t.items).toHaveLength(4);
    const r2 = HS.buyRack(st, 'GA', 1);
    expect(HS.templateCost(st, t.id, r2.id)).toBeGreaterThan(0);
    const res = HS.applyTemplate(st, t.id, r2.id);
    expect(res.added).toBe(4);
    expect(r2.tor.model).toBe(r.tor.model);
    expect(r2.bays[0].links.some(Boolean)).toBe(true);        // cabled to the new switch
    run(st, HS.PART_DELIVERY + 1);
    expect(r2.bays[0].parts.ram).toBe(1);                     // the upgrade part arrived and fitted itself
    expect(HS.dropTemplate(st, t.id)).toBe(true);
  });

  it('keeps a crew task list', () => {
    const { st, r } = wiredGarage();
    const t = HS.addTask(st, 'Cable this rack', 'Ava', 'Cade', r.id);
    expect(t.site).toBe('garage');
    expect(HS.doneTask(st, t.id, 'Ava')).toBe(true);
    expect(HS.doneTask(st, t.id, 'Ava')).toBe(false);
    expect(HS.addTask(st, '  ', 'Ava', 'Cade')).toBe(null);
  });
});

describe('new customer types, the edge site and decorating', () => {
  it('offers game studios, streamers and AI labs on the bid board from level 2', () => {
    const { st } = wiredGarage(); st.level = 4; st.rep = 60; st.rfps = [];
    for (let i = 0; i < 4000 && new Set(st.rfps.concat(st.seenKinds || []).map(f => f.kind).filter(Boolean)).size < 2; i++) { HS.tick(st); st.seenKinds = (st.seenKinds || []).concat(st.rfps.filter(f => f.kind)); }
    const kinds = new Set(st.seenKinds.map(f => f.kind));
    expect(kinds.has('game')).toBe(true);
    expect(kinds.has('stream')).toBe(true);
    const f = st.seenKinds[0];
    expect(HS.KINDS[f.kind].names).toContain(f.name);
  });

  it('special customers have steady traffic, and surges booked by an older save are cancelled', () => {
    const { st } = wiredGarage(); st.level = 4; st.rep = 80;
    st.rfps.push({ id: 'F_g', def: 'k-game', kind: 'game', name: 'Test game', rep: 0, sla: 99, pay: HS.KINDS.game.pay, apps: [['W', 4000]], reqs: [], expires: st.t + 999, rivalBid: 9 });
    const g = HS.bidRfp(st, 'F_g', 1.0).cu; g.poachRest = 1e12;
    run(st, g.sla.start - st.t + HS.DAY + 5);
    expect(st.traffic.some(e => e.own)).toBe(false);            // no peaks, bursts or shows are booked
    expect(g.apps[0].need).toBe(4000);
    st.traffic.push({ id: 'V_old', kind: 'show', cust: g.id, app: 0, own: true, at: st.t - 5, dur: 150, mul: 3, live: true, base: 4000 }); g.apps[0].need = 12000;
    HS.tick(st);
    expect(st.traffic.some(e => e.own)).toBe(false);
    expect(g.apps[0].need).toBe(4000);                          // demand goes back to normal
  });

  it('opens a far edge site that pays a premium and cannot join the fiber backbone', () => {
    const { st } = wiredGarage();
    expect(HS.SITES.find(x => x.id === 'edge').far).toBe(true);
    expect(st.sites.edge.open).toBe(false);
    expect(HS.siteGoals(st, 'edge').length).toBe(4);
    st.sites.edge.open = true;
    expect(HS.buyFiber(st, 'edge')).toBe(false);
    expect(HS.sitePremium('edge')).toBeGreaterThan(1);
    expect(st.cores.some(c => c.site === 'edge')).toBe(true);
    const old = JSON.parse(JSON.stringify(st)); delete old.sites.edge; old.cores = old.cores.filter(c => c.site !== 'edge');
    HS.tick(old);
    expect(old.sites.edge.open).toBe(false);                    // older saves gain the new site
    expect(old.cores.filter(c => c.site === 'edge').length).toBe(2);
  });

  it('paints and names racks, names rows and renames the company', () => {
    const { st, r } = wiredGarage();
    expect(HS.paintRack(st, r.id, 'blue')).toBe(true); expect(r.paint).toBe('blue');
    expect(HS.paintRack(st, r.id, 'plaid')).toBe(false);
    HS.paintRack(st, r.id, 'none'); expect(r.paint).toBeUndefined();
    HS.nameRack(st, r.id, '<b>Big Bertha</b> the rack'); expect(r.nick).toBe('bBig Bertha/b');
    HS.nameZone(st, 'GA', 'Dragon Row'); expect(HS.zoneName(st, 'GA')).toBe('Dragon Row');
    HS.nameZone(st, 'GA', ''); expect(HS.zoneName(st, 'GA')).toBe('Garage bay');
    expect(HS.renameCompany(st, 'Hardy Hosting')).toBe(true); expect(st.name).toBe('Hardy Hosting');
  });
});

describe('more gear and cable trays', () => {
  it('sells the new servers and the big UPS', () => {
    ['db2', 'sto2', 'web3', 'ups3'].forEach(m => expect(HS.CATALOG[m].price).toBeGreaterThan(0));
    expect(HS.CATALOG.web3.iops).toBeGreaterThan(HS.CATALOG.web2.iops);
    expect(HS.CATALOG.sto2.tb).toBeGreaterThan(HS.CATALOG.sto1.tb);
    expect(HS.uOf('db2')).toBe(2);
  });

  it('caps a rack uplink by the cable tray over its row', () => {
    const { st, r } = wiredGarage(); run(st, 3);
    expect(HS.trayLvl(st, 'GA')).toBe(1);
    const full = r.link; expect(full).toBeGreaterThan(0);
    expect(HS.trayCap(st, 'GA')).toBe(100);
    st.trays.GA = 0; HS.TRAYS[0].gbps = full / 2; run(st, 2);
    expect(r.link).toBe(full / 2);                               // cables on the floor run slow
    HS.TRAYS[0].gbps = 10;
    const m0 = st.money; expect(HS.buyTray(st, 'GA')).toBe(true);
    expect(st.money).toBe(m0 - HS.TRAYS[1].price); run(st, 2);
    expect(r.link).toBe(full);
    expect(HS.buyTray(st, 'GA')).toBe(true); expect(HS.trayLvl(st, 'GA')).toBe(2);
    expect(HS.buyTray(st, 'GA')).toBe(false);                    // nothing above the fiber duct
    expect(HS.buyTray(st, 'WA')).toBe(false);                    // row not unlocked
    const old = JSON.parse(JSON.stringify(st)); delete old.trays; HS.tick(old);
    expect(old.trays.GA).toBe(2);                                // older saves keep full trays
  });
});

describe('the rival company', () => {
  it('grows over time, keeps a value history and signs the bids you lose', () => {
    const { st } = wiredGarage(); const rv = HS.rivalOf(st), v0 = rv.value;
    st.rfps.push({ id: 'F_r', def: 'c1', name: 'Lost Cause Ltd', rep: 0, sla: 99, pay: 1, apps: [['W', 6000]], reqs: [], expires: st.t + 999, rivalBid: 0.5 });
    expect(HS.bidRfp(st, 'F_r', 1.4).won).toBe(false);
    expect(rv.custs.some(c => c.name === 'Lost Cause Ltd' && c.how === 'bid')).toBe(true);
    run(st, 130);
    expect(rv.value).toBeGreaterThan(v0);
    expect(rv.hist.length).toBeGreaterThan(0);
    expect(HS.rivalIncome(st)).toBeGreaterThan(0);
    expect(HS.rivalStage(st)).toBe(1);
  });

  it('courts an unhappy customer: match the price to keep them, or lose them and win them back', () => {
    const { st } = wiredGarage(); st.rep = 60; st.money = 1e6;
    const mk = id => { st.rfps.push({ id, def: 'c1', name: 'Shaky ' + id, rep: 0, sla: 99, pay: 1, apps: [['W', 6000]], reqs: [], expires: st.t + 999, rivalBid: 9 }); return HS.bidRfp(st, id, 1).cu; };
    const a = mk('F_a'), b = mk('F_b');
    a.wasOk = b.wasOk = 1;                                       // they were served well once
    run(st, a.sla.start - st.t + 160);                           // nobody serves them
    expect(a.poach).toBeTruthy(); expect(b.poach).toBeTruthy();
    const pay = a.pay; expect(HS.matchPoach(st, a.id)).toBe(true);
    expect(a.pay).toBeLessThan(pay); expect(a.poach).toBeUndefined();
    run(st, HS.POACH_SECS + 2);
    expect(st.customers.includes(a)).toBe(true);
    expect(st.customers.includes(b)).toBe(false);                // b left for the rival
    const rv = HS.rivalOf(st), e = rv.custs.find(c => c.name === b.name);
    expect(e.how).toBe('poach'); expect(rv.poached).toBe(1);
    expect(HS.winBack(st, e.id, 'garage')).toBe(null);           // too soon
    e.at = st.t - HS.POACH_REST; a.poachRest = 1e12; st.rep = 90;
    const m0 = st.money, back = HS.winBack(st, e.id, 'garage');
    expect(back.name).toBe(b.name);
    expect(st.money).toBe(m0 - HS.winBackCost(e));
    expect(rv.wonBack).toBe(1);
  });

  it('cuts its bids in a price war and can be bought out late in the game', () => {
    const { st } = wiredGarage(); const rv = HS.rivalOf(st);
    rv.war = st.t + 500; st.rfps.push({ id: 'F_w', def: 'c1', name: 'War Co', rep: 0, sla: 99, pay: 1, apps: [['W', 6000]], reqs: [], expires: st.t + 999, rivalBid: 1 });
    HS.tick(st);
    expect(st.rfps.find(f => f.id === 'F_w').rivalBid).toBeCloseTo(0.88, 2);
    expect(HS.buyRival(st)).toBe(false);
    st.level = 10; st.money = 5e6;
    expect(HS.buyoutGoals(st).every(g => g.ok)).toBe(true);
    const price = HS.buyoutPrice(st), m0 = st.money;
    expect(HS.buyRival(st)).toBe(true);
    expect(st.money).toBe(m0 - price);
    expect(st.rfps.find(f => f.id === 'F_w').rivalBid).toBe(9);
    rv.custs.push({ id: 'N_x', name: 'Div Co', apps: [['W', 60000]], pay: 1, sla: 99, perMin: 2880, how: 'bid', at: 0 });
    const m1 = st.money; run(st, 10);
    expect(st.money).toBeGreaterThan(m1 - 200);                  // dividends arrive, and nobody is poached any more
  });
});

describe('crew add-ons: goals, drills, perks', () => {
  it('gives the crew three goals and a weekly challenge and pays when one is met', () => {
    const { st } = wiredGarage();
    run(st, 2);
    expect(st.goals.items.length).toBeGreaterThanOrEqual(2);
    expect(st.weekly.n).toBeGreaterThan(0);
    const g = st.goals.items[0], m0 = st.money;
    g.n = 0; HS.tickGoals(st);
    expect(g.done).toBe(true);
    expect(st.money).toBeGreaterThan(m0);
    st.goals.items.forEach(x => { x.done = true; }); const set = st.goals.set; HS.tickGoals(st);
    expect(st.goals.set).toBe(set + 1);                        // a fresh set arrives when all are done
    expect(HS.goalText(st.weekly)).toMatch(/\w/);
  });

  it('runs an emergency drill: things break on purpose, the crew fixes them, SLAs are paused', () => {
    const { st, r } = wiredGarage();
    const d = HS.startDrill(st, 'garage', ['Ava', 'Ben']);
    expect(d.items.length).toBeGreaterThan(0);
    expect(d.items[0].to).toBe('Ava');
    expect(HS.startDrill(st, 'garage', [])).toBe(null);         // one at a time
    d.items.forEach(it => it.kind === 'tap' ? HS.resetTap(st, it.rack, it.side) : HS.serverOp(st, it.dev, 'reboot'));
    run(st, 2);
    expect(st.drill).toBeUndefined();
    expect(st.lastDrill.medal).toBe('gold');
    expect(st.stats.drills).toBe(1);
    expect(HS.drillReady(st, 'garage')).toBe(false);            // next one tomorrow
    st.drillNext = 0; const d2 = HS.startDrill(st, 'garage', []); run(st, HS.DRILL_SECS + 2);
    expect(st.lastDrill.medal).toBe('none');
    const drilled = d2.items.filter(x => x.kind === 'hung').map(x => x.dev);
    expect(r.bays.filter(Boolean).some(x => x.hung && drilled.includes(x.id) && !/stopped responding/.test(JSON.stringify(st.log.slice(-40))))).toBe(false);   // a failed drill puts everything back
    expect(d2.items.length).toBeGreaterThan(0);
  });

  it('lets each player earn XP and pick perks that help the whole company', () => {
    const { st, r } = wiredGarage();
    expect(HS.pickPerk(st, 'Ava', 'hands')).toBe(false);        // no XP yet
    HS.crewXp(st, 'Ava', HS.PERK_XP[0]);
    expect(HS.pickPerk(st, 'Ava', 'hands')).toBe(true);
    expect(HS.pickPerk(st, 'Ava', 'deal')).toBe(false);         // one pick so far
    expect(HS.perkOn(st, 'hands')).toBe(true);
    st.money = 1e6; const d = HS.installServer(st, r.id, 'web1'); HS.serverOp(st, d.id, 'setup');
    expect(d.buildLeft).toBeLessThan(HS.SETUP_SECS);
  });
});

describe('hands-on racks: any slot, wires, hooks, modules', () => {
  const J = (d, n) => `j:${d.id}:${n}`;
  function bigGarage() { const g = wiredGarage(); g.st.money = 1e6; g.st.level = 12; g.st.freeUnlock = true; return g; }

  it('puts switches and patch panels in any slot, as many as fit', () => {
    const { st, r } = bigGarage();
    expect(r.tor.u).toBe(42);
    const x = HS.installSwitch(st, r.id, 'tor1', 'XA', 20), y = HS.installSwitch(st, r.id, 'tor2', 'XB', 10);
    expect([x.u, y.u]).toEqual([20, 10]);
    expect(HS.installSwitch(st, r.id, 'tor1', 'XB', 20)).toBeNull();          // taken
    expect(HS.installSwitch(st, r.id, 'tor1', 'XB', 43)).toBeNull();          // no such unit
    expect(HS.allSw(r).length).toBe(3);
    expect(HS.buyPanel(st, r.id, 30).u).toBe(30); expect(HS.buyPanel(st, r.id, 31)).toBeNull();
    expect(HS.moveDevice(st, r.tor.id, 5)).toBe(true); expect(r.tor.u).toBe(5);
    expect(HS.device(st, x.id)).toBe(x); expect(HS.rackOf(st, x.id)).toBe(r);
    HS.compactRack(st, r.id); expect([r.tor.u, x.u, y.u]).toEqual([5, 20, 10]);   // network gear stays where you put it
    const w = HS.swWatts(r); expect(w).toBe(HS.cat('tor1').watts * 2 + HS.cat('tor2').watts);
  });

  it('extra switches add ports, carry traffic through their own uplink and can fail', () => {
    const { st, r } = bigGarage();
    const x = HS.installSwitch(st, r.id, 'tor1', 'XB'), d = r.bays[0];
    expect(HS.patchJack(st, d.id, 1, x.id)).toBe(true);
    expect(d.links[1]).toMatchObject({ sw: x.id }); expect(HS.netOf(st, r, d).dual).toBe(false);   // no uplink yet
    expect(HS.cable(st, r.id, 'net', 'garage:coreB', 'cat6', null, null, x.id)).toBe(true);
    expect(HS.netOf(st, r, d).dual).toBe(true); expect(r.net.length).toBe(2);
    HS.setSwitchSide(st, r.id, x.id, 'A'); expect(HS.netOf(st, r, d).dual).toBe(false); expect(HS.netOf(st, r, d).a).toBe(2);
    x.broken = true; expect(HS.netOf(st, r, d).a).toBe(1); HS.tick(st); expect(st.tickets.some(t => t.key === 'dev:' + x.id)).toBe(true); HS.repair(st, x.id);
    expect(HS.sellDevice(st, x.id)).toBe(0);                                  // still has a server on it
    HS.unpatchJack(st, d.id, 1); expect(HS.sellDevice(st, x.id)).toBeGreaterThan(0);
    expect(r.wires.some(w => HS.wireAt(r, w.a) && [w.a, w.b].some(k => k.includes(x.id)))).toBe(false);
  });

  it('unplugs one end and leaves it hanging, plugs it back in, or takes the whole cable out', () => {
    const { st, r } = wiredGarage(); const d = r.bays[0], w = HS.wireAt(r, J(d, 0)), port = d.links[0].port;
    const m0 = st.money;
    expect(HS.unplugEnd(st, r.id, w.i, 'b')).toBe(true);
    expect(w).toMatchObject({ a: J(d, 0), b: null }); expect(d.links[0]).toBeNull(); expect(r.tor.ports[port]).toBeNull(); expect(HS.netOf(st, r, d).up).toBe(false);
    expect(HS.replugWire(st, r.id, w.i, J(r.bays[1], 1))).toBe(false);         // a server cannot plug into a server
    expect(HS.replugWire(st, r.id, w.i, 's:A:30', ['L3', 'L4', 'nonsense'])).toBe(true);
    expect(d.links[0]).toMatchObject({ sw: 'A', port: 30 }); expect(w.h).toEqual(['L3', 'L4']); expect(st.money).toBe(m0);
    expect(HS.unplugEnd(st, r.id, w.i, 'a')).toBe(true); expect(HS.wireAt(r, 's:A:30')).toBe(w);
    expect(HS.replugWire(st, r.id, w.i, J(d, 1))).toBe(true); expect(d.links[1]).toMatchObject({ port: 30 });
    expect(HS.removeWire(st, r.id, w.i)).toBe(true); expect(st.money).toBe(m0 + HS.PATCH.cat6); expect(HS.wireAt(r, 's:A:30')).toBeNull();
  });

  it('refuses ports that are taken, missing or the wrong kind', () => {
    const { st, r } = wiredGarage(); const d = r.bays[0], n = r.wires.length, m0 = st.money;
    [[J(d, 1), 's:A:0'], [J(d, 1), 's:A:99'], [J(d, 1), 'u:A:1'], [J(d, 1), 'c:garage:coreA:5'], ['u:A:1', 'c:warehouse:coreA:1'], [J(d, 9), 's:A:9'], ['constructor', 's:A:9'], [null, 's:A:9'], ['s:Z9:1', J(d, 1)]]
      .forEach(([a, b]) => expect(HS.plugWire(st, r.id, a, b, 'cat6')).toBeNull());
    expect(HS.plugWire(st, r.id, J(d, 1), 's:A:9', 'string')).toBeNull();
    expect(r.wires.length).toBe(n); expect(st.money).toBe(m0);
    st.money = 0; expect(HS.plugWire(st, r.id, J(d, 1), 's:A:9', 'cat6', [], true)).toBeNull();   // no free cables for the asking
  });

  it('a patch panel joins the port on top to the one under it, at the speed of the slowest cable', () => {
    const { st, r } = bigGarage(); const d = r.bays[0], p = HS.buyPanel(st, r.id); d.parts.nic = 2; HS.installSwitch(st, r.id, 'tor2');
    const N = HS.cat('panel1').pairs; HS.unpatchJack(st, d.id, 0);
    HS.plugWire(st, r.id, J(d, 0), `n:${p.id}:3`, 'dac'); expect(d.links[0]).toBeNull();
    HS.plugWire(st, r.id, `n:${p.id}:${3 + N}`, 's:A:29', 'cat6');
    expect(d.links[0]).toEqual({ sw: 'A', port: 29, ctype: 'cat6' }); expect(HS.linkGbps(r, d, d.links[0])).toBe(10); expect(HS.netOf(st, r, d).up).toBe(true);
    // an uplink can cross a panel too
    HS.plugWire(st, r.id, 'u:A:2', `n:${p.id}:0`, 'cat6'); expect(r.tor.up[2]).toBeNull();
    HS.plugWire(st, r.id, `n:${p.id}:${N}`, 'c:garage:coreB:7', 'cat6'); expect(r.tor.up[2]).toMatchObject({ core: 'garage:coreB', port: 7 });
    expect(HS.corePortFree(st, 'garage:coreB', 7)).toBe(false);
    expect(HS.sellDevice(st, p.id)).toBe(0);                                  // cables in it
  });

  it('fiber needs a module clicked into both ports; copper and DAC never do', () => {
    const { st, r } = bigGarage(); const d = r.bays[0]; d.parts.nic = 3; HS.installSwitch(st, r.id, 'tor2');
    const a = J(d, 1), b = 's:A:20';
    expect(HS.canPlug(st, r, a, null, 'mmf')).toBe('module'); expect(HS.plugWire(st, r.id, a, b, 'mmf')).toBeNull();
    const m0 = st.money; expect(HS.fitModule(st, r.id, a, 'q100')).toBe(true); expect(m0 - st.money).toBe(HS.OPTICS.q100.price);
    st.optics.q100 = 1; expect(HS.fitModule(st, r.id, b, 'q100')).toBe(true); expect(st.optics.q100).toBe(0);
    const w = HS.plugWire(st, r.id, a, b, 'mmf'); expect(w).toBeTruthy(); expect(d.links[1].ctype).toBe('mmf');
    expect(HS.pullModule(st, r.id, b)).toBe(false);                           // the cable is still in it
    HS.removeWire(st, r.id, w.i); expect(HS.pullModule(st, r.id, b)).toBe(true); expect(st.optics.q100).toBe(1);
    expect(HS.plugWire(st, r.id, J(d, 1), 's:A:21', 'dac')).toBeTruthy();
    st.pro = true; st.optics.q100 = 0; expect(HS.fitModule(st, r.id, 's:A:22', 'q100')).toBe(false);   // Pro networking: stock only
    HS.unpatchServer(st, d.id); HS.sellDevice(st, d.id); expect(st.optics.q100).toBe(1);   // modules in sold gear come back
  });

  it('cabling a whole rack uses the modules you have and falls back to DAC', () => {
    const { st, r } = bigGarage(); const d = r.bays[0]; HS.installSwitch(st, r.id, 'tor2'); d.parts.nic = 3; HS.unpatchJack(st, d.id, 0);
    HS.patchAll(st, r.id); expect(d.links[0].ctype).toBe('dac');
    HS.unpatchJack(st, d.id, 0); st.optics.q100 = 2; HS.patchAll(st, r.id); expect(d.links[0].ctype).toBe('mmf'); expect(st.optics.q100).toBe(0);
  });

  it('a version 3 save keeps every server, cable and uplink working', () => {
    const { st, r } = bigGarage(); HS.installSwitch(st, r.id, 'tor2', 'B'); HS.installSwitch(st, r.id, 'mgmt1'); HS.buyNetGear(st, 'garage', 'mgmtcore');
    HS.moveDevice(st, r.mgmt.id, 39); r.bays[1].parts.nic = 3; st.optics.q100 = 4; HS.patchAll(st, r.id); HS.cable(st, r.id, 'net', 'garage:coreB', 'mmf', null, null, 'B');
    const old = JSON.parse(JSON.stringify(st)), q = old.racks[0], links = q.bays.filter(Boolean).map(d => d.links);
    old.v = 3; q.bays.length = 38; delete q.wires; delete q.mods; delete q.xsw; [q.tor, q.torB, q.mgmt].forEach(s => delete s.u); old.cores.forEach(c => delete c.mods);
    HS.migrate(old);
    expect(old.v).toBe(4); expect(q.bays.length).toBe(42); expect([q.tor.u, q.torB.u, q.mgmt.u]).toEqual([42, 40, 39]);
    expect(q.bays.filter(Boolean).map(d => d.links)).toEqual(links); expect(q.torB.up[0]).toEqual(r.torB.up[0]); expect(old.cores[1].mods).toEqual(st.cores[1].mods);
    const m0 = old.money; HS.removeWire(old, q.id, q.wires[0].i); expect(old.money).toBe(m0);
    run(old, 5); expect(HS.rackStatus(old, q)).toBe('');
  });

  it('a template brings back extra switches and panels in their slots', () => {
    const { st, r } = bigGarage(); HS.installSwitch(st, r.id, 'tor1', 'XB', 20); HS.buyPanel(st, r.id, 25);
    const t = HS.saveTemplate(st, r.id, 'Two rows'), r2 = HS.buyRack(st, 'GA', 1), cost = HS.templateCost(st, t.id, r2.id), m0 = st.money;
    HS.applyTemplate(st, t.id, r2.id);
    expect(r2.xsw[0]).toMatchObject({ u: 20, side: 'B' }); expect(HS.panels(r2)[0].u).toBe(25); expect(m0 - st.money).toBeGreaterThanOrEqual(cost);
  });
});

describe('customer colors', () => {
  const cust = (name, i, brand) => ({ id: 'x' + i, name, brand, apps: [], reqs: [] });
  it('gives a customer its favorite, or the next free color, and repeats only when all 12 are used', () => {
    const st = HS.create({}); st.customers = Array.from({ length: 12 }, (_, i) => cust('Pebble Pizza Co', i)); HS.brandAll(st);
    expect(st.customers[0].brand).toBe('orange'); expect(new Set(st.customers.map(c => c.brand)).size).toBe(12);
    expect(HS.nextBrand(st, 'Sunny Shoes')).toBe('yellow');
  });
  it('keeps every color when someone leaves, and swaps when you pick a taken one', () => {
    const st = HS.create({}); st.customers = ['Pebble Pizza Co', 'Rocket Music', 'Moonlight Memes'].map((n, i) => cust(n, i)); HS.brandAll(st);
    const [a, b, c] = st.customers, was = b.brand; st.customers.shift(); HS.brandAll(st); expect(b.brand).toBe(was);
    expect(HS.setBrand(st, b.id, 'violet')).toBe(true); expect([b.brand, c.brand]).toEqual(['violet', was]); expect(a.brand).toBe('orange');
    expect(HS.setBrand(st, b.id, 'plaid')).toBe(false); expect(HS.setBrand(st, b.id, 'constructor')).toBe(false); expect(HS.setBrand(st, 'nobody', 'sky')).toBe(false); expect(ACTIONS).toContain('setBrand');
  });
  it('new customers and old saves both get a color', () => {
    const st = HS.newCareer({ seed: 5 }), cu = HS.signCustomer(st, 'c1'); expect(cu.brand).toBe('orange');
    const old = JSON.parse(JSON.stringify(st)); delete old.customers[0].brand; HS.migrate(old); expect(old.customers[0].brand).toBe('orange');
  });
});
