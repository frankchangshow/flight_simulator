// Minimal WebAudio SFX with optional Howler fallback
let ctx: AudioContext | null = null;
try {
  if (typeof window !== 'undefined' && 'AudioContext' in window) {
    ctx = new (window.AudioContext as any)();
  }
} catch {}

function now() {
  return ctx ? ctx.currentTime : 0;
}

function env(gn: GainNode, t0: number, a = 0.005, d = 0.08, sus = 0.5, r = 0.08, peak = 0.8) {
  if (!ctx) return;
  const g = gn.gain;
  g.cancelScheduledValues(t0);
  g.setValueAtTime(0.0001, t0);
  g.linearRampToValueAtTime(peak, t0 + a);
  g.linearRampToValueAtTime(peak * sus, t0 + a + d);
  g.linearRampToValueAtTime(0.0001, t0 + a + d + r);
}

function out() {
  if (!ctx) return null as any;
  const g = ctx.createGain();
  g.gain.value = 0.8;
  g.connect(ctx.destination);
  return g;
}

function useHowler(dataBase64: string) {
  try {
    const HowlCtor = (window as any).Howl;
    if (!HowlCtor) return false;
    const h = new HowlCtor({ src: [dataBase64], volume: 0.6 });
    h.play();
    return true;
  } catch {
    return false;
  }
}

// Very small generic beep as a data URI for fallback (440Hz, ~120ms)
const BEEP = 'data:audio/wav;base64,UklGRmQAAABXQVZFZm10IBAAAAABAAEAESsAACJWAAACABAAZGF0YQwAAAAA/////wAAAP///wAAAP7+/gAAAAD///8AAAD+/v4AAAAA////AAAA/v7+AAAAAP///wAAAP7+/gAAAAD///8AAAD+/v4=';

export function playLaser() {
  if (ctx) {
    const t = now() + 0.01;
    const g = out();
    const o = ctx!.createOscillator();
    o.type = 'square';
    o.frequency.setValueAtTime(880, t);
    o.frequency.exponentialRampToValueAtTime(440, t + 0.08);
    o.connect(g);
    env(g, t, 0.005, 0.06, 0.3, 0.06, 0.6);
    o.start(t);
    o.stop(t + 0.14);
    return;
  }
  useHowler(BEEP);
}

export function playLock() {
  if (ctx) {
    const t = now() + 0.005;
    const g = out();
    const o = ctx!.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(660, t);
    o.frequency.linearRampToValueAtTime(880, t + 0.06);
    o.connect(g);
    env(g, t, 0.002, 0.04, 0.2, 0.06, 0.5);
    o.start(t);
    o.stop(t + 0.12);
    return;
  }
  useHowler(BEEP);
}

export function playHoming() {
  if (ctx) {
    const t = now() + 0.01;
    const g = out();
    const o = ctx!.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(520, t);
    o.frequency.exponentialRampToValueAtTime(340, t + 0.18);
    o.connect(g);
    env(g, t, 0.006, 0.18, 0.4, 0.14, 0.8);
    o.start(t);
    o.stop(t + 0.4);
    return;
  }
  useHowler(BEEP);
}

export function playBoost() {
  if (ctx) {
    const t = now() + 0.01;
    const g = out();
    const n = ctx!.createNoise?.() as any; // non-standard; fallback to detuned osc below
    if (n && n.connect) {
      n.connect(g);
    } else {
      const o = ctx!.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(120, t);
      o.frequency.exponentialRampToValueAtTime(60, t + 0.25);
      o.detune.setValueAtTime(-1200, t);
      o.connect(g);
      o.start(t);
      o.stop(t + 0.35);
    }
    env(g, t, 0.01, 0.18, 0.4, 0.12, 0.5);
    return;
  }
  useHowler(BEEP);
}

export function playRing() {
  if (ctx) {
    const t = now() + 0.01;
    const g = out();
    const o = ctx!.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(880, t);
    o.frequency.exponentialRampToValueAtTime(1320, t + 0.09);
    o.connect(g);
    env(g, t, 0.005, 0.06, 0.3, 0.12, 0.7);
    o.start(t);
    o.stop(t + 0.18);
    return;
  }
  useHowler(BEEP);
}

export function playHit() {
  if (ctx) {
    const t = now() + 0.005;
    const g = out();
    const o = ctx!.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(220, t);
    o.frequency.exponentialRampToValueAtTime(90, t + 0.08);
    o.connect(g);
    env(g, t, 0.002, 0.04, 0.2, 0.08, 0.7);
    o.start(t);
    o.stop(t + 0.14);
    return;
  }
  useHowler(BEEP);
}

// Extra helpers used elsewhere, kept simple
export function playExplosion() {
  if (ctx) {
    const t = now() + 0.01;
    const g = out();
    const o = ctx!.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(180, t);
    o.frequency.exponentialRampToValueAtTime(40, t + 0.25);
    o.connect(g);
    env(g, t, 0.005, 0.2, 0.2, 0.25, 0.8);
    o.start(t);
    o.stop(t + 0.5);
    return;
  }
  useHowler(BEEP);
}

// Backward-compatible alias
export const playPickup = playRing;
