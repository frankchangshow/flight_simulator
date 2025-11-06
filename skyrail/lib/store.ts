import { create } from 'zustand';

export type Vec2 = { x: number; y: number };

type HudState = {
  // Normalized device coords in [-1,1]
  reticleNDC: Vec2;
  setReticleNDC: (v: Vec2) => void;
  pointerLocked: boolean;
  setPointerLocked: (v: boolean) => void;
  // HUD info
  railProgress: number; // 0..1
  setRailProgress: (t: number) => void;
  coins: number;
  setCoins: (n: number) => void;
  score: number;
  setScore: (n: number) => void;
  lives: number;
  setLives: (n: number) => void;
  // FX
  shake: number; // 0..1 amplitude
  setShake: (a: number) => void;
  hitFlash: number; // 0..1 overlay intensity
  setHitFlash: (a: number) => void;
  // Level restart signal
  restartTick: number;
  setRestartTick: (n: number) => void;
  // Beat/lock system
  beatBPM: number;
  beatPhase: number; // 0..1
  setBeatBPM: (bpm: number) => void;
  setBeatPhase: (p: number) => void;
  chain: number;
  setChain: (n: number) => void;
  lockCount: number;
  setLockCount: (n: number) => void;
};

export const useHudStore = create<HudState>((set) => ({
  reticleNDC: { x: 0, y: 0 },
  setReticleNDC: (v) => set({ reticleNDC: v }),
  pointerLocked: false,
  setPointerLocked: (v) => set({ pointerLocked: v }),
  railProgress: 0,
  setRailProgress: (t) => set({ railProgress: Math.max(0, Math.min(1, t)) }),
  coins: 0,
  setCoins: (n) => set({ coins: Math.max(0, n) }),
  score: 0,
  setScore: (n) => set({ score: Math.max(0, n) }),
  lives: 3,
  setLives: (n) => set({ lives: Math.max(0, Math.floor(n)) }),
  shake: 0,
  setShake: (a) => set({ shake: Math.max(0, a) }),
  hitFlash: 0,
  setHitFlash: (a) => set({ hitFlash: Math.max(0, a) }),
  restartTick: 0,
  setRestartTick: (n) => set({ restartTick: n }),
  beatBPM: 120,
  beatPhase: 0,
  setBeatBPM: (bpm) => set({ beatBPM: Math.max(30, Math.min(240, bpm)) }),
  setBeatPhase: (p) => set({ beatPhase: ((p % 1) + 1) % 1 }),
  chain: 0,
  setChain: (n) => set({ chain: Math.max(0, n) }),
  lockCount: 0,
  setLockCount: (n) => set({ lockCount: Math.max(0, Math.floor(n)) }),
}));

// Ability/cooldown + animation state
type AbilityState = {
  // Cooldowns remaining in seconds (0 = ready)
  boostCooldownLeft: number;
  rollCooldownLeft: number;
  // Current roll angle in radians (for visual barrel roll)
  rollAngle: number;
  // Setters
  setBoostCooldownLeft: (v: number) => void;
  setRollCooldownLeft: (v: number) => void;
  setRollAngle: (a: number) => void;
};

export const useAbilityStore = create<AbilityState>((set) => ({
  boostCooldownLeft: 0,
  rollCooldownLeft: 0,
  rollAngle: 0,
  setBoostCooldownLeft: (v) => set({ boostCooldownLeft: Math.max(0, v) }),
  setRollCooldownLeft: (v) => set({ rollCooldownLeft: Math.max(0, v) }),
  setRollAngle: (a) => set({ rollAngle: a }),
}));
