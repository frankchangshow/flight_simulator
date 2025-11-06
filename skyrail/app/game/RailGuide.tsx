"use client";
import * as THREE from 'three';
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { getCurve, getProgress } from './Rails';

export default function RailGuide() {
  const line = useRef<THREE.Line>(null);
  const points = useMemo(() => new Float32Array(3 * 64), []);
  const geom = useMemo(() => new THREE.BufferGeometry(), []);
  const mat = useMemo(() => new THREE.LineBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.85 }), []);

  useMemo(() => {
    geom.setAttribute('position', new THREE.BufferAttribute(points, 3));
  }, [geom, points]);

  useFrame(() => {
    const curve = getCurve();
    const t0 = getProgress();
    const N = 64;
    for (let i = 0; i < N; i++) {
      const tt = (t0 + (i / (N - 1)) * 0.25) % 1; // show ahead 25% of track
      const p = curve.getPoint(tt);
      points[i * 3 + 0] = p.x;
      points[i * 3 + 1] = p.y + 0.1; // slight lift above terrain
      points[i * 3 + 2] = p.z;
    }
    const pos = geom.getAttribute('position') as THREE.BufferAttribute;
    pos.needsUpdate = true;
    geom.computeBoundingSphere();
  });

  return <line ref={line} geometry={geom} material={mat} />;
}

