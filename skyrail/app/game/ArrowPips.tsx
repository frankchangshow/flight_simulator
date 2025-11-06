"use client";
import * as THREE from 'three';
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { getCurve, getProgress } from './Rails';

function useLowFx() {
  return useMemo(() => {
    if (typeof window === 'undefined') return false;
    const p = new URLSearchParams(window.location.search);
    return p.get('lowfx') === '1';
  }, []);
}

export default function ArrowPips() {
  const lowfx = useLowFx();
  const inst = useRef<THREE.InstancedMesh>(null);
  const count = lowfx ? 18 : 36; // number of arrows ahead
  const curve = getCurve();

  const geom = useMemo(() => new THREE.ConeGeometry(0.07, 0.26, 8), []);
  const mat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#fff4b0', emissive: '#ffd56a', emissiveIntensity: 0.7, roughness: 0.7 }),
    []
  );

  useEffect(() => {
    // Point cones forward (+Y by default -> rotate to +Z)
    geom.rotateX(Math.PI / 2);
  }, [geom]);

  useFrame((_s, dt) => {
    const baseT = getProgress();
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    const pos = new THREE.Vector3();
    const tangent = new THREE.Vector3();
    for (let i = 0; i < count; i++) {
      const tt = (baseT + (i / count) * 0.25) % 1; // next 25% of rail
      curve.getPoint(tt, pos);
      curve.getTangent(tt, tangent).normalize();
      // Position slightly above ground and with a tiny bob
      pos.y = -0.52 + Math.sin((i + performance.now() * 0.002) % (Math.PI * 2)) * 0.01;
      // Orient cone along tangent (default cone points +Z now)
      q.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tangent);
      m.compose(pos, q, new THREE.Vector3(1, 1, 1));
      inst.current!.setMatrixAt(i, m);
    }
    inst.current!.instanceMatrix.needsUpdate = true;
  });

  return <instancedMesh ref={inst} args={[geom, mat, count]} />;
}

