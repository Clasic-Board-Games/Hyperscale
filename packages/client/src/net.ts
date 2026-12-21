import { Client, type Room } from 'colyseus.js';
import { ACTIONS } from '@hyperscale/rules';
import { getToken, type Me } from './auth.js';
import { SERVER_HTTP, SERVER_WS } from './config.js';
import { av } from './launcher-av.js';
import { bridge } from './launcher-bridge.js';
import { voice } from './voice.js';

/**
 * The game page talks to the game server through this one object (window.HSNet).
 * The server owns the career: it runs the clock and every player action. The page
 * applies your own actions right away for instant feedback, and each snapshot from
 * the server (about once a second, and right after any action) replaces its copy.
 */
export interface SeatInfo { id: string; name: string; role: string; color: string; connected: boolean; host: boolean }
export interface CareerInfo {
  roomId: string; careerId: string; name: string; hostId: string; hostName: string; financeLimit: number; max: number;
  settings: { voice: 'all' | 'prox'; spendCap: boolean; listed: boolean; speed: 1 | 3 | 10 };
  seats: SeatInfo[]; pending: { id: string; by: string; what: string; price: number; at: number }[];
}
export interface Snapshot { st: any; events: any[]; info: CareerInfo; at: number }
export interface CareerSummary { id: string; name: string; savedAt: number; day: number; level: number; companyValue: number; racks: number; customers: number; crew: string[]; failMul: number; roomId: string | null }
export interface RunningCareer { roomId: string; name: string; host: string; hostId: string; crew: string[]; max: number; day: number; level: number }

type Handler = (data: any) => void;
const RKEY = 'hyperscale-reconnect';

export function createNet(me: Me) {
  const client = new Client(SERVER_WS);
  const authed = () => { client.auth.token = getToken(); return client; };
  const handlers = new Map<string, Set<Handler>>();
  const emit = (t: string, d?: any) => handlers.get(t)?.forEach(f => { try { f(d); } catch (err) { console.error(err); } });
  let room: Room | null = null;
  let info: CareerInfo | null = null;
  let lobby: Room | null = null;
  const running = new Map<string, RunningCareer>();

  const api = async (p: string, init: RequestInit = {}) => {
    const r = await fetch(`${SERVER_HTTP}${p}`, { ...init, headers: { authorization: `Bearer ${getToken()}`, 'content-type': 'application/json' } });
    const body = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(body.error || `HTTP ${r.status}`);
    return body;
  };

  function wire(r: Room) {
    room = r;
    sessionStorage.setItem(RKEY, r.reconnectionToken);
    r.onMessage('snap', (s: Snapshot) => { info = s.info; reportTable(); emit('snap', s); });
    r.onMessage('crew', (list: any[]) => emit('crew', list));
    r.onMessage('ping', (p: any) => emit('ping', p));
    r.onMessage('chat', (l: any) => emit('chat', l));
    r.onMessage('chatHistory', (l: any[]) => l.forEach(x => emit('chat', x)));
    r.onMessage('error', (m: string) => emit('error', m));
    r.onLeave(code => {
      if (room !== r) return;
      room = null; info = null; sessionStorage.removeItem(RKEY);
      bridge.setTable(null); void voice.leave();
      emit('left', code);
    });
    void voice.join(`table:${r.roomId}`, { mic: true }).catch(err => emit('voiceError', String(err.message || err)));
    return r;
  }

  function reportTable() {
    if (!room || !info) return;
    bridge.setTable({ id: room.roomId, name: info.name, status: 'playing', openSeats: Math.max(0, info.max - info.seats.length), host: info.hostId === me.id });
  }

  const mySeat = () => info?.seats.find(s => s.id === me.id) ?? null;

  const net = {
    me,
    actions: new Set(ACTIONS),
    voice, av, bridge,
    live: () => !!room,
    info: () => info,
    mySeat,
    isHost: () => !!info && info.hostId === me.id,
    /** A buy over the limit waits for the Finance player when the host turned the spending cap on. */
    needsFinance: (price: number) => !!info && info.settings.spendCap && price > info.financeLimit && mySeat()?.role !== 'Finance'
      && info.seats.some(s => s.role === 'Finance' && s.connected && s.id !== me.id),
    on(t: string, f: Handler) { if (!handlers.has(t)) handlers.set(t, new Set()); handlers.get(t)!.add(f); return () => handlers.get(t)!.delete(f); },

    /* ---------------- careers */
    listCareers: (): Promise<{ max: number; careers: CareerSummary[] }> => api('/api/careers'),
    deleteCareer: (id: string) => api(`/api/careers/${encodeURIComponent(id)}`, { method: 'DELETE' }),
    running: () => [...running.values()],
    async open(careerId: string) { return wire(await authed().create('career', { careerId })); },
    async create(opts: { name?: string; failMul?: number; pro?: boolean; failover?: string; settings?: Partial<CareerInfo['settings']> }) { return wire(await authed().create('career', { create: opts })); },
    async join(roomId: string) { return wire(await authed().joinById(roomId)); },
    async resume() {
      const t = sessionStorage.getItem(RKEY);
      if (!t) return null;
      try { return wire(await authed().reconnect(t)); } catch { sessionStorage.removeItem(RKEY); return null; }
    },
    async leave() { const r = room; if (r) await r.leave(true).catch(() => {}); },

    /* ---------------- playing */
    act(op: string, args: unknown[], approval?: { price: number; what: string } | null) { room?.send('act', { op, args, approval: approval ?? undefined }); },
    approve(id: string, ok: boolean) { room?.send('approve', { id, ok }); },
    settings(m: Record<string, unknown>) { room?.send('settings', m); },
    role(r: string) { room?.send('role', { role: r }); },
    pos(p: Record<string, unknown>) { room?.send('pos', p); },
    ping(p: Record<string, unknown>) { room?.send('ping', p); },
    chat(text: string) { room?.send('chat', { text }); },
    save() { room?.send('save'); },
    kick(playerId: string) { room?.send('kick', { playerId }); },
    hello() { room?.send('hello'); },
  };

  // The lobby room lists running careers that the host left open to the family.
  async function connectLobby() {
    try {
      lobby = await authed().joinOrCreate('lobby');
      lobby.onMessage('rooms', (list: any[]) => { running.clear(); list.forEach(add); emit('rooms'); });
      lobby.onMessage('+', ([id, r]: [string, any]) => { running.delete(id); add({ ...r, roomId: id }); emit('rooms'); });
      lobby.onMessage('-', (id: string) => { running.delete(id); emit('rooms'); });
      ['chat', 'chatHistory', 'online', 'me'].forEach(t => lobby!.onMessage(t, () => {}));
      lobby.onLeave(() => { lobby = null; setTimeout(() => void connectLobby(), 3000); });
    } catch { setTimeout(() => void connectLobby(), 5000); }
  }
  function add(r: any) {
    const m = r.metadata;
    if (!m || r.name !== 'career') return;
    running.set(r.roomId, { roomId: r.roomId, name: m.name, host: m.host, hostId: m.hostId, crew: m.crew ?? [], max: m.max ?? 8, day: m.day, level: m.level });
  }
  void connectLobby();
  return net;
}

export type Net = ReturnType<typeof createNet>;
