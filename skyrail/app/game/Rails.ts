import * as THREE from 'three';
import track from '@/data/track.json';

export type RailPoint = [number, number, number];

const points: THREE.Vector3[] = (track.points as RailPoint[] | undefined)?.map(([x, y, z]) => new THREE.Vector3(x, y, z))
  ?? [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, 10)];

const curve = new THREE.CatmullRomCurve3(points, false, 'catmullrom', 0.5);
const curveLength = curve.getLength();

let tProgress = 0; // 0..1 along the curve
let unitsPerSecond = 15; // movement speed along the curve in world units/sec (slowed by half)
let speedMultiplier = 1; // dynamic multiplier (e.g., boost)
let loop = true;

export function setSpeed(units: number) {
  unitsPerSecond = Math.max(0, units);
}

export function setLoop(v: boolean) {
  loop = v;
}

export function getProgress() {
  return tProgress;
}

export function setProgress(t: number) {
  tProgress = THREE.MathUtils.clamp(t, 0, 1);
}

export function setSpeedMultiplier(m: number) {
  speedMultiplier = Math.max(0, m);
}

export function getSpeedMultiplier() {
  return speedMultiplier;
}

// Advance along the rail according to dt (seconds). Returns new progress t (0..1).
export function advance(dt: number): number {
  const dtT = curveLength > 0 ? (unitsPerSecond * speedMultiplier * dt) / curveLength : 0;
  tProgress += dtT;
  if (loop) {
    tProgress = THREE.MathUtils.euclideanModulo(tProgress, 1);
  } else {
    tProgress = THREE.MathUtils.clamp(tProgress, 0, 1);
  }
  return tProgress;
}

export function getRailFrame(t: number) {
  // Ensure t is within [0,1)
  const tt = THREE.MathUtils.euclideanModulo(t, 1);
  const pos = curve.getPoint(tt);
  const fwd = curve.getTangent(tt).normalize();

  // Build a stable frame using a world-up hint and Gram-Schmidt
  const worldUp = new THREE.Vector3(0, 1, 0);
  let right = new THREE.Vector3().crossVectors(fwd, worldUp);
  if (right.lengthSq() < 1e-8) {
    // If fwd nearly parallel to worldUp, pick a different hint
    worldUp.set(0, 0, 1);
    right = new THREE.Vector3().crossVectors(fwd, worldUp);
  }
  right.normalize();
  const up = new THREE.Vector3().crossVectors(right, fwd).normalize();

  return { pos, fwd, up, right };
}

export function getCurve() {
  return curve;
}
