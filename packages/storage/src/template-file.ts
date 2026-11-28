import { z } from 'zod';
import { AttachmentKind, MAX_DRAWINGS, NOTE_MAX_CHARS, NodeName, NoteTitle, PortalDeviceId, PortalUrl, UiDrawing, UiWorkspace } from '@regente/protocol';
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
const Ref = z.string().regex(/^[anpf][0-9]{1,4}$/);

/** Anexos embutidos no modelo: até 1 MB cada e 3 MB no total (o resto fica de fora). */
export const TEMPLATE_ATTACHMENT_MAX = 1024 * 1024;
export const TEMPLATE_ATTACHMENTS_TOTAL = 3 * 1024 * 1024;

export const TemplateAgent = z.strictObject({
  ref: Ref,
  name: NodeName,
  preset: z.string().min(1).max(64),
  model: z.string().max(128).optional(),
  layout: SavedRect.optional(),
  /** Skills do agente (F2): ids da biblioteca (as da lista curada valem em qualquer Regente). */
  skills: z.array(z.string().min(1).max(200)).max(100).optional(),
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

export const TemplateAttachment = z.strictObject({
  ref: Ref,
  // Só o nome: sem pasta (\ ou /) nem "." / "..", para não escrever fora da pasta do anexo.
  name: z
    .string()
    .min(1)
    .max(200)
    .refine((n) => !n.includes('/') && !n.includes('\\') && n !== '.' && n !== '..', 'nome de arquivo inválido'),
  kind: AttachmentKind,
  /** Conteúdo em base64. */
  data: z.string().max(Math.ceil((TEMPLATE_ATTACHMENT_MAX * 4) / 3) + 4),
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
  /** C5; modelos antigos não têm. */
  attachments: z.array(TemplateAttachment).max(100).default([]),
  /** H20: o terceiro item (`{ lead }`) marca a ligação "um manda e o outro obedece". */
  connections: z.array(z.union([z.tuple([Ref, Ref]), z.tuple([Ref, Ref, z.strictObject({ lead: Ref })])])).max(5000),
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
  const all = [...parsed.data.agents, ...parsed.data.notes, ...parsed.data.portals, ...parsed.data.attachments].map((x) => x.ref);
  const refs = new Set(all);
  if (refs.size !== all.length) throw new Error('modelo inválido: referência repetida');
  for (const [a, b, m] of parsed.data.connections) if (!refs.has(a) || !refs.has(b) || (m && m.lead !== a && m.lead !== b)) throw new Error('modelo inválido: ligação para item inexistente');
  return parsed.data;
}
