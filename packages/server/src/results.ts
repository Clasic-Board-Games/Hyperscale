import { HS } from '@hyperscale/rules';

/** One play session of a career, as sent to the launcher. Schema documented in docs/launcher-sync.md. */
export interface MatchResult {
  schema: 1;
  matchId: string;
  game: string;
  ranked: false;
  ladder: null;
  tableName: string;
  rules: { failMul: number; pro: boolean; careerId: string };
  startedAt: string;
  endedAt: string;
  endReason: string;
  rounds: number;
  seed: number;
  seats: SeatResult[];
}

export interface SeatResult {
  seat: number;
  playerId: string;
  displayName: string;
  bot: false;
  botLevel: null;
  /** Co-op: the whole crew shares place 1. */
  place: 1;
  /** Company value, the launcher's shared score field. */
  finalCash: number;
  timedOutTurns: 0;
  leftEarly: false;
  /** careerStats(): companyValue, level, racks, customers, uptimePct, pue, opsScore, trophies, rfpsWon, ticketsOnTime, day. */
  stats: Record<string, number>;
}

/**
 * Hyperscale is co-op and never rated: every crew member who played this session gets the company's
 * stats (the launcher keeps the best company value and the best-run score per player).
 */
export function buildResult(opts: { matchId: string; game: string; careerId: string; name: string; state: any; startedAt: number; crew: { id: string; name: string }[] }): MatchResult {
  const s = opts.state, stats = HS.careerStats(s);
  return {
    schema: 1, matchId: opts.matchId, game: opts.game, ranked: false, ladder: null, tableName: opts.name,
    rules: { failMul: s.failMul || 1, pro: !!s.pro, careerId: opts.careerId },
    startedAt: new Date(opts.startedAt).toISOString(), endedAt: new Date().toISOString(), endReason: 'saved',
    rounds: stats.day, seed: 0,
    seats: opts.crew.map((p, i) => ({
      seat: i, playerId: p.id, displayName: p.name, bot: false, botLevel: null, place: 1, finalCash: stats.companyValue,
      timedOutTurns: 0, leftEarly: false, stats: { ...stats, won: 1 },
    })),
  };
}
