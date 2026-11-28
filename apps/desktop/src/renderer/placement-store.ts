/**
 * Criar no lugar escolhido (C2): o botão de terminal (ou de nota) entra no modo "posicionar";
 * um clique ou um retângulo arrastado no canvas diz onde o item nasce. Para terminais, o
 * formulário abre ali; o lugar fica guardado até o nó chegar do daemon, e o canvas o usa em
 * vez da próxima vaga livre.
 */
import { useSyncExternalStore } from 'react';
import type { CraftApp } from '@regente/protocol';

export interface FlowRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Retângulo escolhido para o próximo terminal, e onde ele está na tela (para abrir o formulário ali). */
export interface TerminalPlacement {
  rect: FlowRect;
  screen: { x: number; y: number };
}

let placing: TerminalPlacement | null = null;
const listeners = new Set<() => void>();

export function setTerminalPlacement(p: TerminalPlacement | null): void {
  placing = p;
  for (const fn of listeners) fn();
}

export function useTerminalPlacement(): TerminalPlacement | null {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => placing,
  );
}

/**
 * Lugares pedidos à espera do nó. Terminal: por workspace + nome (nomes vivos são únicos no
 * workspace). Nota: a próxima nota nova daquele workspace.
 */
const pendingTerminals = new Map<string, FlowRect>();
const pendingNotes = new Map<string, FlowRect>();
const termKey = (ws: string, name: string) => `${ws}|${name.trim().toLowerCase()}`;

export function expectTerminal(ws: string, name: string, rect: FlowRect): () => void {
  const key = termKey(ws, name);
  pendingTerminals.set(key, rect);
  return () => pendingTerminals.delete(key);
}

export function takeTerminal(ws: string, name: string): FlowRect | undefined {
  const key = termKey(ws, name);
  const r = pendingTerminals.get(key);
  pendingTerminals.delete(key);
  return r;
}

export function expectNote(ws: string, rect: FlowRect): void {
  pendingNotes.set(ws, rect);
}

/** Portal (C4): o daemon já guarda o lugar pedido; isto só evita o salto até a assinatura saber dele. */
const pendingPortals = new Map<string, FlowRect>();
export function expectPortal(ws: string, rect: FlowRect): void {
  pendingPortals.set(ws, rect);
}
export function takePortal(ws: string): FlowRect | undefined {
  const r = pendingPortals.get(ws);
  pendingPortals.delete(ws);
  return r;
}

/** Anexos (C5): vários arquivos de uma vez, cada um no seu ponto, na ordem em que chegam. */
const pendingAttachments = new Map<string, Array<{ x: number; y: number }>>();
export function expectAttachment(ws: string, at: { x: number; y: number }): void {
  pendingAttachments.set(ws, [...(pendingAttachments.get(ws) ?? []), at]);
}
export function takeAttachment(ws: string): { x: number; y: number } | undefined {
  const q = pendingAttachments.get(ws);
  return q?.shift();
}

/** Anexa arquivos do computador ao workspace aberto, a partir de um ponto do canvas (em cascata). */
export function attachFiles(paths: readonly string[], at: { x: number; y: number }, request: (m: string, p: Record<string, unknown>) => Promise<unknown>, ws: string | null, say: (t: string) => void): void {
  paths.forEach((path, i) => {
    const p = { x: Math.round(at.x + i * 28), y: Math.round(at.y + i * 28) };
    if (ws) expectAttachment(ws, p);
    request('attachment.add', { ...(ws && { ws }), path, ...p }).catch((e: Error) => say(`não consegui anexar: ${e.message}`));
  });
}

/** H25: o app de criação que o próximo clique no canvas põe (escolhido no catálogo). */
let craftToPlace: CraftApp | null = null;
export function setCraftToPlace(app: CraftApp | null): void {
  craftToPlace = app;
}
export function getCraftToPlace(): CraftApp | null {
  return craftToPlace;
}
/** H25: lugar do próximo app de criação deste workspace. */
const pendingCrafts = new Map<string, FlowRect>();
export function expectCraft(ws: string, r: FlowRect): void {
  pendingCrafts.set(ws, r);
}
export function takeCraft(ws: string): FlowRect | undefined {
  const r = pendingCrafts.get(ws);
  pendingCrafts.delete(ws);
  return r;
}

/** H21: lugar do próximo bloco de automação deste workspace. */
const pendingAutomations = new Map<string, FlowRect>();
export function expectAutomation(ws: string, r: FlowRect): void {
  pendingAutomations.set(ws, r);
}
export function takeAutomation(ws: string): FlowRect | undefined {
  const r = pendingAutomations.get(ws);
  pendingAutomations.delete(ws);
  return r;
}

export function takeNote(ws: string): FlowRect | undefined {
  const r = pendingNotes.get(ws);
  pendingNotes.delete(ws);
  return r;
}

/** Retângulo do arrasto (qualquer direção); um clique sem arrastar vira o tamanho padrão a partir do ponto. */
export function rectFrom(x1: number, y1: number, x2: number, y2: number, min: { w: number; h: number }, fallback: { w: number; h: number }, clickTolerance: number): FlowRect {
  const w = Math.abs(x2 - x1);
  const h = Math.abs(y2 - y1);
  if (w < clickTolerance && h < clickTolerance) return { x: Math.round(x1), y: Math.round(y1), ...fallback };
  return { x: Math.round(Math.min(x1, x2)), y: Math.round(Math.min(y1, y2)), w: Math.round(Math.max(min.w, w)), h: Math.round(Math.max(min.h, h)) };
}
