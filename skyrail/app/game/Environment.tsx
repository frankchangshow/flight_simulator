"use client";
import * as THREE from 'three';
import { useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { getProgress, getRailFrame } from './Rails';

function hash(n: number) {
  const x = Math.sin(n) * 43758.5453123;
  return x - Math.floor(x);
}

function noise2(x: number, y: number) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const h = (ix: number, iy: number) => hash(ix * 374761393 + iy * 668265263);
  const v00 = h(xi, yi);
  const v10 = h(xi + 1, yi);
  const v01 = h(xi, yi + 1);
  const v11 = h(xi + 1, yi + 1);
  const sx = xf * xf * (3 - 2 * xf);
  const sy = yf * yf * (3 - 2 * yf);
  const a = v00 * (1 - sx) + v10 * sx;
  const b = v01 * (1 - sx) + v11 * sx;
  return a * (1 - sy) + b * sy;
}

function fbm(x: number, y: number) {
  let v = 0;
  let amp = 0.5;
  let freq = 0.08;
  for (let i = 0; i < 4; i++) {
    v += amp * noise2(x * freq, y * freq);
    amp *= 0.5;
    freq *= 2.03;
  }
  return v;
}

function makeCloudTexture() {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 8, 32, 32, 28);
  g.addColorStop(0, 'rgba(255,255,255,0.9)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function makeToonRampTexture() {
  // Create a small 1x8 banded gradient map for MeshToonMaterial
  const w = 8, h = 1;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d')!;
  const colors = [
    '#0e1230', '#18235a', '#1f3e78', '#256e8a', '#2ea2a8', '#6cd3a6', '#f2d479', '#f69ac2'
  ];
  for (let i = 0; i < w; i++) {
    ctx.fillStyle = colors[i] ?? '#ffffff';
    ctx.fillRect(i, 0, 1, h);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function useLowFx() {
  return useMemo(() => {
    if (typeof window === 'undefined') return false;
    const p = new URLSearchParams(window.location.search);
    return p.get('lowfx') === '1';
  }, []);
}

export default function Environment() {
  const { scene } = useThree();
  const grad = useMemo(makeToonRampTexture, []);
  const lowfx = useLowFx();
  const cloudTex = useMemo(makeCloudTexture, []);

  const terrain = useMemo(() => {
    const w = 240;
    const h = 240;
    const res = 120; // grid resolution
    const geom = new THREE.PlaneGeometry(w, h, res, res);
    geom.rotateX(-Math.PI / 2);
    const pos = geom.attributes.position as THREE.BufferAttribute;
    let minY = Infinity;
    let maxY = -Infinity;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const valley = Math.exp(-Math.pow(x * 0.25, 2)) * -1.8; // canyon centerline
      const n = fbm(x + 100, z + 200);
      const island = Math.max(0, n - 0.45) * 5.0; // pop islands up
      const y = valley + island + fbm(x * 1.2, z * 1.2) * 0.6;
      pos.setY(i, y);
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    pos.needsUpdate = true;
    geom.computeVertexNormals();
    // Vertex colors for contrast/texture
    const normals = geom.getAttribute('normal') as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    const cLow = new THREE.Color('#1b5e20');   // deep green
    const cMid = new THREE.Color('#2e7d32');   // grassy
    const cHigh = new THREE.Color('#66bb6a');  // bright lime green
    const cPeak = new THREE.Color('#e6f5c5');  // pale peak
    const cRock = new THREE.Color('#a1887f');  // warm rock
    const tmp = new THREE.Color();
    const range = Math.max(1e-3, maxY - minY);
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const hN = (y - minY) / range; // 0..1 height
      // height-based gradient
      let base: THREE.Color;
      if (hN < 0.33) base = cLow.clone().lerp(cMid, hN / 0.33);
      else if (hN < 0.66) base = cMid.clone().lerp(cHigh, (hN - 0.33) / 0.33);
      else base = cHigh.clone().lerp(cPeak, (hN - 0.66) / 0.34);
      // slope detection (more rock on steeper areas)
      const ny = normals.getY(i);
      const slope = Math.min(1, Math.max(0, Math.pow(1 - ny, 1.5)));
      tmp.copy(base).lerp(cRock, slope * 0.55);
      // subtle variation
      const v = fbm(x * 0.7, z * 0.7);
      let brighten = (v - 0.5) * 0.25;
      if (hN > 0.7) brighten += (hN - 0.7) * 0.2; // extra lift on peaks
      tmp.offsetHSL(0, 0, brighten);
      colors[i * 3 + 0] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    }
    geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return { geom, sizeZ: h };
  }, []);

  const clouds = useMemo(() => {
    const group = new THREE.Group();
    const count = lowfx ? 10 : 30;
    for (let i = 0; i < count; i++) {
      const s = 3 + Math.random() * 5;
      const palette = ['#ffffff', '#ffe6b8', '#ffd6e7', '#d6f0ff'];
      const pick = palette[Math.floor(Math.random() * palette.length)];
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTex, transparent: true, depthWrite: false, color: new THREE.Color(pick) }));
      (sp.material as THREE.SpriteMaterial).opacity = lowfx ? 0.4 : 0.55;
      sp.scale.set(s, s, 1);
      sp.position.set((Math.random() - 0.5) * 120, 8 + Math.random() * 4, -40 - Math.random() * 160);
      group.add(sp);
    }
    return group;
  }, [cloudTex, lowfx]);

  const terrainMat = useMemo(() => {
    // Use toon shading with a vivid banded gradient and vertex colors for albedo
    const m = new THREE.MeshToonMaterial({ vertexColors: true });
    const ramp = makeToonRampTexture();
    ramp.minFilter = THREE.NearestFilter;
    ramp.magFilter = THREE.NearestFilter;
    (m as any).gradientMap = ramp;
    return m;
  }, []);

  // Tiled terrain root (three repeating tiles along Z)
  const terrainRoot = useRef<THREE.Group>(null);
  const tileA = useMemo(() => new THREE.Mesh(terrain.geom, terrainMat), [terrain.geom, terrainMat]);
  const tileB = useMemo(() => new THREE.Mesh(terrain.geom, terrainMat), [terrain.geom, terrainMat]);
  const tileC = useMemo(() => new THREE.Mesh(terrain.geom, terrainMat), [terrain.geom, terrainMat]);
  // Bold edges overlay
  const edges = useMemo(() => new THREE.EdgesGeometry(terrain.geom, 30), [terrain.geom]);
  const edgeMat = useMemo(() => new THREE.LineBasicMaterial({ color: '#0a140f', transparent: true, opacity: 0.35 }), []);
  useMemo(() => {
    const addEdges = (mesh: THREE.Mesh) => { const l = new THREE.LineSegments(edges, edgeMat); mesh.add(l); };
    addEdges(tileA); addEdges(tileB); addEdges(tileC);
  }, [edges, edgeMat, tileA, tileB, tileC]);

  useMemo(() => {
    // Add clouds once
    scene.add(clouds);
    return () => { scene.remove(clouds); };
  }, [scene, clouds]);

  useFrame((_s, dt) => {
    // Gentle drift for clouds
    clouds.position.z += dt * 2;
    if (clouds.position.z > 0) clouds.position.z = -60;
    // Recenter terrain tiles around current rail position (tile along Z)
    if (terrainRoot.current) {
      const { pos } = getRailFrame(getProgress());
      const sizeZ = terrain.sizeZ;
      const k = Math.round(pos.z / sizeZ);
      terrainRoot.current.position.z = k * sizeZ;
    }
  });

  return (
    <group>
      {/* Tiled terrain: three repeated segments to avoid edge pop */}
      <group ref={terrainRoot} position={[0, 0, 0]}>
        <primitive object={tileA} position={[0, -0.6, -terrain.sizeZ]} castShadow receiveShadow />
        <primitive object={tileB} position={[0, -0.6, 0]} castShadow receiveShadow />
        <primitive object={tileC} position={[0, -0.6, terrain.sizeZ]} castShadow receiveShadow />
      </group>
      {/* Water plane for horizon contrast */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.2, 0]} receiveShadow>
        <planeGeometry args={[1200, 1600, 1, 1]} />
        <meshStandardMaterial color="#1b6eea" roughness={0.7} metalness={0.05} />
      </mesh>
    </group>
  );
}
