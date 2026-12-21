import { devLogin, readLaunchToken, type Me } from './auth.js';
import { DEV_LOGIN } from './config.js';
import { av } from './launcher-av.js';
import { bridge } from './launcher-bridge.js';
import { createNet } from './net.js';
import { boot } from './game/game.js';

const $ = (id: string) => document.getElementById(id)!;

async function signIn(): Promise<Me> {
  const me = readLaunchToken();
  if (me) return me;
  $('lobby').classList.remove('show');
  $('login').classList.add('show');
  $('loginLogo').innerHTML = (window as any).HSBrand?.lockup(360, 'lg') ?? '';
  if (!DEV_LOGIN) return new Promise(() => {});
  ($('devLogin') as HTMLFormElement).hidden = false;
  $('loginMsg').textContent = 'No launcher sign-in found. This build allows a quick dev sign-in with just a name.';
  return new Promise(res => {
    $('devLogin').addEventListener('submit', async e => {
      e.preventDefault();
      const n = ($('devName') as HTMLInputElement).value.trim();
      if (!n) return;
      try { const m = await devLogin(n); $('login').classList.remove('show'); $('lobby').classList.add('show'); res(m); }
      catch (err: any) { $('loginMsg').textContent = err.message; }
    });
  });
}

async function start() {
  const me = await signIn();
  const net = createNet(me);
  (window as any).HSNet = net;
  void av;
  boot(net);
  addEventListener('auth-expired', () => { $('login').classList.add('show'); $('loginMsg').textContent = 'Your sign-in expired. Open the game from your launcher again.'; });
  // Back after a refresh, or a friend's invite from the launcher (#join=<roomId>).
  if (await net.resume()) return;
  const join = bridge.takeJoin();
  if (join) await net.join(join).catch(err => { $('lobbyMsg').textContent = `Could not join that career: ${err.message}`; });
  if ('serviceWorker' in navigator && import.meta.env.PROD) navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, { scope: import.meta.env.BASE_URL }).catch(() => {});
}

void start();
