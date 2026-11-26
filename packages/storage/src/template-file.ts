import { z } from 'zod';
import { MAX_DRAWINGS, NOTE_MAX_CHARS, NodeName, NoteTitle, PortalDeviceId, PortalUrl, UiDrawing, UiWorkspace } from '@regente/protocol';
import { SavedRect, SavedViewport } from './canvas-file.ts';

/**
 * Modelo de workspace (C3): o arquivo `.regente.json` que "Exportar" gera e "Importar" lê.
 * Leva a forma do canvas (agentes, notas, ligações, desenhos, enquadramento), nunca nada
 * pessoal: sem pastas, sessões do Claude, conversas, tokens ou ids. Quem importa ganha
 * agentes novos, rodando com o Claude Code dele, na pasta que escolher.
 */

export const TEMPLATE_VERSION = 1;
export const TEMPLATE_KIND = 'regente-workspace';
/** Limite do arquivo lido na importação. */
export const TEMPLATE_MAX_BYTES = 5 * 1024 * 1024;

/** Referência local do arquivo (`a1`, `n1`…), só para as ligações. */
const Ref = z.string().regex(/^[anp][0-9]{1,4}$/);

export const TemplateAgent = z.strictObject({
  ref: Ref,
  name: NodeName,
  preset: z.string().min(1).max(64),
  model: z.string().max(128).optional(),
  layout: SavedRect.optional(),
});

export const TemplateNote = z.strictObject({
  ref: Ref,
  title: NoteTitle,
  text: z.string().max(NOTE_MAX_CHARS),
  layout: SavedRect.optional(),
});

export const TemplatePortal = z.strictObject({
  ref: Ref,
  title: z.string().max(200),
  url: PortalUrl,
  device: PortalDeviceId,
  landscape: z.boolean(),
  layout: SavedRect.optional(),
});

export const TemplateFile = z.strictObject({
  kind: z.literal(TEMPLATE_KIND),
  v: z.literal(TEMPLATE_VERSION),
  name: UiWorkspace.shape.name,
  color: UiWorkspace.shape.color,
  agents: z.array(TemplateAgent).max(200),
  notes: z.array(TemplateNote).max(500),
  /** C4; modelos antigos não têm. */
  portals: z.array(TemplatePortal).max(200).default([]),
  connections: z.array(z.tuple([Ref, Ref])).max(5000),
  drawings: z.array(UiDrawing).max(MAX_DRAWINGS),
  viewport: SavedViewport.nullable(),
});
export type TemplateFile = z.output<typeof TemplateFile>;

/** Lê o texto de um arquivo de modelo; erro com mensagem legível se não for um. */
export function parseTemplate(text: string): TemplateFile {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error('o arquivo não é JSON');
  }
  if (typeof raw !== 'object' || raw === null || (raw as { kind?: unknown }).kind !== TEMPLATE_KIND) {
    throw new Error('o arquivo não é um modelo de workspace do Regente');
  }
  const parsed = TemplateFile.safeParse(raw);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new Error(`modelo inválido${issue ? ` (${issue.path.join('.')}: ${issue.message})` : ''}`);
  }
  const all = [...parsed.data.agents, ...parsed.data.notes, ...parsed.data.portals].map((x) => x.ref);
  const refs = new Set(all);
  if (refs.size !== all.length) throw new Error('modelo inválido: referência repetida');
  for (const [a, b] of parsed.data.connections) if (!refs.has(a) || !refs.has(b)) throw new Error('modelo inválido: ligação para item inexistente');
  return parsed.data;
}
