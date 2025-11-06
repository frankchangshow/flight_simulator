"use client";
import { useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { addEnemy, addProjectile, getEnemies, getProjectiles, removeEnemy, removeProjectile, findWeakpoints } from './State';

export { findWeakpoints as getWeakpoints } from './State';

type Formation = 'v' | 'line';

export function spawnFormation(type: Formation, count: number, speed = 10, baseZ?: number, baseY?: number) {
  const spacing = 2.2;
  for (let i = 0; i < count; i++) {
    const group = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.6, 0),
      new THREE.MeshStandardMaterial({ color: 0xff5555, metalness: 0.1, roughness: 0.6 })
    );
    group.add(body);
    const weak = new THREE.Object3D();
    weak.position.set(0, 0.6, 0);
    group.add(weak);

    let x = 0;
    let y = baseY ?? ((Math.random() * 1.8) - 0.6);
    if (type === 'line') {
      x = (i - (count - 1) / 2) * spacing;
    } else if (type === 'v') {
      const side = i % 2 === 0 ? 1 : -1;
      const row = Math.floor(i / 2);
      x = side * (row + 1) * spacing * 0.9;
      y += row * -0.35;
    }
    y += (Math.random() - 0.5) * 0.6;

    const z0 = baseZ ?? -30;
    group.position.set(x, y, z0 - i * 2);

    const enemy = addEnemy({ group, weakpoint: weak, radius: 0.8, hp: 2 });
    // Attach transient properties for movement
    (group as any).__vel = new THREE.Vector3(0, 0, speed);
    (group as any).__enemyId = enemy.id;
  }
}

export function spawnTurret(opts: { pos: [number, number, number]; shoot: 'slow' | 'medium' }) {
  const group = new THREE.Group();
  group.position.set(opts.pos[0], opts.pos[1], opts.pos[2]);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.8, 12), new THREE.MeshStandardMaterial({ color: 0x8888ff }));
  base.rotation.x = Math.PI / 2;
  group.add(base);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.8, 8), new THREE.MeshStandardMaterial({ color: 0xaad4ff }));
  barrel.position.set(0, 0, 0.6);
  group.add(barrel);
  const weak = new THREE.Object3D();
  weak.position.set(0, 0.4, 0.6);
  group.add(weak);

  const enemy = addEnemy({ group, weakpoint: weak, radius: 0.8, hp: 4 });
  (group as any).__enemyId = enemy.id;
  (group as any).__turret = { cooldown: 0, rate: opts.shoot === 'slow' ? 0.6 : 1.0 };
}

export default function Enemies() {
  const { scene, camera } = useThree();

  useMemo(() => {
    const list = getEnemies();
    for (const e of list) {
      if (!scene.children.includes(e.group)) scene.add(e.group);
    }
  }, [scene]);

  useFrame((_s, dt) => {
    // Movement and cleanup for enemies
    for (const e of getEnemies()) {
      if (!scene.children.includes(e.group)) scene.add(e.group);
      const g = e.group as any;
      const vel: THREE.Vector3 | undefined = g.__vel;
      const hov = g.__hover as { left: number } | undefined;
      if (hov && hov.left > 0) {
        hov.left = Math.max(0, hov.left - dt);
        const targetZ = camera.position.z + 10;
        e.group.position.z += (targetZ - e.group.position.z) * Math.min(1, dt * 6);
        e.group.position.y += Math.sin(performance.now() * 0.002 + e.id) * 0.002;
      } else {
        if (vel) e.group.position.addScaledVector(vel, dt);
        if (e.group.position.z < camera.position.z + 14 && e.group.position.z > camera.position.z + 6) {
          g.__hover = { left: 2.0 };
        }
      }
      const t = g.__turret as { cooldown: number; rate: number } | undefined;
      if (t) {
        t.cooldown = Math.max(0, t.cooldown - dt);
        if (t.cooldown <= 0) {
          // Fire towards player (fallback to camera)
          const playerObj = scene.getObjectByName('player');
          const targetPos = playerObj?.getWorldPosition(new THREE.Vector3()) ?? camera.position.clone();
          const dir = new THREE.Vector3().subVectors(targetPos, e.group.getWorldPosition(new THREE.Vector3())).normalize();
          const geom = new THREE.SphereGeometry(0.13, 14, 14);
          const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
          const bullet = new THREE.Mesh(geom, mat);
          const edges = new THREE.EdgesGeometry(geom);
          const lineMat = new THREE.LineBasicMaterial({ color: 0x000000 });
          const outline = new THREE.LineSegments(edges, lineMat);
          bullet.add(outline);
          scene.add(bullet);
          bullet.position.copy(e.group.getWorldPosition(new THREE.Vector3()));
          addProjectile({ mesh: bullet, vel: dir.multiplyScalar(9), life: 4, radius: 0.18, friendly: false });
          t.cooldown = 1 / t.rate + Math.random() * 0.2;
        }
      }
    }

    // Update projectiles owned by enemies here? Systems handles movement globally; keep here minimal.

    // Remove enemies far behind camera
    for (const e of [...getEnemies()]) {
      if (e.group.position.z < camera.position.z - 50) {
        scene.remove(e.group);
        removeEnemy(e.id);
      }
    }
  });

  return null;
}
