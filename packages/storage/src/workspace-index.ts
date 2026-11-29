import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import { UiWorkspace, WorkspaceId } from '@regente/protocol';
import { atomicWrite } from './canvas-file.ts';

/**
 * `workspaces.json` (L7): a lista de workspaces e andares, com nome, cor e pasta, e qual
 * estava aberto. O canvas de cada um fica em `workspaces/<ws>/workspace.json`.
 */

export const WorkspaceIndex = z.strictObject({
  v: z.literal(1),
  active: WorkspaceId,
  workspaces: z.array(UiWorkspace).min(1).max(200),
});
export type WorkspaceIndex = z.infer<typeof WorkspaceIndex>;

export function workspaceIndexFile(root: string): string {
  return join(root, 'workspaces.json');
}

/** Arquivo ausente: `null`. Inválido: `null` e um aviso. Um `active` que não está na lista vira o primeiro. */
export function readWorkspaceIndex(root: string): { index: WorkspaceIndex | null; warning?: string } {
  const file = workspaceIndexFile(root);
  let raw: string;
  try {
    raw = readFileSync(file, 'utf8');
  } catch {
    return { index: null };
  }
  try {
    const parsed = WorkspaceIndex.safeParse(JSON.parse(raw));
    if (!parsed.success) return { index: null, warning: `lista de workspaces ignorada (${file}): ${parsed.error.issues[0]?.message ?? 'formato inválido'}` };
    const index = parsed.data;
    if (!index.workspaces.some((w) => w.id === index.active)) index.active = index.workspaces[0]!.id;
    return { index };
  } catch {
    return { index: null, warning: `lista de workspaces ignorada (${file}): JSON inválido` };
  }
}

export function writeWorkspaceIndex(root: string, index: WorkspaceIndex): void {
  atomicWrite(workspaceIndexFile(root), serializeWorkspaceIndex(index));
}

/** O conteúdo de `workspaces.json` (validado). */
export function serializeWorkspaceIndex(index: WorkspaceIndex): string {
  return JSON.stringify(WorkspaceIndex.parse(index), null, 2) + '\n';
}
