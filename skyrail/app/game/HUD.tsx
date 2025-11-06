"use client";
import { useEffect, useMemo, useRef, useState } from 'react';
import { useAbilityStore, useHudStore } from '@/lib/store';
import { balance } from '@/lib/balance';

function clamp(v: number, a: number, b: number) {
  return Math.max(a, Math.min(b, v));
}

export default function HUD() {
  const setNDC = useHudStore((s) => s.setReticleNDC);
  const [pos, setPos] = useState({ x: 0.5, y: 0.5 }); // normalized [0,1]
  const locked = useHudStore((s) => s.pointerLocked);
  const setLocked = useHudStore((s) => s.setPointerLocked);
  const containerRef = useRef<HTMLDivElement>(null);
  // Ability cooldowns
  const boostCd = useAbilityStore((s) => s.boostCooldownLeft);
  const rollCd = useAbilityStore((s) => s.rollCooldownLeft);
  // HUD stats
  const coins = useHudStore((s) => s.coins);
  const score = useHudStore((s) => s.score);
  const lives = useHudStore((s) => s.lives);
  const progress = useHudStore((s) => s.railProgress);
  const hitFlash = useHudStore((s) => s.hitFlash);
  const beatPhase = useHudStore((s) => s.beatPhase);
  const lockCount = useHudStore((s) => s.lockCount);

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      let nx: number;
      let ny: number;
      if (document.pointerLockElement) {
        nx = pos.x + e.movementX / w;
        ny = pos.y + e.movementY / h;
      } else {
        nx = e.clientX / w;
        ny = e.clientY / h;
      }
      nx = clamp(nx, 0, 1);
      ny = clamp(ny, 0, 1);
      setPos({ x: nx, y: ny });
      setNDC({ x: nx * 2 - 1, y: -(ny * 2 - 1) });
    };
    const onLockChange = () => setLocked(!!document.pointerLockElement);
    window.addEventListener('mousemove', onMove);
    document.addEventListener('pointerlockchange', onLockChange);
    return () => {
      window.removeEventListener('mousemove', onMove);
      document.removeEventListener('pointerlockchange', onLockChange);
    };
  }, [pos.x, pos.y, setLocked, setNDC]);

  const requestLock = () => {
    const el = containerRef.current ?? document.body;
    el.requestPointerLock?.();
  };

  const retX = pos.x * 100;
  const retY = pos.y * 100;

  const boostFrac = useMemo(() => clamp(boostCd / balance.abilities.boostCooldown, 0, 1), [boostCd]);
  const rollFrac = useMemo(() => clamp(rollCd / balance.abilities.rollCooldown, 0, 1), [rollCd]);

  const ring = (label: string, frac: number, color: string) => {
    // frac: 1 = full cooldown, 0 = ready
    const bg = `conic-gradient(${color} ${Math.round((1 - frac) * 360)}deg, rgba(255,255,255,0.1) 0deg)`;
    const ready = frac <= 0.001;
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <div
          aria-label={`${label} cooldown ${Math.round(frac * 100)}%`}
          style={{
            width: 36,
            height: 36,
            borderRadius: 999,
            background: bg,
            border: '2px solid rgba(255,255,255,0.2)'
          }}
        />
        <div style={{ color: ready ? '#8effa2' : '#ffffff' }}>{label}{!ready && ` ${(frac * (label === 'Boost' ? balance.abilities.boostCooldown : balance.abilities.rollCooldown)).toFixed(1)}s`}</div>
      </div>
    );
  };

  return (
    <div ref={containerRef} style={{ position: 'fixed', inset: 0, pointerEvents: 'none' }}>
      {/* Damage flash overlay */}
      <div style={{ position: 'absolute', inset: 0, background: 'rgba(255,64,64,0.4)', opacity: Math.min(1, hitFlash), transition: 'opacity 80ms linear', pointerEvents: 'none' }} />
      {/* Top-left stats: Score / Coins / Lives */}
      <div style={{ position: 'absolute', top: 12, left: 12, color: '#fff', fontFamily: 'system-ui, sans-serif', fontSize: 14, display: 'flex', gap: 14, alignItems: 'center',
        background: 'rgba(0,0,0,0.55)', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 8, padding: '6px 10px', boxShadow: '0 2px 8px rgba(0,0,0,0.35)' }}>
        <div style={{ textShadow: '0 1px 2px rgba(0,0,0,0.6)' }}>Score: {score}</div>
        <div style={{ textShadow: '0 1px 2px rgba(0,0,0,0.6)' }}>Coins: {coins}</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ textShadow: '0 1px 2px rgba(0,0,0,0.6)' }}>Lives:</span>
          {Array.from({ length: lives }).map((_, i) => (
            <span key={i} style={{ width: 12, height: 12, borderRadius: 3, border: '2px solid #8ecae6', background: 'rgba(255,255,255,0.08)', display: 'inline-block', boxShadow: 'inset 0 0 4px rgba(0,0,0,0.5)' }} />
          ))}
        </div>
      </div>

      {/* Top-right cheat sheet */}
      <div style={{ position: 'absolute', top: 12, right: 12, color: '#fff', fontFamily: 'system-ui, sans-serif', fontSize: 12,
        background: 'rgba(0,0,0,0.55)', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 8, padding: '6px 10px', boxShadow: '0 2px 8px rgba(0,0,0,0.35)', textShadow: '0 1px 2px rgba(0,0,0,0.6)' }}>
        WASD Dodge • LMB/Space Fire • Shift Boost • B Roll
      </div>

      {/* Bottom-center progress bar */}
      <div style={{ position: 'absolute', bottom: 14, left: '50%', transform: 'translateX(-50%)', width: 360, maxWidth: '80vw', height: 8, borderRadius: 6, background: 'rgba(255,255,255,0.12)', overflow: 'hidden' }}>
        <div style={{ width: `${Math.round(progress * 100)}%`, height: '100%', background: 'linear-gradient(90deg,#86efac,#22c55e)', transition: 'width 0.1s linear' }} />
      </div>
      <div
        style={{
          position: 'absolute',
          left: `${retX}%`,
          top: `${retY}%`,
          transform: 'translate(-50%, -50%)',
          width: 22,
          height: 22,
          borderRadius: 999,
          background: 'transparent',
          border: '2px solid #ffffff',
          filter: 'drop-shadow(0 0 2px rgba(0,0,0,0.9))',
          pointerEvents: 'none',
        }}
      >
        {/* Beat pulse ring */}
        <div
          style={{
            position: 'absolute',
            left: '50%',
            top: '50%',
            transform: `translate(-50%, -50%) scale(${1 + 0.5 * Math.exp(-Math.min(beatPhase, 1 - beatPhase) * 10)})`,
            width: 28,
            height: 28,
            borderRadius: 999,
            border: '2px solid rgba(255,255,255,0.5)',
            opacity: 0.35,
          }}
        />
        {/* Center dot */}
        <div
          style={{
            position: 'absolute',
            left: '50%',
            top: '50%',
            transform: 'translate(-50%, -50%)',
            width: 4,
            height: 4,
            borderRadius: 999,
            background: '#ffffff',
            boxShadow: '0 0 2px rgba(0,0,0,0.8)'
          }}
        />
        <div
          style={{
            position: 'absolute',
            left: '50%',
            top: 0,
            transform: 'translateX(-50%)',
            width: 2,
            height: '100%',
            background: '#ffffff',
            filter: 'drop-shadow(0 0 2px rgba(0,0,0,0.9))',
            pointerEvents: 'none',
          }}
        />
        <div
          style={{
            position: 'absolute',
            top: '50%',
            left: 0,
            transform: 'translateY(-50%)',
            height: 2,
            width: '100%',
            background: '#ffffff',
            filter: 'drop-shadow(0 0 2px rgba(0,0,0,0.9))',
            pointerEvents: 'none',
          }}
        />
      </div>
      {/* Lock count badge */}
      {lockCount > 0 && (
        <div style={{ position: 'absolute', left: `calc(${retX}% + 16px)`, top: `calc(${retY}% - 16px)`, color: '#fff', background: 'rgba(0,0,0,0.6)', padding: '2px 6px', borderRadius: 6, fontSize: 11, pointerEvents: 'none' }}>
          LOCK × {lockCount}
        </div>
      )}
      {!locked && (
        <div style={{ position: 'absolute', bottom: 24, left: 24, pointerEvents: 'auto' }}>
          <button onClick={requestLock} style={{ padding: '8px 12px', cursor: 'pointer' }}>Play (Pointer Lock)</button>
        </div>
      )}
      {/* Ability cooldowns */}
      <div style={{ position: 'absolute', bottom: 24, right: 24, display: 'flex', flexDirection: 'column', gap: 8 }}>
        {ring('Boost', boostFrac, '#4fd1c5')}
        {ring('Roll', rollFrac, '#f6ad55')}
      </div>
    </div>
  );
}
