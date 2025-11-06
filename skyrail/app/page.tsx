import Link from 'next/link';

export default function Page() {
  return (
    <main style={{ display: 'grid', placeItems: 'center', height: '100dvh' }}>
      <div style={{ textAlign: 'center' }}>
        <h1 style={{ fontSize: 36, margin: 0 }}>Skyrail</h1>
        <p style={{ opacity: 0.7 }}>An on-rails flight prototype</p>
        <p>
          <Link href="/game">Start Game</Link> · <Link href="/shop">Shop</Link>
        </p>
        <p style={{ fontSize: 12, opacity: 0.5 }}>Append <code>?lowfx=1</code> to reduce post FX.</p>
      </div>
    </main>
  );
}
