import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Client, type Room } from 'colyseus.js';
import { createServer } from 'node:http';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { config } from '../src/config.js';

let port = 0;
let dir = '';
let shutdown: () => Promise<void>;
const launcherHits: any[] = [];

beforeAll(async () => {
  dir = await fs.mkdtemp(path.join(os.tmpdir(), 'hyperscale-'));
  // A fake launcher that records results.
  const fake = createServer((req, res) => {
    let body = '';
    req.on('data', c => (body += c));
    req.on('end', () => {
      launcherHits.push({ url: req.url, headers: req.headers, body: JSON.parse(body || '{}') });
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ ratings: [] }));
    });
  });
  await new Promise<void>(r => fake.listen(0, r));
  Object.assign(config, { devAuth: true, dataDir: dir, minSessionMs: 0 });
  Object.assign(config.launcher, { apiUrl: `http://127.0.0.1:${(fake.address() as any).port}`, resultSecret: 'test-secret' });
  const ob = await import('../src/outbox.js');
  Object.assign((ob.outbox as any).opts, { dataDir: dir, apiUrl: config.launcher.apiUrl, secret: 'test-secret' });
  (ob.outbox as any).dir = path.join(dir, 'outbox');
  await ob.outbox.start(200);
  const { createApp } = await import('../src/app.js');
  const { gameServer } = createApp();
  port = 30000 + Math.floor(Math.random() * 20000);
  await gameServer.listen(port);
  shutdown = async () => { ob.outbox.stop(); await gameServer.gracefullyShutdown(false); fake.close(); };
});

afterAll(async () => { await shutdown?.(); });

function client(name: string) {
  const c = new Client(`ws://127.0.0.1:${port}`);
  c.auth.token = `dev:${name}`;
  return c;
}

/** Collects snapshots and resolves the next one that passes the test. */
function watch(room: Room) {
  let last: any = null;
  const waiters: { test: (s: any) => boolean; res: (s: any) => void }[] = [];
  const events: any[] = [];
  room.onMessage('snap', s => { last = s; events.push(...s.events); for (const w of [...waiters]) if (w.test(s)) { waiters.splice(waiters.indexOf(w), 1); w.res(s); } });
  ['chat', 'chatHistory', 'crew', 'ping', 'error'].forEach(t => room.onMessage(t, () => {}));
  return {
    get last() { return last; }, events,
    next(test: (s: any) => boolean = () => true, ms = 5000) {
      if (last && test(last)) return Promise.resolve(last);
      return new Promise<any>((res, rej) => { waiters.push({ test, res }); setTimeout(() => rej(new Error('timed out waiting for a snapshot')), ms); });
    },
  };
}

const api = (p: string, name: string, init: RequestInit = {}) => fetch(`http://127.0.0.1:${port}${p}`, { ...init, headers: { authorization: `Bearer dev:${name}`, 'content-type': 'application/json' } });

describe('career room', () => {
  it('rejects players without a token', async () => {
    const c = new Client(`ws://127.0.0.1:${port}`);
    await expect(c.create('career', { create: {} })).rejects.toBeTruthy();
  });

  let careerId = '';

  it('runs one shared career for the crew: actions, the clock, Finance approval, saving and the launcher result', async () => {
    const ana = await client('Ana').create('career', { create: { name: 'Test Racks', failMul: 0.4 } });
    const wa = watch(ana);
    const s0 = await wa.next(s => s.st);
    careerId = s0.info.careerId;
    expect(s0.st.money).toBe(25000);
    expect(s0.info.seats[0]).toMatchObject({ name: 'Ana', host: true });

    const ben = await client('Ben').joinById(ana.roomId);
    const wb = watch(ben);
    await wa.next(s => s.info.seats.length === 2);

    // An action from one player shows up for everyone.
    ben.send('act', { op: 'buyRack', args: ['GA', 0] });
    const s1 = await wa.next(s => s.st.racks.length === 1);
    expect(s1.st.racks[0].label).toBe('GA1');

    // Unknown ops are refused.
    ben.send('act', { op: 'tick', args: [] });
    ben.send('act', { op: 'create', args: [] });

    // The clock runs while the crew is here (host turns it to 10x).
    ana.send('settings', { speed: 10 });
    const t0 = (await wb.next()).st.t;
    const s2 = await wb.next(s => s.st.t >= t0 + 8);
    expect(s2.info.settings.speed).toBe(10);
    ben.send('settings', { speed: 1 }); // not the host: ignored

    // Spending cap: a big buy waits for Finance.
    ben.send('role', { role: 'Finance' });
    await wa.next(s => s.info.seats.find((x: any) => x.name === 'Ben')?.role === 'Finance');
    ana.send('act', { op: 'buyRack', args: ['GA', 1], approval: { price: 25000, what: 'a big rack' } });
    const s3 = await wb.next(s => s.info.pending.length === 1);
    expect(s3.st.racks).toHaveLength(1);
    ben.send('approve', { id: s3.info.pending[0].id, ok: true });
    await wa.next(s => s.st.racks.length === 2 && !s.info.pending.length);

    // Save, and the career shows in the host's list as running.
    ana.send('save');
    await new Promise(r => setTimeout(r, 300));
    const list = await (await api('/api/careers', 'Ana')).json();
    expect(list.careers).toHaveLength(1);
    expect(list.careers[0]).toMatchObject({ id: careerId, name: 'Test Racks', racks: 2, roomId: ana.roomId });
    expect((await (await api('/api/careers', 'Ben')).json()).careers).toHaveLength(0);

    // The session went to the launcher: co-op, everyone place 1, career stats on each seat.
    await new Promise(r => setTimeout(r, 800));
    const hit = launcherHits.find(h => h.url === '/v1/matches');
    expect(hit).toBeTruthy();
    expect(hit.headers['x-game-signature']).toMatch(/^t=\d+,v1=[0-9a-f]{64}$/);
    expect(hit.body).toMatchObject({ game: 'hyperscale', ranked: false, ladder: null, tableName: 'Test Racks' });
    expect(hit.body.seats.map((s: any) => s.displayName).sort()).toEqual(['Ana', 'Ben']);
    expect(hit.body.seats.every((s: any) => s.place === 1 && s.stats.racks === 2 && typeof s.stats.companyValue === 'number')).toBe(true);

    await ben.leave();
    await ana.leave();
    await new Promise(r => setTimeout(r, 400));
    expect((await (await api('/api/careers', 'Ana')).json()).careers[0].roomId).toBeNull();
  });

  it('only the host can reopen a saved career, and it pays idle money for the time away', async () => {
    await expect(client('Ben').create('career', { careerId })).rejects.toBeTruthy();

    // Pretend the career was saved two hours ago with a steady income.
    const file = path.join(dir, 'careers', 'dev-ana', `${careerId}.json`);
    const save = JSON.parse(await fs.readFile(file, 'utf8'));
    save.savedAt = Date.now() - 2 * 3600 * 1000; save.state.lastNet = 4;
    await fs.writeFile(file, JSON.stringify(save));

    const ana = await client('Ana').create('career', { careerId });
    const wa = watch(ana);
    const s = await wa.next(x => x.events.some((e: any) => e.type === 'welcome'));
    expect(s.st.racks).toHaveLength(2);
    expect(s.events.find((e: any) => e.type === 'welcome').msg).toMatch(/Welcome back/);
    // A second room for the same career is refused while it runs.
    await expect(client('Ana').create('career', { careerId })).rejects.toBeTruthy();
    await ana.leave();
  });

  it('hands out voice tokens only to the crew', async () => {
    const res = await api('/api/voice-token', 'Cy', { method: 'POST', body: JSON.stringify({ room: 'table:nope' }) });
    expect([403, 503]).toContain(res.status);
  });
});
