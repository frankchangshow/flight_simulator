export type FxSettings = {
  outline: boolean;
  smaa: boolean;
};

export function getLowFx(): boolean {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('lowfx') === '1';
}

export const defaultFx: FxSettings = { outline: true, smaa: true };
