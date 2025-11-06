"use client";
import { Suspense } from 'react';
import GameCanvas from './GameCanvas';
import HUD from './HUD';

export default function World() {
  return (
    <div style={{ position: 'relative' }}>
      <Suspense fallback={<div>Loading…</div>}>
        <GameCanvas />
      </Suspense>
      <HUD />
    </div>
  );
}
