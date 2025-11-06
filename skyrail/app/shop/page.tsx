"use client";
import { useEffect, useMemo, useState } from 'react';
import upgradesData from '@/data/upgrades.json';
import { applyUpgrades, getCoins, isOwned, ownUpgrade, setCoins } from '@/lib/save';
import { useHudStore } from '@/lib/store';

type Upgrade = { id: string; type: string; cost: number; ['+']?: any; enabled?: boolean };

const typeLabel: Record<string, string> = {
  firerate: 'Fire Rate',
  multishot: 'Multi-Shot',
  charge: 'Charge Shot',
  lockon: 'Lock-On',
  shield: 'Shield',
  magnet: 'Magnet',
  boost: 'Boost',
  barrel: 'Barrel Roll',
};

export default function ShopPage() {
  const setHudCoins = useHudStore((s) => s.setCoins);
  const [coins, setCoinsState] = useState(0);
  const items = useMemo(() => upgradesData as unknown as Upgrade[], []);
  const [owned, setOwned] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setCoinsState(getCoins());
    const map: Record<string, boolean> = {};
    for (const u of items) map[u.id] = isOwned(u.id);
    setOwned(map);
  }, [items]);

  const buy = (u: Upgrade) => {
    if (owned[u.id]) return;
    if (coins < u.cost) return;
    const nc = coins - u.cost;
    setCoins(nc);
    setCoinsState(nc);
    setHudCoins(nc);
    ownUpgrade(u.id);
    setOwned({ ...owned, [u.id]: true });
    applyUpgrades();
  };

  return (
    <main style={{ display: 'grid', placeItems: 'center', minHeight: '100dvh', padding: 24 }}>
      <div style={{ width: 'min(900px, 90vw)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <h1 style={{ marginBottom: 8 }}>Shop</h1>
          <div style={{ fontWeight: 600 }}>Coins: {coins}</div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
          {items.map((u) => {
            const label = typeLabel[u.type] ?? u.type;
            const ownedFlag = owned[u.id];
            return (
              <div key={u.id} style={{ border: '1px solid rgba(255,255,255,0.1)', padding: 12, borderRadius: 8, background: 'rgba(255,255,255,0.03)' }}>
                <div style={{ fontWeight: 600 }}>{label}</div>
                <div style={{ fontSize: 12, opacity: 0.7, marginBottom: 8 }}>{u.id}</div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>Cost: {u.cost}</div>
                  {ownedFlag ? (
                    <span style={{ color: '#86efac', fontWeight: 600 }}>Owned</span>
                  ) : (
                    <button onClick={() => buy(u)} disabled={coins < u.cost} style={{ padding: '6px 10px', cursor: coins >= u.cost ? 'pointer' : 'not-allowed' }}>
                      Buy
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </main>
  );
}
