import * as THREE from 'three';

export type Enemy = {
  id: number;
  group: THREE.Group;
  weakpoint?: THREE.Object3D;
  radius: number;
  hp: number;
  alive: boolean;
};

export type Projectile = {
  id: number;
  mesh: THREE.Object3D;
  vel: THREE.Vector3;
  life: number;
  radius: number;
  friendly: boolean; // true = player projectile; false = enemy projectile
  // optional homing behavior
  target?: THREE.Object3D;
  turnRateDeg?: number; // deg/sec toward target
  speedConst?: number; // constant speed magnitude
  damage?: number;
};

export type Ring = {
  id: number;
  mesh: THREE.Object3D;
  radius: number;
};

let nextId = 1;

const enemies: Enemy[] = [];
const projectiles: Projectile[] = [];
const rings: Ring[] = [];

export function addEnemy(e: Omit<Enemy, 'id' | 'alive'>): Enemy {
  const enemy: Enemy = { id: nextId++, alive: true, ...e };
  enemies.push(enemy);
  return enemy;
}

export function removeEnemy(id: number) {
  const i = enemies.findIndex((e) => e.id === id);
  if (i >= 0) enemies.splice(i, 1);
}

export function getEnemies() {
  return enemies;
}

export function addProjectile(p: Omit<Projectile, 'id'>): Projectile {
  const proj: Projectile = { id: nextId++, ...p };
  projectiles.push(proj);
  return proj;
}

export function removeProjectile(id: number) {
  const i = projectiles.findIndex((p) => p.id === id);
  if (i >= 0) projectiles.splice(i, 1);
}

export function getProjectiles() {
  return projectiles;
}

export function addRing(r: Omit<Ring, 'id'>): Ring {
  const ring: Ring = { id: nextId++, ...r };
  rings.push(ring);
  return ring;
}

export function removeRing(id: number) {
  const i = rings.findIndex((r) => r.id === id);
  if (i >= 0) rings.splice(i, 1);
}

export function getRings() {
  return rings;
}

export function findWeakpoints(): THREE.Object3D[] {
  return enemies.map((e) => e.weakpoint ?? e.group);
}
