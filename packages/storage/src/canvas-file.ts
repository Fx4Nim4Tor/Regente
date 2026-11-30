import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { mkdir, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { z } from 'zod';
import { AttachmentId, AttachmentKind, AutomationConfig, AutomationId, CraftApp, CraftId, FolderId, MAX_DRAWINGS, NodeId, NodeName, NoteId, NoteTitle, PortalDeviceId, PortalId, PortalUrl, UiDrawing } from '@regente/protocol';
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
  /** H34: esforço de raciocínio (`--effort`). */
  effort: z.enum(['low', 'medium', 'high', 'xhigh', 'max']).optional(),
  /** Claude Code: sessão para `--resume`. */
  sessionId: z.string().max(128).optional(),
  layout: SavedRect.optional(),
  /** Skills instaladas neste agente (F2): ids da biblioteca. */
  skills: z.array(z.string().min(1).max(200)).max(100).optional(),
  /** MDs tirados só deste agente (H18). */
  mdExcludes: z.array(z.string().min(1).max(4096)).max(200).optional(),
  /** Compactar sozinho a partir deste % do contexto (H18); nulo: desligado. */
  autoCompactPct: z.number().int().min(30).max(95).nullable().optional(),
});
export type SavedNode = z.infer<typeof SavedNode>;

/** Nota: título e lugar aqui; o texto fica em `notes/<id>.md`, legível fora do app. */
export const SavedNote = z.strictObject({
  id: NoteId,
  title: NoteTitle,
  layout: SavedRect.optional(),
  /** D4: imagens da nota (os arquivos ficam na pasta de anexos do workspace). */
  images: z.array(z.strictObject({ id: AttachmentId, name: z.string().min(1).max(200) })).max(100).optional(),
});
export type SavedNote = z.infer<typeof SavedNote>;

/** Portal (C4): endereço, aparelho e lugar. A página em si não é guardada. */
export const SavedPortal = z.strictObject({
  id: PortalId,
  title: z.string().max(200),
  url: PortalUrl,
  device: PortalDeviceId,
  landscape: z.boolean(),
  /** D5: aparelho do simulador Android. */
  avd: z.string().regex(/^[\w.-]{1,100}$/).optional(),
  layout: SavedRect.optional(),
});
export type SavedPortal = z.infer<typeof SavedPortal>;

/** Anexo (C5): o arquivo fica em `attachments/<id>/<nome>`; aqui, o que o descreve e o lugar. */
export const SavedAttachment = z.strictObject({
  id: AttachmentId,
  name: z.string().min(1).max(200),
  kind: AttachmentKind,
  size: z.number().int().nonnegative(),
  layout: SavedRect.optional(),
});
export type SavedAttachment = z.infer<typeof SavedAttachment>;

/** Pasta de downloads de um navegador (H8): só o caminho; os arquivos são os da pasta. */
export const SavedFolder = z.strictObject({
  id: FolderId,
  path: z.string().min(1).max(4096),
  portal: PortalId.optional(),
  layout: SavedRect.optional(),
});
export type SavedFolder = z.infer<typeof SavedFolder>;

/** H21: automação; o estado da execução (rodadas, histórico) não é gravado. */
export const SavedAutomation = AutomationConfig.extend({ id: AutomationId, layout: SavedRect.optional() });
export type SavedAutomation = z.infer<typeof SavedAutomation>;

/** H25: app de criação; se estava aberto não é gravado (abre de novo pelo botão ou pelo agente). */
export const SavedCraft = z.strictObject({ id: CraftId, app: CraftApp, project: z.string().max(4096).nullable().default(null), layout: SavedRect.optional() });
export type SavedCraft = z.infer<typeof SavedCraft>;

const Linkable = z.union([NodeId, NoteId, PortalId, AttachmentId, FolderId, AutomationId, CraftId]);
/**
 * Uma ligação: `[a, b]` (conversa livre) ou `[a, b, { lead }]` (H20: um manda e o outro obedece;
 * `lead` é um dos dois). Arquivos antigos só têm a primeira forma.
 */
export const SavedLink = z.union([z.tuple([Linkable, Linkable]), z.tuple([Linkable, Linkable, z.strictObject({ lead: NodeId })])]);
export type SavedLink = z.infer<typeof SavedLink>;

export const CanvasFile = z.strictObject({
  schemaVersion: z.literal(CANVAS_SCHEMA_VERSION),
  id: z.string(),
  nodes: z.array(SavedNode).max(500),
  /** Ligações entre agentes e entre agente e nota (L6). */
  connections: z.array(SavedLink).max(5000),
  viewport: SavedViewport.nullable(),
  // L6; arquivos gravados antes não têm estes campos.
  notes: z.array(SavedNote).max(500).default([]),
  drawings: z.array(UiDrawing).max(MAX_DRAWINGS).default([]),
  // C4.
  portals: z.array(SavedPortal).max(200).default([]),
  // C5.
  attachments: z.array(SavedAttachment).max(500).default([]),
  // H8.
  folders: z.array(SavedFolder).max(200).default([]),
  // H21.
  automations: z.array(SavedAutomation).max(200).default([]),
  // H25.
  crafts: z.array(SavedCraft).max(200).default([]),
});
export type CanvasFile = z.output<typeof CanvasFile>;
/** Para gravar: notas e desenhos podem faltar. */
export type CanvasFileInput = z.input<typeof CanvasFile>;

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
export function writeCanvas(root: string, ws: string, canvas: CanvasFileInput): void {
  atomicWrite(canvasFile(root, ws), serializeCanvas(canvas));
}

/** O conteúdo de `workspace.json` (validado), para quem grava por conta própria (ex.: só se mudou). */
export function serializeCanvas(canvas: CanvasFileInput): string {
  return JSON.stringify(CanvasFile.parse(canvas), null, 2) + '\n';
}

/** `notes/<id>.md`: o texto da nota, legível e editável fora do app. */
export function noteFile(root: string, ws: string, note: string): string {
  if (!NoteId.safeParse(note).success) throw new Error(`id de nota inválido: ${JSON.stringify(note)}`);
  return join(workspaceDir(root, ws), 'notes', `${note}.md`);
}

/** Texto de uma nota; arquivo ausente = nota vazia. */
export function readNoteText(root: string, ws: string, note: string): string {
  try {
    return readFileSync(noteFile(root, ws, note), 'utf8');
  } catch {
    return '';
  }
}

export function writeNoteText(root: string, ws: string, note: string, text: string): void {
  atomicWrite(noteFile(root, ws, note), text);
}

/** Pasta de um anexo: `workspaces/<ws>/attachments/<id>/` (o arquivo guarda o nome original). */
export function attachmentDir(root: string, ws: string, attachment: string): string {
  if (!AttachmentId.safeParse(attachment).success) throw new Error(`id de anexo inválido: ${JSON.stringify(attachment)}`);
  return join(workspaceDir(root, ws), 'attachments', attachment);
}

export function removeNoteFile(root: string, ws: string, note: string): void {
  rmSync(noteFile(root, ws, note), { force: true });
}

export function atomicWrite(file: string, data: string): void {
  mkdirSync(dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  writeFileSync(tmp, data);
  renameSync(tmp, file);
}

let asyncWrites = 0;

/** `atomicWrite` sem bloquear o processo. Cada chamada usa um temporário próprio. */
export async function atomicWriteAsync(file: string, data: string): Promise<void> {
  await mkdir(dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.${++asyncWrites}.tmp`;
  try {
    await writeFile(tmp, data);
    await rename(tmp, file);
  } catch (e) {
    await rm(tmp, { force: true }).catch(() => {});
    throw e;
  }
}
