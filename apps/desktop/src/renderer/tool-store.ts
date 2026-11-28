/** Ferramenta ativa do canvas (L6). Esc volta para "selecionar". */
import { useSyncExternalStore } from 'react';

/** `shot`: escolhendo o item para o print (H10). */
export type Tool = 'select' | 'pen' | 'arrow' | 'rect' | 'text' | 'shot' | 'place-terminal' | 'place-note' | 'place-portal' | 'place-attachment' | 'place-android' | 'place-automation' | 'place-craft';

let current: Tool = 'select';
const listeners = new Set<() => void>();

export function setTool(tool: Tool): void {
  if (tool === current) return;
  current = tool;
  for (const fn of listeners) fn();
}

export function useTool(): Tool {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => current,
  );
}

export const isDrawTool = (t: Tool) => t === 'pen' || t === 'arrow' || t === 'rect';
export const isPlaceTool = (t: Tool) => t === 'place-terminal' || t === 'place-note' || t === 'place-portal' || t === 'place-attachment' || t === 'place-android' || t === 'place-automation' || t === 'place-craft';
