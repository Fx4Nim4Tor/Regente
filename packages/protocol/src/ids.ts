import { z } from 'zod';

/**
 * Identificadores do Regente: prefixo + ULID (26 caracteres Crockford base32).
 * ULID é ordenável por tempo, o que deixa threads e logs JSONL em ordem natural.
 */
export const ID_PREFIXES = {
  workspace: 'w_',
  node: 'n_',
  connection: 'c_',
  thread: 't_',
  message: 'm_',
  note: 'o_',
  portal: 'p_',
  attachment: 'f_',
  folder: 'd_',
  automation: 'u_',
  craft: 'k_',
} as const;

export type IdKind = keyof typeof ID_PREFIXES;

const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const ULID_RE = '[0-9A-HJKMNP-TV-Z]{26}';
const TIME_LEN = 10;
const RANDOM_LEN = 16;
const MAX_TIME = 2 ** 48 - 1;

/** Gera um ULID. `now` e `random` são injetáveis para testes determinísticos. */
export function ulid(now: number = Date.now(), random: (n: number) => Uint8Array = randomBytes): string {
  if (!Number.isInteger(now) || now < 0 || now > MAX_TIME) {
    throw new RangeError(`timestamp fora do intervalo do ULID: ${now}`);
  }
  let time = '';
  let t = now;
  for (let i = 0; i < TIME_LEN; i++) {
    time = CROCKFORD[t % 32] + time;
    t = Math.floor(t / 32);
  }
  const bytes = random(RANDOM_LEN);
  let rand = '';
  for (let i = 0; i < RANDOM_LEN; i++) {
    rand += CROCKFORD[(bytes[i] ?? 0) % 32];
  }
  return time + rand;
}

function randomBytes(n: number): Uint8Array {
  return globalThis.crypto.getRandomValues(new Uint8Array(n));
}

/** Gera um id com prefixo, ex.: `newId('message')` → `m_01JDX4Y9Q2...`. */
export function newId(kind: IdKind, now?: number): string {
  return ID_PREFIXES[kind] + ulid(now);
}

/** Extrai o timestamp (ms) de um id com prefixo ou de um ULID puro. */
export function idTime(id: string): number {
  const raw = id.includes('_') ? id.slice(id.indexOf('_') + 1) : id;
  let t = 0;
  for (const ch of raw.slice(0, TIME_LEN)) {
    const v = CROCKFORD.indexOf(ch);
    if (v < 0) throw new Error(`id inválido: ${id}`);
    t = t * 32 + v;
  }
  return t;
}

function idSchema(kind: IdKind) {
  return z.string().regex(new RegExp(`^${ID_PREFIXES[kind]}${ULID_RE}$`), `id de ${kind} inválido`);
}

export const WorkspaceId = idSchema('workspace');
export const NodeId = idSchema('node');
export const ConnectionId = idSchema('connection');
export const ThreadId = idSchema('thread');
export const MessageId = idSchema('message');
export const NoteId = idSchema('note');
export const PortalId = idSchema('portal');
export const AttachmentId = idSchema('attachment');
export const FolderId = idSchema('folder');
export const AutomationId = idSchema('automation');
export const CraftId = idSchema('craft');

/** Título de nota: curto, sem caracteres de controle (aparece em `regente note list`). */
export const NoteTitle = z.string().trim().min(1).max(60).regex(/^[^\p{Cc}\p{Cf}]+$/u, 'título com caractere proibido');

/** Texto de uma nota (Markdown). */
export const NOTE_MAX_CHARS = 64 * 1024;
export const NoteText = z.string().max(NOTE_MAX_CHARS);

/**
 * Nome exibido de um nó. Não pode conter caracteres de controle nem `@ [ ] " =`,
 * porque o nome aparece no cabeçalho injetado no terminal (`from=<Nome>`) e em
 * endereços `Nome@Workspace`.
 */
export const NodeName = z
  .string()
  .trim()
  .min(1)
  .max(40)
  .regex(/^[^\p{Cc}\p{Cf}@[\]"=]+$/u, 'nome de nó com caractere proibido')
  // "user" identifica o humano no cabeçalho injetado; nenhum nó pode se passar por ele.
  .refine((n) => n.toLowerCase() !== 'user', 'nome reservado');
