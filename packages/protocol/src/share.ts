import { z } from 'zod';
import { NodeId, NodeName, WorkspaceId } from './ids.ts';

/**
 * Compartilhar um workspace ao vivo (C6, docs/ADR-002-compartilhar.md).
 *
 * O anfitrião abre um servidor WebSocket sobre TLS-PSK: a chave do convite É a chave do TLS. Os
 * dois lados provam que têm o segredo (sem certificado para conferir, sem "aceitar mesmo assim"),
 * e a troca de chaves é efêmera (ECDHE-PSK). Quem fala com o anfitrião é o daemon do convidado;
 * a janela do convidado fala com o próprio daemon, como sempre.
 */

export const SHARE_TLS = {
  // Só cifras com troca de chaves efêmera (o segredo do convite vazado depois não abre o tráfego antigo).
  ciphers: 'ECDHE-PSK-CHACHA20-POLY1305:DHE-PSK-AES256-GCM-SHA384',
  minVersion: 'TLSv1.2',
  maxVersion: 'TLSv1.2',
} as const;

export const ShareRole = z.enum(['view', 'edit']);
export type ShareRole = z.infer<typeof ShareRole>;

/** Até quantos convidados ao mesmo tempo, e quanto vale um convite. */
export const SHARE_MAX_GUESTS = 5;
export const INVITE_TTL_MS = 8 * 60 * 60 * 1000;
/** Maior mensagem pela conexão (um anexo de até 20 MB vai em base64). */
export const SHARE_MAX_PAYLOAD = 32 * 1024 * 1024;
export const SHARE_UPLOAD_MAX = 20 * 1024 * 1024;

/** O que vai dentro do convite (texto `regente:<base64url>`). */
export const Invite = z.strictObject({
  v: z.literal(1),
  /** Endereços do anfitrião, na ordem de tentativa (rede local primeiro, 127.0.0.1 por último). */
  addrs: z.array(z.string().max(64)).min(1).max(16),
  port: z.number().int().min(1).max(65535),
  /** Identidade PSK (diz ao anfitrião qual convite é). */
  id: z.string().regex(/^[A-Za-z0-9_-]{8,64}$/),
  /** Chave PSK: 32 bytes em hex. */
  key: z.string().regex(/^[0-9a-f]{64}$/),
  host: z.string().max(80),
  workspace: z.string().max(60),
  role: ShareRole,
});
export type Invite = z.infer<typeof Invite>;

const PREFIX = 'regente:';

// base64url sem Buffer: o protocolo também roda na janela.
function toB64url(s: string): string {
  let bin = '';
  for (const b of new TextEncoder().encode(s)) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromB64url(t: string): string {
  if (!/^[A-Za-z0-9_-]*$/.test(t)) throw new Error('base64url inválido');
  const b = t.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b + '='.repeat((4 - (b.length % 4)) % 4));
  return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

export function encodeInvite(i: Invite): string {
  return PREFIX + toB64url(JSON.stringify(Invite.parse(i)));
}

export function decodeInvite(text: string): Invite {
  const t = text.trim();
  if (!t.startsWith(PREFIX)) throw new Error('isto não é um convite do Regente (começa com "regente:")');
  let raw: unknown;
  try {
    raw = JSON.parse(fromB64url(t.slice(PREFIX.length)));
  } catch {
    throw new Error('convite corrompido (copie o texto inteiro)');
  }
  const parsed = Invite.safeParse(raw);
  if (!parsed.success) throw new Error('convite inválido ou de outra versão do Regente');
  return parsed.data;
}

/** Métodos que o convidado pode chamar, por papel. O anfitrião confere tudo de novo. */
export const SHARE_VIEW_METHODS = new Set(['share.hello', 'attachment.data', 'presence']);
export const SHARE_EDIT_METHODS = new Set([
  ...SHARE_VIEW_METHODS,
  'connection.add',
  'connection.remove',
  'connection.mode',
  'layout.set',
  'note.add',
  'note.update',
  'note.remove',
  'drawings.set',
  'portal.add',
  'portal.update',
  'portal.remove',
  'attachment.upload',
  'attachment.remove',
  'pty.input',
  'agent.join',
  'agent.leave',
  'agent.pty',
  'bridge.send',
  'bridge.reply',
]);

export const ShareHello = z.strictObject({ name: z.string().trim().min(1).max(40) });
export const AttachmentUpload = z.strictObject({
  name: z.string().min(1).max(200),
  data: z.string().max(Math.ceil((SHARE_UPLOAD_MAX * 4) / 3) + 4),
  x: z.number().finite(),
  y: z.number().finite(),
});
export const Presence = z.strictObject({ x: z.number().finite(), y: z.number().finite() });

/** Um convidado, como o anfitrião o vê. */
export interface ShareGuest {
  id: string;
  name: string;
  role: ShareRole;
  since: string;
}

/** Estado do compartilhamento de um workspace (para a janela do anfitrião). */
export interface ShareStatus {
  ws: string;
  active: boolean;
  guests: ShareGuest[];
  /** Terminais liberados para os editores digitarem. */
  grants: string[];
  /** Convites vivos (sem a chave). */
  invites: Array<{ id: string; role: ShareRole; expiresAt: string }>;
}

export const ShareGrant = z.strictObject({ node: NodeId, enabled: z.boolean() });
export const ShareTarget = z.strictObject({ ws: WorkspaceId });

/** O Claude do convidado entrando no canvas do anfitrião (S4): mesmo id dos dois lados. */
export const AgentJoin = z.strictObject({ id: NodeId, name: NodeName });
export const AgentLeave = z.strictObject({ id: NodeId });
/** H35: a tela do Claude do convidado, para todos verem (a inteira ou o que veio depois). */
export const AgentPty = z.strictObject({
  id: NodeId,
  kind: z.enum(['snapshot', 'data', 'exit']),
  data: z.string().max(4 * 1024 * 1024),
  cols: z.number().int().min(1).max(1000).optional(),
  rows: z.number().int().min(1).max(500).optional(),
});

/** Mensagem do Claude do convidado para um agente do anfitrião (vai pela ponte). */
export const BridgeSend = z.strictObject({
  from: NodeId,
  to: NodeId,
  kind: z.enum(['ask', 'say']),
  text: z.string().min(1).max(100_000),
  /** Id da mensagem no barramento do convidado (volta no `corr` da resposta). */
  ref: z.string().max(64),
});
/** Resposta do Claude do convidado a um ask de um agente do anfitrião. */
export const BridgeReply = z.strictObject({
  from: NodeId,
  /** Id do ask no barramento do anfitrião. */
  corr: z.string().max(64),
  text: z.string().max(100_000),
  status: z.enum(['ok', 'error', 'partial']).optional(),
});

/** Mensagem que chega do anfitrião para o Claude do convidado. */
export interface BridgeDelivery {
  kind: 'ask' | 'say' | 'reply';
  /** Id no barramento do anfitrião (o convidado devolve no `corr` da resposta). */
  id: string;
  from: string;
  to: string;
  text: string;
  /** Numa resposta: o `ref` (id no convidado) do ask original. */
  corr: string | null;
  status?: 'ok' | 'error' | 'partial';
}

/** Como o convidado vê o workspace remoto: quem é o anfitrião, o papel e o que pode digitar. */
export interface RemoteInfo {
  host: string;
  role: ShareRole;
  /** Terminais em que o convidado pode digitar (só editores). */
  grants: string[];
}

/** Cursor de alguém no canvas (S2), em coordenadas do canvas; `x` nulo: a pessoa saiu. */
export interface PresenceView {
  ws: string;
  id: string;
  name: string;
  color: number;
  x: number | null;
  y: number | null;
}
