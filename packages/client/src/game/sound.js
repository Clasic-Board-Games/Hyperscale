// Game sounds, all made in the browser with Web Audio: no audio files to download.
// A steady server-room hum that follows how close you are to the racks and how hard they work,
// plus short sounds for cables, buying, repairs, money, alerts and footsteps.
const KEY = 'hs-sound';
export function makeSfx() {
  let ctx = null, master = null, hum = null, on = true, last = {};
  try { on = localStorage.getItem(KEY) !== '0'; } catch (e) { /* private mode */ }
  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume().catch(() => {}); return true; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
    try { ctx = new AC(); } catch (e) { return false; }
    master = ctx.createGain(); master.gain.value = on ? 1 : 0; master.connect(ctx.destination);
    // hum: looped noise through a band filter (air moving) plus a low tone (fans and transformers)
    const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    let b0 = 0; for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; b0 = 0.985 * b0 + 0.015 * w; d[i] = b0 * 6 + w * 0.25; }
    const noise = ctx.createBufferSource(); noise.buffer = buf; noise.loop = true;
    const band = ctx.createBiquadFilter(); band.type = 'bandpass'; band.frequency.value = 320; band.Q.value = 0.6;
    const air = ctx.createGain(); air.gain.value = 0; noise.connect(band); band.connect(air); air.connect(master);
    const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(); o1.type = 'sawtooth'; o2.type = 'triangle'; o1.frequency.value = 58; o2.frequency.value = 117;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 260; const tone = ctx.createGain(); tone.gain.value = 0;
    o1.connect(lp); o2.connect(lp); lp.connect(tone); tone.connect(master); noise.start(); o1.start(); o2.start();
    hum = { band, air, tone, o1, o2 };
    return true;
  }
  // one short note: frequency sweep f0 -> f1 over dur seconds
  function note(type, f0, f1, dur, vol, at = 0) {
    const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
  }
  // a short burst of filtered noise: clicks, thuds, steps
  function burst(freq, dur, vol, at = 0, q = 1.2) {
    const t = ctx.currentTime + at, n = Math.max(1, Math.floor(ctx.sampleRate * dur)), buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
    const s = ctx.createBufferSource(); s.buffer = buf; const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain(); g.gain.value = vol; s.connect(f); f.connect(g); g.connect(master); s.start(t);
  }
  const SOUNDS = {
    ui: () => burst(2400, 0.025, 0.05),
    plug: () => { burst(3200, 0.02, 0.22); burst(900, 0.05, 0.16, 0.035); },            // a cable seating with a click
    unplug: () => { burst(1100, 0.04, 0.14); burst(2600, 0.02, 0.1, 0.03); },
    buy: () => { note('triangle', 520, 520, 0.07, 0.07); note('triangle', 780, 780, 0.1, 0.07, 0.07); },
    cash: () => { note('sine', 880, 880, 0.08, 0.08); note('sine', 1175, 1175, 0.08, 0.08, 0.08); note('sine', 1568, 1568, 0.22, 0.08, 0.16); },
    fix: () => { burst(1800, 0.03, 0.14); burst(1500, 0.03, 0.14, 0.09); note('sine', 660, 990, 0.16, 0.06, 0.2); },
    thud: () => { burst(140, 0.16, 0.5, 0, 0.8); note('sine', 90, 50, 0.18, 0.18); },   // a rack or a server landing
    error: () => { note('square', 220, 180, 0.16, 0.05); note('square', 180, 150, 0.2, 0.05, 0.17); },
    page: () => { note('sine', 988, 988, 0.11, 0.09); note('sine', 988, 988, 0.11, 0.09, 0.17); note('sine', 1319, 1319, 0.2, 0.09, 0.34); },
    alarm: () => { note('square', 740, 740, 0.16, 0.035); note('square', 554, 554, 0.2, 0.035, 0.2); },
    klaxon: () => { note('sawtooth', 300, 420, 0.4, 0.05); note('sawtooth', 300, 420, 0.4, 0.05, 0.5); },
    task: () => { note('triangle', 660, 660, 0.09, 0.08); note('triangle', 880, 880, 0.16, 0.08, 0.11); },
    level: () => [523, 659, 784, 1047].forEach((f, i) => note('triangle', f, f, 0.16, 0.08, i * 0.1)),
    step: () => burst(180 + Math.random() * 80, 0.06, 0.1, 0, 0.9),
    door: () => { burst(500, 0.12, 0.12, 0, 0.7); note('sine', 160, 110, 0.14, 0.05, 0.04); },
  };
  return {
    get on() { return on; },
    /** call from any click or key press: browsers only allow sound after the player does something */
    unlock() { if (on) ensure(); },
    toggle() { on = !on; try { localStorage.setItem(KEY, on ? '1' : '0'); } catch (e) { /* private mode */ } if (on) ensure(); if (master) master.gain.setTargetAtTime(on ? 1 : 0, ctx.currentTime, 0.05); return on; },
    /** play a named sound; gap (seconds) stops the same sound from stacking up */
    play(name, gap = 0.05) { if (!on || !SOUNDS[name] || !ensure() || ctx.state !== 'running') return; const now = ctx.currentTime; if (now - (last[name] || -9) < gap) return; last[name] = now; try { SOUNDS[name](); } catch (e) { /* no audio */ } },
    /** near: 0 far from any rack .. 1 standing at one. load: 0 idle .. 1 flat out. dark: the room lost power */
    hum(near, load, dark) {
      if (!on || !hum || ctx.state !== 'running') return; const t = ctx.currentTime, k = dark ? 0.15 : 1;
      hum.air.gain.setTargetAtTime((0.012 + 0.07 * near * (0.35 + 0.65 * load)) * k, t, 0.4);
      hum.tone.gain.setTargetAtTime((0.004 + 0.022 * near * (0.4 + 0.6 * load)) * k, t, 0.4);
      hum.band.frequency.setTargetAtTime(260 + 520 * load, t, 0.8);
      hum.o1.frequency.setTargetAtTime(52 + 26 * load, t, 0.8); hum.o2.frequency.setTargetAtTime(104 + 52 * load, t, 0.8);
    },
    quiet() { if (hum) { hum.air.gain.setTargetAtTime(0, ctx.currentTime, 0.2); hum.tone.gain.setTargetAtTime(0, ctx.currentTime, 0.2); } },
  };
}
