/** Painel de MDs (H18): de qual agente está aberto. */
import { useSyncExternalStore } from 'react';

let open: string | null = null;
const listeners = new Set<() => void>();

export function useMdPanel(): string | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => open,
  );
}

/** Abre o painel do agente (ou fecha, se já era ele). */
export function toggleMdPanel(node: string | null): void {
  open = open === node ? null : node;
  for (const l of listeners) l();
}
