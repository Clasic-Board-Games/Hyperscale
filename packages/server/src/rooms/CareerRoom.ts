import { Room, updateLobby, type AuthContext, type Client, type Delayed } from '@colyseus/core';
import { ACTIONS, HS } from '@hyperscale/rules';
import { randomUUID } from 'node:crypto';
import { verifyPlayerToken, type Player } from '../auth.js';
import { cleanSettings, loadCareer, newSave, saveCareer, type CareerSettings, type SaveFile } from '../careers.js';
import { config } from '../config.js';
import { outbox } from '../outbox.js';
import { seatRegistry } from '../registry.js';
import { buildResult } from '../results.js';

/** Up to 8 people run one career together (Cade, 2026-12-21). Roles are just labels. */
export const MAX_CREW = 8;
export const ROLES = ['Builder', 'Network', 'Ops', 'Finance'] as const;
const COLORS = ['#2ee6ff', '#ff3fb4', '#ffc928', '#2fe08a', '#a78bfa', '#ff8a3d', '#5eead4', '#f472b6'];
const ACTION_SET = new Set(ACTIONS);
/** Buys over this need the Finance player's OK when the host turns the spending cap on. */
export const FINANCE_LIMIT = 10000;
const AUTOSAVE_MS = 60_000;
const RECONNECT_SECONDS = 60;

/** Running careers, "<ownerId>/<careerId>" -> roomId, so a career only runs in one room at a time. */
export const liveCareers = new Map<string, string>();

interface Seat {
  id: string;
  name: string;
  role: string;
  color: string;
  sessionId: string;
  connected: boolean;
  pos: { x: number; y: number; z: number; yaw: number; pitch: number; site: string; tool: string; talk: boolean } | null;
}

interface Pending { id: string; op: string; args: unknown[]; byId: string; by: string; what: string; price: number; at: number }
interface ChatLine { at: number; id: string; name: string; text: string; sys?: boolean }

export interface CareerOptions {
  /** Reopen one of your saved careers (host only). */
  careerId?: string;
  /** Or start a new one. */
  create?: { name?: string; failMul?: number; pro?: boolean; settings?: Partial<CareerSettings> };
}

const num = (v: unknown, lo: number, hi: number) => { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : 0; };

export class CareerRoom extends Room {
  maxClients = MAX_CREW;
  save: SaveFile | null = null;
  seats: Seat[] = [];
  chat: ChatLine[] = [];
  pending: Pending[] = [];
  /** Everyone who played this session, for the launcher result. */
  crew = new Map<string, string>();
  startedAt = Date.now();
  matchId = randomUUID();
  private opts: CareerOptions = {};
  private loading: Promise<void> | null = null;
  private events: any[] = [];
  private ticker: Delayed | null = null;
  private snapSoon: Delayed | null = null;
  private lastPos = '';
  private lastMeta = '';
  private lastChat = new Map<string, number>();
  private reported = false;

  get st() { return this.save!.state; }
  get key() { return this.save ? `${this.save.ownerId}/${this.save.id}` : ''; }

  onCreate(options: CareerOptions) {
    this.opts = { careerId: options?.careerId ? String(options.careerId).slice(0, 40) : undefined, create: options?.create };
    this.autoDispose = true;
    this.onMessage('act', (c, m) => this.act(c, m));
    this.onMessage('approve', (c, m: { id: string; ok: boolean }) => this.approve(c, m));
    this.onMessage('settings', (c, m) => this.settings(c, m));
    this.onMessage('role', (c, m: { role: string }) => this.setRole(c, m?.role));
    this.onMessage('pos', (c, m) => this.pos(c, m));
    this.onMessage('ping', (c, m) => this.mark(c, m));
    this.onMessage('chat', (c, m: { text: string }) => this.say(c, m?.text));
    this.onMessage('kick', (c, m: { playerId: string }) => this.kick(c, m?.playerId));
    this.onMessage('save', c => this.hostOnly(c, () => void this.persist(true)));
    this.onMessage('hello', c => this.sendSnap(c));
    this.clock.setInterval(() => this.broadcastPositions(), 100);
    this.clock.setInterval(() => this.flush(), 1000);
    this.clock.setInterval(() => void this.persist(false), AUTOSAVE_MS);
    this.clock.setInterval(() => this.expirePending(), 5000);
  }

  async onAuth(_client: Client, _options: unknown, context: AuthContext): Promise<Player> {
    return verifyPlayerToken(context.token);
  }

  async onJoin(client: Client, _options: unknown, player: Player) {
    if (!this.save) {
      this.loading ??= this.open(player);
      await this.loading;
    }
    client.send('chatHistory', this.chat.slice(-100));
    const back = this.seats.find(s => s.id === player.id);
    if (back) {
      back.sessionId = client.sessionId; back.connected = true;
    } else {
      if (this.seats.length >= MAX_CREW) throw new Error('This career already has 8 players');
      const used = new Set(this.seats.map(s => s.color));
      this.seats.push({ id: player.id, name: this.uniqueName(player.name), role: player.id === this.save!.ownerId ? 'Builder' : ROLES[this.seats.length % ROLES.length], color: COLORS.find(c => !used.has(c)) ?? COLORS[0], sessionId: client.sessionId, connected: true, pos: null });
      this.system(`${player.name} joined the crew.`);
    }
    this.crew.set(player.id, player.name);
    if (!this.save!.crew.includes(player.name)) this.save!.crew = [...this.save!.crew, player.name].slice(-20);
    seatRegistry.set(this.roomId, this.seats.map(s => s.id));
    this.sendSnap(client);
    this.flush();
    void this.publishMeta();
  }

  async onLeave(client: Client, consented: boolean) {
    const seat = this.seats.find(s => s.sessionId === client.sessionId);
    if (!seat) return;
    seat.connected = false;
    if (!consented) {
      try {
        const c = await this.allowReconnection(client, RECONNECT_SECONDS);
        seat.sessionId = c.sessionId; seat.connected = true;
        this.sendSnap(c);
        return;
      } catch { /* gone */ }
    }
    this.seats = this.seats.filter(s => s !== seat);
    seatRegistry.set(this.roomId, this.seats.map(s => s.id));
    this.system(`${seat.name} left. The career keeps running for the rest of the crew.`);
    if (seat.id === this.save?.ownerId) void this.persist(true);
    this.flush();
    void this.publishMeta();
  }

  async onDispose() {
    this.ticker?.clear();
    seatRegistry.remove(this.roomId);
    if (!this.save) return;
    if (liveCareers.get(this.key) === this.roomId) liveCareers.delete(this.key);
    await this.persist(true);
  }

  /* ------------------------------------------------------------ loading and saving */

  private async open(player: Player) {
    let save: SaveFile | null;
    if (this.opts.careerId) {
      // Only the host can reopen a saved career: the file lives under their own player id.
      save = await loadCareer(player.id, this.opts.careerId);
      if (!save) throw new Error('That career was not found. Only the host who started it can reopen it.');
      const k = `${save.ownerId}/${save.id}`;
      if (liveCareers.has(k) && liveCareers.get(k) !== this.roomId) throw new Error('That career is already running. Join it from the lobby.');
      const away = (Date.now() - save.savedAt) / 1000;
      save.state.events = [];
      const idle = HS.resumeIdle(save.state, away);
      if (idle) this.events.push({ type: 'welcome', msg: idle.msg });
    } else {
      save = newSave(player, this.opts.create ?? {});
      await saveCareer(save);
    }
    this.save = save;
    liveCareers.set(this.key, this.roomId);
    this.restartClock();
    void this.publishMeta();
  }

  private saving: Promise<void> = Promise.resolve();
  /** Saves run one after another, so an older copy never lands on top of a newer one. */
  persist(report: boolean) {
    if (!this.save) return this.saving;
    const save = this.save;
    this.saving = this.saving.then(() => saveCareer(save)).catch(err => console.error('[career] save failed', err));
    if (report) this.report();
    return this.saving;
  }

  /** Send this session to the launcher once, when the host saves or the room closes. */
  private report() {
    if (this.reported || !this.save || Date.now() - this.startedAt < config.minSessionMs || !this.crew.size) return;
    this.reported = true;
    const result = buildResult({ matchId: this.matchId, game: config.gameId, careerId: this.save.id, name: this.save.name, state: this.st, startedAt: this.startedAt, crew: [...this.crew].map(([id, name]) => ({ id, name })) });
    void outbox.enqueue(result).catch(err => console.error('[outbox] enqueue failed', err));
    // A later part of the same session gets a new match id, so the launcher records it too.
    this.matchId = randomUUID(); this.startedAt = Date.now(); this.reported = false;
    this.crew = new Map(this.seats.map(s => [s.id, s.name]));
  }

  /* ------------------------------------------------------------ the clock */

  private restartClock() {
    this.ticker?.clear();
    const speed = this.save!.settings.speed;
    this.ticker = this.clock.setInterval(() => this.step(), 1000 / speed);
  }

  private step() {
    if (!this.save || !this.seats.some(s => s.connected)) return;
    HS.tick(this.st);
    this.takeEvents();
  }

  private takeEvents() {
    const ev = this.st.events || [];
    if (ev.length) { this.events.push(...ev); if (this.events.length > 200) this.events.splice(0, this.events.length - 200); }
    this.st.events = [];
  }

  /* ------------------------------------------------------------ snapshots */

  private info() {
    return {
      roomId: this.roomId, careerId: this.save?.id, name: this.save?.name, hostId: this.save?.ownerId, hostName: this.save?.ownerName,
      settings: this.save?.settings, financeLimit: FINANCE_LIMIT, max: MAX_CREW,
      seats: this.seats.map(s => ({ id: s.id, name: s.name, role: s.role, color: s.color, connected: s.connected, host: s.id === this.save?.ownerId })),
      pending: this.pending.map(p => ({ id: p.id, by: p.by, what: p.what, price: p.price, at: p.at })),
    };
  }

  private flush() {
    this.snapSoon?.clear(); this.snapSoon = null;
    if (!this.save) return;
    this.takeEvents();
    const events = this.events; this.events = [];
    this.broadcast('snap', { st: this.st, events, info: this.info(), at: Date.now() });
    void this.publishMeta();
  }

  private soon() { if (!this.snapSoon) this.snapSoon = this.clock.setTimeout(() => this.flush(), 80); }

  private sendSnap(client: Client) {
    if (!this.save) return;
    client.send('snap', { st: this.st, events: [], info: this.info(), at: Date.now() });
  }

  private async publishMeta() {
    if (!this.save) return;
    const cs = HS.careerStats(this.st);
    const meta = { name: this.save.name, careerId: this.save.id, hostId: this.save.ownerId, host: this.save.ownerName, crew: this.seats.map(s => s.name), max: MAX_CREW, day: cs.day, level: cs.level, listed: this.save.settings.listed };
    const key = JSON.stringify(meta);
    if (key === this.lastMeta) return;
    this.lastMeta = key;
    await this.setMetadata(meta);
    await this.setPrivate(!this.save.settings.listed);
    updateLobby(this);
  }

  /* ------------------------------------------------------------ player actions */

  private seatOf(client: Client) { return this.seats.find(s => s.sessionId === client.sessionId); }

  private hostOnly(client: Client, fn: () => void) {
    const seat = this.seatOf(client);
    if (!seat || seat.id !== this.save?.ownerId) return client.send('error', 'Only the host can do that');
    fn();
  }

  private act(client: Client, m: { op?: string; args?: unknown[]; approval?: { price?: number; what?: string } }) {
    const seat = this.seatOf(client);
    if (!seat || !this.save) return;
    const op = String(m?.op ?? '');
    if (!ACTION_SET.has(op)) return client.send('error', 'Unknown action');
    const args = Array.isArray(m.args) ? m.args.slice(0, 8) : [];
    if (JSON.stringify(args).length > 4000) return client.send('error', 'Action too large');
    if (op === 'claimTicket') args[1] = args[1] ? seat.name : null;
    // the server, not the client, says who did it
    if (op === 'pickPerk') args[0] = seat.name;
    if (op === 'doneTask') args[1] = seat.name;
    if (op === 'addTask') args[2] = seat.name;
    const price = num(m.approval?.price, 0, 1e12);
    if (this.save.settings.spendCap && price > FINANCE_LIMIT && seat.role !== 'Finance') {
      const fin = this.seats.find(s => s.role === 'Finance' && s.connected && s.id !== seat.id);
      if (fin) {
        const p: Pending = { id: randomUUID().slice(0, 8), op, args, byId: seat.id, by: seat.name, what: String(m.approval?.what ?? op).slice(0, 80), price, at: Date.now() };
        this.pending.push(p);
        this.system(`${seat.name} asked Finance to approve ${p.what} for $${Math.round(price).toLocaleString()}.`);
        return this.flush();
      }
    }
    this.run(op, args, seat);
  }

  private run(op: string, args: unknown[], seat: Seat) {
    try { const r = (HS as any)[op](this.st, ...args); if (r && op !== 'pickPerk') (HS as any).crewXp(this.st, seat.name, 2); }
    catch (err) { console.warn(`[career ${this.roomId}] ${op} by ${seat.name} failed`, err); }
    this.soon();
  }

  private approve(client: Client, m: { id: string; ok: boolean }) {
    const seat = this.seatOf(client);
    const p = this.pending.find(x => x.id === m?.id);
    if (!seat || !p) return;
    if (seat.role !== 'Finance' && seat.id !== this.save?.ownerId) return client.send('error', 'Only Finance (or the host) can approve buys');
    this.pending = this.pending.filter(x => x !== p);
    if (m.ok) { this.system(`${seat.name} approved ${p.what}.`); this.run(p.op, p.args, seat); }
    else { this.system(`${seat.name} turned down ${p.what}.`); this.flush(); }
  }

  private expirePending() {
    const old = this.pending.filter(p => Date.now() - p.at > 120_000);
    if (!old.length) return;
    this.pending = this.pending.filter(p => !old.includes(p));
    old.forEach(p => this.system(`${p.by}'s request for ${p.what} timed out.`));
    this.flush();
  }

  private settings(client: Client, m: any) {
    this.hostOnly(client, () => {
      const s = this.save!;
      const before = s.settings.speed;
      s.settings = cleanSettings(m ?? {}, s.settings);
      if (m && [0.4, 1, 2.2].includes(Number(m.failMul))) this.st.failMul = Number(m.failMul);
      if (m && typeof m.pro === 'boolean') this.st.pro = m.pro;
      if (m && typeof m.name === 'string' && m.name.trim()) { s.name = m.name.replace(/[\u0000-\u001f]/g, '').trim().slice(0, 40); this.st.name = s.name; }
      if (s.settings.speed !== before) this.restartClock();
      this.flush();
    });
  }

  private setRole(client: Client, role: unknown) {
    const seat = this.seatOf(client);
    if (!seat || !ROLES.includes(role as any)) return;
    seat.role = String(role);
    this.flush();
  }

  private kick(client: Client, playerId: string) {
    this.hostOnly(client, () => {
      const seat = this.seats.find(s => s.id === playerId);
      if (!seat || seat.id === this.save!.ownerId) return;
      this.clients.find(c => c.sessionId === seat.sessionId)?.leave(4001, 'The host removed you from this career');
    });
  }

  /* ------------------------------------------------------------ positions and pings */

  private pos(client: Client, m: any) {
    const seat = this.seatOf(client);
    if (!seat || !m) return;
    seat.pos = { x: num(m.x, -60, 60), y: num(m.y, 0, 6), z: num(m.z, -60, 60), yaw: num(m.yaw, -1e4, 1e4), pitch: num(m.pitch, -2, 2), site: String(m.site ?? 'garage').slice(0, 12), tool: String(m.tool ?? '').slice(0, 12), talk: !!m.talk };
  }

  private broadcastPositions() {
    const list = this.seats.filter(s => s.connected && s.pos).map(s => ({ id: s.id, name: s.name, color: s.color, role: s.role, ...s.pos! }));
    const key = JSON.stringify(list);
    if (key === this.lastPos) return;
    this.lastPos = key;
    this.broadcast('crew', list);
  }

  private mark(client: Client, m: any) {
    const seat = this.seatOf(client);
    if (!seat || !m) return;
    this.broadcast('ping', { id: seat.id, name: seat.name, color: seat.color, x: num(m.x, -60, 60), y: num(m.y, 0, 6), z: num(m.z, -60, 60), site: String(m.site ?? '').slice(0, 12) }, { except: client });
  }

  /* ------------------------------------------------------------ chat */

  private uniqueName(name: string) {
    let n = name, k = 2;
    while (this.seats.some(s => s.name === n)) n = `${name} ${k++}`;
    return n;
  }

  private system(text: string) {
    const line: ChatLine = { at: Date.now(), id: '', name: '', text, sys: true };
    this.chat.push(line);
    if (this.chat.length > 300) this.chat.shift();
    this.broadcast('chat', line);
  }

  private say(client: Client, raw: unknown) {
    const text = String(raw ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 300);
    const seat = this.seatOf(client);
    if (!text || !seat) return;
    const now = Date.now();
    if (now - (this.lastChat.get(client.sessionId) ?? 0) < 700) return client.send('error', 'Slow down a little');
    this.lastChat.set(client.sessionId, now);
    const line: ChatLine = { at: now, id: seat.id, name: seat.name, text };
    this.chat.push(line);
    if (this.chat.length > 300) this.chat.shift();
    this.broadcast('chat', line);
  }
}
