/** Para qual terminal o compositor está aberto (um de cada vez). */
import { useSyncExternalStore } from 'react';

let current: string | null = null;
const listeners = new Set<() => void>();
const emit = () => {
  for (const fn of listeners) fn();
};

export function openComposer(node: string): void {
  current = node;
  emit();
}

export function closeComposer(): void {
  current = null;
  emit();
}

export function useComposer(): string | null {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => current,
  );
}
