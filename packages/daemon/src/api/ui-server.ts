import { randomBytes, timingSafeEqual } from 'node:crypto';
import { homedir } from 'node:os';
import type { IncomingMessage } from 'node:http';
import {
  REGENTE_VERSION,
  RpcErrorCode,
  UiParams,
  errorResponse,
  isUiMethod,
  type Envelope,
  type MethodName,
  type RpcResponse,
  type UiConnection as UiLink,
  type UiHelloResult,
  type UiMessage,
  type UiMethod,
  type UiNode,
  type UiNotification,
  type UiParamsOf,
  type UiSubscribeResult,
  type UiDrawing,
  type UiWorkspace,
} from '@regente/protocol';
import { TEMPLATE_MAX_BYTES, parseTemplate } from '@regente/storage';
import { WebSocketServer, type WebSocket } from 'ws';
import type { Daemon } from '../daemon.ts';
import type { NodeInfo } from './dispatch.ts';
import { PtyBatcher } from './pty-batch.ts';

/**
 * Ponte da UI (PLANO 2.4): WebSocket em 127.0.0.1, porta livre, JSON-RPC 2.0.
 *
 * Segurança: só aceita conexões sem `Origin` ou de `file://` (o app Electron);
 * uma página aberta no navegador manda `Origin: http(s)://…` e é recusada no
 * handshake. Além disso, o primeiro pedido tem de ser `ui.hello` com o token da
 * UI (64 hex, só no `daemon.json` e no processo do app), em até 5 s.
 */

/** Métodos do barramento que a UI chama como o humano. `reply`, `hook` e `status.set` são só de agentes. */
const HUMAN_METHODS = new Set<MethodName>(['whoami', 'list', 'ask', 'say', 'wait', 'inbox.list', 'inbox.read', 'inbox.wait']);

const HELLO_TIMEOUT_MS = 5000;
/** Cliente que não lê (UI travada) acumula saída de terminal; acima disto a conexão cai e a UI reassina. */
const MAX_BUFFERED = 16 * 1024 * 1024;
/** Mensagens enviadas na assinatura (as mais recentes). */
const SUBSCRIBE_MESSAGES = 500;
const MAX_TEXT = 20_000;

export function isAllowedOrigin(origin: string | undefined): boolean {
  return origin === undefined || origin === '' || origin === 'null' || origin.startsWith('file://');
}

export function toUiNode(daemon: Daemon, info: NodeInfo): UiNode {
  const alive = daemon.directory.get(info.ref.node)?.alive !== false;
  const s = info.runtime?.status;
  return {
    id: info.ref.node,
    ws: info.ref.ws,
    name: info.ref.name,
    preset: info.preset,
    role: info.role,
    state: s ? s.state : alive ? 'unknown' : 'exited',
    reason: s?.reason ?? null,
    humanDraft: s?.humanDraft ?? false,
    // H35: o agente de um convidado também tem tela aqui, quando ele a manda.
    terminal: info.runtime !== undefined || daemon.remoteTermOf(info.ref.node) !== null,
    cwd: info.cwd ?? null,
    ...(info.owner && { owner: info.owner }),
    ...(daemon.usageOf(info.ref.node) && { usage: daemon.usageOf(info.ref.node)! }),
    ...(info.runtime && daemon.isForeign(info.ref.ws) && { local: true }),
    ...(info.skills?.length && { skills: info.skills }),
    ...(daemon.compactedAt(info.ref.node) && { compactedAt: daemon.compactedAt(info.ref.node)! }),
    ...(info.model && { model: info.model }),
    ...(info.effort && { effort: info.effort as UiNode['effort'] }),
    ...(daemon.isHibernated(info.ref.node) && { hibernated: true }),
  };
}

/** `lead`: o líder de cada par (H20), quando a ligação é "um manda e o outro obedece". */
export function toUiConnections(list: Array<[string, string]>, lead: (a: string, b: string) => string | null = () => null): UiLink[] {
  return list.map(([a, b]) => {
    const l = lead(a, b);
    return l ? { a, b, lead: l } : { a, b };
  });
}

export function toUiMessage(m: Envelope): UiMessage {
  const text = m.body.text.length > MAX_TEXT ? `${m.body.text.slice(0, MAX_TEXT)}\n…` : m.body.text;
  return {
    id: m.id,
    kind: m.kind,
    thread: m.thread,
    corr: m.corr,
    // H21: mandada por uma automação: o nome dela, não o seu.
    from: m.from.kind === 'human' && m.from.via ? `Automação ${m.from.via}` : m.from.name,
    to: m.to.name,
    text,
    status: m.status,
    replyStatus: m.reply_status ?? null,
    inferred: m.inferred,
    hops: m.hops,
    at: m.created_at,
  };
}

export class UiServer {
  readonly token = randomBytes(32).toString('hex');
  #daemon: Daemon;
  #wss: WebSocketServer | null = null;
  #port = 0;
  #conns = new Set<UiConnection>();

  constructor(daemon: Daemon) {
    this.#daemon = daemon;
  }

  get url(): string {
    return `ws://127.0.0.1:${this.#port}`;
  }

  listen(): Promise<void> {
    return new Promise((resolve, reject) => {
      const wss = new WebSocketServer({
        host: '127.0.0.1',
        port: 0,
        // Um modelo importado (C3) vai inteiro num pedido.
        maxPayload: TEMPLATE_MAX_BYTES + 1024 * 1024,
        verifyClient: (info: { origin: string; req: IncomingMessage }) => isAllowedOrigin(info.req.headers.origin),
      });
      wss.once('error', reject);
      wss.once('listening', () => {
        wss.off('error', reject);
        const addr = wss.address();
        this.#port = typeof addr === 'object' && addr ? addr.port : 0;
        resolve();
      });
      wss.on('connection', (ws) => {
        const conn = new UiConnection(ws, this.#daemon, this.token);
        this.#conns.add(conn);
        ws.on('close', () => {
          conn.dispose();
          this.#conns.delete(conn);
        });
      });
      this.#wss = wss;
    });
  }

  close(): Promise<void> {
    for (const c of this.#conns) c.close(1001, 'daemon encerrando');
    return new Promise((resolve) => (this.#wss ? this.#wss.close(() => resolve()) : resolve()));
  }
}

type Json = Record<string, unknown>;

/** `#route` não tratou: o pedido é local. */
const LOCAL = Symbol('local');

class UiConnection {
  #ws: WebSocket;
  #remoteActive: string | null = null;
  #daemon: Daemon;
  #token: Buffer;
  #authed = false;
  #subscribed = false;
  #helloTimer: NodeJS.Timeout | null;
  #offs: Array<() => void> = [];
  /** Saída dos terminais, juntada por nó (até um quadro) antes de virar `pty.data`. */
  #pty = new PtyBatcher((node, data) => this.#send({ jsonrpc: '2.0', method: 'pty.data', params: { node, data } }));

  constructor(ws: WebSocket, daemon: Daemon, token: string) {
    this.#ws = ws;
    this.#daemon = daemon;
    this.#token = Buffer.from(token, 'utf8');
    this.#helloTimer = setTimeout(() => this.close(4001, 'sem ui.hello'), HELLO_TIMEOUT_MS);
    ws.on('message', (data, isBinary) => {
      if (isBinary) return this.close(4000, 'só texto');
      void this.#onMessage(data.toString());
    });
    ws.on('error', () => {});
  }

  close(code: number, reason: string): void {
    this.dispose();
    if (this.#ws.readyState === this.#ws.OPEN || this.#ws.readyState === this.#ws.CONNECTING) this.#ws.close(code, reason);
  }

  dispose(): void {
    if (this.#helloTimer) clearTimeout(this.#helloTimer);
    this.#helloTimer = null;
    for (const off of this.#offs.splice(0)) off();
    this.#pty.dispose();
  }

  #send(payload: RpcResponse | ({ jsonrpc: '2.0' } & UiNotification)): void {
    // A saída que esperava no lote sai antes de qualquer outra mensagem (a ordem não muda).
    if (!('method' in payload && payload.method === 'pty.data')) this.#pty.flush();
    if (this.#ws.readyState !== this.#ws.OPEN) return;
    if (this.#ws.bufferedAmount > MAX_BUFFERED) return this.close(4008, 'cliente lento demais');
    this.#ws.send(JSON.stringify(payload));
  }

  #notify(n: UiNotification): void {
    this.#send({ jsonrpc: '2.0', ...n });
  }

  async #onMessage(raw: string): Promise<void> {
    let msg: Json;
    try {
      const parsed: unknown = JSON.parse(raw);
      if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) throw new Error();
      msg = parsed as Json;
    } catch {
      return this.#send(errorResponse(null, RpcErrorCode.PARSE_ERROR, 'JSON inválido'));
    }
    const id = typeof msg['id'] === 'string' || typeof msg['id'] === 'number' ? msg['id'] : null;
    const method = msg['method'];
    if (msg['jsonrpc'] !== '2.0' || typeof method !== 'string') {
      return this.#send(errorResponse(id, RpcErrorCode.INVALID_REQUEST, 'pedido JSON-RPC inválido'));
    }
    const reply = (r: RpcResponse) => {
      if (id !== null) this.#send(r);
    };

    if (!this.#authed && method !== 'ui.hello') {
      reply(errorResponse(id, RpcErrorCode.UNAUTHORIZED, 'mande ui.hello com o token primeiro'));
      return this.close(4003, 'sem autenticação');
    }

    if (isUiMethod(method)) {
      const params = UiParams[method].safeParse(msg['params'] ?? {});
      if (!params.success) return reply(errorResponse(id, RpcErrorCode.INVALID_PARAMS, params.error.issues[0]?.message ?? 'parâmetros inválidos'));
      try {
        const result = await this.#ui(method, params.data);
        if (id !== null) this.#send({ jsonrpc: '2.0', id, result } as RpcResponse);
        if (method === 'ui.subscribe') this.#attachAll();
      } catch (e) {
        if (e instanceof UiFailure) {
          reply(errorResponse(id, e.code, e.message));
          if (e.closeCode) this.close(e.closeCode, e.message);
        } else {
          // H38: falhas inesperadas ficam no daemon.log (para achar o motivo sem pedir print).
          console.error(`regented: ${method} falhou:`, e);
          reply(errorResponse(id, RpcErrorCode.INVALID_PARAMS, e instanceof Error ? e.message : String(e)));
        }
      }
      return;
    }

    if (HUMAN_METHODS.has(method as MethodName)) {
      if (id === null) return;
      return this.#send(await this.#daemon.callAsHuman(id, method, msg['params'] ?? {}));
    }
    reply(errorResponse(id, RpcErrorCode.METHOD_NOT_FOUND, `método desconhecido: ${method}`));
  }

  /**
   * Entre o seu agente e o representante de um agente remoto: a cópia do anfitrião já mostra essa
   * conversa. (Mensagens suas para um representante aparecem, com a recusa.)
   */
  #viaProxy(m: Envelope): boolean {
    const d = this.#daemon;
    if (m.from.kind !== 'node' || m.to.kind !== 'node') return false;
    return d.node(m.from.node)?.proxy === true || d.node(m.to.node)?.proxy === true;
  }

  /** Ligações locais (sem as do workspace remoto, que vêm do anfitrião) mais as remotas. */
  #connections(): UiLink[] {
    const d = this.#daemon;
    const foreign = (id: string) => {
      const ws = d.wsOf(id);
      return ws !== undefined && d.isForeign(ws);
    };
    return [...toUiConnections(d.connections().filter(([a, b]) => !foreign(a) && !foreign(b)), d.linkLead), ...d.remotes.connections()];
  }

  #workspaces(): UiWorkspace[] {
    return [...this.#daemon.workspaces(), ...this.#daemon.remotes.workspaces()];
  }

  /** Workspace aberto: um remoto fica só nesta conexão (não é gravado). */
  #active(): string {
    if (this.#remoteActive && this.#daemon.remotes.has(this.#remoteActive)) return this.#remoteActive;
    this.#remoteActive = null;
    return this.#daemon.workspace;
  }

  /**
   * Pedidos sobre um workspace remoto (C6) vão para o anfitrião, conferindo o papel; o resto é local.
   * Quem só vê pode mexer na própria tela (posição, enquadramento): isso é ignorado em silêncio.
   */
  async #route(method: UiMethod, params: unknown): Promise<unknown> {
    const d = this.#daemon;
    const r = d.remotes;
    const p = params as Record<string, unknown>;
    const wsLink = (ws: unknown) => (typeof ws === 'string' ? r.link(ws) : undefined);
    const idLink = (id: unknown) => (typeof id === 'string' ? r.linkFor(id) : undefined);
    const notYours = (link: { info: { host: string } }) => new UiFailure(RpcErrorCode.FORBIDDEN, `isso roda no computador de ${link.info.host}`);
    switch (method) {
      case 'pty.input': {
        const link = r.linkOf(p['node'] as string);
        if (!link) return LOCAL;
        // H35: quem entrou para editar digita em todos os terminais (acesso total).
        if (link.info.role !== 'edit' && !link.info.grants.includes(p['node'] as string)) throw new UiFailure(RpcErrorCode.FORBIDDEN, `${link.info.host} não liberou a digitação neste terminal`);
        return link.forward('pty.input', params);
      }
      case 'pty.resize':
        return r.linkOf(p['node'] as string) ? { ok: true } : LOCAL;
      case 'node.add': {
        const link = wsLink(p['ws']);
        if (!link) return LOCAL;
        return toUiNode(d, await link.addAgent(params as UiParamsOf<'node.add'>));
      }
      // MDs e contexto (H18): o Claude roda neste computador; agente de outra pessoa, não.
      case 'node.md.list':
      case 'node.md.read':
      case 'node.md.write':
      case 'node.md.add':
      case 'node.md.remove':
      case 'node.md.include':
      case 'node.model':
      case 'node.restart':
      case 'node.autocompact': {
        if (idLink(p['node'])) throw new UiFailure(RpcErrorCode.REJECTED, 'os MDs de um agente de outra pessoa ficam no computador dela');
        return LOCAL;
      }
      case 'node.stop':
      case 'node.unstick':
      case 'node.remove': {
        const id = p['node'] as string;
        const link = idLink(id);
        if (!link) return LOCAL;
        if (!link.agents.has(id)) throw notYours(link);
        if (method !== 'node.remove') return LOCAL;
        await link.removeAgent(id);
        return { ok: true };
      }
      case 'connection.add':
      case 'connection.remove':
      case 'connection.mode': {
        const link = idLink(p['a']) ?? idLink(p['b']);
        if (!link) return LOCAL;
        return link.forward(method, params);
      }
      case 'layout.set': {
        const { nodes, viewport, ws } = params as UiParamsOf<'layout.set'>;
        const groups = new Map<NonNullable<ReturnType<typeof r.linkFor>>, typeof nodes>();
        const local: typeof nodes = [];
        for (const n of nodes) {
          const link = r.linkFor(n.node);
          if (!link) {
            local.push(n);
            continue;
          }
          const rect = { x: n.x, y: n.y, w: n.w, h: n.h };
          const old = link.layout.get(n.node);
          if (old && old.x === rect.x && old.y === rect.y && old.w === rect.w && old.h === rect.h) continue;
          if (link.role !== 'edit') continue;
          link.layout.set(n.node, rect);
          if (link.agents.has(n.node)) local.push(n);
          groups.set(link, [...(groups.get(link) ?? []), n]);
        }
        for (const [link, list] of groups) void link.forward('layout.set', { nodes: list, viewport: null }).catch(() => {});
        d.setLayout(local, viewport, ws, this);
        return { ok: true };
      }
      case 'drawings.set': {
        const link = wsLink(p['ws']);
        if (!link) return LOCAL;
        if (link.role !== 'edit') return { ok: true };
        link.drawings = p['drawings'] as UiDrawing[];
        return link.forward('drawings.set', { drawings: p['drawings'] });
      }
      case 'note.add':
      case 'portal.add': {
        const link = wsLink(p['ws']);
        if (!link) return LOCAL;
        const { ws: _ws, ...rest } = p;
        return link.forward(method, rest);
      }
      case 'note.image.add':
      case 'note.image.remove': {
        const link = idLink(p['note']);
        if (!link) return LOCAL;
        throw new UiFailure(RpcErrorCode.REJECTED, 'imagens em notas de um workspace compartilhado ainda não passam pela conexão');
      }
      case 'note.update':
      case 'note.remove': {
        const link = idLink(p['note']);
        return link ? link.forward(method, params) : LOCAL;
      }
      case 'portal.update': {
        const link = idLink(p['portal']);
        if (!link) return LOCAL;
        // A página do portal anda sozinha na sua tela; quem só vê não muda a do anfitrião.
        if (link.role !== 'edit') return link.portals.get(p['portal'] as string) ?? { ok: true };
        return link.forward(method, params);
      }
      case 'portal.remove': {
        const link = idLink(p['portal']);
        return link ? link.forward(method, params) : LOCAL;
      }
      case 'attachment.add': {
        const link = wsLink(p['ws']);
        if (!link) return LOCAL;
        if (link.role !== 'edit') throw new UiFailure(RpcErrorCode.FORBIDDEN, 'você entrou só para ver');
        return link.upload(params as { path: string; x: number; y: number });
      }
      case 'attachment.remove': {
        const link = idLink(p['attachment']);
        return link ? link.forward(method, params) : LOCAL;
      }
      case 'folder.add': {
        // A pasta é do seu computador: não passa para o canvas de outra pessoa.
        if (idLink(p['portal'])) throw new UiFailure(RpcErrorCode.REJECTED, 'downloads num workspace compartilhado ainda não passam pela conexão');
        return LOCAL;
      }
      case 'workspace.open': {
        const ws = p['ws'] as string;
        if (r.has(ws)) {
          this.#remoteActive = ws;
          return { ok: true };
        }
        this.#remoteActive = null;
        return LOCAL;
      }
      case 'workspace.update':
      case 'workspace.remove':
      case 'workspace.export': {
        const link = wsLink(p['ws']);
        if (!link) return LOCAL;
        throw new UiFailure(RpcErrorCode.FORBIDDEN, method === 'workspace.remove' ? 'use "Sair" para deixar um workspace de outra pessoa' : `o workspace é de ${link.info.host}`);
      }
      case 'presence': {
        const { ws, x, y } = params as UiParamsOf<'presence'>;
        const link = r.link(ws);
        if (link) void link.request('presence', { x, y }).catch(() => {});
        else if (d.shareHost.isShared(ws)) d.shareHost.hostPresence(ws, x, y);
        return { ok: true };
      }
      default:
        return LOCAL;
    }
  }

  async #ui(method: UiMethod, params: unknown): Promise<unknown> {
    const d = this.#daemon;
    if (method !== 'ui.hello' && method !== 'ui.subscribe') {
      const routed = await this.#route(method, params);
      if (routed !== LOCAL) return routed;
    }
    switch (method) {
      case 'ui.hello': {
        const { token } = params as { token: string };
        const given = Buffer.from(token, 'utf8');
        if (given.length !== this.#token.length || !timingSafeEqual(given, this.#token)) {
          throw new UiFailure(RpcErrorCode.UNAUTHORIZED, 'token da UI inválido', 4003);
        }
        this.#authed = true;
        if (this.#helloTimer) clearTimeout(this.#helloTimer);
        this.#helloTimer = null;
        const result: UiHelloResult = {
          human: d.humanName,
          version: REGENTE_VERSION,
          presets: d.presets(),
          defaultCwd: homedir(),
          connectionsRequired: d.directory.requireConnections,
        };
        return result;
      }
      case 'ui.subscribe': {
        if (this.#subscribed) throw new UiFailure(RpcErrorCode.REJECTED, 'já assinado');
        this.#subscribed = true;
        const r = d.remotes;
        const local = d.layout();
        const result: UiSubscribeResult = {
          nodes: [...d.nodes().filter((n) => !n.proxy).map((n) => toUiNode(d, n)), ...r.nodes()],
          messages: [...d.bus.all().filter((m) => !this.#viaProxy(m)).map(toUiMessage), ...r.messages()].sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0)).slice(-SUBSCRIBE_MESSAGES),
          connections: this.#connections(),
          layout: { nodes: { ...local.nodes, ...r.layout() }, viewports: local.viewports },
          notes: [...d.notes.all(), ...r.notes()],
          portals: [...d.portals.all(), ...r.portals()],
          attachments: [...d.attachments.all(), ...r.attachments()],
          folders: d.folders.all(),
          automations: d.automations.all(),
          crafts: d.crafts.uis(),
          craftCatalog: d.crafts.catalog(),
          drawings: { ...d.drawings(), ...r.drawings() },
          workspaces: this.#workspaces(),
          active: this.#active(),
          shares: d.shareHost.statuses(),
          presence: r.presence(),
        };
        // Escutas antes de responder: nada que aconteça daqui em diante se perde.
        this.#offs.push(
          d.onNodeAdded((info) => {
            if (info.proxy) return;
            this.#notify({ method: 'node.added', params: { node: toUiNode(d, info) } });
            this.#watchNode(info);
            void this.#attach(info);
          }),
          d.bus.onEvent((e) => {
            if (e.type !== 'message' && e.type !== 'status') return;
            const current = d.bus.get(e.message.id) ?? e.message;
            if (this.#viaProxy(current)) return;
            this.#notify({ method: 'message', params: { message: toUiMessage(current) } });
          }),
          d.onConnectionsChanged(() => this.#notify({ method: 'connections', params: { connections: this.#connections() } })),
          d.onLayoutChanged((rects, origin) => {
            if (origin !== this) this.#notify({ method: 'layout', params: { nodes: rects } });
          }),
          d.onDrawingsChanged((ws, drawings, origin) => {
            if (origin !== this) this.#notify({ method: 'drawings', params: { ws, drawings } });
          }),
          d.shareHost.onStatus((status) => this.#notify({ method: 'share.status', params: { status } })),
          d.shareHost.onPresence((p) => this.#notify({ method: 'presence', params: p })),
          r.onEvent((n) => {
            if (n.method === 'connections') return this.#notify({ method: 'connections', params: { connections: this.#connections() } });
            if (n.method === 'workspaces') return this.#notify({ method: 'workspaces', params: { workspaces: this.#workspaces(), active: this.#active() } });
            this.#notify(n);
          }),
          d.notes.onChange((e) =>
            this.#notify(e.type === 'note' ? { method: 'note', params: { note: e.note } } : { method: 'note.removed', params: { id: e.id } }),
          ),
          d.portals.onChange((e) =>
            this.#notify(e.type === 'portal' ? { method: 'portal', params: { portal: e.portal } } : { method: 'portal.removed', params: { id: e.id } }),
          ),
          // Comandos dos agentes nos portais: a janela executa e responde com portal.result.
          d.portalBroker.addSink((req, portal, command) => this.#notify({ method: 'portal.command', params: { req, portal, command } })),
          // H32: propostas do Mestre (o modal) e mudanças no cofre.
          d.team.addSink({
            show: (proposal) => this.#notify({ method: 'team.proposal', params: { proposal } }),
            gone: (req) => this.#notify({ method: 'team.gone', params: { req } }),
          }),
          d.onVaultChanged((ws) => this.#notify({ method: 'vault.changed', params: { ws } })),
          // H35: tela de agente de um convidado, ao vivo.
          d.onRemoteTerm((node, kind, data, cols, rows) =>
            this.#notify(
              kind === 'snapshot'
                ? { method: 'pty.snapshot', params: { node, data, cols: cols ?? 80, rows: rows ?? 24 } }
                : kind === 'data'
                  ? { method: 'pty.data', params: { node, data } }
                  : { method: 'pty.exit', params: { node, exitCode: 0 } },
            ),
          ),
          d.folders.onChange((e) =>
            this.#notify(e.type === 'folder' ? { method: 'folder', params: { folder: e.folder } } : { method: 'folder.removed', params: { id: e.id } }),
          ),
          d.automations.onChange((e) =>
            this.#notify(e.type === 'automation' ? { method: 'automation', params: { automation: e.automation } } : { method: 'automation.removed', params: { id: e.id } }),
          ),
          d.crafts.onChange((e) =>
            this.#notify(
              e.type === 'craft'
                ? { method: 'craft', params: { craft: e.craft } }
                : e.type === 'catalog'
                  ? { method: 'craft.catalog', params: { entry: e.entry } }
                  : { method: 'craft.removed', params: { id: e.id } },
            ),
          ),
          d.attachments.onChange((e) =>
            this.#notify(
              e.type === 'attachment' ? { method: 'attachment', params: { attachment: e.attachment } } : { method: 'attachment.removed', params: { id: e.id } },
            ),
          ),
          d.onNodeRemoved((id) => this.#notify({ method: 'node.removed', params: { id } })),
          d.onNodeChanged((info) => {
            if (!info.proxy) this.#notify({ method: 'node.state', params: { node: toUiNode(d, info) } });
          }),
          d.onWorkspacesChanged(() => this.#notify({ method: 'workspaces', params: { workspaces: this.#workspaces(), active: this.#active() } })),
        );
        for (const n of d.nodes()) this.#watchNode(n);
        return result;
      }
      case 'pty.input': {
        const { node, data } = params as { node: string; data: string };
        const info = d.node(node);
        // H35: agente de um convidado: o que você digita vai para o computador dele.
        if (!info?.runtime && d.remoteInput(node, data)) return { ok: true };
        if (!info?.runtime) throw new UiFailure(RpcErrorCode.NOT_FOUND, `nó sem terminal: ${node}`);
        info.runtime.humanInput(data);
        return { ok: true };
      }
      case 'pty.resize': {
        const { node, cols, rows } = params as { node: string; cols: number; rows: number };
        const s = d.session(node);
        if (!s) throw new UiFailure(RpcErrorCode.NOT_FOUND, `nó sem terminal: ${node}`);
        s.resize(cols, rows);
        return { ok: true };
      }
      case 'node.add': {
        const info = d.addFromPreset(params as Parameters<Daemon['addFromPreset']>[0]);
        return toUiNode(d, info);
      }
      case 'node.stop': {
        const { node } = params as { node: string };
        await d.stopNode(node);
        return { ok: true };
      }
      case 'node.unstick': {
        const { node } = params as { node: string };
        d.unstickNode(node);
        return { ok: true };
      }
      case 'node.skills': {
        const { node, skills } = params as UiParamsOf<'node.skills'>;
        if (!d.node(node)) throw new UiFailure(RpcErrorCode.NOT_FOUND, `nó inexistente: ${node}`);
        try {
          return toUiNode(d, await d.setNodeSkills(node, skills));
        } catch (e) {
          throw new UiFailure(RpcErrorCode.INVALID_PARAMS, e instanceof Error ? e.message : String(e));
        }
      }
      // H34: modelo e esforço do agente (reinicia mantendo a conversa).
      case 'node.model': {
        const q = params as UiParamsOf<'node.model'>;
        if (!d.node(q.node)) throw new UiFailure(RpcErrorCode.NOT_FOUND, `nó inexistente: ${q.node}`);
        try {
          return toUiNode(d, await d.setNodeModel(q.node, q.model || null, q.effort));
        } catch (e) {
          throw new UiFailure(RpcErrorCode.REJECTED, (e as Error).message);
        }
      }
      case 'node.md.list':
      case 'node.md.read':
      case 'node.md.write':
      case 'node.md.add':
      case 'node.md.remove':
      case 'node.md.include':
      case 'node.restart':
      case 'node.autocompact': {
        const q = params as { node: string; path?: string; text?: string; name?: string; from?: string; pct?: number | null };
        if (!d.node(q.node)) throw new UiFailure(RpcErrorCode.NOT_FOUND, `nó inexistente: ${q.node}`);
        try {
          switch (method) {
            case 'node.md.list':
              return d.agentMd(q.node);
            case 'node.md.read':
              return { text: d.readAgentMd(q.node, q.path!) };
            case 'node.md.write':
              d.writeAgentMd(q.node, q.path!, q.text!);
              return { ok: true };
            case 'node.md.add':
              return { path: d.addAgentMd(q.node, q.name!, { ...(q.text !== undefined && { text: q.text }), ...(q.from && { from: q.from }) }) };
            case 'node.md.remove':
              d.removeAgentMd(q.node, q.path!);
              return { ok: true };
            case 'node.md.include':
              d.includeAgentMd(q.node, q.path!);
              return { ok: true };
            case 'node.restart':
              return toUiNode(d, await (d.isHibernated(q.node) ? d.wakeNode(q.node) : d.restartNode(q.node)));
            default:
              d.setAutoCompact(q.node, q.pct ?? null);
              return { ok: true };
          }
        } catch (e) {
          throw new UiFailure(RpcErrorCode.INVALID_PARAMS, e instanceof Error ? e.message : String(e));
        }
      }
      case 'skills.catalog':
        return { skills: d.skills.catalog() };
      case 'skills.avatar':
        return { url: await d.skills.avatar((params as UiParamsOf<'skills.avatar'>).owner) };
      case 'skills.detail':
      case 'skills.file':
      case 'skills.add':
      case 'skills.search':
        try {
          if (method === 'skills.search') return { repos: await d.skills.search((params as UiParamsOf<'skills.search'>).query) };
          if (method === 'skills.detail') return await d.skills.detail((params as UiParamsOf<'skills.detail'>).id);
          if (method === 'skills.file') {
            const { id, path } = params as UiParamsOf<'skills.file'>;
            return { text: await d.skills.file(id, path) };
          }
          return { skills: await d.skills.addFromGitHub((params as UiParamsOf<'skills.add'>).url) };
        } catch (e) {
          throw new UiFailure(RpcErrorCode.INVALID_PARAMS, e instanceof Error ? e.message : String(e));
        }
      case 'node.remove': {
        const { node } = params as UiParamsOf<'node.remove'>;
        if (!d.node(node)) throw new UiFailure(RpcErrorCode.NOT_FOUND, `nó inexistente: ${node}`);
        await d.trashItem(node);
        return { ok: true };
      }
      case 'connection.add': {
        const { a, b } = params as { a: string; b: string };
        return { connections: toUiConnections(d.connect(a, b), d.linkLead) };
      }
      case 'connection.remove': {
        const { a, b } = params as { a: string; b: string };
        return { connections: toUiConnections(d.disconnect(a, b), d.linkLead) };
      }
      case 'connection.mode': {
        const { a, b, lead } = params as UiParamsOf<'connection.mode'>;
        return { connections: toUiConnections(d.setLinkLead(a, b, lead), d.linkLead) };
      }
      case 'note.add':
        return d.addNote(params as UiParamsOf<'note.add'>);
      case 'note.update': {
        const { note, title, text } = params as UiParamsOf<'note.update'>;
        if (!d.notes.has(note)) throw new UiFailure(RpcErrorCode.NOT_FOUND, `nota inexistente: ${note}`);
        return d.notes.update(note, { ...(title !== undefined && { title }), ...(text !== undefined && { text }) }, d.humanName);
      }
      case 'note.remove': {
        const { note } = params as UiParamsOf<'note.remove'>;
        return { ok: await d.trashItem(note) };
      }
      case 'drawings.set': {
        const { drawings, ws } = params as UiParamsOf<'drawings.set'>;
        d.setDrawings(drawings, ws, this);
        return { ok: true };
      }
      case 'layout.set':
      case 'presence':
        return { ok: true };
      case 'workspace.add': {
        const { name, folder, parent } = params as UiParamsOf<'workspace.add'>;
        return parent ? d.addFloor({ name, parent }) : d.addWorkspace({ name, folder });
      }
      case 'workspace.update': {
        const { ws, ...patch } = params as UiParamsOf<'workspace.update'>;
        return d.updateWorkspace(ws, patch);
      }
      case 'workspace.remove':
        return d.removeWorkspace((params as UiParamsOf<'workspace.remove'>).ws);
      case 'workspace.open':
        d.openWorkspace((params as UiParamsOf<'workspace.open'>).ws);
        return { ok: true };
      case 'portal.add':
        return d.addPortal(params as UiParamsOf<'portal.add'>);
      case 'portal.update': {
        const { portal, ...patch } = params as UiParamsOf<'portal.update'>;
        if (!d.portals.has(portal)) throw new UiFailure(RpcErrorCode.NOT_FOUND, `portal inexistente: ${portal}`);
        return d.portals.update(portal, Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined)));
      }
      case 'portal.remove':
        return { ok: await d.trashItem((params as UiParamsOf<'portal.remove'>).portal) };
      case 'team.decide': {
        const { req, decision, spec } = params as UiParamsOf<'team.decide'>;
        return { ok: await d.team.decide(req, decision, spec) };
      }
      case 'team.pending':
        return { proposals: d.team.pending() };
      case 'vault.list':
      case 'vault.read':
      case 'vault.write':
      case 'vault.graph':
      case 'vault.remove':
      case 'vault.rename': {
        const { ws } = params as { ws?: string };
        const v = d.vault(ws ?? this.#active());
        try {
          if (method === 'vault.list') return { root: v.dir, pages: v.list() };
          if (method === 'vault.read') return v.read((params as UiParamsOf<'vault.read'>).path);
          if (method === 'vault.graph') return v.graph();
          if (method === 'vault.remove') {
            v.remove((params as UiParamsOf<'vault.remove'>).path);
            return { ok: true };
          }
          if (method === 'vault.rename') {
            const r = params as UiParamsOf<'vault.rename'>;
            return { page: v.rename(r.path, r.to) };
          }
          const p = params as UiParamsOf<'vault.write'>;
          return { page: v.write(p.path, p.text, { author: d.humanName }) };
        } catch (e) {
          throw new UiFailure(RpcErrorCode.REJECTED, (e as Error).message);
        }
      }
      case 'portal.result': {
        const { req, ok, output } = params as UiParamsOf<'portal.result'>;
        return { ok: d.portalBroker.result(req, { ok, output }) };
      }
      case 'attachment.add':
        return d.addAttachment(params as UiParamsOf<'attachment.add'>);
      case 'attachment.remove':
        return { ok: await d.trashItem((params as UiParamsOf<'attachment.remove'>).attachment) };
      case 'folder.add':
        try {
          return d.addFolder(params as UiParamsOf<'folder.add'>);
        } catch (e) {
          throw new UiFailure(RpcErrorCode.REJECTED, (e as Error).message);
        }
      case 'folder.remove':
        return { ok: await d.trashItem((params as UiParamsOf<'folder.remove'>).folder) };
      // Automações (H21).
      case 'presets.list':
        return { presets: d.presets() };
      case 'automation.add':
        return d.addAutomation(params as UiParamsOf<'automation.add'>);
      case 'automation.update':
      case 'automation.run':
      case 'automation.reset': {
        const { automation } = params as { automation: string };
        if (!d.automations.has(automation)) throw new UiFailure(RpcErrorCode.NOT_FOUND, `automação inexistente: ${automation}`);
        try {
          if (method === 'automation.update') return d.automations.update(automation, (params as UiParamsOf<'automation.update'>).patch);
          if (method === 'automation.run') return d.automations.run(automation);
          return d.automations.reset(automation);
        } catch (e) {
          throw new UiFailure(RpcErrorCode.REJECTED, (e as Error).message);
        }
      }
      case 'automation.remove':
        return { ok: await d.trashItem((params as UiParamsOf<'automation.remove'>).automation) };
      // Apps de criação (H25).
      case 'craft.catalog':
        return { catalog: (params as UiParamsOf<'craft.catalog'>).refresh ? await d.crafts.refreshCatalog() : d.crafts.catalog() };
      case 'craft.install':
        return d.crafts.install((params as UiParamsOf<'craft.install'>).app);
      case 'craft.add':
        try {
          return d.addCraft(params as UiParamsOf<'craft.add'>);
        } catch (e) {
          throw new UiFailure(RpcErrorCode.REJECTED, (e as Error).message);
        }
      case 'craft.details':
        try {
          return await d.crafts.details((params as UiParamsOf<'craft.details'>).app);
        } catch (e) {
          throw new UiFailure(RpcErrorCode.REJECTED, (e as Error).message);
        }
      case 'craft.uninstall':
        try {
          return d.crafts.uninstall((params as UiParamsOf<'craft.uninstall'>).app);
        } catch (e) {
          throw new UiFailure(RpcErrorCode.REJECTED, (e as Error).message);
        }
      case 'craft.remove':
        return { ok: await d.trashItem((params as UiParamsOf<'craft.remove'>).craft) };
      case 'craft.blank': {
        const { craft } = params as UiParamsOf<'craft.blank'>;
        if (!d.crafts.has(craft)) throw new UiFailure(RpcErrorCode.NOT_FOUND, `app inexistente: ${craft}`);
        return { stepped: d.crafts.blank(craft) };
      }
      case 'craft.update':
      case 'craft.open':
      case 'craft.close': {
        const { craft } = params as { craft: string };
        if (!d.crafts.has(craft)) throw new UiFailure(RpcErrorCode.NOT_FOUND, `app inexistente: ${craft}`);
        try {
          if (method === 'craft.update') return d.crafts.update(craft, (params as UiParamsOf<'craft.update'>).patch);
          if (method === 'craft.open') return await d.crafts.open(craft);
          return { ok: d.crafts.close(craft) };
        } catch (e) {
          throw new UiFailure(RpcErrorCode.REJECTED, (e as Error).message);
        }
      }
      // Desfazer (H17): volta itens apagados pela UI, com o mesmo id, lugar e ligações.
      case 'trash.restore':
        return { restored: d.restoreItems((params as UiParamsOf<'trash.restore'>).ids) };
      case 'workspace.export':
        return d.exportWorkspace((params as UiParamsOf<'workspace.export'>).ws);
      case 'workspace.import': {
        const { template, name, folder } = params as UiParamsOf<'workspace.import'>;
        // parseTemplate dá mensagens legíveis ("não é um modelo do Regente").
        const t = parseTemplate(JSON.stringify(template ?? null));
        return d.importWorkspace(t, { name, folder });
      }
      case 'note.image.add': {
        const p = params as UiParamsOf<'note.image.add'>;
        if (!d.notes.has(p.note)) throw new UiFailure(RpcErrorCode.NOT_FOUND, `nota inexistente: ${p.note}`);
        return d.addNoteImage(p);
      }
      case 'note.image.remove': {
        const { note, image } = params as UiParamsOf<'note.image.remove'>;
        return d.removeNoteImage(note, image);
      }
      case 'image.save': {
        const { data, name } = params as UiParamsOf<'image.save'>;
        return { path: d.saveImage(data, name) };
      }
      case 'share.invite': {
        const { ws, role } = params as UiParamsOf<'share.invite'>;
        return d.shareHost.invite(ws, role);
      }
      case 'share.stop':
        await d.shareHost.stop((params as UiParamsOf<'share.stop'>).ws);
        return { ok: true };
      case 'share.kick': {
        const { ws, guest } = params as UiParamsOf<'share.kick'>;
        return { ok: d.shareHost.kick(ws, guest) };
      }
      case 'share.grant': {
        const { node, enabled } = params as UiParamsOf<'share.grant'>;
        return { grants: d.shareHost.grant(node, enabled) };
      }
      case 'share.join': {
        const { invite, name } = params as UiParamsOf<'share.join'>;
        const workspace = await d.remotes.join(invite, name);
        this.#remoteActive = workspace.id;
        this.#notify({ method: 'workspaces', params: { workspaces: this.#workspaces(), active: this.#active() } });
        return workspace;
      }
      case 'share.leave': {
        const { ws } = params as UiParamsOf<'share.leave'>;
        return { ok: d.remotes.leave(ws) };
      }
    }
  }

  /** Estado do nó → `node.state`. */
  #watchNode(info: NodeInfo): void {
    const rt = info.runtime;
    if (!rt) return;
    this.#offs.push(rt.onChange(() => this.#notify({ method: 'node.state', params: { node: toUiNode(this.#daemon, info) } })));
  }

  #attachAll(): void {
    for (const n of this.#daemon.nodes()) void this.#attach(n);
    // H35: telas guardadas de agentes de convidados.
    for (const n of this.#daemon.nodes()) {
      const t = this.#daemon.remoteTermOf(n.ref.node);
      if (t) this.#notify({ method: 'pty.snapshot', params: { node: n.ref.node, data: t.data, cols: t.cols, rows: t.rows } });
    }
  }

  /**
   * Tela atual + bytes seguintes, sem buraco nem repetição: a escuta começa
   * antes do snapshot e guarda o que chega; o snapshot é tirado dentro do
   * callback do espelho, exatamente no ponto em que a escuta começou.
   */
  async #attach(info: NodeInfo): Promise<void> {
    const s = this.#daemon.session(info.ref.node);
    if (!s) return;
    const node = info.ref.node;
    let pending: string[] | null = [];
    const off = s.onData((data) => {
      if (pending) pending.push(data);
      else this.#pty.push(node, data);
    });
    this.#offs.push(off);
    const snapshot = await s.mirror.serializeNow();
    const { cols, rows } = s.mirror.term;
    this.#notify({ method: 'pty.snapshot', params: { node, data: snapshot, cols, rows } });
    const buffered = pending;
    pending = null;
    if (buffered.length) this.#pty.push(node, buffered.join(''));
    void s.whenExited().then((e) => this.#notify({ method: 'pty.exit', params: { node, exitCode: e.exitCode } }));
  }
}

class UiFailure extends Error {
  readonly code: RpcErrorCode;
  readonly closeCode: number | undefined;
  constructor(code: RpcErrorCode, message: string, closeCode?: number) {
    super(message);
    this.code = code;
    this.closeCode = closeCode;
  }
}
