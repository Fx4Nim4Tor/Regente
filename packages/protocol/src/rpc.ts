import { z } from 'zod';
import { Attachment, Envelope, LIMITS, MessageKind, MessageStatus, Priority, ReplyStatus, Sender } from './envelope.ts';
import { ExitCode } from './exit-codes.ts';
import { AttachmentId, CraftId, FolderId, MessageId, NodeId, NodeName, NoteId, NoteText, NoteTitle, PortalId, ThreadId, WorkspaceId } from './ids.ts';
import { HookEvent, NodeState, SelfStatus } from './states.ts';
import { TeamDecision, TeamSpec } from './team.ts';

/**
 * RPC local do Regente: JSON-RPC 2.0, uma mensagem por linha (NDJSON), sobre
 * named pipe (Windows) ou unix socket. A mesma definição serve CLI, daemon e UI.
 */

/** Capacidades concedidas a um nó (PLANO 6.1). */
export const Capability = z.enum([
  'ask',
  'say',
  'reply',
  'notify',
  'check',
  'recruit',
  'dismiss',
  'connect',
  'keys',
  'interrupt',
  'note.write',
  'portal.use',
  /** H32: o Mestre propõe e monta equipes no canvas (sempre com a aprovação do humano). */
  'team',
  /** H32: o cofre do workspace (memória, decisões e resumos em Markdown). */
  'vault',
]);
export type Capability = z.infer<typeof Capability>;

/** Notas e portais exigem também a ligação com eles no canvas (o humano vê todos). */
export const DEFAULT_CAPABILITIES: readonly Capability[] = ['ask', 'say', 'reply', 'notify', 'note.write', 'portal.use', 'vault'];
/** H32: o Mestre, que monta a equipe do workspace (preset `mestre`). */
export const MAESTRO_CAPABILITIES: readonly Capability[] = [...DEFAULT_CAPABILITIES, 'team'];

/**
 * Credencial: token de 256 bits (64 hex). Com `node`, é o token daquele nó
 * (válido para uma execução); sem `node`, é o token do humano local, que o
 * daemon grava em `~/.regente/run/daemon.json` (ACL só do usuário).
 */
export const Auth = z.strictObject({
  node: NodeId.optional(),
  token: z.string().regex(/^[0-9a-f]{64}$/, 'token inválido'),
});
export type Auth = z.infer<typeof Auth>;

const MAX_WAIT_MS = 24 * 60 * 60 * 1000;
const TimeoutMs = z.number().int().min(0).max(MAX_WAIT_MS);

/** Alvo como o agente o escreve: nome, id `n_...` ou `Nome@Workspace`. */
export const TargetRef = z.string().trim().min(1).max(120);

const Text = z.string().max(LIMITS.maxBodyChars);

export const PeerInfo = z.strictObject({
  node: NodeId,
  name: NodeName,
  ws: WorkspaceId,
  /** Endereço a usar nos comandos: `Nome` ou `Nome@Workspace` para outro workspace. */
  address: z.string(),
  preset: z.string(),
  state: NodeState,
  role: z.string().nullable(),
  /** H20: `lead`: você manda nele; `follow`: ele manda em você. Sem o campo: conversa livre. */
  link: z.enum(['lead', 'follow']).optional(),
  /** H20: o que ele declarou com `regente status` no turno atual ou no último (`done`, `blocked`…). */
  declared: SelfStatus.optional(),
});
export type PeerInfo = z.infer<typeof PeerInfo>;

export const MessageSummary = z.strictObject({
  id: MessageId,
  kind: MessageKind,
  thread: ThreadId,
  corr: MessageId.nullable(),
  from: Sender,
  status: MessageStatus,
  created_at: z.string(),
  preview: z.string().max(200),
  unread: z.boolean(),
});
export type MessageSummary = z.infer<typeof MessageSummary>;

export const ReplyInfo = z.strictObject({
  id: MessageId,
  from: Sender,
  text: Text,
  reply_status: ReplyStatus,
  inferred: z.boolean(),
});
export type ReplyInfo = z.infer<typeof ReplyInfo>;

/** H20: uma ordem (ask) do líder e em que pé está. */
export const OrderInfo = z.strictObject({
  id: MessageId,
  to: z.string(),
  node: NodeId,
  text: z.string(),
  sent_at: z.string(),
  /** queued/delivered/working/replied/done/blocked, ou o fim da mensagem (expired, failed…). */
  progress: z.enum(['queued', 'delivered', 'working', 'replied', 'done', 'blocked', 'expired', 'failed', 'cancelled', 'rejected']),
  reply: z.string().nullable(),
  note: z.string().nullable(),
});
export type OrderInfo = z.infer<typeof OrderInfo>;

const Empty = z.strictObject({});

/** Nota por título (sem diferenciar maiúsculas) ou id `o_…`. */
const NoteRef = z.string().trim().min(1).max(64);

export const NoteInfo = z.strictObject({
  id: NoteId,
  title: NoteTitle,
  chars: z.number().int(),
  updated_at: z.string(),
  updated_by: z.string().nullable(),
});
export type NoteInfo = z.infer<typeof NoteInfo>;
/** Portal (C4) por título ou id `p_…`. */
const PortalRef = z.string().trim().min(1).max(80);

export const PortalInfo = z.strictObject({
  id: PortalId,
  title: z.string(),
  url: z.string(),
  device: z.string(),
});
export type PortalInfo = z.infer<typeof PortalInfo>;

/**
 * App de criação ligado a um agente (H25), para o MCP do Regente (`regente mcp`). `label` é o
 * prefixo das ferramentas (`filmcraft`, `filmcraft_2`…). `bridge`: como falar com o app aberto
 * (nulo enquanto fechado; `craft.open` abre).
 */
export const CraftInfo = z.strictObject({
  id: z.string(),
  app: z.enum(['filmcraft', 'photocraft']),
  title: z.string(),
  label: z.string(),
  version: z.string().nullable(),
  /** O MCP da CLI sem o app (lista as ferramentas mesmo com o app fechado); nulo sem instalar. */
  list: z.strictObject({ command: z.string(), args: z.array(z.string()) }).nullable(),
  project: z.string().nullable(),
  /** A pasta que o app pode ler e gravar (a do workspace). */
  root: z.string(),
  running: z.boolean(),
  bridge: z.strictObject({ command: z.string(), args: z.array(z.string()), env: z.record(z.string(), z.string()) }).nullable(),
});
export type CraftInfo = z.infer<typeof CraftInfo>;

/** Anexo (C5) por nome do arquivo ou id `f_…`. */
const AttachmentRef = z.string().trim().min(1).max(200);

export const AttachmentInfo = z.strictObject({
  id: AttachmentId,
  name: z.string(),
  kind: z.string(),
  size: z.number().int(),
  /** Caminho do arquivo no computador (o agente pode abrir imagens e PDFs por ele). */
  path: z.string(),
});
export type AttachmentInfo = z.infer<typeof AttachmentInfo>;

/** Arquivo numa pasta de downloads (H8). */
export const FolderFile = z.strictObject({ name: z.string(), size: z.number().int(), path: z.string() });
export type FolderFile = z.infer<typeof FolderFile>;
export const FolderInfo = z.strictObject({
  id: FolderId,
  name: z.string(),
  path: z.string(),
  /** Navegador que baixa nela. */
  portal: z.string().optional(),
  files: z.array(FolderFile),
});
export type FolderInfo = z.infer<typeof FolderInfo>;

/** O que um agente pode fazer num portal ligado a ele. */
export const PortalCommand = z.discriminatedUnion('cmd', [
  z.strictObject({ cmd: z.literal('open'), url: z.string().trim().min(1).max(4096) }),
  z.strictObject({ cmd: z.literal('read') }),
  z.strictObject({ cmd: z.literal('url') }),
  z.strictObject({ cmd: z.literal('screenshot') }),
  z.strictObject({ cmd: z.literal('click'), selector: z.string().min(1).max(1000) }),
  z.strictObject({ cmd: z.literal('type'), selector: z.string().min(1).max(1000), text: z.string().max(20_000) }),
  z.strictObject({ cmd: z.literal('back') }),
  /**
   * Só no Android (E4): um roteiro de comandos (`tap 3; type 1 "oi"; key enter`), com a tela nova
   * no fim. `quiet` não lê a tela depois das ações.
   */
  z.strictObject({ cmd: z.literal('android'), script: z.string().trim().min(1).max(20_000), quiet: z.boolean().optional() }),
  /**
   * Só no navegador (F3): roteiro como o do Android (`read; click 3; type 2 "oi" --enter`), pelo
   * CDP, com a página nova no fim.
   */
  z.strictObject({ cmd: z.literal('browser'), script: z.string().trim().min(1).max(20_000), quiet: z.boolean().optional() }),
]);
export type PortalCommand = z.infer<typeof PortalCommand>;

const Queued = z.strictObject({ id: MessageId, thread: ThreadId, status: MessageStatus });

/** H32: caminho de uma página do cofre, relativo a ele (`decisoes/2026-11-29-x.md`). */
export const VaultPath = z
  .string()
  .trim()
  .min(1)
  .max(200)
  .regex(/^[^\\:*?"<>|\p{Cc}]+$/u, 'caminho com caractere proibido');
/** Tamanho máximo de uma página do cofre (passou: resuma). */
export const VAULT_PAGE_MAX = 32 * 1024;
export const VaultPage = z.strictObject({
  path: z.string(),
  title: z.string(),
  summary: z.string(),
  updated: z.string(),
  author: z.string().nullable(),
  bytes: z.number().int(),
});
export type VaultPage = z.infer<typeof VaultPage>;
export const VaultHit = z.strictObject({ path: z.string(), title: z.string(), summary: z.string(), line: z.string(), score: z.number() });
export type VaultHit = z.infer<typeof VaultHit>;

/** Catálogo de métodos do MVP. Comandos das fases 2 e 3 entram aqui quando existirem. */
export const METHODS = {
  whoami: {
    params: Empty,
    result: z.strictObject({ you: Sender, capabilities: z.array(Capability) }),
  },
  list: {
    params: Empty,
    result: z.strictObject({ you: Sender, peers: z.array(PeerInfo) }),
  },
  ask: {
    params: z.strictObject({
      to: TargetRef,
      text: Text,
      thread: ThreadId.optional(),
      attachments: z.array(Attachment).max(LIMITS.maxAttachments).optional(),
      priority: Priority.optional(),
      ttl_ms: z.number().int().positive().max(LIMITS.maxTtlMs).optional(),
    }),
    result: Queued,
  },
  say: {
    params: z.strictObject({
      to: TargetRef,
      text: Text,
      thread: ThreadId.optional(),
      priority: Priority.optional(),
    }),
    result: Queued,
  },
  reply: {
    params: z.strictObject({
      corr: MessageId,
      text: Text,
      status: ReplyStatus.default('ok'),
      /** H32: resumo curto da conversa para o cofre (no lugar do resumo automático). */
      summary: z.string().trim().min(1).max(500).optional(),
    }),
    result: z.strictObject({ id: MessageId }),
  },
  wait: {
    params: z.strictObject({ id: MessageId, timeout_ms: TimeoutMs }),
    result: z.strictObject({ id: MessageId, status: MessageStatus, reply: ReplyInfo.nullable() }),
  },
  'inbox.list': {
    params: z.strictObject({
      unread_only: z.boolean().default(false),
      limit: z.number().int().min(1).max(500).default(50),
    }),
    result: z.strictObject({ messages: z.array(MessageSummary) }),
  },
  'inbox.read': {
    params: z.strictObject({ id: MessageId }),
    result: z.strictObject({ message: Envelope }),
  },
  'inbox.wait': {
    params: z.strictObject({ timeout_ms: TimeoutMs }),
    result: z.strictObject({ message: Envelope }),
  },
  /**
   * H20: as perguntas (ordens) que você mandou e em que pé estão. Por padrão, só as para quem você
   * lidera; `all`: todas as suas.
   */
  orders: {
    params: z.strictObject({
      all: z.boolean().default(false),
      limit: z.number().int().min(1).max(200).default(30),
    }),
    result: z.strictObject({ orders: z.array(OrderInfo) }),
  },
  'status.set': {
    params: z.strictObject({ status: SelfStatus, note: z.string().max(500).optional() }),
    result: z.strictObject({ state: NodeState }),
  },
  hook: {
    params: z.strictObject({ event: HookEvent, payload: z.record(z.string(), z.unknown()) }),
    /**
     * `context`: texto que o hook devolve ao agente como contexto extra do próximo prompt (E5: o
     * aviso de um Android recém-ligado), sem abrir um turno novo.
     */
    result: z.strictObject({ ok: z.literal(true), context: z.string().optional() }),
  },
  /** Notas ligadas a quem pergunta (o humano vê todas). */
  'note.list': {
    params: Empty,
    result: z.strictObject({ notes: z.array(NoteInfo) }),
  },
  'note.read': {
    params: z.strictObject({ note: NoteRef }),
    /** `images`: caminhos das imagens da nota (D4), para o agente abrir. */
    result: z.strictObject({ note: NoteInfo, text: NoteText, images: z.array(z.string()).default([]) }),
  },
  'note.write': {
    params: z.strictObject({ note: NoteRef, text: NoteText, mode: z.enum(['replace', 'append']).default('replace') }),
    result: z.strictObject({ note: NoteInfo }),
  },
  /** Portais (navegador) ligados a quem pergunta (o humano vê todos). */
  'portal.list': {
    params: Empty,
    result: z.strictObject({ portals: z.array(PortalInfo) }),
  },
  /** Anexos ligados a quem pergunta (o humano vê todos). */
  'attach.list': {
    params: Empty,
    result: z.strictObject({ attachments: z.array(AttachmentInfo) }),
  },
  /** Texto de um anexo de texto; para imagem/PDF, só as informações (o agente abre pelo caminho). */
  'attach.read': {
    params: z.strictObject({ attachment: AttachmentRef }),
    result: z.strictObject({ attachment: AttachmentInfo, text: z.string().nullable() }),
  },
  /** Pastas de downloads ligadas a quem pergunta (o humano vê todas), com os arquivos. */
  'folder.list': {
    params: Empty,
    result: z.strictObject({ folders: z.array(FolderInfo) }),
  },
  /** Um arquivo de uma pasta ligada, pelo nome: texto (até 1 MB) ou só o caminho (PDF, imagem…). */
  'folder.read': {
    params: z.strictObject({ file: z.string().trim().min(1).max(400) }),
    result: z.strictObject({ folder: z.string(), file: FolderFile, text: z.string().nullable() }),
  },
  /** H25: apps de criação ligados a quem pergunta (o humano vê todos). */
  'craft.linked': {
    params: Empty,
    result: z.strictObject({ crafts: z.array(CraftInfo) }),
  },
  /** Abre um app ligado (se fechado) e espera ficar pronto. */
  'craft.open': {
    params: z.strictObject({ craft: z.string().trim().min(1).max(80) }),
    result: z.strictObject({ craft: CraftInfo }),
  },
  /** Comando num portal; o app precisa estar aberto (o navegador vive na janela). */
  'portal.do': {
    params: z.strictObject({ portal: PortalRef, command: PortalCommand }),
    result: z.strictObject({
      portal: PortalInfo,
      ok: z.boolean(),
      /** Texto da página (`read`), caminho do PNG (`screenshot`), URL atual etc. */
      output: z.string(),
    }),
  },
  /**
   * H32: o Mestre propõe uma equipe (agentes, ligações com quem manda, notas). A janela mostra a
   * proposta ao humano; só com "Criar equipe" o daemon cria. Espera a decisão até `timeout_ms`.
   */
  'team.propose': {
    params: z.strictObject({ spec: TeamSpec, timeout_ms: TimeoutMs.default(30 * 60 * 1000) }),
    result: z.strictObject({
      decision: TeamDecision,
      /** ref da proposta → id do agente criado. */
      created: z.record(z.string(), NodeId),
      notes: z.record(z.string(), NoteId),
      removed: z.array(NodeId),
      /** H40: agentes que já existiam e ganharam papel novo. */
      updated: z.array(NodeId).optional(),
      /** H39: ref → id do app de criação posto no canvas. */
      crafts: z.record(z.string(), CraftId).optional(),
      /** H39: refs dos apps que estão sendo instalados (entram no canvas ao terminar). */
      installing: z.array(z.string()).optional(),
      /** O que o humano mudou ou o motivo de não ter criado. */
      message: z.string().optional(),
    }),
  },
  /**
   * H40: tudo o que está no workspace do Mestre (agentes, notas, apps e ligações), para ele
   * aproveitar o que existe antes de propor (os ids servem na proposta).
   */
  'team.show': {
    params: z.strictObject({}),
    result: z.strictObject({
      agents: z.array(
        z.strictObject({
          id: NodeId,
          name: z.string(),
          preset: z.string(),
          role: z.string().nullable(),
          model: z.string().nullable(),
          state: z.string(),
          /** Criado por este Mestre (só esses podem ir em `remove`). */
          mine: z.boolean(),
          self: z.boolean(),
        }),
      ),
      notes: z.array(z.strictObject({ id: NoteId, title: z.string() })),
      crafts: z.array(z.strictObject({ id: CraftId, app: z.string() })),
      connections: z.array(z.strictObject({ a: z.string(), b: z.string(), lead: z.string().nullable() })),
    }),
  },
  /** H32: páginas do cofre do workspace (só título e resumo; leia a que precisar). */
  'vault.list': {
    params: z.strictObject({ dir: VaultPath.optional() }),
    result: z.strictObject({ root: z.string(), pages: z.array(VaultPage) }),
  },
  'vault.read': {
    params: z.strictObject({ path: VaultPath }),
    result: z.strictObject({ page: VaultPage, text: z.string() }),
  },
  'vault.write': {
    params: z.strictObject({ path: VaultPath, text: z.string().max(VAULT_PAGE_MAX), mode: z.enum(['replace', 'append']).default('replace') }),
    result: z.strictObject({ page: VaultPage }),
  },
  /** Busca por palavras em títulos, resumos e textos; sem IA, barata. */
  'vault.search': {
    params: z.strictObject({ query: z.string().trim().min(1).max(200), limit: z.number().int().min(1).max(30).default(10) }),
    result: z.strictObject({ hits: z.array(VaultHit) }),
  },
} as const;

export type MethodName = keyof typeof METHODS;
export type ParamsOf<M extends MethodName> = z.input<(typeof METHODS)[M]['params']>;
export type ParsedParamsOf<M extends MethodName> = z.output<(typeof METHODS)[M]['params']>;
export type ResultOf<M extends MethodName> = z.output<(typeof METHODS)[M]['result']>;

export const METHOD_NAMES = Object.keys(METHODS) as MethodName[];

export function isMethodName(name: string): name is MethodName {
  return Object.hasOwn(METHODS, name);
}

/** Códigos de erro: os padrão do JSON-RPC e os do Regente (faixa -32000). */
export const RpcErrorCode = {
  PARSE_ERROR: -32700,
  INVALID_REQUEST: -32600,
  METHOD_NOT_FOUND: -32601,
  INVALID_PARAMS: -32602,
  INTERNAL: -32603,
  UNAUTHORIZED: -32001,
  FORBIDDEN: -32002,
  NOT_FOUND: -32004,
  GONE: -32006,
  REJECTED: -32007,
  TIMEOUT: -32008,
  REMOTE_ERROR: -32009,
} as const;
export type RpcErrorCode = (typeof RpcErrorCode)[keyof typeof RpcErrorCode];

const EXIT_FOR_ERROR: Readonly<Record<RpcErrorCode, ExitCode>> = {
  [RpcErrorCode.PARSE_ERROR]: ExitCode.INTERNAL,
  [RpcErrorCode.INVALID_REQUEST]: ExitCode.INTERNAL,
  [RpcErrorCode.METHOD_NOT_FOUND]: ExitCode.USAGE,
  [RpcErrorCode.INVALID_PARAMS]: ExitCode.USAGE,
  [RpcErrorCode.INTERNAL]: ExitCode.INTERNAL,
  [RpcErrorCode.UNAUTHORIZED]: ExitCode.PERMISSION_DENIED,
  [RpcErrorCode.FORBIDDEN]: ExitCode.PERMISSION_DENIED,
  [RpcErrorCode.NOT_FOUND]: ExitCode.TARGET_NOT_FOUND,
  [RpcErrorCode.GONE]: ExitCode.TARGET_GONE,
  [RpcErrorCode.REJECTED]: ExitCode.REJECTED,
  [RpcErrorCode.TIMEOUT]: ExitCode.TIMEOUT,
  [RpcErrorCode.REMOTE_ERROR]: ExitCode.REMOTE_ERROR,
};

/** Código de saída da CLI para um erro RPC. Códigos desconhecidos viram INTERNAL. */
export function exitCodeForError(code: number): ExitCode {
  return (EXIT_FOR_ERROR as Record<number, ExitCode | undefined>)[code] ?? ExitCode.INTERNAL;
}

const RequestId = z.union([z.string().min(1).max(64), z.number().int()]);

export const RpcError = z.strictObject({
  code: z.number().int(),
  message: z.string(),
  data: z.unknown().optional(),
});
export type RpcError = z.infer<typeof RpcError>;

const RawRequest = z.strictObject({
  jsonrpc: z.literal('2.0'),
  id: RequestId,
  method: z.string(),
  params: z.unknown().optional(),
  auth: Auth.optional(),
});

export const RpcResponse = z.union([
  z.strictObject({ jsonrpc: z.literal('2.0'), id: RequestId, result: z.unknown() }),
  z.strictObject({ jsonrpc: z.literal('2.0'), id: RequestId.nullable(), error: RpcError }),
]);
export type RpcResponse = z.infer<typeof RpcResponse>;

export type RpcRequest<M extends MethodName = MethodName> = {
  jsonrpc: '2.0';
  id: string | number;
  method: M;
  params: ParsedParamsOf<M>;
  auth?: Auth;
};

export type ErrorResponse = { jsonrpc: '2.0'; id: string | number | null; error: RpcError };

export function errorResponse(
  id: string | number | null,
  code: RpcErrorCode,
  message: string,
  data?: unknown,
): ErrorResponse {
  return { jsonrpc: '2.0', id, error: data === undefined ? { code, message } : { code, message, data } };
}

export function resultResponse<M extends MethodName>(id: string | number, _method: M, result: ResultOf<M>) {
  return { jsonrpc: '2.0' as const, id, result };
}

/** Monta uma requisição (lado do cliente). */
export function buildRequest<M extends MethodName>(
  id: string | number,
  method: M,
  params: ParamsOf<M>,
  auth?: Auth,
): { jsonrpc: '2.0'; id: string | number; method: M; params: ParamsOf<M>; auth?: Auth } {
  return auth ? { jsonrpc: '2.0', id, method, params, auth } : { jsonrpc: '2.0', id, method, params };
}

export type ParseRequestResult = { ok: true; request: RpcRequest } | { ok: false; response: ErrorResponse };

/** Valida uma requisição recebida (lado do daemon): envelope JSON-RPC, método e parâmetros. */
export function parseRequest(raw: unknown): ParseRequestResult {
  const envelope = RawRequest.safeParse(raw);
  if (!envelope.success) {
    const id = typeof raw === 'object' && raw !== null && 'id' in raw ? RequestId.safeParse(raw.id) : null;
    return {
      ok: false,
      response: errorResponse(id?.success ? id.data : null, RpcErrorCode.INVALID_REQUEST, 'requisição inválida', {
        issues: envelope.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
      }),
    };
  }
  const { id, method, auth } = envelope.data;
  if (!isMethodName(method)) {
    return { ok: false, response: errorResponse(id, RpcErrorCode.METHOD_NOT_FOUND, `método desconhecido: ${method}`) };
  }
  const params = METHODS[method].params.safeParse(envelope.data.params ?? {});
  if (!params.success) {
    return {
      ok: false,
      response: errorResponse(id, RpcErrorCode.INVALID_PARAMS, 'parâmetros inválidos', {
        issues: params.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
      }),
    };
  }
  const request = { jsonrpc: '2.0', id, method, params: params.data } as RpcRequest;
  if (auth) request.auth = auth;
  return { ok: true, request };
}

