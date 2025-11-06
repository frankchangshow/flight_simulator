export function createPool<T>(factory: () => T, initial = 0) {
  const free: T[] = [];
  for (let i = 0; i < initial; i++) free.push(factory());
  return {
    get(): T {
      return free.pop() ?? factory();
    },
    release(item: T) {
      free.push(item);
    },
    size() {
      return free.length;
    }
  };
}
