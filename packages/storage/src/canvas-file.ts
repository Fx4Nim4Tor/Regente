import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { z } from 'zod';
import { NodeId, NodeName } from '@regente/protocol';
import { workspaceDir } from './paths.ts';

/**
 * `workspaces/<ws>/workspace.json` (PLANO 4.1): os nós do canvas, as ligações e o layout,
 * para reabrir o app e voltar ao mesmo lugar. Só o necessário para recriar cada nó
 * (nada de token nem segredo); a conversa fica nas threads.
 */

export const CANVAS_SCHEMA_VERSION = 1;

const Finite = z.number().finite();

export const SavedRect = z.strictObject({ x: Finite, y: Finite, w: Finite.positive(), h: Finite.positive() });
export type SavedRect = z.infer<typeof SavedRect>;

export const SavedViewport = z.strictObject({ x: Finite, y: Finite, zoom: Finite.positive() });
export type SavedViewport = z.infer<typeof SavedViewport>;

export const SavedNode = z.strictObject({
  id: NodeId,
  name: NodeName,
  preset: z.string().min(1).max(64),
  cwd: z.string().max(4096).nullable(),
  model: z.string().max(128).optional(),
  /** Claude Code: sessão para `--resume`. */
  sessionId: z.string().max(128).optional(),
  layout: SavedRect.optional(),
});
export type SavedNode = z.infer<typeof SavedNode>;

export const CanvasFile = z.strictObject({
  schemaVersion: z.literal(CANVAS_SCHEMA_VERSION),
  id: z.string(),
  nodes: z.array(SavedNode).max(500),
  connections: z.array(z.tuple([NodeId, NodeId])).max(5000),
  viewport: SavedViewport.nullable(),
});
export type CanvasFile = z.infer<typeof CanvasFile>;

export function canvasFile(root: string, ws: string): string {
  return join(workspaceDir(root, ws), 'workspace.json');
}

/** Lê o canvas salvo. Arquivo ausente: `null`. Arquivo inválido: `null` e um aviso (o app abre vazio, não quebra). */
export function readCanvas(root: string, ws: string): { canvas: CanvasFile | null; warning?: string } {
  const file = canvasFile(root, ws);
  let raw: string;
  try {
    raw = readFileSync(file, 'utf8');
  } catch {
    return { canvas: null };
  }
  try {
    const parsed = CanvasFile.safeParse(JSON.parse(raw));
    if (parsed.success) return { canvas: parsed.data };
    return { canvas: null, warning: `canvas salvo ignorado (${file}): ${parsed.error.issues[0]?.message ?? 'formato inválido'}` };
  } catch {
    return { canvas: null, warning: `canvas salvo ignorado (${file}): JSON inválido` };
  }
}

/** Grava por arquivo temporário + rename: um crash no meio não deixa o canvas pela metade. */
export function writeCanvas(root: string, ws: string, canvas: CanvasFile): void {
  const file = canvasFile(root, ws);
  mkdirSync(dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  writeFileSync(tmp, JSON.stringify(CanvasFile.parse(canvas), null, 2) + '\n');
  renameSync(tmp, file);
}
