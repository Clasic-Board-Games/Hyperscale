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
  HS.patchAll(st, r.id);
  return { st, r, ups, air };
}
const run = (st, n) => { for (let i = 0; i < n; i++) HS.tick(st); };

describe('career state', () => {
  it('starts in the garage with a starter kit', () => {
    const st = HS.newCareer({ seed: 3, name: 'Test Co' });
    expect(st.money).toBe(25000);
    expect(st.infra.map(x => x.kind).sort()).toEqual(['cool', 'gen', 'ups']);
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
    const f = st.rfps.find(x => x.rep <= st.rep);
    expect(f).toBeTruthy();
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
    const t = st.tickets.find(x => !x.closed && x.label.includes('GA1 bay 1'));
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
    expect(st.money).toBe(money + v);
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
    expect(st.t).toBe(6 * HS.DAY);
    expect(Number.isFinite(st.money)).toBe(true);
  });
});
