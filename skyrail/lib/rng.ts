export function rng(seed = 123456789) {
  let s = seed >>> 0;
  return () => (s = (1664525 * s + 1013904223) >>> 0) / 0xffffffff;
}

export function pick<T>(arr: T[], r = Math.random()) {
  return arr[Math.floor(r * arr.length)];
}
