"use client";
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { Sky } from '@react-three/drei';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { OutlinePass } from 'three/examples/jsm/postprocessing/OutlinePass.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';
import { advance, getRailFrame } from './Rails';
import Player, { type PlayerHandle } from './Player';
import Weapons from './Weapons';
import Enemies from './Enemies';
import Waves from './Waves';
import Systems from './Systems';
import { useHudStore } from '@/lib/store';
import Environment from './Environment';
import RailGuide from './RailGuide';
import GroundRibbon from './GroundRibbon';
import ArrowPips from './ArrowPips';

function useLowFx() {
  return useMemo(() => {
    if (typeof window === 'undefined') return false;
    const p = new URLSearchParams(window.location.search);
    return p.get('lowfx') === '1';
  }, []);
}

function Effects({ target }: { target?: THREE.Object3D | null }) {
  const lowfx = useLowFx();
  const { gl, scene, camera, size } = useThree();
  const composer = useRef<EffectComposer | null>(null);
  const outline = useRef<OutlinePass | null>(null);

  useEffect(() => {
    if (lowfx) return; // skip setup
    const comp = new EffectComposer(gl);
    gl.autoClear = false;
    comp.addPass(new RenderPass(scene, camera));

    const ol = new OutlinePass(new THREE.Vector2(size.width, size.height), scene, camera);
    ol.edgeStrength = 3.0;
    ol.edgeGlow = 0.0;
    ol.visibleEdgeColor.set('#ffffff');
    ol.hiddenEdgeColor.set('#000000');
    if (target) ol.selectedObjects = [target];
    comp.addPass(ol);
    outline.current = ol;

    const smaa = new SMAAPass(size.width, size.height);
    comp.addPass(smaa);

    composer.current = comp;
    return () => {
      comp.dispose();
      composer.current = null;
      outline.current = null;
    };
  }, [gl, scene, camera, size.width, size.height, lowfx, target]);

  useEffect(() => {
    if (!outline.current) return;
    outline.current.setSize(size.width, size.height);
  }, [size.width, size.height]);

  useEffect(() => {
    if (!outline.current) return;
    outline.current.selectedObjects = target ? [target] : [];
  }, [target]);

  useFrame(() => {
    if (!lowfx && composer.current) composer.current.render();
  }, 1);

  return null;
}

// Player is now defined in Player.tsx and driven by rail progress

function ChaseCamera({ onProgress }: { onProgress?: (t: number) => void }) {
  const { camera } = useThree();
  const desired = useRef(new THREE.Vector3());
  const look = useRef(new THREE.Vector3());
  const shake = useHudStore((s) => s.shake);
  useFrame((_s, dt) => {
    const t = advance(dt);
    const { pos, fwd, up } = getRailFrame(t);
    const worldUp = new THREE.Vector3(0, 1, 0);
    desired.current.copy(pos)
      .addScaledVector(worldUp, 1.0)
      .addScaledVector(fwd, -6.0);
    // Apply simple screen shake in camera space
    if (shake > 0.0001) {
      const jitter = (amp: number) => (Math.random() * 2 - 1) * amp;
      desired.current.x += jitter(0.15 * shake);
      desired.current.y += jitter(0.10 * shake);
    }
    camera.position.lerp(desired.current, 1 - Math.exp(-dt * 5)); // smooth lag
    look.current.copy(pos).addScaledVector(fwd, 8.0);
    camera.up.set(0, 1, 0);
    camera.lookAt(look.current);
    onProgress?.(t);
  });
  return null;
}

export default function GameCanvas() {
  const playerRef = useRef<PlayerHandle | null>(null);
  const [progress, setProgress] = useState(0);
  const lowfx = useLowFx();
  const setRailProgress = useHudStore((s) => s.setRailProgress);

  return (
    <Canvas
      shadows
      camera={{ position: [3, 2, 6], fov: 50 }}
      gl={{ antialias: !lowfx }}
      style={{ width: '100%', height: '100dvh' }}
    >
      <color attach="background" args={["#0a0f18"]} />
      <fog attach="fog" args={["#0a0f18", 20, 140]} />
      <ambientLight intensity={0.5} />
      <directionalLight position={[5, 6, 3]} intensity={1.4} castShadow />
      <Sky sunPosition={[60, 15, 60]} turbidity={2} rayleigh={0.4} mieCoefficient={0.002} mieDirectionalG={0.7} distance={450000} />

      <group position={[0, 0, 0]}>
        <Player ref={playerRef as any} />
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.5, 0]} receiveShadow>
          <planeGeometry args={[100, 100]} />
          <meshStandardMaterial color="#101826" />
        </mesh>
      </group>

      {!lowfx && <Effects target={playerRef.current?.object ?? null} />}
      <ChaseCamera onProgress={(t) => { setProgress(t); setRailProgress(t); }} />
      <Weapons getMuzzleWorld={() => playerRef.current?.getMuzzleWorld()} />
      <RailGuide />
      <GroundRibbon />
      <ArrowPips />
      <Enemies />
      <Waves />
      <Environment />
      <Systems getPlayer={() => playerRef.current?.object ?? null} />
    </Canvas>
  );
}
