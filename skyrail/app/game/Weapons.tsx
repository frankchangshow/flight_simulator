"use client";
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { useHudStore } from '@/lib/store';
import { getWeakpoints } from './Enemies';
import * as audio from '@/lib/audio';
import { addProjectile } from './State';
import { balance, PROJECTILE_SPEED, PROJECTILE_TTL, RETICLE_ASSIST_PX, RETICLE_MAX_BEND_DEG } from '@/lib/balance';

const SPEED = PROJECTILE_SPEED; // units/s
const LIFETIME = PROJECTILE_TTL; // seconds

export function fireAtReticle(
  camera: THREE.Camera,
  ndc: { x: number; y: number },
  muzzle: THREE.Vector3,
  viewport: { width: number; height: number },
  aimAssistObjects: THREE.Object3D[]
) {
  const ray = new THREE.Raycaster();
  ray.setFromCamera(new THREE.Vector2(ndc.x, ndc.y), camera as THREE.PerspectiveCamera);
  const dir = ray.ray.direction.clone().normalize();

  // Aim assist: nearest weakpoint within RETICLE_ASSIST_PX and bend up to RETICLE_MAX_BEND_DEG
  let bestObj: THREE.Object3D | null = null;
  let bestDist = 1e9;
  const tmp = new THREE.Vector3();
  const toPixels = (v: THREE.Vector3) => {
    const ndc = v.clone().project(camera);
    return {
      x: (ndc.x * 0.5 + 0.5) * viewport.width,
      y: (-ndc.y * 0.5 + 0.5) * viewport.height,
    };
  };

  const retPx = {
    x: (ndc.x * 0.5 + 0.5) * viewport.width,
    y: (-ndc.y * 0.5 + 0.5) * viewport.height,
  };

  for (const obj of aimAssistObjects) {
    obj.getWorldPosition(tmp);
    const px = toPixels(tmp);
    const d = Math.hypot(px.x - retPx.x, px.y - retPx.y);
    if (d < bestDist) {
      bestDist = d;
      bestObj = obj;
    }
  }

  if (bestObj && bestDist <= RETICLE_ASSIST_PX) {
    const target = bestObj.getWorldPosition(new THREE.Vector3());
    const desired = target.clone().sub(muzzle).normalize();
    const maxAngle = THREE.MathUtils.degToRad(RETICLE_MAX_BEND_DEG);
    // Rotate dir towards desired by at most maxAngle
    const dot = THREE.MathUtils.clamp(dir.dot(desired), -1, 1);
    const angle = Math.acos(dot);
    if (angle <= maxAngle) {
      dir.copy(desired);
    } else if (angle > 1e-6) {
      const axis = new THREE.Vector3().crossVectors(dir, desired);
      if (axis.lengthSq() < 1e-10) {
        // Pick any stable perpendicular axis if vectors are colinear
        axis.set(0, 1, 0).cross(dir);
        if (axis.lengthSq() < 1e-10) axis.set(1, 0, 0).cross(dir);
      }
      axis.normalize();
      const q = new THREE.Quaternion().setFromAxisAngle(axis, maxAngle);
      dir.applyQuaternion(q).normalize();
    }
  }

  const velocity = dir.multiplyScalar(SPEED);
  return { position: muzzle.clone(), velocity };
}

// Simple shared projectile mesh pool
const POOL: THREE.Mesh[] = [];

export function releaseProjectile(mesh: THREE.Mesh) {
  mesh.visible = false;
  POOL.push(mesh);
}

function acquireProjectile(scene: THREE.Scene) {
  const mesh = POOL.pop();
  if (mesh) {
    mesh.visible = true;
    return mesh;
  }
  const geom = new THREE.SphereGeometry(0.14, 14, 14);
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: false, opacity: 1 });
  const m = new THREE.Mesh(geom, mat);
  // Add a thin white outline using edges
  const edges = new THREE.EdgesGeometry(geom);
  const lineMat = new THREE.LineBasicMaterial({ color: 0x000000 });
  const outline = new THREE.LineSegments(edges, lineMat);
  m.add(outline);
  scene.add(m);
  return m;
}

export default function Weapons({ getMuzzleWorld }: { getMuzzleWorld: () => THREE.Vector3 | undefined }) {
  const { camera, scene, size } = useThree();
  const ndc = useHudStore((s) => s.reticleNDC);
  const cooldown = useRef(0);
  const firing = useRef(false);
  // Lock-on state
  const locked = useRef<THREE.Object3D[]>([]);
  const lockedSet = useRef<Set<THREE.Object3D>>(new Set());
  const lockFx = useRef<Map<THREE.Object3D, THREE.Object3D>>(new Map());

  useEffect(() => {
    const onMouse = (e: MouseEvent) => {
      if (e.type === 'mousedown' && e.button === 0) {
        firing.current = true;
        // Clear locks and FX
        for (const fx of lockFx.current.values()) scene.remove(fx);
        lockFx.current.clear();
        locked.current = [];
        lockedSet.current.clear();
        useHudStore.getState().setLockCount(0);
      }
      if (e.type === 'mouseup' && e.button === 0) {
        // Release: fire homing to locked
        firing.current = false;
        if (locked.current.length > 0) {
          const phase = useHudStore.getState().beatPhase;
          // Beat window around phase ~0
          const window = 0.12; // +-12% of cycle
          const onBeat = Math.min(phase, 1 - phase) <= window;
          const perTarget = onBeat ? 2 : 1;
          const turnRate = onBeat ? 540 : 360;
          const speed = 70;
          const muzzle = getMuzzleWorld();
          if (muzzle) {
            for (const t of locked.current) {
              for (let k = 0; k < perTarget; k++) {
                // Distinct homing projectile (cyan, emissive)
                const geom = new THREE.SphereGeometry(0.18, 16, 16);
                const mat = new THREE.MeshStandardMaterial({ color: 0x7ff7ff, emissive: 0x66ddff, emissiveIntensity: 0.9 });
                const proj = new THREE.Mesh(geom, mat);
                scene.add(proj);
                proj.position.copy(muzzle);
                const dir = new THREE.Vector3().subVectors(t.getWorldPosition(new THREE.Vector3()), muzzle).normalize();
                addProjectile({ mesh: proj, vel: dir.multiplyScalar(speed), life: 2.5, radius: 0.2, friendly: true, target: t, turnRateDeg: turnRate, speedConst: speed, damage: onBeat ? 2 : 1 });
              }
            }
            audio.playHoming?.();
          }
        }
        for (const fx of lockFx.current.values()) scene.remove(fx);
        lockFx.current.clear();
        locked.current = [];
        lockedSet.current.clear();
        useHudStore.getState().setLockCount(0);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        if (e.type === 'keydown') firing.current = true;
        else firing.current = false;
      }
    };
    window.addEventListener('mousedown', onMouse);
    window.addEventListener('mouseup', onMouse);
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKey);
    return () => {
      window.removeEventListener('mousedown', onMouse);
      window.removeEventListener('mouseup', onMouse);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKey);
    };
  }, []);

  useFrame((_s, dt) => {
    // Update cooldown
    cooldown.current = Math.max(0, cooldown.current - dt);

    // Lock acquisition while holding
    if (firing.current) {
      const aim = getWeakpoints();
      const cap = Math.max(1, balance.player.lockOnTargets);
      // project each weakpoint to screen and measure pixel distance
      const best: { obj: THREE.Object3D; px: number }[] = [];
      const retPx = { x: (ndc.x * 0.5 + 0.5) * size.width, y: (-ndc.y * 0.5 + 0.5) * size.height };
      for (const obj of aim) {
        const v = obj.getWorldPosition(new THREE.Vector3()).project(camera);
        const px = { x: (v.x * 0.5 + 0.5) * size.width, y: (-v.y * 0.5 + 0.5) * size.height };
        const d = Math.hypot(px.x - retPx.x, px.y - retPx.y);
        best.push({ obj, px: d });
      }
      best.sort((a, b) => a.px - b.px);
      for (const it of best) {
        if (locked.current.length >= cap) break;
        if (it.px > 80) break; // within 80 px of reticle
        if (!lockedSet.current.has(it.obj)) {
          locked.current.push(it.obj);
          lockedSet.current.add(it.obj);
          // Add lock FX (billboard brackets)
          const s = 0.9;
          const shape = new THREE.Shape(); // simple square border using LineSegments
          const g = new THREE.BufferGeometry();
          const pts = new Float32Array([
            -s, -s, 0,  -s*0.6, -s, 0,
             s, -s, 0,   s, -s*0.6, 0,
            -s,  s, 0,  -s*0.6,  s, 0,
             s,  s, 0,   s,  s*0.6, 0,
            -s, -s, 0,  -s, -s*0.6, 0,
            -s,  s, 0,  -s,  s*0.6, 0,
             s, -s, 0,   s, -s*0.6, 0,
             s,  s, 0,   s,  s*0.6, 0,
          ]);
          g.setAttribute('position', new THREE.BufferAttribute(pts, 3));
          const mat = new THREE.LineBasicMaterial({ color: 0xffffff });
          const lines = new THREE.LineSegments(g, mat);
          const fx = new THREE.Group();
          fx.add(lines);
          fx.userData.__target = it.obj;
          scene.add(fx);
          lockFx.current.set(it.obj, fx);
          audio.playLock?.();
        }
      }
      useHudStore.getState().setLockCount(locked.current.length);
      // Update FX to follow targets and face camera
      for (const [obj, fx] of lockFx.current) {
        if (!lockedSet.current.has(obj)) { scene.remove(fx); lockFx.current.delete(obj); continue; }
        const wp = obj.getWorldPosition(new THREE.Vector3());
        fx.position.copy(wp);
        fx.lookAt(camera.position);
        const pulse = 1 + Math.sin(performance.now() * 0.01) * 0.05;
        fx.scale.setScalar(pulse);
      }
    }
  });

  return null;
}
