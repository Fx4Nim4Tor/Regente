/**
 * Desfazer no workspace (H17): Ctrl+Z volta o último movimento ou a última remoção.
 *
 * - `move`: onde os itens estavam (e os desenhos) antes de arrastar, redimensionar ou organizar.
 * - `delete`: itens apagados (o daemon os guarda e os devolve com o mesmo id, `trash.restore`),
 *   onde estavam, os desenhos de antes e as ligações apagadas sozinhas.
 *
 * Uma pilha por workspace. Remoções do mesmo gesto (o Delete com vários itens) viram um passo só.
 */
import type { UiDrawing } from '@regente/protocol';

export type Rect = { x: number; y: number; w: number; h: number };

export type UndoStep =
  | { kind: 'move'; rects: Record<string, Rect>; drawings?: UiDrawing[] }
  | { kind: 'delete'; ids: string[]; rects: Record<string, Rect>; drawings?: UiDrawing[]; /** H20: o terceiro item é quem mandava na ligação. */
    links: UndoLink[] };

const MAX = 50;
const stacks = new Map<string, UndoStep[]>();

export function pushStep(ws: string, step: UndoStep): void {
  const s = stacks.get(ws) ?? [];
  s.push(step);
  if (s.length > MAX) s.shift();
  stacks.set(ws, s);
}

export function popStep(ws: string): UndoStep | undefined {
  return stacks.get(ws)?.pop();
}

/** Onde cada item está agora (o canvas registra) e o workspace dele. */
let locate: ((id: string) => { ws: string; rect: Rect } | null) | null = null;
export function setLocator(fn: typeof locate): void {
  locate = fn;
}

/** Remoção em andamento: junta as do mesmo gesto num passo só. */
let open: { ws: string; step: Extract<UndoStep, { kind: 'delete' }> } | null = null;

function current(ws: string): Extract<UndoStep, { kind: 'delete' }> {
  if (open && open.ws === ws) return open.step;
  const step: Extract<UndoStep, { kind: 'delete' }> = { kind: 'delete', ids: [], rects: {}, links: [] };
  open = { ws, step };
  pushStep(ws, step);
  // Fecha o passo depois deste gesto (as remoções dele chegam juntas).
  setTimeout(() => {
    if (open?.step === step) open = null;
  }, 0);
  return step;
}

/** Um item vai ser apagado pela UI (agente, nota, navegador, anexo, pasta). */
export function noteRemoval(id: string): void {
  const at = locate?.(id);
  if (!at) return;
  const step = current(at.ws);
  if (!step.ids.includes(id)) step.ids.push(id);
  step.rects[id] = at.rect;
}

/** Desenhos ou ligações apagados no mesmo gesto. */
export type UndoLink = [string, string] | [string, string, string];

export function noteRemovedExtras(ws: string, extras: { drawings?: UiDrawing[]; links?: UndoLink[] }): void {
  const step = current(ws);
  if (extras.drawings && !step.drawings) step.drawings = extras.drawings;
  if (extras.links) step.links.push(...extras.links);
}
