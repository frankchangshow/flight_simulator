const KEY = 'skyrail-save';

export type SaveData = {
  coins: number;
  upgrades: Record<string, boolean | number>;
};

export function load(): SaveData {
  if (typeof window === 'undefined') return { coins: 0, upgrades: {} };
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { coins: 0, upgrades: {} };
    return JSON.parse(raw) as SaveData;
  } catch {
    return { coins: 0, upgrades: {} };
  }
}

export function save(data: SaveData) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(KEY, JSON.stringify(data));
}

export function getCoins(): number {
  return load().coins;
}

export function setCoins(n: number) {
  const d = load();
  d.coins = Math.max(0, Math.floor(n));
  save(d);
}

export function isOwned(id: string): boolean {
  const d = load();
  return !!d.upgrades[id];
}

export function ownUpgrade(id: string) {
  const d = load();
  d.upgrades[id] = true;
  save(d);
}

export function getOwnedUpgrades(): string[] {
  const d = load();
  return Object.keys(d.upgrades).filter((k) => !!d.upgrades[k]);
}

// Apply upgrades to balance at runtime
import { balance } from './balance';
import upgrades from '@/data/upgrades.json';

type UpgradeItem = { id: string; type: string; cost: number; ['+']?: any; enabled?: boolean };
const all: UpgradeItem[] = upgrades as any;

export function applyUpgrades() {
  // Reset to defaults
  balance.player.fireRate = 6;
  balance.player.multishot = 0;
  balance.player.multishotSpreadDeg = 10;
  balance.player.chargeEnabled = false;
  balance.player.chargeHoldTime = 0.6;
  balance.player.lockOnTargets = 1;
  balance.player.shieldPips = 0;
  balance.player.magnetRadius = 0;
  balance.abilities.boostDuration = 1.5;
  balance.abilities.boostCooldown = 4.0;
  balance.abilities.rollCooldown = 5.0;

  const owned = getOwnedUpgrades();
  for (const id of owned) {
    const u = all.find((x) => x.id === id);
    if (!u) continue;
    switch (u.type) {
      case 'firerate':
        if (typeof u['+'] === 'number') balance.player.fireRate *= 1 + u['+'];
        break;
      case 'multishot':
        if (typeof u['+'] === 'number') balance.player.multishot += Math.max(0, Math.floor(u['+']));
        break;
      case 'charge':
        if (u.enabled) balance.player.chargeEnabled = true;
        break;
      case 'lockon':
        if (u.enabled) balance.player.lockOnTargets += 1;
        if (typeof u['+'] === 'number') balance.player.lockOnTargets += Math.floor(u['+']);
        break;
      case 'shield':
        if (typeof u['+'] === 'number') balance.player.shieldPips += Math.max(0, Math.floor(u['+']));
        break;
      case 'magnet':
        if (typeof u['+'] === 'number') balance.player.magnetRadius += Math.max(0, u['+']);
        break;
      case 'boost': {
        const v = u['+'];
        if (v && typeof v === 'object') {
          if (typeof v.duration === 'number') balance.abilities.boostDuration += v.duration;
          if (typeof v.cooldown === 'number') balance.abilities.boostCooldown = Math.max(0.5, balance.abilities.boostCooldown + v.cooldown);
        }
        break; }
      case 'barrel': {
        const v = u['+'];
        if (v && typeof v === 'object') {
          if (typeof v.cooldown === 'number') balance.abilities.rollCooldown = Math.max(0.5, balance.abilities.rollCooldown + v.cooldown);
        }
        break; }
      default:
        break;
    }
  }
}
