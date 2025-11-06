"use client";
import waves from '@/data/waves.json';
import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { spawnFormation, spawnTurret } from './Enemies';
import { useHudStore } from '@/lib/store';

type WaveEvent =
  | { time: number; type: 'formation'; pattern: 'v' | 'line'; count: number; speed: number }
  | { time: number; type: 'turret'; pos: [number, number, number?] | [number, number]; shoot: 'slow' | 'medium' };

const data = waves as unknown as WaveEvent[];

export default function Waves() {
  const t = useRef(0);
  const idx = useRef(0);
  const { camera } = useThree();
  const restartTick = useHudStore((s) => s.restartTick);

  useEffect(() => {
    t.current = 0;
    idx.current = 0;
  }, [restartTick]);

  useFrame((_s, dt) => {
    t.current += dt;
    while (idx.current < data.length && t.current >= data[idx.current].time) {
      const ev = data[idx.current];
      if (ev.type === 'formation') {
        // Spawn ahead of camera and move toward it, with varied vertical levels
        const baseZ = camera.position.z + 60;
        const baseY = (Math.random() * 1.8) - 0.6; // random baseline height
        const speedTowardCam = -Math.abs(ev.speed);
        spawnFormation(ev.pattern, ev.count, speedTowardCam, baseZ, baseY);
      } else if (ev.type === 'turret') {
        const p = ev.pos as [number, number, number?];
        const z = camera.position.z + 70;
        spawnTurret({ pos: [p[0] ?? 0, p[1] ?? 0, z], shoot: ev.shoot });
      }
      idx.current++;
    }
  });

  return null;
}
