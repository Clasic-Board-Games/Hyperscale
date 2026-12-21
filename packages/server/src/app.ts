import { Server, matchMaker } from '@colyseus/core';
import { WebSocketTransport } from '@colyseus/ws-transport';
import cors from 'cors';
import express from 'express';
import http from 'node:http';
import path from 'node:path';
import { bearer, verifyPlayerToken } from './auth.js';
import { deleteCareer, listCareers, MAX_CAREERS } from './careers.js';
import { config } from './config.js';
import { outbox } from './outbox.js';
import { CareerRoom, liveCareers } from './rooms/CareerRoom.js';
import { CrewLobby } from './rooms/CrewLobby.js';
import { voiceEnabled, voiceToken } from './voice.js';

export function createApp() {
  const app = express();
  app.set('trust proxy', true);
  app.use(cors({ origin: config.clientOrigins.length ? config.clientOrigins : true }));
  app.use(express.json({ limit: '32kb' }));

  app.get('/health', async (_req, res) => {
    res.json({ ok: true, rooms: (await matchMaker.query({})).length, careersRunning: liveCareers.size, outboxPending: await outbox.pending().catch(() => null), voice: voiceEnabled() });
  });

  /** Your own saved careers (you are the host of each), with the room it is running in right now, if any. */
  app.get('/api/careers', async (req, res) => {
    try {
      const player = await verifyPlayerToken(bearer(req.header('authorization')));
      const list = await listCareers(player.id);
      res.json({ max: MAX_CAREERS, careers: list.map(c => ({ ...c, roomId: liveCareers.get(`${player.id}/${c.id}`) ?? null })) });
    } catch (err: any) {
      res.status(err.status ?? 401).json({ error: err.message });
    }
  });

  /** Delete one of your saved careers (not while it is running). */
  app.delete('/api/careers/:id', async (req, res) => {
    try {
      const player = await verifyPlayerToken(bearer(req.header('authorization')));
      if (liveCareers.has(`${player.id}/${req.params.id}`)) return res.status(409).json({ error: 'That career is running. Close it first.' });
      await deleteCareer(player.id, req.params.id);
      res.json({ ok: true });
    } catch (err: any) {
      res.status(err.status ?? 401).json({ error: err.message });
    }
  });

  /** LiveKit token for lobby or career voice. Body: { room: "lobby" | "table:<roomId>" }. */
  app.post('/api/voice-token', async (req, res) => {
    try {
      const player = await verifyPlayerToken(bearer(req.header('authorization')));
      res.json(await voiceToken(player, String(req.body?.room ?? '')));
    } catch (err: any) {
      res.status(err.status ?? 401).json({ error: err.message });
    }
  });

  if (config.clientDir) {
    // Same container serves the built client. index.html is never cached so new builds show up right away.
    app.use(express.static(config.clientDir, { index: false, maxAge: '7d', setHeaders: (res, file) => { if (/(index\.html|sw\.js|manifest\.webmanifest)$/.test(file)) res.setHeader('cache-control', 'no-cache'); } }));
    app.get('/', (_req, res) => { res.setHeader('cache-control', 'no-cache'); res.sendFile(path.join(config.clientDir, 'index.html')); });
  }

  const server = http.createServer(app);
  const gameServer = new Server({ transport: new WebSocketTransport({ server, pingInterval: 5000, pingMaxRetries: 4 }) });
  gameServer.define('lobby', CrewLobby);
  gameServer.define('career', CareerRoom).enableRealtimeListing();
  return { app, server, gameServer };
}
