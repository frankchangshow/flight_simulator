"use client";
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { getEnemies, getProjectiles, removeProjectile, removeEnemy, getRings, removeRing } from './State';
import { releaseProjectile } from './Weapons';
import * as audio from '@/lib/audio';
import { useEffect, useRef } from 'react';
import { useAbilityStore, useHudStore } from '@/lib/store';
import { balance, BOOST_SPEED_MULT, ROLL_DURATION, ROLL_IFRAMES } from '@/lib/balance';
import { setSpeedMultiplier, setProgress } from './Rails';
import { applyUpgrades, load as loadSave, save as saveSave } from '@/lib/save';

export default function Systems({ getPlayer }: { getPlayer: () => THREE.Object3D | null }) {
  const { scene } = useThree();
  const setBoostCd = useAbilityStore((s) => s.setBoostCooldownLeft);
  const setRollCd = useAbilityStore((s) => s.setRollCooldownLeft);
  const setRollAngle = useAbilityStore((s) => s.setRollAngle);
  const setCoins = useHudStore((s) => s.setCoins);
  const setScore = useHudStore((s) => s.setScore);

  // Timers/state (seconds)
  const nowRef = useRef(0);
  const boostTimeLeft = useRef(0);
  const boostCooldownLeft = useRef(0);
  const rollElapsed = useRef(0); // 0..ROLL.duration while active
  const rollCooldownLeft = useRef(0);
  const invulUntil = useRef(0);
  const shakeLeft = useRef(0);
  const shakeAmp = useRef(0);
  const flashLeft = useRef(0);
  // Beat clock
  const beatT = useRef(0);
  // Simple particle system for explosions
  type Particle = { mesh: THREE.Mesh; vel: THREE.Vector3; life: number };
  const particles = useRef<Particle[]>([]);
  const pGeom = useRef(new THREE.SphereGeometry(0.05, 6, 6));

  function spawnExplosion(pos: THREE.Vector3) {
    const count = 18;
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(
        pGeom.current,
        new THREE.MeshBasicMaterial({ color: i % 3 === 0 ? 0xffaa55 : 0xff5566, transparent: true, opacity: 0.9 })
      );
      m.position.copy(pos);
      const dir = new THREE.Vector3(Math.random() * 2 - 1, Math.random() * 1.2, Math.random() * 2 - 1).normalize();
      const speed = 6 + Math.random() * 6;
      particles.current.push({ mesh: m, vel: dir.multiplyScalar(speed), life: 0.6 + Math.random() * 0.2 });
      scene.add(m);
    }
  }

  function damagePlayer() {
    if (nowRef.current < invulUntil.current) return;
    const cur = useHudStore.getState().lives;
    if (cur <= 0) return;
    useHudStore.getState().setLives(cur - 1);
    invulUntil.current = nowRef.current + 1.0; // brief i-frames after damage
    audio.playHit?.();
    // Trigger screen shake and flash
    shakeLeft.current = 0.35;
    shakeAmp.current = 1.0;
    useHudStore.getState().setShake(shakeAmp.current);
    flashLeft.current = 0.18;
    useHudStore.getState().setHitFlash(1);
  }

  function restartLevel(playerObj?: THREE.Object3D | null) {
    // Player remains hidden until reset completes
    // Clear all projectiles
    for (const p of [...getProjectiles()]) {
      if (p.friendly && p.mesh instanceof THREE.Mesh) releaseProjectile(p.mesh);
      else scene.remove(p.mesh);
      removeProjectile(p.id);
    }
    // Clear enemies
    for (const e of [...getEnemies()]) {
      scene.remove(e.group);
      removeEnemy(e.id);
    }
    // Clear rings
    for (const r of [...getRings()]) {
      scene.remove(r.mesh);
      removeRing(r.id);
    }
    // Reset timers and abilities
    boostTimeLeft.current = 0;
    boostCooldownLeft.current = 0;
    rollElapsed.current = 0;
    rollCooldownLeft.current = 0;
    invulUntil.current = nowRef.current + 1.0;
    setBoostCd(0);
    setRollCd(0);
    setRollAngle(0);
    setSpeedMultiplier(1);
    // Reset rail progress and waves
    setProgress(0);
    const curTick = useHudStore.getState().restartTick;
    useHudStore.getState().setRestartTick(curTick + 1);
    // Ensure player is visible after brief delay
    if (playerObj) {
      setTimeout(() => { (playerObj as any).visible = true; }, 50);
    }
  }

  // Input handlers
  useEffect(() => {
    // Initialize HUD coins from save
    try {
      applyUpgrades();
      const sv = loadSave();
      setCoins(sv.coins);
      // Update lives from shield pips (base 3)
      const baseLives = 3 + balance.player.shieldPips;
      useHudStore.getState().setLives(baseLives);
    } catch {}

    const onKeyDown = (e: KeyboardEvent) => {
      // Boost on Left Shift
      if (e.code === 'ShiftLeft') {
        if (boostCooldownLeft.current <= 0 && boostTimeLeft.current <= 0) {
          boostTimeLeft.current = balance.abilities.boostDuration;
          boostCooldownLeft.current = balance.abilities.boostCooldown;
          invulUntil.current = Math.max(invulUntil.current, nowRef.current + 0.3);
          audio.playBoost?.();
        }
      }
      // Barrel roll on B
      if (e.code === 'KeyB') {
        if (rollCooldownLeft.current <= 0 && rollElapsed.current <= 0) {
          rollElapsed.current = 0.0001; // start roll
          rollCooldownLeft.current = balance.abilities.rollCooldown;
          invulUntil.current = Math.max(invulUntil.current, nowRef.current + ROLL_IFRAMES);
          audio.playPickup?.();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useFrame((_s, dt) => {
    // Beat phase update
    const bpm = useHudStore.getState().beatBPM;
    const spb = 60 / bpm;
    beatT.current = (beatT.current + dt) % spb;
    const phase = beatT.current / spb; // 0..1
    useHudStore.getState().setBeatPhase(phase);
    // Advance global timers
    nowRef.current += dt;
    if (boostCooldownLeft.current > 0) {
      boostCooldownLeft.current = Math.max(0, boostCooldownLeft.current - dt);
    }
    if (rollCooldownLeft.current > 0) {
      rollCooldownLeft.current = Math.max(0, rollCooldownLeft.current - dt);
    }
    // Boost active timer + speed multiplier
    if (boostTimeLeft.current > 0) {
      boostTimeLeft.current = Math.max(0, boostTimeLeft.current - dt);
      setSpeedMultiplier(BOOST_SPEED_MULT);
    } else {
      setSpeedMultiplier(1);
    }
    // Publish cooldowns to HUD
    setBoostCd(boostCooldownLeft.current);
    setRollCd(rollCooldownLeft.current);

    // Update barrel roll angle and publish
    if (rollElapsed.current > 0) {
      rollElapsed.current += dt;
      const t = Math.min(1, rollElapsed.current / ROLL_DURATION);
      const angle = t * Math.PI * 2; // 360°
      setRollAngle(angle);
      if (t >= 1) {
        rollElapsed.current = 0;
        setRollAngle(0);
      }
    }
    // Move projectiles and expire
    for (const p of [...getProjectiles()]) {
      p.life -= dt;
      if (p.life <= 0) {
        if (p.friendly && p.mesh instanceof THREE.Mesh) {
          // Keep in scene but hide for reuse
          releaseProjectile(p.mesh);
        } else {
          scene.remove(p.mesh);
        }
        removeProjectile(p.id);
        continue;
      }
      // Homing steering if configured
      if (p.target && p.turnRateDeg && p.speedConst) {
        const desired = new THREE.Vector3().subVectors(p.target.getWorldPosition(new THREE.Vector3()), p.mesh.position).normalize();
        const curDir = p.vel.clone().normalize();
        const maxAng = THREE.MathUtils.degToRad(p.turnRateDeg) * dt;
        const dot = THREE.MathUtils.clamp(curDir.dot(desired), -1, 1);
        const ang = Math.acos(dot);
        if (ang > 1e-5) {
          const axis = new THREE.Vector3().crossVectors(curDir, desired);
          if (axis.lengthSq() < 1e-8) axis.set(0, 1, 0).cross(curDir).normalize(); else axis.normalize();
          const q = new THREE.Quaternion().setFromAxisAngle(axis, Math.min(maxAng, ang));
          curDir.applyQuaternion(q);
        }
        p.vel.copy(curDir.multiplyScalar(p.speedConst));
      }
      p.mesh.position.addScaledVector(p.vel, dt);
    }

    // Update particles
    for (let i = particles.current.length - 1; i >= 0; i--) {
      const part = particles.current[i];
      part.life -= dt;
      if (part.life <= 0) {
        scene.remove(part.mesh);
        particles.current.splice(i, 1);
      } else {
        part.mesh.position.addScaledVector(part.vel, dt);
        const mat = part.mesh.material as THREE.MeshBasicMaterial;
        mat.opacity = Math.max(0, part.life / 0.8);
      }
    }

    // Update camera shake + flash
    if (shakeLeft.current > 0) {
      shakeLeft.current = Math.max(0, shakeLeft.current - dt);
      // Ease out amplitude
      const a = shakeAmp.current * (shakeLeft.current / 0.35);
      useHudStore.getState().setShake(a);
    } else {
      if (useHudStore.getState().shake !== 0) useHudStore.getState().setShake(0);
    }
    if (flashLeft.current > 0) {
      flashLeft.current = Math.max(0, flashLeft.current - dt);
      useHudStore.getState().setHitFlash(flashLeft.current / 0.18);
    } else {
      if (useHudStore.getState().hitFlash !== 0) useHudStore.getState().setHitFlash(0);
    }

    // Collisions: projectile ↔ enemy (friendly projectiles)
    for (const p of getProjectiles()) {
      if (!p.friendly) continue;
      for (const e of getEnemies()) {
        const d = e.group.position.distanceTo(p.mesh.position);
        if (d <= e.radius + p.radius) {
          // hit
          e.hp -= Math.max(1, p.damage ?? 1);
          p.life = 0; // mark for removal next tick
          audio.playHit?.();
          if (e.hp <= 0) {
            // kill
            scene.remove(e.group);
            removeEnemy(e.id);
            audio.playExplosion?.();
            spawnExplosion(e.group.position.clone());
            const sv = loadSave();
            sv.coins += 10;
            saveSave(sv);
            setCoins(sv.coins);
            // Increment score by 100
            const cur = useHudStore.getState().score;
            setScore(cur + 100);
          }
          break;
        }
      }
    }

    // Collisions: enemyBullet ↔ player (with i-frames + bullet cancel)
    const player = getPlayer();
    if (player) {
      const pr = 0.6;
      for (const p of getProjectiles()) {
        if (p.friendly) continue;
        const d = player.position.distanceTo(p.mesh.position);
        if (d <= pr + p.radius) {
          // If in i-frames, cancel projectile without damage
          if (nowRef.current < invulUntil.current) {
            p.life = 0;
            audio.playHit?.();
          } else {
            p.life = 0;
            damagePlayer();
          }
        }
      }
    }

    // Collisions: player ↔ enemy (crash)
    if (player) {
      const pr = 0.6;
      for (const e of [...getEnemies()]) {
        const d = player.position.distanceTo(e.group.position);
        if (d <= pr + e.radius) {
          // Crash: damage player and destroy enemy
          damagePlayer();
          // Explosion at enemy and player
          spawnExplosion(e.group.position.clone());
          spawnExplosion(player.position.clone());
          audio.playExplosion?.();
          scene.remove(e.group);
          removeEnemy(e.id);
          // Hide player briefly and restart level
          (player as any).visible = false;
          setTimeout(() => restartLevel(player), 500);
        }
      }
    }

    // Collisions: player ↔ ring
    for (const r of [...getRings()]) {
      const player = getPlayer();
      if (!player) break;
      const d = player.position.distanceTo(r.mesh.position);
      const magnet = balance.player.magnetRadius || 0;
      if (d <= 0.8 + r.radius + magnet) {
        scene.remove(r.mesh);
        removeRing(r.id);
        const sv = loadSave();
        sv.coins += 5;
        saveSave(sv);
        setCoins(sv.coins);
        audio.playRing?.();
      }
    }
  });

  return null;
}
