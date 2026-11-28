import { z } from 'zod';
import { MessageId, NodeId, NodeName, ThreadId, WorkspaceId, newId } from './ids.ts';
import { PROTOCOL_VERSION } from './version.ts';

/** Limites do envelope. Protegem o daemon e o disco contra mensagens gigantes. */
export const LIMITS = {
  /** Tamanho máximo do corpo de texto (caracteres). */
  maxBodyChars: 512 * 1024,
  maxAttachments: 20,
  /** Limite superior configurável de saltos (A→B→C...). */
  maxHopsCeiling: 16,
  defaultMaxHops: 4,
  defaultTtlMs: 60 * 60 * 1000,
  maxTtlMs: 7 * 24 * 60 * 60 * 1000,
} as const;

export const MessageKind = z.enum(['ask', 'reply', 'say', 'system']);
export type MessageKind = z.infer<typeof MessageKind>;

export const MessageStatus = z.enum([
  'queued',
  'delivering',
  'delivered',
  'replied',
  'expired',
  'failed',
  'cancelled',
  'rejected',
]);
export type MessageStatus = z.infer<typeof MessageStatus>;

export const ReplyStatus = z.enum(['ok', 'error', 'partial']);
export type ReplyStatus = z.infer<typeof ReplyStatus>;

export const Priority = z.enum(['normal', 'interrupt']);
export type Priority = z.infer<typeof Priority>;

/** Um nó como remetente ou destinatário. */
export const NodeRef = z.strictObject({
  kind: z.literal('node'),
  node: NodeId,
  name: NodeName,
  ws: WorkspaceId,
});
export type NodeRef = z.infer<typeof NodeRef>;

/** O humano, quando escreve pelo painel ou pela CLI sem token. */
export const HumanRef = z.strictObject({
  kind: z.literal('human'),
  name: NodeName,
  /** H21: mandado por uma automação sua (o nome dela), não digitado agora. */
  via: NodeName.optional(),
});
export type HumanRef = z.infer<typeof HumanRef>;

export const Sender = z.discriminatedUnion('kind', [NodeRef, HumanRef]);
export type Sender = z.infer<typeof Sender>;

export const Attachment = z.strictObject({
  path: z.string().min(1),
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
  bytes: z.number().int().nonnegative().optional(),
});
export type Attachment = z.infer<typeof Attachment>;

export const Body = z.strictObject({
  text: z.string().max(LIMITS.maxBodyChars),
  format: z.enum(['markdown', 'plain']).default('markdown'),
  attachments: z.array(Attachment).max(LIMITS.maxAttachments).default([]),
});
export type Body = z.infer<typeof Body>;

const Timestamp = z.iso.datetime({ offset: false });

export const StatusEntry = z.strictObject({ s: MessageStatus, at: Timestamp });

/** Envelope de mensagem (PLANO 2.3, ADR-001). Também é a linha gravada no JSONL da thread. */
export const Envelope = z
  .strictObject({
    v: z.literal(PROTOCOL_VERSION),
    id: MessageId,
    kind: MessageKind,
    thread: ThreadId,
    corr: MessageId.nullable(),
    from: Sender,
    /** Nó, ou o humano só quando é a resposta a uma pergunta feita pelo painel. */
    to: Sender,
    body: Body,
    expects_reply: z.boolean(),
    reply_status: ReplyStatus.optional(),
    inferred: z.boolean().default(false),
    priority: Priority.default('normal'),
    created_at: Timestamp,
    ttl_ms: z.number().int().positive().max(LIMITS.maxTtlMs),
    hops: z.number().int().min(1),
    max_hops: z.number().int().min(1).max(LIMITS.maxHopsCeiling),
    mentions: z.array(NodeId).default([]),
    status: MessageStatus,
    status_history: z.array(StatusEntry).min(1),
  })
  .superRefine((m, ctx) => {
    const issue = (path: string, message: string) => ctx.addIssue({ code: 'custom', path: [path], message });

    if (m.kind === 'reply') {
      if (m.corr === null) issue('corr', 'reply precisa de corr (id do ask)');
      if (m.reply_status === undefined) issue('reply_status', 'reply precisa de reply_status');
    } else {
      if (m.corr !== null) issue('corr', `${m.kind} não pode ter corr`);
      if (m.reply_status !== undefined) issue('reply_status', `${m.kind} não pode ter reply_status`);
      if (m.inferred) issue('inferred', 'só reply pode ser inferida');
    }
    if (m.expects_reply !== (m.kind === 'ask')) issue('expects_reply', 'expects_reply é true só para ask');
    if (m.priority === 'interrupt' && m.kind !== 'ask' && m.kind !== 'say') {
      issue('priority', 'interrupt só vale para ask e say');
    }
    if (m.hops > m.max_hops) issue('hops', 'hops maior que max_hops');
    if (m.to.kind === 'human' && m.kind !== 'reply') issue('to', 'só reply pode ir para o humano');
    if (m.from.kind === 'node' && m.to.kind === 'node' && m.from.node === m.to.node) {
      issue('to', 'remetente e destinatário são o mesmo nó');
    }
    const last = m.status_history.at(-1);
    if (last && last.s !== m.status) issue('status', 'status diverge do último item de status_history');
  });
export type Envelope = z.infer<typeof Envelope>;

/**
 * Transições permitidas de status. `delivering → queued` cobre a entrega
 * abortada (ex.: o humano começou a digitar) antes de o agente receber.
 */
const TRANSITIONS: Readonly<Record<MessageStatus, readonly MessageStatus[]>> = {
  queued: ['delivering', 'cancelled', 'rejected', 'expired', 'failed'],
  delivering: ['delivered', 'queued', 'failed', 'expired'],
  delivered: ['replied', 'expired', 'failed'],
  replied: [],
  expired: [],
  failed: [],
  cancelled: [],
  rejected: [],
};

export function canTransition(from: MessageStatus, to: MessageStatus): boolean {
  return TRANSITIONS[from].includes(to);
}

/** Status final: nada mais acontece. `delivered` é final para mensagens sem resposta. */
export function isTerminal(status: MessageStatus, expectsReply: boolean): boolean {
  return TRANSITIONS[status].length === 0 || (status === 'delivered' && !expectsReply);
}

/** Aplica uma transição, devolvendo um novo envelope. Lança erro se for inválida. */
export function transition(m: Envelope, to: MessageStatus, at: Date = new Date()): Envelope {
  if (!canTransition(m.status, to)) {
    throw new Error(`transição inválida ${m.status} → ${to} (${m.id})`);
  }
  return { ...m, status: to, status_history: [...m.status_history, { s: to, at: at.toISOString() }] };
}

export interface NewEnvelopeInput {
  kind: MessageKind;
  thread: string;
  from: Sender;
  to: Sender;
  text: string;
  corr?: string;
  replyStatus?: ReplyStatus;
  inferred?: boolean;
  format?: Body['format'];
  attachments?: Attachment[];
  priority?: Priority;
  ttlMs?: number;
  hops?: number;
  maxHops?: number;
  mentions?: string[];
  now?: Date;
}

/** Monta um envelope novo em `queued` e valida o resultado. */
export function createEnvelope(input: NewEnvelopeInput): Envelope {
  const now = input.now ?? new Date();
  const at = now.toISOString();
  return Envelope.parse({
    v: PROTOCOL_VERSION,
    id: newId('message', now.getTime()),
    kind: input.kind,
    thread: input.thread,
    corr: input.corr ?? null,
    from: input.from,
    to: input.to,
    body: { text: input.text, format: input.format ?? 'markdown', attachments: input.attachments ?? [] },
    expects_reply: input.kind === 'ask',
    ...(input.replyStatus !== undefined && { reply_status: input.replyStatus }),
    inferred: input.inferred ?? false,
    priority: input.priority ?? 'normal',
    created_at: at,
    ttl_ms: input.ttlMs ?? LIMITS.defaultTtlMs,
    hops: input.hops ?? 1,
    max_hops: input.maxHops ?? LIMITS.defaultMaxHops,
    mentions: input.mentions ?? [],
    status: 'queued',
    status_history: [{ s: 'queued', at }],
  });
}
