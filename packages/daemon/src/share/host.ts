import { randomBytes } from 'node:crypto';
import { appendFileSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { createServer, type Server } from 'node:https';
import { networkInterfaces, userInfo } from 'node:os';
import { basename, join } from 'node:path';
import type { TLSSocket } from 'node:tls';
import {
  AgentJoin,
  AgentLeave,
  AgentPty,
  AttachmentUpload,
  BridgeReply,
  BridgeSend,
  INVITE_TTL_MS,
  Presence,
  RpcErrorCode,
  SHARE_EDIT_METHODS,
  SHARE_MAX_GUESTS,
  SHARE_MAX_PAYLOAD,
  SHARE_TLS,
  SHARE_UPLOAD_MAX,
  SHARE_VIEW_METHODS,
  ShareHello,
  UiParams,
  encodeInvite,
  errorResponse,
  type BridgeDelivery,
  type Envelope,
  type PresenceView,
  type RpcResponse,
  type ShareRole,
  type ShareStatus,
  type UiDrawing,
  type UiNode,
  type UiNotification,
  type UiWorkspace,
} from '@regente/protocol';
import { runDir, type SavedRect } from '@regente/storage';
import { WebSocketServer, type WebSocket } from 'ws';
import { toUiConnections, toUiMessage, toUiNode } from '../api/ui-server.ts';
import type { NodeInfo } from '../api/dispatch.ts';
import type { Daemon } from '../daemon.ts';

/**
 * Compartilhar (C6, docs/ADR-002-compartilhar.md), lado do anfitrião.
 *
 * Um servidor HTTPS/WebSocket com TLS-PSK escuta em todas as interfaces enquanto houver convite
 * vivo. A identidade PSK diz qual convite é; a chave é a do convite. Quem não tem a chave não
 * termina o handshake. Cada convidado vê só o workspace do convite e só faz o que o papel deixa:
 *
 * - ver: assinatura do workspace (nós, telas, mensagens, notas, portais, anexos, desenhos, ligações);
 * - editar: mexer no canvas, trazer o próprio Claude (S4) e digitar nos terminais liberados (S3).
 *
 * Caminhos de pasta aparecem só como o nome da pasta. Tokens nunca passam.
 */

const HELLO_TIMEOUT_MS = 5000;
/** Pedidos por segundo de um convidado (teclado e cursor incluídos) antes de cair. */
const MAX_RATE = 300;
const MAX_BUFFERED = 16 * 1024 * 1024;
const SUBSCRIBE_MESSAGES = 500;

interface Invite {
  id: string;
  ws: string;
  role: ShareRole;
  key: Buffer;
  expiresAt: number;
}

/** O que o convidado recebe ao entrar. */
export interface ShareSnapshot {
  host: string;
  role: ShareRole;
  guest: string;
  workspace: UiWorkspace;
  nodes: UiNode[];
  messages: ReturnType<typeof toUiMessage>[];
  connections: Array<{ a: string; b: string }>;
  layout: Record<string, SavedRect>;
  notes: ReturnType<Daemon['notes']['all']>;
  portals: ReturnType<Daemon['portals']['all']>;
  attachments: ReturnType<Daemon['attachments']['all']>;
  drawings: UiDrawing[];
  grants: string[];
  presence: PresenceView[];
}

/** Notificações extras do anfitrião para o daemon do convidado (além das da UI). */
export type ShareNotification =
  | UiNotification
  | { method: 'share.workspace'; params: { workspace: UiWorkspace } }
  | { method: 'share.grants'; params: { grants: string[] } }
  | { method: 'bridge.deliver'; params: BridgeDelivery }
  /** H35: alguém digitou no Claude do convidado: vai para o computador dele. */
  | { method: 'agent.input'; params: { id: string; data: string } };

type Tagged = TLSSocket & { regenteInvite?: string };

export class ShareHost {
  #d: Daemon;
  #server: Server | null = null;
  #wss: WebSocketServer | null = null;
  #port = 0;
  #invites = new Map<string, Invite>();
  #guests = new Map<string, GuestConnection>();
  #grants = new Set<string>();
  #statusListeners = new Set<(s: ShareStatus) => void>();
  #presenceListeners = new Set<(p: PresenceView) => void>();
  #seq = 0;
  #opening: Promise<void> | null = null;

  constructor(daemon: Daemon) {
    this.#d = daemon;
  }

  get port(): number {
    return this.#port;
  }

  /** Workspaces compartilhados agora (com convite vivo ou convidado conectado). */
  shared(): string[] {
    const set = new Set<string>();
    for (const i of this.#invites.values()) set.add(i.ws);
    for (const g of this.#guests.values()) set.add(g.ws);
    return [...set];
  }

  isShared(ws: string): boolean {
    return this.shared().includes(ws);
  }

  /**
   * Convite novo para `ws` com o papel dado. Abre o servidor se ainda não estiver aberto.
   * `addrs` permite fixar os endereços (testes); o padrão são os IPv4 da rede local e, por último, 127.0.0.1.
   */
  async invite(ws: string, role: ShareRole, addrs?: string[]): Promise<{ text: string; id: string; expiresAt: string }> {
    const w = this.#d.workspaceOf(ws);
    if (!w || this.#d.isForeign(ws)) throw new Error('só dá para compartilhar um workspace seu');
    if (w.remote) throw new Error('este workspace é de outra pessoa');
    await this.#listen();
    this.#prune();
    const id = randomBytes(12).toString('base64url');
    const key = randomBytes(32);
    const expiresAt = Date.now() + INVITE_TTL_MS;
    this.#invites.set(id, { id, ws, role, key, expiresAt });
    this.#log(`convite ${role} criado para ${w.name}`);
    this.#emitStatus(ws);
    const text = encodeInvite({
      v: 1,
      addrs: addrs ?? localAddresses(),
      port: this.#port,
      id,
      key: key.toString('hex'),
      host: hostName(this.#d),
      workspace: w.name.slice(0, 60),
      role,
    });
    return { text, id, expiresAt: new Date(expiresAt).toISOString() };
  }

  /** Para de compartilhar `ws`: revoga os convites e derruba os convidados. Sem nada compartilhado, fecha a porta. */
  async stop(ws: string): Promise<void> {
    for (const [id, i] of this.#invites) if (i.ws === ws) this.#invites.delete(id);
    for (const g of [...this.#guests.values()]) if (g.ws === ws) g.close(4010, 'o anfitrião parou de compartilhar');
    for (const node of [...this.#grants]) if (this.#d.wsOf(node) === ws) this.#grants.delete(node);
    this.#log(`parou de compartilhar ${this.#d.workspaceOf(ws)?.name ?? ws}`);
    this.#emitStatus(ws);
    if (this.shared().length === 0) await this.#closeServer();
  }

  kick(ws: string, guest: string): boolean {
    const g = this.#guests.get(guest);
    if (!g || g.ws !== ws) return false;
    g.close(4011, 'o anfitrião tirou você do workspace');
    return true;
  }

  /** Libera (ou tira) a digitação dos editores num terminal (S3). */
  grant(node: string, enabled: boolean): string[] {
    const info = this.#d.node(node);
    if (!info?.runtime) throw new Error(`nó sem terminal: ${node}`);
    if (enabled) this.#grants.add(node);
    else this.#grants.delete(node);
    this.#log(`${enabled ? 'liberou' : 'bloqueou'} a digitação em ${info.ref.name}`);
    const ws = info.ref.ws;
    for (const g of this.#guests.values()) if (g.ws === ws) g.sendGrants();
    this.#emitStatus(ws);
    return this.grantsOf(ws);
  }

  grantsOf(ws: string): string[] {
    return [...this.#grants].filter((n) => this.#d.wsOf(n) === ws);
  }

  canType(node: string): boolean {
    return this.#grants.has(node);
  }

  status(ws: string): ShareStatus {
    this.#prune();
    return {
      ws,
      active: this.isShared(ws),
      guests: [...this.#guests.values()].filter((g) => g.ws === ws && g.name).map((g) => ({ id: g.id, name: g.name!, role: g.role, since: g.since })),
      grants: this.grantsOf(ws),
      invites: [...this.#invites.values()].filter((i) => i.ws === ws).map((i) => ({ id: i.id, role: i.role, expiresAt: new Date(i.expiresAt).toISOString() })),
    };
  }

  statuses(): ShareStatus[] {
    return this.shared().map((ws) => this.status(ws));
  }

  onStatus(fn: (s: ShareStatus) => void): () => void {
    this.#statusListeners.add(fn);
    return () => this.#statusListeners.delete(fn);
  }

  /** Cursores dos convidados, para a janela do anfitrião. */
  onPresence(fn: (p: PresenceView) => void): () => void {
    this.#presenceListeners.add(fn);
    return () => this.#presenceListeners.delete(fn);
  }

  /** Cursor do anfitrião no workspace compartilhado (vai para os convidados). */
  hostPresence(ws: string, x: number | null, y: number | null): void {
    this.broadcastPresence({ ws, id: 'host', name: hostName(this.#d), color: 0, x, y }, null);
  }

  /** @internal */
  broadcastPresence(p: PresenceView, from: GuestConnection | null): void {
    for (const g of this.#guests.values()) if (g !== from && g.ws === p.ws && g.ready) g.notify({ method: 'presence', params: p });
    if (from) for (const l of this.#presenceListeners) l(p);
  }

  /** Cursores de todos no workspace, menos `except`. */
  presenceOf(ws: string, except: GuestConnection | null): PresenceView[] {
    return [...this.#guests.values()].filter((g) => g !== except && g.ws === ws && g.cursor).map((g) => g.cursor!);
  }

  async close(): Promise<void> {
    this.#invites.clear();
    for (const g of [...this.#guests.values()]) g.close(1001, 'o anfitrião fechou o Regente');
    await this.#closeServer();
  }

  // ───────────────────────────── interno

  /** @internal */
  log(line: string): void {
    this.#log(line);
  }

  #log(line: string): void {
    try {
      mkdirSync(runDir(this.#d.root), { recursive: true });
      appendFileSync(join(runDir(this.#d.root), 'share.log'), `${new Date().toISOString()} ${line}\n`);
    } catch {
      // o log é ajuda, não condição
    }
  }

  /** @internal */
  emitStatus(ws: string): void {
    this.#emitStatus(ws);
  }

  #emitStatus(ws: string): void {
    const s = this.status(ws);
    for (const l of this.#statusListeners) l(s);
  }

  #prune(): void {
    const now = Date.now();
    for (const [id, i] of this.#invites) if (i.expiresAt <= now) this.#invites.delete(id);
  }

  /** @internal */
  removeGuest(g: GuestConnection): void {
    if (this.#guests.get(g.id) !== g) return;
    this.#guests.delete(g.id);
    if (g.cursor) this.broadcastPresence({ ...g.cursor, x: null, y: null }, g);
    this.#emitStatus(g.ws);
  }

  #listen(): Promise<void> {
    if (this.#server) return this.#opening ?? Promise.resolve();
    const server = createServer({
      ...SHARE_TLS,
      pskIdentityHint: 'regente',
      pskCallback: (socket, identity) => {
        const inv = this.#invites.get(identity);
        if (!inv || inv.expiresAt <= Date.now()) return null;
        (socket as Tagged).regenteInvite = identity;
        return inv.key;
      },
    });
    // Sem isto, um handshake recusado vira exceção não tratada.
    server.on('tlsClientError', () => {});
    const wss = new WebSocketServer({ server, maxPayload: SHARE_MAX_PAYLOAD });
    wss.on('connection', (ws, req) => {
      const inv = this.#invites.get((req.socket as Tagged).regenteInvite ?? '');
      if (!inv) return ws.close(4003, 'convite revogado ou vencido');
      const inWs = [...this.#guests.values()].filter((g) => g.ws === inv.ws).length;
      if (inWs >= SHARE_MAX_GUESTS) return ws.close(4009, `já há ${SHARE_MAX_GUESTS} pessoas neste workspace`);
      const id = `g${++this.#seq}`;
      const conn = new GuestConnection(this, this.#d, ws, id, inv.ws, inv.role, req.socket.remoteAddress ?? '?');
      this.#guests.set(id, conn);
    });
    this.#server = server;
    this.#wss = wss;
    this.#opening = new Promise<void>((resolve, reject) => {
      server.once('error', reject);
      server.listen(0, '0.0.0.0', () => {
        server.off('error', reject);
        const a = server.address();
        this.#port = typeof a === 'object' && a ? a.port : 0;
        this.#log(`servidor de compartilhamento na porta ${this.#port}`);
        resolve();
      });
    });
    return this.#opening;
  }

  async #closeServer(): Promise<void> {
    const server = this.#server;
    const wss = this.#wss;
    this.#server = null;
    this.#wss = null;
    this.#opening = null;
    this.#port = 0;
    if (!server) return;
    for (const c of wss?.clients ?? []) c.terminate();
    await new Promise<void>((r) => wss?.close(() => r()) ?? r());
    await new Promise<void>((r) => server.close(() => r()));
    this.#log('servidor de compartilhamento fechado');
  }
}

/** Como o convidado chama o anfitrião: o nome do humano ou, sem um, o usuário do sistema. */
function hostName(d: Daemon): string {
  if (d.humanName !== 'Você') return d.humanName.slice(0, 80);
  try {
    return userInfo().username.slice(0, 80) || 'anfitrião';
  } catch {
    return 'anfitrião';
  }
}

/** IPv4 da rede local (sem os internos) e 127.0.0.1 por último. */
export function localAddresses(): string[] {
  const out: string[] = [];
  for (const list of Object.values(networkInterfaces())) {
    for (const a of list ?? []) if (a.family === 'IPv4' && !a.internal) out.push(a.address);
  }
  return [...new Set(out)].slice(0, 15).concat('127.0.0.1');
}

type Json = Record<string, unknown>;

class Refused extends Error {
  readonly code: RpcErrorCode;
  constructor(message: string, code: RpcErrorCode = RpcErrorCode.FORBIDDEN) {
    super(message);
    this.code = code;
  }
}

/** Um convidado conectado. */
class GuestConnection {
  readonly id: string;
  readonly ws: string;
  readonly role: ShareRole;
  readonly since = new Date().toISOString();
  name: string | null = null;
  cursor: PresenceView | null = null;
  ready = false;
  #host: ShareHost;
  #d: Daemon;
  #sock: WebSocket;
  #addr: string;
  #offs: Array<() => void> = [];
  #helloTimer: NodeJS.Timeout | null;
  #known = new Set<string>();
  #lastConnections = '';
  #rate = { at: 0, n: 0 };
  /** Agentes que este convidado trouxe (S4). */
  #agents = new Set<string>();
  /** Ask do anfitrião → id da mensagem original no convidado (para a resposta voltar com o `corr` dele). */
  #refs = new Map<string, string>();
  #closed = false;

  constructor(host: ShareHost, daemon: Daemon, sock: WebSocket, id: string, ws: string, role: ShareRole, addr: string) {
    this.#host = host;
    this.#d = daemon;
    this.#sock = sock;
    this.id = id;
    this.ws = ws;
    this.role = role;
    this.#addr = addr;
    this.#helloTimer = setTimeout(() => this.close(4001, 'sem share.hello'), HELLO_TIMEOUT_MS);
    sock.on('message', (data, isBinary) => {
      if (isBinary) return this.close(4000, 'só texto');
      if (!this.#underRate()) return this.close(4008, 'pedidos demais');
      void this.#onMessage(data.toString());
    });
    sock.on('close', () => this.#dispose());
    sock.on('error', () => {});
  }

  close(code: number, reason: string): void {
    this.#dispose();
    if (this.#sock.readyState === this.#sock.OPEN || this.#sock.readyState === this.#sock.CONNECTING) this.#sock.close(code, reason);
  }

  #dispose(): void {
    if (this.#closed) return;
    this.#closed = true;
    if (this.#helloTimer) clearTimeout(this.#helloTimer);
    for (const off of this.#offs.splice(0)) off();
    // O Claude do convidado sai junto com ele.
    for (const a of this.#agents) {
      this.#d.setRemoteInput(a, null);
      void this.#d.removeNode(a).catch(() => {});
    }
    this.#agents.clear();
    if (this.name) this.#host.log(`${this.name} (${this.#addr}) saiu`);
    this.#host.removeGuest(this);
  }

  notify(n: ShareNotification): void {
    if (this.#closed || this.#sock.readyState !== this.#sock.OPEN) return;
    if (this.#sock.bufferedAmount > MAX_BUFFERED) return this.close(4008, 'conexão lenta demais');
    this.#sock.send(JSON.stringify({ jsonrpc: '2.0', ...n }));
  }

  sendGrants(): void {
    if (this.ready) this.notify({ method: 'share.grants', params: { grants: this.role === 'edit' ? this.#host.grantsOf(this.ws) : [] } });
  }

  #reply(r: RpcResponse): void {
    if (this.#closed || this.#sock.readyState !== this.#sock.OPEN) return;
    this.#sock.send(JSON.stringify(r));
  }

  #underRate(): boolean {
    const now = Date.now();
    if (now - this.#rate.at >= 1000) this.#rate = { at: now, n: 0 };
    return ++this.#rate.n <= MAX_RATE;
  }

  async #onMessage(raw: string): Promise<void> {
    let msg: Json;
    try {
      const parsed: unknown = JSON.parse(raw);
      if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) throw new Error();
      msg = parsed as Json;
    } catch {
      return this.#reply(errorResponse(null, RpcErrorCode.PARSE_ERROR, 'JSON inválido'));
    }
    const id = typeof msg['id'] === 'string' || typeof msg['id'] === 'number' ? msg['id'] : null;
    const method = msg['method'];
    if (msg['jsonrpc'] !== '2.0' || typeof method !== 'string') return this.#reply(errorResponse(id, RpcErrorCode.INVALID_REQUEST, 'pedido inválido'));
    const allowed = this.role === 'edit' ? SHARE_EDIT_METHODS : SHARE_VIEW_METHODS;
    try {
      if (!this.ready && method !== 'share.hello') throw new Refused('mande share.hello primeiro', RpcErrorCode.UNAUTHORIZED);
      if (!allowed.has(method)) throw new Refused(this.role === 'view' ? 'você entrou só para ver' : `não permitido: ${method}`);
      const result = await this.#handle(method, msg['params'] ?? {});
      if (id !== null) this.#reply({ jsonrpc: '2.0', id, result } as RpcResponse);
    } catch (e) {
      const code = e instanceof Refused ? e.code : RpcErrorCode.INVALID_PARAMS;
      if (id !== null) this.#reply(errorResponse(id, code, e instanceof Error ? e.message : String(e)));
      if (!this.ready && method === 'share.hello') this.close(4003, 'hello recusado');
    }
  }

  /** Item (nó, nota, portal, anexo) deste workspace. */
  #mine(id: string): void {
    if (this.#d.wsOf(id) !== this.ws) throw new Refused(`fora do workspace compartilhado: ${id}`, RpcErrorCode.NOT_FOUND);
  }

  #parse<T>(schema: { safeParse(v: unknown): { success: true; data: T } | { success: false; error: { issues: Array<{ message: string }> } } }, params: unknown): T {
    const r = schema.safeParse(params);
    if (!r.success) throw new Refused(r.error.issues[0]?.message ?? 'parâmetros inválidos', RpcErrorCode.INVALID_PARAMS);
    return r.data;
  }

  async #handle(method: string, params: unknown): Promise<unknown> {
    const d = this.#d;
    const by = `${this.name ?? 'convidado'} (convidado)`;
    switch (method) {
      case 'share.hello': {
        if (this.ready) throw new Refused('já entrou');
        const { name } = this.#parse(ShareHello, params);
        this.name = name;
        if (this.#helloTimer) clearTimeout(this.#helloTimer);
        this.#helloTimer = null;
        const snapshot = this.#snapshot();
        this.#subscribe();
        this.ready = true;
        this.#host.log(`${name} (${this.#addr}) entrou para ${this.role === 'edit' ? 'editar' : 'ver'}`);
        this.#host.emitStatus(this.ws);
        // As telas vão logo depois da resposta.
        setImmediate(() => {
          for (const n of d.nodes()) if (n.ref.ws === this.ws) void this.#attach(n);
          // H35: telas dos Claudes de outros convidados.
          for (const n of d.nodes()) {
            const t = n.ref.ws === this.ws && !this.#agents.has(n.ref.node) ? d.remoteTermOf(n.ref.node) : null;
            if (t) this.notify({ method: 'pty.snapshot', params: { node: n.ref.node, data: t.data, cols: t.cols, rows: t.rows } });
          }
        });
        return snapshot;
      }
      case 'presence': {
        const { x, y } = this.#parse(Presence, params);
        this.cursor = { ws: this.ws, id: this.id, name: this.name ?? 'convidado', color: (Number(this.id.slice(1)) % 7) + 1, x, y };
        this.#host.broadcastPresence(this.cursor, this);
        return { ok: true };
      }
      case 'attachment.data': {
        const { attachment } = this.#parse(UiParams['attachment.remove'], params);
        this.#mine(attachment);
        const a = d.attachments.get(attachment)!;
        const path = d.attachments.pathOf(a);
        if (statSync(path).size > SHARE_UPLOAD_MAX) throw new Refused('anexo grande demais para compartilhar (máximo 20 MB)', RpcErrorCode.REJECTED);
        return { data: readFileSync(path).toString('base64') };
      }
      case 'connection.add':
      case 'connection.remove': {
        const { a, b } = this.#parse(UiParams['connection.add'], params);
        this.#mine(a);
        this.#mine(b);
        const list = method === 'connection.add' ? d.connect(a, b) : d.disconnect(a, b);
        this.#host.log(`${this.name} ${method === 'connection.add' ? 'ligou' : 'desligou'} ${a} e ${b}`);
        return { connections: toUiConnections(list.filter(([x, y]) => d.wsOf(x) === this.ws && d.wsOf(y) === this.ws), d.linkLead) };
      }
      case 'connection.mode': {
        const { a, b, lead } = this.#parse(UiParams['connection.mode'], params);
        this.#mine(a);
        this.#mine(b);
        const list = d.setLinkLead(a, b, lead);
        this.#host.log(`${this.name} mudou o modo da ligação entre ${a} e ${b}`);
        return { connections: toUiConnections(list.filter(([x, y]) => d.wsOf(x) === this.ws && d.wsOf(y) === this.ws), d.linkLead) };
      }
      case 'layout.set': {
        const { nodes } = this.#parse(UiParams['layout.set'], params);
        d.setLayout(
          nodes.filter((n) => d.wsOf(n.node) === this.ws),
          null,
          this.ws,
          this,
        );
        return { ok: true };
      }
      case 'note.add': {
        const p = this.#parse(UiParams['note.add'], params);
        const note = d.addNote({ ...p, ws: this.ws });
        this.#host.log(`${this.name} criou uma nota`);
        return note;
      }
      case 'note.update': {
        const { note, title, text } = this.#parse(UiParams['note.update'], params);
        this.#mine(note);
        return d.notes.update(note, { ...(title !== undefined && { title }), ...(text !== undefined && { text }) }, by);
      }
      case 'note.remove': {
        const { note } = this.#parse(UiParams['note.remove'], params);
        this.#mine(note);
        this.#host.log(`${this.name} apagou a nota ${d.notes.get(note)?.title ?? note}`);
        return { ok: d.notes.remove(note) };
      }
      case 'drawings.set': {
        const { drawings } = this.#parse(UiParams['drawings.set'], params);
        d.setDrawings(drawings, this.ws, this);
        return { ok: true };
      }
      case 'portal.add': {
        const p = this.#parse(UiParams['portal.add'], params);
        return d.addPortal({ ...p, ws: this.ws });
      }
      case 'portal.update': {
        const { portal, ...patch } = this.#parse(UiParams['portal.update'], params);
        this.#mine(portal);
        return d.portals.update(portal, Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined)));
      }
      case 'portal.remove': {
        const { portal } = this.#parse(UiParams['portal.remove'], params);
        this.#mine(portal);
        return { ok: d.portals.remove(portal) };
      }
      case 'attachment.upload': {
        const { name, data, x, y } = this.#parse(AttachmentUpload, params);
        const buf = Buffer.from(data, 'base64');
        if (buf.length > SHARE_UPLOAD_MAX) throw new Refused('anexo grande demais (máximo 20 MB)', RpcErrorCode.REJECTED);
        const safe = basename(name.replace(/\\/g, '/'));
        const a = d.attachments.addData({ ws: this.ws, name: safe || 'arquivo', data: buf });
        d.setLayout([{ node: a.id, x, y, ...attachmentSize(a.kind) }], null, this.ws);
        this.#host.log(`${this.name} anexou ${a.name} (${buf.length} bytes)`);
        return a;
      }
      case 'attachment.remove': {
        const { attachment } = this.#parse(UiParams['attachment.remove'], params);
        this.#mine(attachment);
        return { ok: d.attachments.remove(attachment) };
      }
      case 'pty.input': {
        const { node, data } = this.#parse(UiParams['pty.input'], params);
        this.#mine(node);
        // H35: quem entrou para editar tem acesso total (digita em todos os terminais).
        if (this.role !== 'edit' && !this.#host.canType(node)) throw new Refused('o anfitrião não liberou a digitação neste terminal');
        const info = d.node(node);
        // Claude de outro convidado: vai para o computador dele.
        if (!info?.runtime && d.remoteInput(node, data)) return { ok: true };
        if (!info?.runtime) throw new Refused(`nó sem terminal: ${node}`, RpcErrorCode.NOT_FOUND);
        info.runtime.humanInput(data);
        return { ok: true };
      }
      case 'agent.join': {
        const { id, name } = this.#parse(AgentJoin, params);
        if (this.#agents.size >= 8) throw new Refused('limite de 8 agentes por convidado', RpcErrorCode.REJECTED);
        d.addExternalNode({ id, name, ws: this.ws, preset: 'remote', owner: this.name ?? 'convidado', capabilities: [] });
        this.#agents.add(id);
        // H35: o que alguém digitar nele (você ou outro convidado) vai para o computador do dono.
        d.setRemoteInput(id, (data) => this.notify({ method: 'agent.input', params: { id, data } }));
        this.#host.log(`${this.name} trouxe o agente ${name}`);
        return { ok: true };
      }
      case 'agent.leave': {
        const { id } = this.#parse(AgentLeave, params);
        if (!this.#agents.delete(id)) throw new Refused('esse agente não é seu', RpcErrorCode.NOT_FOUND);
        d.setRemoteInput(id, null);
        await d.removeNode(id);
        return { ok: true };
      }
      case 'agent.pty': {
        const { id, kind, data, cols, rows } = this.#parse(AgentPty, params);
        if (!this.#agents.has(id)) throw new Refused('esse agente não é seu');
        d.remoteTerm(id, kind, data, cols, rows);
        return { ok: true };
      }
      case 'bridge.send': {
        const { from, to, kind, text, ref } = this.#parse(BridgeSend, params);
        if (!this.#agents.has(from)) throw new Refused('esse agente não é seu');
        this.#mine(to);
        const sender = d.node(from)!.ref;
        const m = d.bus.send({ kind, from: sender, to, text });
        if (kind === 'ask') this.#refs.set(m.id, ref);
        return { id: m.id };
      }
      case 'bridge.reply': {
        const { from, corr, text, status } = this.#parse(BridgeReply, params);
        if (!this.#agents.has(from)) throw new Refused('esse agente não é seu');
        const m = d.bus.reply({ from: d.node(from)!.ref, corr, text, ...(status && { status }) });
        return { id: m.id };
      }
    }
    throw new Refused(`método desconhecido: ${method}`, RpcErrorCode.METHOD_NOT_FOUND);
  }

  /** Nó como o convidado o vê: a pasta só pelo nome. */
  #node(info: NodeInfo): UiNode {
    const n = toUiNode(this.#d, info);
    return { ...n, cwd: n.cwd ? basename(n.cwd) : null };
  }

  #inWs(m: Envelope): boolean {
    return (m.from.kind === 'node' && m.from.ws === this.ws) || (m.to.kind === 'node' && m.to.ws === this.ws);
  }

  #connections(): Array<{ a: string; b: string }> {
    const d = this.#d;
    return toUiConnections(d.connections().filter(([a, b]) => d.wsOf(a) === this.ws && d.wsOf(b) === this.ws), d.linkLead);
  }

  #rects(ids: Iterable<string>): Record<string, SavedRect> {
    const out: Record<string, SavedRect> = {};
    for (const id of ids) {
      const r = this.#d.rectOf(id);
      if (r) out[id] = r;
    }
    return out;
  }

  #snapshot(): ShareSnapshot {
    const d = this.#d;
    const w = d.workspaceOf(this.ws)!;
    const nodes = d.nodes().filter((n) => n.ref.ws === this.ws);
    const notes = d.notes.of(this.ws);
    const portals = d.portals.of(this.ws);
    const attachments = d.attachments.of(this.ws);
    for (const x of [...nodes.map((n) => n.ref.node), ...notes.map((n) => n.id), ...portals.map((p) => p.id), ...attachments.map((a) => a.id)]) this.#known.add(x);
    const connections = this.#connections();
    this.#lastConnections = JSON.stringify(connections);
    return {
      host: hostName(d),
      role: this.role,
      guest: this.id,
      workspace: publicWorkspace(w),
      nodes: nodes.map((n) => this.#node(n)),
      messages: d.bus
        .all()
        .filter((m) => this.#inWs(m))
        .slice(-SUBSCRIBE_MESSAGES)
        .map(toUiMessage),
      connections,
      layout: this.#rects(this.#known),
      notes,
      portals,
      attachments,
      drawings: d.drawings()[this.ws] ?? [],
      grants: this.role === 'edit' ? this.#host.grantsOf(this.ws) : [],
      presence: this.#host.presenceOf(this.ws, this),
    };
  }

  /** Antes de um item novo, a posição dele (para aparecer no lugar certo). */
  #placeFirst(id: string): void {
    this.#known.add(id);
    const r = this.#d.rectOf(id);
    if (r) this.notify({ method: 'layout', params: { nodes: { [id]: r } } });
  }

  #subscribe(): void {
    const d = this.#d;
    this.#offs.push(
      d.onNodeAdded((info) => {
        if (info.ref.ws !== this.ws) return;
        this.#placeFirst(info.ref.node);
        this.notify({ method: 'node.added', params: { node: this.#node(info) } });
        this.#watch(info);
        void this.#attach(info);
      }),
      d.onNodeChanged((info) => {
        if (info.ref.ws === this.ws) this.notify({ method: 'node.state', params: { node: this.#node(info) } });
      }),
      d.onNodeRemoved((id) => {
        if (!this.#known.delete(id)) return;
        this.notify({ method: 'node.removed', params: { id } });
      }),
      d.bus.onEvent((e) => {
        if (e.type !== 'message' && e.type !== 'status') return;
        const m = d.bus.get(e.message.id) ?? e.message;
        if (!this.#inWs(m)) return;
        this.notify({ method: 'message', params: { message: toUiMessage(m) } });
        if (e.type === 'message' && m.to.kind === 'node' && this.#agents.has(m.to.node)) {
          // Depois que o barramento termina de enfileirar.
          setImmediate(() => this.#deliver(m.id));
        }
      }),
      d.onConnectionsChanged(() => {
        const list = this.#connections();
        const key = JSON.stringify(list);
        if (key === this.#lastConnections) return;
        this.#lastConnections = key;
        this.notify({ method: 'connections', params: { connections: list } });
      }),
      d.notes.onChange((e) => {
        if (e.type === 'note') {
          if (e.note.ws !== this.ws) return;
          if (!this.#known.has(e.note.id)) this.#placeFirst(e.note.id);
          this.notify({ method: 'note', params: { note: e.note } });
        } else if (this.#known.delete(e.id)) this.notify({ method: 'note.removed', params: { id: e.id } });
      }),
      d.portals.onChange((e) => {
        if (e.type === 'portal') {
          if (e.portal.ws !== this.ws) return;
          if (!this.#known.has(e.portal.id)) this.#placeFirst(e.portal.id);
          this.notify({ method: 'portal', params: { portal: e.portal } });
        } else if (this.#known.delete(e.id)) this.notify({ method: 'portal.removed', params: { id: e.id } });
      }),
      d.attachments.onChange((e) => {
        if (e.type === 'attachment') {
          if (e.attachment.ws !== this.ws) return;
          if (!this.#known.has(e.attachment.id)) this.#placeFirst(e.attachment.id);
          this.notify({ method: 'attachment', params: { attachment: e.attachment } });
        } else if (this.#known.delete(e.id)) this.notify({ method: 'attachment.removed', params: { id: e.id } });
      }),
      d.onLayoutChanged((rects, origin) => {
        if (origin === this) return;
        const mine = Object.fromEntries(Object.entries(rects).filter(([id]) => this.#known.has(id)));
        if (Object.keys(mine).length) this.notify({ method: 'layout', params: { nodes: mine } });
      }),
      d.onDrawingsChanged((ws, drawings, origin) => {
        if (ws === this.ws && origin !== this) this.notify({ method: 'drawings', params: { ws, drawings } });
      }),
      // H35: tela do Claude de outro convidado (o seu, você já vê aí).
      d.onRemoteTerm((node, kind, data, cols, rows) => {
        if (this.#agents.has(node) || d.wsOf(node) !== this.ws) return;
        this.notify(
          kind === 'snapshot'
            ? { method: 'pty.snapshot', params: { node, data, cols: cols ?? 80, rows: rows ?? 24 } }
            : kind === 'data'
              ? { method: 'pty.data', params: { node, data } }
              : { method: 'pty.exit', params: { node, exitCode: 0 } },
        );
      }),
      d.onWorkspacesChanged((list) => {
        const w = list.find((x) => x.id === this.ws);
        if (!w) return this.close(4010, 'o workspace foi removido');
        this.notify({ method: 'share.workspace', params: { workspace: publicWorkspace(w) } });
      }),
    );
    for (const n of d.nodes()) if (n.ref.ws === this.ws) this.#watch(n);
  }

  #watch(info: NodeInfo): void {
    const rt = info.runtime;
    if (!rt) return;
    this.#offs.push(rt.onChange(() => this.notify({ method: 'node.state', params: { node: this.#node(info) } })));
  }

  /** Mensagem para o Claude do convidado: sai da fila daqui e vai pela ponte. */
  #deliver(id: string): void {
    const d = this.#d;
    const m = d.bus.get(id);
    if (!m || m.to.kind !== 'node' || !this.#agents.has(m.to.node) || m.status !== 'queued') return;
    try {
      d.bus.read(m.to.node, m.id);
    } catch {
      return;
    }
    const corr = m.kind === 'reply' && m.corr ? (this.#refs.get(m.corr) ?? null) : null;
    if (m.kind === 'reply' && m.corr) this.#refs.delete(m.corr);
    this.notify({
      method: 'bridge.deliver',
      params: {
        kind: m.kind as BridgeDelivery['kind'],
        id: m.id,
        from: m.from.kind === 'node' ? m.from.node : 'user',
        to: m.to.node,
        text: m.body.text,
        corr,
        ...(m.reply_status && { status: m.reply_status as 'ok' }),
      },
    });
  }

  /** Tela atual + bytes seguintes (como na ponte da UI). */
  async #attach(info: NodeInfo): Promise<void> {
    const s = this.#d.session(info.ref.node);
    if (!s || this.#closed) return;
    const node = info.ref.node;
    let pending: string[] | null = [];
    const off = s.onData((data) => {
      if (pending) pending.push(data);
      else this.notify({ method: 'pty.data', params: { node, data } });
    });
    this.#offs.push(off);
    const snapshot = await s.mirror.serializeNow();
    const { cols, rows } = s.mirror.term;
    this.notify({ method: 'pty.snapshot', params: { node, data: snapshot, cols, rows } });
    const buffered = pending;
    pending = null;
    if (buffered.length) this.notify({ method: 'pty.data', params: { node, data: buffered.join('') } });
    void s.whenExited().then((e) => this.notify({ method: 'pty.exit', params: { node, exitCode: e.exitCode } }));
  }
}

/** O workspace como o convidado o vê: sem pastas do disco. */
function publicWorkspace(w: UiWorkspace): UiWorkspace {
  return { id: w.id, name: w.name, color: w.color, folder: null, parent: null, branch: w.branch, worktree: null };
}

const ATTACHMENT_SIZE = { image: { w: 360, h: 300 }, pdf: { w: 440, h: 560 }, text: { w: 420, h: 340 }, other: { w: 280, h: 140 } } as const;
function attachmentSize(kind: keyof typeof ATTACHMENT_SIZE): { w: number; h: number } {
  return ATTACHMENT_SIZE[kind];
}
