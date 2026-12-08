import { getUserSettings, updateUserSettings } from './storageService';

let muted = !getUserSettings().soundEnabled;
const listeners = new Set<(muted: boolean) => void>();

export function isMuted(): boolean {
  return muted;
}

export function setMuted(value: boolean): void {
  if (value === muted) return;
  muted = value;
  updateUserSettings({ soundEnabled: !muted });
  for (const listener of listeners) listener(muted);
}

export function toggleMuted(): boolean {
  setMuted(!muted);
  return muted;
}

export function subscribeMuted(listener: (muted: boolean) => void): () => void {
  listeners.add(listener);
  listener(muted);
  return () => { listeners.delete(listener); };
}
