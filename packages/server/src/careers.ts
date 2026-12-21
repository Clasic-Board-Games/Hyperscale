import fs from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { HS } from '@hyperscale/rules';
import { config } from './config.js';

/** A saved career on disk: DATA_DIR/careers/<ownerId>/<careerId>.json. Only its owner (the host) can reopen it. */
export interface SaveFile {
  id: string;
  name: string;
  ownerId: string;
  ownerName: string;
  createdAt: number;
  savedAt: number;
  /** People who have played in this career (names only, for the career list). */
  crew: string[];
  settings: CareerSettings;
  state: any;
}

export interface CareerSettings {
  /** 'all' = whole crew hears everyone, 'prox' = closer is louder. */
  voice: 'all' | 'prox';
  /** Buys over $10K need the Finance player's OK. */
  spendCap: boolean;
  /** Listed in the lobby for the family to join. false = invite only. */
  listed: boolean;
  /** Game speed: 1, 3 or 10 ticks per second. */
  speed: 1 | 3 | 10;
}

export const DEFAULT_SETTINGS: CareerSettings = { voice: 'all', spendCap: true, listed: true, speed: 1 };
export const MAX_CAREERS = 12;

const safe = (s: string) => String(s).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 80);
const dirFor = (ownerId: string) => path.join(config.dataDir, 'careers', safe(ownerId));
const fileFor = (ownerId: string, id: string) => path.join(dirFor(ownerId), `${safe(id)}.json`);

export function newSave(owner: { id: string; name: string }, opts: { name?: string; failMul?: number; pro?: boolean; failover?: string; settings?: Partial<CareerSettings> }): SaveFile {
  const name = String(opts.name || `${owner.name}'s data centers`).replace(/[\u0000-\u001f]/g, '').trim().slice(0, 40) || 'Hyperscale Co.';
  const state = HS.newCareer({ seed: Math.floor(Math.random() * 1e9), failMul: opts.failMul, pro: opts.pro, failover: opts.failover, name });
  return { id: randomUUID().slice(0, 12), name, ownerId: owner.id, ownerName: owner.name, createdAt: Date.now(), savedAt: Date.now(), crew: [owner.name], settings: cleanSettings(opts.settings), state };
}

export function cleanSettings(s: Partial<CareerSettings> = {}, base: CareerSettings = DEFAULT_SETTINGS): CareerSettings {
  return {
    voice: s.voice === 'prox' || s.voice === 'all' ? s.voice : base.voice,
    spendCap: typeof s.spendCap === 'boolean' ? s.spendCap : base.spendCap,
    listed: typeof s.listed === 'boolean' ? s.listed : base.listed,
    speed: ([1, 3, 10] as const).includes(Number(s.speed) as 1) ? (Number(s.speed) as 1 | 3 | 10) : base.speed,
  };
}

export async function saveCareer(f: SaveFile) {
  await fs.mkdir(dirFor(f.ownerId), { recursive: true });
  const file = fileFor(f.ownerId, f.id);
  f.savedAt = Date.now();
  const st = { ...f.state, events: [] };
  const tmp = `${file}.${randomUUID().slice(0, 8)}.tmp`;
  await fs.writeFile(tmp, JSON.stringify({ ...f, state: st }));
  await fs.rename(tmp, file);
}

export async function loadCareer(ownerId: string, id: string): Promise<SaveFile | null> {
  try { const f = JSON.parse(await fs.readFile(fileFor(ownerId, id), 'utf8')); if (f && f.state) HS.migrate(f.state); /* saves from before the yard update */ return f; } catch { return null; }
}

export async function deleteCareer(ownerId: string, id: string) {
  await fs.rm(fileFor(ownerId, id), { force: true });
}

/** Short summaries of a player's own careers, newest first. */
export async function listCareers(ownerId: string) {
  let files: string[] = [];
  try { files = (await fs.readdir(dirFor(ownerId))).filter(f => f.endsWith('.json')); } catch { return []; }
  const out = [];
  for (const f of files) {
    try {
      const s: SaveFile = JSON.parse(await fs.readFile(path.join(dirFor(ownerId), f), 'utf8'));
      const cs = HS.careerStats(s.state);
      out.push({ id: s.id, name: s.name, savedAt: s.savedAt, createdAt: s.createdAt, crew: s.crew, day: cs.day, level: cs.level, companyValue: cs.companyValue, racks: cs.racks, customers: cs.customers, failMul: s.state.failMul || 1 });
    } catch { /* skip a broken file */ }
  }
  return out.sort((a, b) => b.savedAt - a.savedAt);
}
