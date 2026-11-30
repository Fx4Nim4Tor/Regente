import {
  DEFAULT_CAPABILITIES,
  RpcErrorCode,
  errorResponse,
  parseRequest,
  resultResponse,
  type Capability,
  type MethodName,
  type NodeRef,
  type NodeState,
  type NoteInfo,
  type ParsedParamsOf,
  type Envelope,
  type OrderInfo,
  type PeerInfo,
  type PortalCommand,
  type PortalInfo,
  type ResultOf,
  type RpcResponse,
  type Sender,
  type UiNote,
  type UiPortal,
  type UiAttachment,
  type UiFolder,
  type AttachmentInfo,
  type CraftInfo,
  type TeamSpec,
} from '@regente/protocol';
import type { CraftStore } from '../craft/store.ts';
import type { MessageBus } from '../bus/bus.ts';
import type { NodeDirectory } from '../bus/directory.ts';
import { BusError } from '../bus/errors.ts';
import { NoteError, type NoteStore } from '../notes.ts';
import type { PortalReply, PortalStore } from '../portals.ts';
import type { AttachmentStore } from '../attachments.ts';
import { FolderError, folderName, listFolder, type FolderStore } from '../folders.ts';
import type { NodeRuntime } from '../state/runtime.ts';
import { TeamError, type TeamResult } from '../team.ts';
import { VaultError, type VaultStore } from '../vault.ts';
import type { Principal, TokenRegistry } from './tokens.ts';

/**
 * Atende uma requisição JSON-RPC já decodificada: valida, autentica (todo pedido
 * exige token, PLANO 6.1), checa a capacidade e chama o barramento ou o runtime.
 */

export interface NodeInfo {
  ref: NodeRef;
  preset: string;
  role: string | null;
  capabilities: readonly Capability[];
  /** Ausente para nós sem terminal (externos). */
  runtime?: NodeRuntime;
  /** Sessão do Claude Code (para `--resume`) ou do Codex (`codex resume`, H22). */
  sessionId?: string;
  /** Pasta de trabalho do processo. */
  cwd?: string;
  /** Modelo pedido na criação (Claude Code), para recriar igual. */
  model?: string;
  /** H34: esforço de raciocínio (`--effort`). */
  effort?: string;
  /** Skills da biblioteca instaladas neste agente (F2). */
  skills?: string[];
  /** MDs tirados só deste agente (H18): `claudeMdExcludes`. */
  mdExcludes?: string[];
  /** Compactar sozinho a partir deste % do contexto (H18); nulo: desligado; ausente: o padrão. */
  autoCompactPct?: number | null;
  /** Parado pelo humano: não é recriado ao reabrir o app. */
  dismissed?: boolean;
  /** Claude de um convidado no canvas do anfitrião (C6): nome de quem o trouxe. */
  owner?: string;
  /** No convidado: representante local de um agente do anfitrião (a ponte entrega por ele). */
  proxy?: boolean;
}

export interface ApiContext {
  bus: MessageBus;
  directory: NodeDirectory;
  tokens: TokenRegistry;
  node(nodeId: string): NodeInfo | undefined;
  /** Nome do humano no cabeçalho do painel (nos terminais aparece como `user`). */
  humanName: string;
  notes: NoteStore;
  /** Caminho de uma imagem de nota (D4). */
  noteImagePath?: (note: UiNote, img: { id: string; name: string }) => string;
  /** Portais (C4) e o comando levado até a janela. */
  portals: PortalStore;
  attachments: AttachmentStore;
  /** Pastas de downloads dos navegadores (H8). */
  folders?: FolderStore;
  /** Apps de criação (H25). */
  crafts?: CraftStore;
  /** `node`: o agente que pediu (a pasta de downloads criada durante o comando nasce ligada a ele, H10). */
  portalCommand(portal: string, command: PortalCommand, node?: string | null): Promise<PortalReply>;
  /** Contexto extra devolvido por um hook do agente (E5: aviso de Android recém-ligado). */
  hookContext?(node: string, event: string): string | null;
  /** H22: o daemon vê cada hook (o Codex manda o id da conversa no fim de cada resposta). */
  onHook?(node: string, event: string, payload: Record<string, unknown>): void;
  /** Guia do Android para o modelo deste agente (E5). */
  androidGuide?(node: string | null): string;
  /** O guia, só na primeira vez de um agente que não tem a skill (outras CLIs); senão nulo. */
  androidIntro?(node: string): string | null;
  /** Guia do navegador para o modelo deste agente (F3). */
  browserGuide?(node: string | null): string;
  /** O guia do navegador, só na primeira vez de um agente sem a skill; senão nulo. */
  browserIntro?(node: string): string | null;
  /** H32: o Mestre propõe uma equipe; espera a decisão do humano. */
  proposeTeam?(master: NodeInfo, spec: TeamSpec, timeoutMs: number): Promise<TeamResult>;
  /** H40: o workspace do Mestre inteiro (para aproveitar o que existe). */
  teamShow?(master: NodeInfo): ResultOf<'team.show'>;
  /** H32: o cofre de um workspace. */
  vault?(ws: string): VaultStore;
  /** H32: resumo de conversa mandado junto com a resposta (vai para o cofre). */
  onReplySummary?(corr: string, summary: string, by: string): void;
}

/** Capacidade exigida por método; os ausentes são livres para qualquer identidade autenticada. */
const REQUIRES: Partial<Record<MethodName, Capability>> = {
  ask: 'ask',
  say: 'say',
  reply: 'reply',
  'note.write': 'note.write',
  'portal.do': 'portal.use',
  'craft.open': 'portal.use',
  'team.propose': 'team',
  'team.show': 'team',
  'vault.list': 'vault',
  'vault.read': 'vault',
  'vault.write': 'vault',
  'vault.search': 'vault',
};

/** Métodos que só fazem sentido para um nó (o humano não tem terminal nem hooks). */
const NODE_ONLY = new Set<MethodName>(['reply', 'hook', 'status.set', 'team.propose', 'team.show', 'vault.list', 'vault.read', 'vault.write', 'vault.search']);

class RpcFailure extends Error {
  readonly code: RpcErrorCode;
  readonly data: unknown;
  constructor(code: RpcErrorCode, message: string, data?: unknown) {
    super(message);
    this.code = code;
    this.data = data;
  }
}

type Caller = { principal: Principal; sender: Sender; info: NodeInfo | undefined; capabilities: readonly Capability[] };

type Handler<M extends MethodName> = (ctx: ApiContext, caller: Caller, params: ParsedParamsOf<M>) => Promise<ResultOf<M>> | ResultOf<M>;

/** H20: o modo da ligação visto por quem pergunta. */
function linkOf(ctx: ApiContext, me: Sender, other: string): { link?: 'lead' | 'follow' } {
  if (me.kind !== 'node') return {};
  const lead = ctx.directory.lead?.(me.node, other) ?? null;
  return lead === null ? {} : { link: lead === me.node ? 'lead' : 'follow' };
}

const clip = (t: string, n: number) => (t.length > n ? `${t.slice(0, n)}…` : t);

/** Em que pé está uma ordem: a resposta, o que o seguidor declarou depois de recebê-la e o estado dele. */
function orderInfo(ctx: ApiContext, m: Envelope): OrderInfo {
  const to = m.to as { node: string; name: string };
  const reply = ctx.bus.replyTo(m.id);
  const rt = ctx.node(to.node)?.runtime;
  const deliveredAt = Date.parse(m.status_history.find((h) => h.s === 'delivered')?.at ?? '') || null;
  const declared = rt?.status.declared;
  const after = declared && deliveredAt !== null && declared.at >= deliveredAt ? declared : null;
  let progress: OrderInfo['progress'];
  if (m.status === 'queued' || m.status === 'delivering') progress = 'queued';
  else if (m.status !== 'delivered' && m.status !== 'replied') progress = m.status;
  else if (after?.status === 'done') progress = 'done';
  else if (after?.status === 'blocked') progress = 'blocked';
  else if (reply) progress = 'replied';
  else if (rt?.status.state === 'busy') progress = 'working';
  else progress = 'delivered';
  return {
    id: m.id,
    to: to.name,
    node: to.node,
    text: clip(m.body.text, 200),
    sent_at: m.created_at,
    progress,
    reply: reply ? clip(reply.body.text, 400) : null,
    note: after?.note ?? null,
  };
}

const HANDLERS: { [M in MethodName]: Handler<M> } = {
  whoami: (_ctx, c) => ({ you: c.sender, capabilities: [...c.capabilities] }),

  list: (ctx, c) => ({
    you: c.sender,
    peers: ctx.directory.reachable(c.sender).map((d): PeerInfo => {
      const info = ctx.node(d.ref.node);
      const sameWs = c.sender.kind === 'node' && c.sender.ws === d.ref.ws;
      return {
        node: d.ref.node,
        name: d.ref.name,
        ws: d.ref.ws,
        address: sameWs ? d.ref.name : `${d.ref.name}@${d.ref.ws}`,
        preset: info?.preset ?? 'unknown',
        state: stateOf(info, d.alive),
        role: info?.role ?? null,
        ...linkOf(ctx, c.sender, d.ref.node),
        ...(info?.runtime?.status.declared && { declared: info.runtime.status.declared.status }),
      };
    }),
  }),

  ask: (ctx, c, p) => {
    const m = ctx.bus.send({
      kind: 'ask',
      from: c.sender,
      to: p.to,
      text: p.text,
      ...(p.thread !== undefined && { thread: p.thread }),
      ...(p.attachments !== undefined && { attachments: p.attachments }),
      ...(p.priority !== undefined && { priority: interruptAllowed(c, p.priority) }),
      ...(p.ttl_ms !== undefined && { ttlMs: p.ttl_ms }),
    });
    return { id: m.id, thread: m.thread, status: m.status };
  },

  say: (ctx, c, p) => {
    const m = ctx.bus.send({
      kind: 'say',
      from: c.sender,
      to: p.to,
      text: p.text,
      ...(p.thread !== undefined && { thread: p.thread }),
      ...(p.priority !== undefined && { priority: interruptAllowed(c, p.priority) }),
    });
    return { id: m.id, thread: m.thread, status: m.status };
  },

  reply: (ctx, c, p) => {
    const r = ctx.bus.reply({ from: c.info!.ref, corr: p.corr, text: p.text, status: p.status });
    if (p.summary) ctx.onReplySummary?.(p.corr, p.summary, c.sender.name);
    return { id: r.id };
  },

  wait: async (ctx, c, p) => {
    const r = await ctx.bus.wait(p.id, p.timeout_ms, c.sender);
    if (r.timedOut) throw new RpcFailure(RpcErrorCode.TIMEOUT, `sem resposta em ${p.timeout_ms} ms; a mensagem segue viva`, { id: r.id, status: r.status });
    return { id: r.id, status: r.status, reply: r.reply };
  },

  orders: (ctx, c, p) => {
    if (c.sender.kind !== 'node') return { orders: [] };
    const me = c.sender.node;
    const asks = ctx.bus
      .all()
      .filter((m) => m.kind === 'ask' && m.from.kind === 'node' && m.from.node === me && m.to.kind === 'node')
      .filter((m) => p.all || ctx.directory.lead?.(me, (m.to as { node: string }).node) === me)
      .slice(-p.limit);
    return { orders: asks.map((m) => orderInfo(ctx, m)) };
  },

  'inbox.list': (ctx, c, p) => ({ messages: ctx.bus.inbox(reader(c), { unreadOnly: p.unread_only, limit: p.limit }) }),

  'inbox.read': (ctx, c, p) => ({ message: ctx.bus.read(reader(c), p.id) }),

  'inbox.wait': async (ctx, c, p) => {
    const m = await ctx.bus.inboxWait(reader(c), p.timeout_ms);
    if (!m) throw new RpcFailure(RpcErrorCode.TIMEOUT, `nenhuma mensagem em ${p.timeout_ms} ms`);
    return { message: m };
  },

  'status.set': (_ctx, c, p) => {
    const rt = c.info?.runtime;
    if (!rt) throw new RpcFailure(RpcErrorCode.FORBIDDEN, 'só nós com terminal declaram estado');
    rt.selfStatus(p.status, p.note);
    return { state: rt.status.state };
  },

  hook: (ctx, c, p) => {
    c.info?.runtime?.hook(p.event, p.payload);
    if (c.sender.kind === 'node') ctx.onHook?.(c.sender.node, p.event, p.payload);
    const context = c.sender.kind === 'node' ? ctx.hookContext?.(c.sender.node, p.event) : null;
    return context ? { ok: true as const, context } : { ok: true as const };
  },

  // Notas (L6): o agente só vê e escreve as ligadas a ele no canvas; o humano, todas.
  'note.list': (ctx, c) => ({ notes: ctx.notes.all().filter((n) => canUseNote(ctx, c, n.id)).map(noteInfo) }),

  'note.read': (ctx, c, p) => {
    const n = noteFor(ctx, c, p.note);
    return { note: noteInfo(n), text: n.text, images: n.images.map((i) => ctx.noteImagePath?.(n, i) ?? i.name) };
  },

  'note.write': (ctx, c, p) => {
    const n = noteFor(ctx, c, p.note);
    const by = c.sender.name;
    try {
      const updated = p.mode === 'append' ? ctx.notes.append(n.id, p.text, by) : ctx.notes.update(n.id, { text: p.text }, by);
      return { note: noteInfo(updated) };
    } catch (e) {
      if (e instanceof NoteError) throw new RpcFailure(e.reason === 'too_long' ? RpcErrorCode.REJECTED : RpcErrorCode.NOT_FOUND, e.message);
      throw e;
    }
  },

  // Anexos (C5): mesma regra das notas; texto direto, imagem/PDF pelo caminho.
  'attach.list': (ctx, c) => ({ attachments: ctx.attachments.all().filter((a) => canUseNote(ctx, c, a.id)).map((a) => attachmentInfo(ctx, a)) }),

  'attach.read': (ctx, c, p) => {
    const usable = ctx.attachments.all().filter((a) => canUseNote(ctx, c, a.id));
    const a = ctx.attachments.find(p.attachment, usable);
    if (!a) throw new RpcFailure(RpcErrorCode.NOT_FOUND, `anexo inexistente ou não ligado a você: ${p.attachment}`);
    return { attachment: attachmentInfo(ctx, a), text: ctx.attachments.readText(a) };
  },

  // Pastas de downloads (H8): as ligadas a você, e as dos navegadores ligados a você.
  'folder.list': (ctx, c) => ({
    folders: usableFolders(ctx, c).map((f) => ({
      id: f.id,
      name: folderName(f),
      path: f.path,
      ...(f.portal && { portal: ctx.portals.get(f.portal)?.title ?? f.portal }),
      files: listFolder(f.path).map(({ name, size, path }) => ({ name, size, path })),
    })),
  }),

  'folder.read': (ctx, c, p) => {
    try {
      const r = ctx.folders!.read(p.file, usableFolders(ctx, c));
      return { folder: r.folder.path, file: r.file, text: r.text };
    } catch (e) {
      if (e instanceof FolderError) throw new RpcFailure(RpcErrorCode.NOT_FOUND, e.message);
      throw e;
    }
  },

  // Portais (C4): mesma regra das notas; quem navega é a janela.
  'portal.list': (ctx, c) => ({ portals: ctx.portals.all().filter((p) => canUseNote(ctx, c, p.id)).map(portalInfo) }),

  'portal.do': async (ctx, c, p) => {
    const portal = portalFor(ctx, c, p.portal);
    if (p.command.cmd === 'android') {
      if (portal.device !== 'android') throw new RpcFailure(RpcErrorCode.INVALID_PARAMS, `${portal.title} é um navegador, não um Android (use regente portal ${portal.title} ...)`);
      // O guia de uso (E5): pedido, ou na primeira vez de um agente sem a skill (outras CLIs).
      const nodeId = c.sender.kind === 'node' ? c.sender.node : null;
      if (/^(guide|help)$/i.test(p.command.script.trim())) return { portal: portalInfo(portal), ok: true, output: ctx.androidGuide?.(nodeId) ?? '' };
      const intro = nodeId ? ctx.androidIntro?.(nodeId) : null;
      const r = await ctx.portalCommand(portal.id, p.command, c.sender.kind === 'node' ? c.sender.node : null);
      return { portal: portalInfo(ctx.portals.get(portal.id) ?? portal), ok: r.ok, output: intro ? `${intro}\n\n---\n${r.output}` : r.output };
    }
    if (p.command.cmd === 'browser') {
      if (portal.device === 'android') throw new RpcFailure(RpcErrorCode.INVALID_PARAMS, `${portal.title} é um Android, não um navegador (use regente android ...)`);
      const nodeId = c.sender.kind === 'node' ? c.sender.node : null;
      if (/^(guide|help)$/i.test(p.command.script.trim())) return { portal: portalInfo(portal), ok: true, output: ctx.browserGuide?.(nodeId) ?? '' };
      const intro = nodeId ? ctx.browserIntro?.(nodeId) : null;
      const r = await ctx.portalCommand(portal.id, p.command, c.sender.kind === 'node' ? c.sender.node : null);
      return { portal: portalInfo(ctx.portals.get(portal.id) ?? portal), ok: r.ok, output: intro ? `${intro}\n\n---\n${r.output}` : r.output };
    }
    const r = await ctx.portalCommand(portal.id, p.command, c.sender.kind === 'node' ? c.sender.node : null);
    return { portal: portalInfo(ctx.portals.get(portal.id) ?? portal), ok: r.ok, output: r.output };
  },

  // Apps de criação (H25): mesma regra das notas; o MCP do Regente (`regente mcp`) usa estes dois.
  'craft.linked': (ctx, c) => ({ crafts: linkedCrafts(ctx, c) }),

  'craft.open': async (ctx, c, p) => {
    const ref = p.craft.toLowerCase();
    const found = linkedCrafts(ctx, c).find((k) => k.id === p.craft || k.label === ref || k.title.toLowerCase() === ref);
    if (!found || !ctx.crafts) throw new RpcFailure(RpcErrorCode.NOT_FOUND, `app de criação inexistente ou não ligado a você: ${p.craft}`);
    try {
      await ctx.crafts.open(found.id);
    } catch (e) {
      throw new RpcFailure(RpcErrorCode.REJECTED, (e as Error).message);
    }
    return { craft: ctx.crafts.info(found.id, found.label) };
  },

  // Mestre (H32): a proposta vai para o humano; nada é criado sem ele aprovar.
  'team.propose': async (ctx, c, p) => {
    if (!ctx.proposeTeam) throw new RpcFailure(RpcErrorCode.REJECTED, 'este Regente não monta equipes');
    try {
      return await ctx.proposeTeam(c.info!, p.spec, p.timeout_ms);
    } catch (e) {
      if (e instanceof TeamError) throw new RpcFailure(e.reason === 'invalid' ? RpcErrorCode.INVALID_PARAMS : RpcErrorCode.REJECTED, e.message);
      throw e;
    }
  },

  'team.show': (ctx, c) => {
    if (!ctx.teamShow) throw new RpcFailure(RpcErrorCode.REJECTED, 'este Regente não monta equipes');
    return ctx.teamShow(c.info!);
  },

  // Cofre (H32): o do workspace de quem pergunta.
  'vault.list': (ctx, c, p) => vaultCall(ctx, c, (v) => ({ root: v.dir, pages: v.list(p.dir) })),
  'vault.read': (ctx, c, p) => vaultCall(ctx, c, (v) => v.read(p.path)),
  'vault.write': (ctx, c, p) => vaultCall(ctx, c, (v) => ({ page: v.write(p.path, p.text, { mode: p.mode, author: c.sender.name }) })),
  'vault.search': (ctx, c, p) => vaultCall(ctx, c, (v) => ({ hits: v.search(p.query, p.limit) })),
};

function vaultCall<T>(ctx: ApiContext, c: Caller, fn: (v: VaultStore) => T): T {
  if (!ctx.vault || c.sender.kind !== 'node') throw new RpcFailure(RpcErrorCode.REJECTED, 'o cofre é do workspace de um agente');
  try {
    return fn(ctx.vault(c.sender.ws));
  } catch (e) {
    if (e instanceof VaultError) throw new RpcFailure(e.reason === 'not_found' ? RpcErrorCode.NOT_FOUND : RpcErrorCode.REJECTED, e.message);
    throw e;
  }
}

/** Apps de criação ligados (o humano vê todos), com o prefixo das ferramentas: `filmcraft`, `filmcraft_2`… */
function linkedCrafts(ctx: ApiContext, c: Caller): CraftInfo[] {
  if (!ctx.crafts) return [];
  const seen = new Map<string, number>();
  return ctx.crafts
    .all()
    .filter((k) => canUseNote(ctx, c, k.id))
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((k) => {
      const n = (seen.get(k.app) ?? 0) + 1;
      seen.set(k.app, n);
      return ctx.crafts!.info(k.id, n === 1 ? k.app : `${k.app}_${n}`);
    });
}

/** Portal: o agente só usa os ligados a ele; o humano, todos. Inexistente e não ligado dão o mesmo erro. */
function portalFor(ctx: ApiContext, c: Caller, ref: string): UiPortal {
  const usable = ctx.portals.all().filter((p) => canUseNote(ctx, c, p.id));
  const p = ctx.portals.find(ref, usable);
  if (!p) throw new RpcFailure(RpcErrorCode.NOT_FOUND, `portal inexistente ou não ligado a você: ${ref}`);
  return p;
}

function attachmentInfo(ctx: ApiContext, a: UiAttachment): AttachmentInfo {
  return { id: a.id, name: a.name, kind: a.kind, size: a.size, path: ctx.attachments.pathOf(a) };
}

function portalInfo(p: UiPortal): PortalInfo {
  return { id: p.id, title: p.title, url: p.url, device: p.device };
}

function usableFolders(ctx: ApiContext, c: Caller): UiFolder[] {
  return (ctx.folders?.all() ?? []).filter((f) => canUseNote(ctx, c, f.id) || (!!f.portal && canUseNote(ctx, c, f.portal)));
}

function canUseNote(ctx: ApiContext, c: Caller, note: string): boolean {
  return c.principal.kind === 'human' || ctx.directory.connected(c.principal.node, note);
}

/** Nota pelo título ou id; inexistente e não ligada dão o mesmo erro (não revela o que não é seu). */
function noteFor(ctx: ApiContext, c: Caller, ref: string): UiNote {
  const n = ctx.notes.find(ref);
  if (!n || !canUseNote(ctx, c, n.id)) throw new RpcFailure(RpcErrorCode.NOT_FOUND, `nota inexistente ou não ligada a você: ${ref}`);
  return n;
}

function noteInfo(n: UiNote): NoteInfo {
  return { id: n.id, title: n.title, chars: n.text.length, updated_at: n.updatedAt, updated_by: n.updatedBy };
}

function stateOf(info: NodeInfo | undefined, alive: boolean): NodeState {
  if (!alive) return 'exited';
  return info?.runtime?.status.state ?? 'unknown';
}

function reader(c: Caller): string {
  return c.principal.kind === 'human' ? 'user' : c.principal.node;
}

function interruptAllowed(c: Caller, priority: 'normal' | 'interrupt'): 'normal' | 'interrupt' {
  if (priority === 'interrupt' && !c.capabilities.includes('interrupt')) {
    throw new RpcFailure(RpcErrorCode.FORBIDDEN, 'prioridade interrupt exige a capacidade interrupt');
  }
  return priority;
}

const ALL_CAPABILITIES: readonly Capability[] = [
  ...DEFAULT_CAPABILITIES,
  'check',
  'recruit',
  'dismiss',
  'connect',
  'keys',
  'interrupt',
];

function callerFor(ctx: ApiContext, principal: Principal): Caller | null {
  if (principal.kind === 'human') {
    return { principal, sender: { kind: 'human', name: ctx.humanName }, info: undefined, capabilities: ALL_CAPABILITIES };
  }
  const info = ctx.node(principal.node);
  if (!info) return null;
  return { principal, sender: info.ref, info, capabilities: info.capabilities };
}

/** Uma requisição crua → uma resposta. Nunca lança. */
export async function dispatch(ctx: ApiContext, raw: unknown): Promise<RpcResponse> {
  const parsed = parseRequest(raw);
  if (!parsed.ok) return parsed.response;
  const { id, method, params, auth } = parsed.request;

  const principal = ctx.tokens.verify(auth);
  const caller = principal && callerFor(ctx, principal);
  if (!caller) return errorResponse(id, RpcErrorCode.UNAUTHORIZED, 'token ausente ou inválido');
  if (NODE_ONLY.has(method) && caller.principal.kind !== 'node') {
    return errorResponse(id, RpcErrorCode.FORBIDDEN, `${method} é só para agentes`);
  }
  const need = REQUIRES[method];
  if (need && !caller.capabilities.includes(need)) {
    return errorResponse(id, RpcErrorCode.FORBIDDEN, `falta a capacidade ${need}`);
  }

  try {
    const handler = HANDLERS[method] as Handler<MethodName>;
    const result = await handler(ctx, caller, params);
    return resultResponse(id, method, result);
  } catch (e) {
    if (e instanceof RpcFailure) return errorResponse(id, e.code, e.message, e.data);
    if (e instanceof BusError) return errorResponse(id, e.code as RpcErrorCode, e.message, e.data);
    return errorResponse(id, RpcErrorCode.INTERNAL, 'erro interno do daemon');
  }
}
