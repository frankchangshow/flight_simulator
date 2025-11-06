"use client";
import React, { forwardRef, useEffect, useImperativeHandle, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getProgress, getRailFrame } from './Rails';
import { useAbilityStore } from '@/lib/store';
import { BOUNDS_X, BOUNDS_Y, DAMP_TAU } from '@/lib/balance';

export type PlayerHandle = {
  object: THREE.Object3D;
  getMuzzleWorld(out?: THREE.Vector3): THREE.Vector3;
};

const X_MAX = BOUNDS_X;
const Y_MAX = BOUNDS_Y;
// Nudge the ship closer to the ground while following the rail
const GROUND_FOLLOW_OFFSET = -0.6; // negative moves closer to ground
const TAU = DAMP_TAU; // seconds to ~63% towards target

function useKeyAxes() {
  const state = useRef({ left: false, right: false, up: false, down: false });
  useEffect(() => {
    const on = (e: KeyboardEvent, v: boolean) => {
      const k = e.key.toLowerCase();
      if (k === 'a' || e.key === 'ArrowLeft') state.current.left = v;
      if (k === 'd' || e.key === 'ArrowRight') state.current.right = v;
      if (k === 'w' || e.key === 'ArrowUp') state.current.up = v;
      if (k === 's' || e.key === 'ArrowDown') state.current.down = v;
    };
    const kd = (e: KeyboardEvent) => on(e, true);
    const ku = (e: KeyboardEvent) => on(e, false);
    window.addEventListener('keydown', kd);
    window.addEventListener('keyup', ku);
    return () => {
      window.removeEventListener('keydown', kd);
      window.removeEventListener('keyup', ku);
    };
  }, []);
  return state;
}

export const Player = forwardRef<PlayerHandle, JSX.IntrinsicElements['group']>(function Player(props, ref) {
  const group = useRef<THREE.Group>(null!);
  const muzzle = useRef<THREE.Object3D>(null!);
  const axes = useKeyAxes();

  const tmpQ = useMemo(() => new THREE.Quaternion(), []);
  const tmpV = useMemo(() => new THREE.Vector3(), []);

  // Smoothed offsets
  const offset = useRef({ x: 0, y: 0 });

  useImperativeHandle(ref, () => ({
    object: group.current,
    getMuzzleWorld(out?: THREE.Vector3) {
      const v = out ?? new THREE.Vector3();
      muzzle.current.getWorldPosition(v);
      return v;
    }
  }));

  useFrame((s, dt) => {
    const rollAngle = useAbilityStore.getState().rollAngle;
    const { left, right, up, down } = axes.current;
    const targetX = (right ? 1 : 0) - (left ? 1 : 0);
    const targetY = (up ? 1 : 0) - (down ? 1 : 0);
    const tx = THREE.MathUtils.clamp(targetX * X_MAX, -X_MAX, X_MAX);
    const ty = THREE.MathUtils.clamp(targetY * Y_MAX, -Y_MAX, Y_MAX);

    // Exponential damping towards target
    const f = 1 - Math.exp(-dt / TAU);
    offset.current.x += (tx - offset.current.x) * f;
    offset.current.y += (ty - offset.current.y) * f;

    // Rail frame at current progress
    const t = getProgress();
    const { pos, fwd, up: railUp, right: railRight } = getRailFrame(t);

    // Bobbing
    const bob = Math.sin(s.clock.elapsedTime * 1.6) * 0.05;

    // Position with offsets
    const p = tmpV.copy(pos)
      .addScaledVector(railRight, offset.current.x)
      .addScaledVector(railUp, offset.current.y + bob + GROUND_FOLLOW_OFFSET);

    group.current.position.copy(p);

    // Base orientation from rail frame
    group.current.up.copy(railUp);
    group.current.lookAt(tmpV.copy(pos).addScaledVector(fwd, 5));

    // Tilt adjustments: roll with X, pitch with Y
    const roll = THREE.MathUtils.clamp(-offset.current.x * 0.05, -0.4, 0.4);
    const pitch = THREE.MathUtils.clamp(offset.current.y * 0.04, -0.25, 0.25);
    tmpQ.setFromAxisAngle(fwd, roll);
    group.current.quaternion.multiply(tmpQ);
    tmpQ.setFromAxisAngle(railRight, pitch);
    group.current.quaternion.multiply(tmpQ);

    // Additional barrel roll visual rotation
    if (rollAngle !== 0) {
      tmpQ.setFromAxisAngle(fwd, rollAngle);
      group.current.quaternion.multiply(tmpQ);
    }
  });

  return (
    <group ref={group} name="player" {...props}>
      <mesh castShadow>
        <boxGeometry args={[1, 0.5, 2]} />
        <meshStandardMaterial color="#ff9f40" />
      </mesh>
      {/* Muzzle point, slightly ahead of the nose */}
      <object3D ref={muzzle} position={[0, 0, 1.2]} />
    </group>
  );
});

export default Player;
