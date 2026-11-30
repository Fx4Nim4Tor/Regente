import { mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { connect } from 'node:tls';
import {
  SHARE_MAX_PAYLOAD,
  SHARE_TLS,
  SHARE_UPLOAD_MAX,
  SHARE_VIEW_METHODS,
  decodeInvite,
  type BridgeDelivery,
  type Invite,
  type PresenceView,
  type RemoteInfo,
  type UiAttachment,
  type UiDrawing,
  type UiMessage,
  type UiNode,
  type UiNote,
  type UiNotification,
  type UiParamsOf,
  type UiPortal,
  type UiWorkspace,
} from '@regente/protocol';
import { attachmentDir, type SavedRect } from '@regente/storage';
import { WebSocket } from 'ws';
import type { Daemon } from '../daemon.ts';
import type { ShareNotification, ShareSnapshot } from './host.ts';

/**
 * Compartilhar (C6), lado do convidado: o daemon do convidado conecta no anfitrião com a chave do
 * convite (TLS-PSK), guarda uma cópia do workspace remoto e a repassa à própria janela como se
 * fosse local (workspace com `remote`). Pedidos da janela sobre itens remotos vão para o anfitrião.
 *
 * O Claude do convidado (S4) roda aqui, num workspace "estrangeiro" com o id do remoto. Para ele
 * conversar com os agentes do anfitrião, cada agente de lá tem aqui um representante (nó externo
 * com o mesmo id); o que chega a um representante vai pela ponte, e o que volta entra por ele.
 */

const CONNECT_TIMEOUT_MS = 5000;
const REQUEST_TIMEOUT_MS = 30_000;

type Pending = { resolve: (v: unknown) => void; reject: (e: Error) => void; timer: NodeJS.Timeout };

export class RemoteShares {
  #d: Daemon;
  #links = new Map<string, RemoteLink>();
  #listeners = new Set<(n: UiNotification) => void>();

  constructor(daemon: Daemon) {
    this.#d = daemon;
  }

  /** Entra no workspace do convite. `addrs` sobrepõe os endereços (testes). */
  async join(inviteText: string, name: string): Promise<UiWorkspace> {
    const invite = decodeInvite(inviteText);
    const link = new RemoteLink(this, this.#d, invite, name);
    const snap = await link.open();
    if (this.#links.has(snap.workspace.id)) {
      link.dispose('já conectado');
      throw new Error('você já está neste workspace');
    }
    try {
      this.#d.addForeignWorkspace(snap.workspace);
    } catch (e) {
      link.dispose('recusado');
      throw e;
    }
    this.#links.set(snap.workspace.id, link);
    link.adopt(snap);
    return link.workspace;
  }

  leave(ws: string, reason = 'você saiu'): boolean {
    const link = this.#links.get(ws);
    if (!link) return false;
    link.dispose(reason);
    return true;
  }

  closeAll(reason: string): void {
    for (const l of [...this.#links.values()]) l.dispose(reason);
  }

  has(ws: string): boolean {
    return this.#links.has(ws);
  }

  link(ws: string): RemoteLink | undefined {
    return this.#links.get(ws);
  }

  /** Link do item remoto (nó, nota, portal ou anexo de um workspace remoto). */
  linkOf(id: string): RemoteLink | undefined {
    for (const l of this.#links.values()) if (l.owns(id)) return l;
    return undefined;
  }

  /** Link pelo workspace do item (remoto ou o seu Claude no workspace remoto). */
  linkFor(id: string): RemoteLink | undefined {
    const ws = this.#d.wsOf(id);
    return (ws && this.#links.get(ws)) || this.linkOf(id);
  }

  workspaces(): UiWorkspace[] {
    return [...this.#links.values()].map((l) => l.workspace);
  }

  nodes(): UiNode[] {
    return [...this.#links.values()].flatMap((l) => l.nodes());
  }
  messages(): UiMessage[] {
    return [...this.#links.values()].flatMap((l) => [...l.messages.values()]);
  }
  connections(): Array<{ a: string; b: string; lead?: string }> {
    return [...this.#links.values()].flatMap((l) => l.connections);
  }
  layout(): Record<string, SavedRect> {
    return Object.assign({}, ...[...this.#links.values()].map((l) => Object.fromEntries(l.layout)));
  }
  notes(): UiNote[] {
    return [...this.#links.values()].flatMap((l) => [...l.notes.values()]);
  }
  portals(): UiPortal[] {
    return [...this.#links.values()].flatMap((l) => [...l.portals.values()]);
  }
  attachments(): UiAttachment[] {
    return [...this.#links.values()].flatMap((l) => [...l.attachments.values()]);
  }
  drawings(): Record<string, UiDrawing[]> {
    return Object.fromEntries([...this.#links.values()].map((l) => [l.workspace.id, l.drawings]));
  }
  presence(): PresenceView[] {
    return [...this.#links.values()].flatMap((l) => [...l.presence.values()]);
  }

  /** Avisos para a janela (os de `connections` e `workspaces` são só sinal: a ponte da UI junta com os locais). */
  onEvent(fn: (n: UiNotification) => void): () => void {
    this.#listeners.add(fn);
    return () => this.#listeners.delete(fn);
  }

  /** @internal */
  emit(n: UiNotification): void {
    for (const l of this.#listeners) l(n);
  }

  /** @internal */
  dropped(link: RemoteLink): void {
    if (this.#links.get(link.workspace.id) === link) this.#links.delete(link.workspace.id);
  }
}

export class RemoteLink {
  workspace!: UiWorkspace;
  info: RemoteInfo;
  readonly name: string;
  readonly invite: Invite;
  /** Id deste convidado no anfitrião. */
  guestId = '';
  readonly remoteNodes = new Map<string, UiNode>();
  readonly messages = new Map<string, UiMessage>();
  connections: Array<{ a: string; b: string; lead?: string }> = [];
  readonly layout = new Map<string, SavedRect>();
  readonly notes = new Map<string, UiNote>();
  readonly portals = new Map<string, UiPortal>();
  readonly attachments = new Map<string, UiAttachment>();
  drawings: UiDrawing[] = [];
  readonly presence = new Map<string, PresenceView>();
  /** Seus agentes neste workspace (rodam aqui). */
  readonly agents = new Set<string>();
  #shares: RemoteShares;
  #d: Daemon;
  #sock: WebSocket | null = null;
  #seq = 0;
  #pending = new Map<number, Pending>();
  #offs: Array<() => void> = [];
  #closed = false;
  #adopted = false;
  #early: ShareNotification[] = [];
  /** Ask local (para o seu Claude) → id do ask no anfitrião. */
  #hostAsk = new Map<string, string>();

  constructor(shares: RemoteShares, daemon: Daemon, invite: Invite, name: string) {
    this.#shares = shares;
    this.#d = daemon;
    this.invite = invite;
    this.name = name;
    this.info = { host: invite.host, role: invite.role, grants: [] };
  }

  get role(): 'view' | 'edit' {
    return this.info.role;
  }

  /** Item do anfitrião (os seus agentes daqui não contam: eles rodam neste computador). */
  owns(id: string): boolean {
    return this.remoteNodes.has(id) || this.notes.has(id) || this.portals.has(id) || this.attachments.has(id);
  }

  /** Nós remotos como a janela os vê (seus agentes aparecem pelo daemon local). */
  nodes(): UiNode[] {
    return [...this.remoteNodes.values()];
  }

  /** Conecta (tenta cada endereço do convite) e entra. */
  async open(): Promise<ShareSnapshot> {
    let last: Error | null = null;
    for (const addr of this.invite.addrs) {
      try {
        this.#sock = await this.#connect(addr);
        break;
      } catch (e) {
        last = e instanceof Error ? e : new Error(String(e));
      }
    }
    if (!this.#sock) throw new Error(`não consegui conectar em ${this.invite.host} (${last?.message ?? 'sem endereço'}). Estão na mesma rede (ou VPN)? O convite ainda vale?`);
    const sock = this.#sock;
    sock.on('message', (data) => this.#onMessage(data.toString()));
    sock.on('close', (code, reason) => {
      const why = reason.toString() || (code === 1006 ? 'a conexão caiu' : `conexão fechada (${code})`);
      this.dispose(why, false);
    });
    sock.on('error', () => {});
    return (await this.request('share.hello', { name: this.name })) as ShareSnapshot;
  }

  #connect(host: string): Promise<WebSocket> {
    const { port, id, key } = this.invite;
    const psk = Buffer.from(key, 'hex');
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(`wss://${host.includes(':') ? `[${host}]` : host}:${port}/`, {
        maxPayload: SHARE_MAX_PAYLOAD,
        handshakeTimeout: CONNECT_TIMEOUT_MS,
        createConnection: () =>
          connect({ host, port, ...SHARE_TLS, checkServerIdentity: () => undefined, pskCallback: () => ({ psk, identity: id }) }),
      });
      const fail = (e: Error) => {
        ws.removeAllListeners();
        ws.on('error', () => {});
        ws.terminate();
        reject(/bad record mac|decrypt|handshake|alert/i.test(e.message) ? new Error('convite recusado (revogado, vencido ou de outra pessoa)') : e);
      };
      ws.once('open', () => {
        ws.off('error', fail);
        resolve(ws);
      });
      ws.once('error', fail);
      ws.once('unexpected-response', () => fail(new Error('resposta inesperada do anfitrião')));
    });
  }

  request(method: string, params: unknown): Promise<unknown> {
    const sock = this.#sock;
    if (!sock || sock.readyState !== sock.OPEN) return Promise.reject(new Error('sem conexão com o anfitrião'));
    const id = ++this.#seq;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.#pending.delete(id);
        reject(new Error('o anfitrião não respondeu'));
      }, REQUEST_TIMEOUT_MS);
      this.#pending.set(id, { resolve, reject, timer });
      sock.send(JSON.stringify({ jsonrpc: '2.0', id, method, params }));
    });
  }

  /** Pedido da janela sobre este workspace: confere o papel antes de mandar. */
  forward(method: string, params: unknown): Promise<unknown> {
    if (this.role === 'view' && !SHARE_VIEW_METHODS.has(method)) return Promise.reject(new Error('você entrou só para ver'));
    return this.request(method, params);
  }

  /** Estado inicial vindo do anfitrião; depois disso, os avisos guardados chegam na ordem. */
  adopt(s: ShareSnapshot): void {
    this.guestId = s.guest;
    this.info = { host: s.host, role: s.role, grants: s.grants };
    this.workspace = { ...s.workspace, remote: { ...this.info } };
    for (const [id, r] of Object.entries(s.layout)) this.layout.set(id, r);
    for (const n of s.nodes) this.remoteNodes.set(n.id, n);
    for (const m of s.messages) this.messages.set(m.id, m);
    this.connections = s.connections;
    for (const n of s.notes) this.notes.set(n.id, n);
    for (const p of s.portals) this.portals.set(p.id, p);
    for (const p of s.presence) this.presence.set(p.id, p);
    this.drawings = s.drawings;
    this.#offs.push(this.#d.bus.onEvent((e) => e.type === 'message' && setImmediate(() => this.#pump(e.message.id))));
    // H35: seu Claude reiniciado (trocar modelo, MDs): a tela volta a ir para o anfitrião.
    this.#offs.push(
      this.#d.onNodeAdded((info) => {
        if (this.agents.has(info.ref.node)) setImmediate(() => void this.#streamAgent(info.ref.node));
      }),
    );
    // Avisa a janela na ordem: workspace, posições, itens, telas (que chegam depois).
    this.#shares.emit({ method: 'workspaces', params: { workspaces: [], active: '' } });
    this.#shares.emit({ method: 'layout', params: { nodes: Object.fromEntries(this.layout) } });
    for (const n of this.remoteNodes.values()) {
      this.#proxy(n);
      this.#shares.emit({ method: 'node.added', params: { node: n } });
    }
    for (const n of this.notes.values()) this.#shares.emit({ method: 'note', params: { note: n } });
    for (const p of this.portals.values()) this.#shares.emit({ method: 'portal', params: { portal: p } });
    for (const m of this.messages.values()) this.#shares.emit({ method: 'message', params: { message: m } });
    this.#shares.emit({ method: 'drawings', params: { ws: this.workspace.id, drawings: this.drawings } });
    this.#shares.emit({ method: 'connections', params: { connections: [] } });
    for (const p of this.presence.values()) this.#shares.emit({ method: 'presence', params: p });
    for (const a of s.attachments) void this.#cache(a);
    this.#adopted = true;
    for (const n of this.#early.splice(0)) this.#onNotification(n);
  }

  #onMessage(raw: string): void {
    let msg: Record<string, unknown>;
    try {
      msg = JSON.parse(raw) as Record<string, unknown>;
    } catch {
      return;
    }
    if (typeof msg['id'] === 'number' && !('method' in msg)) {
      const p = this.#pending.get(msg['id']);
      if (!p) return;
      this.#pending.delete(msg['id']);
      clearTimeout(p.timer);
      const err = msg['error'] as { message?: string } | undefined;
      if (err) p.reject(new Error(err.message ?? 'erro do anfitrião'));
      else p.resolve(msg['result']);
      return;
    }
    if (typeof msg['method'] !== 'string') return;
    const n = { method: msg['method'], params: msg['params'] } as ShareNotification;
    if (!this.#adopted) this.#early.push(n);
    else this.#onNotification(n);
  }

  #emit(n: UiNotification): void {
    this.#shares.emit(n);
  }

  #onNotification(n: ShareNotification): void {
    const ws = this.workspace.id;
    switch (n.method) {
      case 'node.added':
      case 'node.state': {
        const node = n.params.node;
        // O seu próprio Claude aparece pelo daemon local (com terminal).
        if (this.agents.has(node.id) || this.#d.node(node.id)?.runtime) return;
        this.remoteNodes.set(node.id, node);
        if (n.method === 'node.added') this.#proxy(node);
        this.#emit(n);
        return;
      }
      case 'node.removed':
        if (!this.remoteNodes.delete(n.params.id)) return;
        this.layout.delete(n.params.id);
        this.#dropProxy(n.params.id);
        this.#emit(n);
        return;
      case 'pty.snapshot':
      case 'pty.data':
      case 'pty.exit':
        if (this.remoteNodes.has(n.params.node)) this.#emit(n);
        return;
      case 'message':
        this.messages.set(n.params.message.id, n.params.message);
        if (this.messages.size > 2000) this.messages.delete(this.messages.keys().next().value!);
        this.#emit(n);
        return;
      case 'connections':
        this.connections = n.params.connections;
        this.#mirrorConnections();
        this.#emit({ method: 'connections', params: { connections: [] } });
        return;
      case 'note':
        this.notes.set(n.params.note.id, n.params.note);
        this.#emit(n);
        return;
      case 'note.removed':
        if (this.notes.delete(n.params.id)) this.#emit(n);
        return;
      case 'portal':
        this.portals.set(n.params.portal.id, n.params.portal);
        this.#emit(n);
        return;
      case 'portal.removed':
        if (this.portals.delete(n.params.id)) this.#emit(n);
        return;
      case 'attachment':
        void this.#cache(n.params.attachment);
        return;
      case 'attachment.removed':
        if (!this.attachments.delete(n.params.id)) return;
        rmSync(attachmentDir(this.#d.root, ws, n.params.id), { recursive: true, force: true });
        this.#emit(n);
        return;
      case 'layout':
        for (const [id, r] of Object.entries(n.params.nodes)) {
          this.layout.set(id, r);
          if (this.agents.has(id)) this.#d.setRect(id, r);
        }
        this.#emit(n);
        return;
      case 'drawings':
        this.drawings = n.params.drawings;
        this.#emit({ method: 'drawings', params: { ws, drawings: this.drawings } });
        return;
      case 'presence':
        if (n.params.x === null) this.presence.delete(n.params.id);
        else this.presence.set(n.params.id, { ...n.params, ws });
        this.#emit({ method: 'presence', params: { ...n.params, ws } });
        return;
      case 'share.workspace':
        this.workspace = { ...n.params.workspace, remote: { ...this.info } };
        this.#emit({ method: 'workspaces', params: { workspaces: [], active: '' } });
        return;
      case 'share.grants':
        this.info = { ...this.info, grants: n.params.grants };
        this.workspace = { ...this.workspace, remote: { ...this.info } };
        this.#emit({ method: 'workspaces', params: { workspaces: [], active: '' } });
        return;
      case 'bridge.deliver':
        this.#arrive(n.params);
        return;
      // H35: alguém (o anfitrião ou outro convidado) digitou no seu Claude.
      case 'agent.input':
        if (this.agents.has(n.params.id)) this.#d.node(n.params.id)?.runtime?.humanInput(n.params.data);
        return;
      default:
        return;
    }
  }

  /** Baixa o anexo para a pasta local (mesmo caminho de um anexo seu) e só então o mostra. */
  async #cache(a: UiAttachment): Promise<void> {
    const ws = this.workspace.id;
    const dir = attachmentDir(this.#d.root, ws, a.id);
    const file = join(dir, a.name);
    const fresh = (() => {
      try {
        return statSync(file).size === a.size;
      } catch {
        return false;
      }
    })();
    if (!fresh && a.size <= SHARE_UPLOAD_MAX) {
      try {
        const { data } = (await this.request('attachment.data', { attachment: a.id })) as { data: string };
        if (this.#closed) return;
        mkdirSync(dir, { recursive: true });
        writeFileSync(file, Buffer.from(data, 'base64'));
      } catch {
        // Sem a cópia o nó aparece mesmo assim (a prévia falha); o anfitrião pode estar ocupado.
      }
    }
    if (this.#closed) return;
    this.attachments.set(a.id, a);
    this.#emit({ method: 'attachment', params: { attachment: a } });
  }

  /** Anexo seu para o workspace remoto: o arquivo vai pela conexão (até 20 MB). */
  async upload(input: { path: string; x: number; y: number }): Promise<unknown> {
    const size = statSync(input.path).size;
    if (size > SHARE_UPLOAD_MAX) throw new Error('arquivo grande demais para um workspace compartilhado (máximo 20 MB)');
    const data = readFileSync(input.path).toString('base64');
    return this.forward('attachment.upload', { name: basename(input.path), data, x: input.x, y: input.y });
  }

  // ───────────────────────────── seu Claude no workspace remoto (S4)

  /** Cria o seu agente aqui (no seu computador) e o põe no canvas do anfitrião. */
  async addAgent(params: UiParamsOf<'node.add'>): Promise<ReturnType<Daemon['addFromPreset']>> {
    if (this.role !== 'edit') throw new Error('você entrou só para ver');
    const info = this.#d.addFromPreset({ ...params, ws: this.workspace.id });
    const id = info.ref.node;
    this.agents.add(id);
    try {
      await this.request('agent.join', { id, name: info.ref.name });
    } catch (e) {
      this.agents.delete(id);
      await this.#d.removeNode(id).catch(() => {});
      throw e;
    }
    this.#mirrorConnections();
    void this.#streamAgent(id);
    return info;
  }

  /**
   * H35: a tela do seu Claude vai para o anfitrião (e de lá para todos): a inteira e depois o que
   * muda, juntando os pedaços a cada 40 ms.
   */
  async #streamAgent(id: string): Promise<void> {
    const s = this.#d.session(id);
    if (!s || this.#closed) return;
    let pending: string[] | null = [];
    let buf = '';
    let timer: NodeJS.Timeout | null = null;
    const flush = () => {
      timer = null;
      if (!buf || this.#closed) return;
      const data = buf;
      buf = '';
      void this.request('agent.pty', { id, kind: 'data', data }).catch(() => {});
    };
    const off = s.onData((d) => {
      if (pending) return void pending.push(d);
      buf += d;
      timer ??= setTimeout(flush, 40);
    });
    this.#offs.push(off);
    const snapshot = await s.mirror.serializeNow();
    const { cols, rows } = s.mirror.term;
    await this.request('agent.pty', { id, kind: 'snapshot', data: snapshot, cols, rows }).catch(() => {});
    const early = pending;
    pending = null;
    if (early.length) {
      buf += early.join('');
      timer ??= setTimeout(flush, 40);
    }
    void s.whenExited().then(() => {
      if (timer) clearTimeout(timer);
      flush();
      off();
    });
  }

  async removeAgent(id: string): Promise<void> {
    if (!this.agents.delete(id)) throw new Error('esse agente não é seu');
    await this.#d.removeNode(id);
    await this.request('agent.leave', { id }).catch(() => {});
  }

  /** Representante local de um agente do anfitrião (para o seu Claude poder falar com ele). */
  #proxy(n: UiNode): void {
    if (this.#d.node(n.id) || this.agents.has(n.id)) return;
    try {
      this.#d.addExternalNode({ id: n.id, name: n.name, ws: this.workspace.id, preset: 'remote', proxy: true, capabilities: [] });
    } catch {
      // nome igual ao de um agente seu: este não fica alcançável pelo nome
    }
  }

  #dropProxy(id: string): void {
    if (this.#d.node(id)?.proxy) void this.#d.removeNode(id).catch(() => {});
  }

  /** Ligações do anfitrião que envolvem os seus agentes valem também aqui (são elas que deixam conversar). */
  #mirrorConnections(): void {
    const d = this.#d;
    const want = new Set<string>();
    for (const { a, b } of this.connections) {
      if (!this.agents.has(a) && !this.agents.has(b)) continue;
      if (!d.node(a) || !d.node(b)) continue;
      want.add(a < b ? `${a}|${b}` : `${b}|${a}`);
      if (!d.directory.connected(a, b)) d.connect(a, b);
    }
    for (const [a, b] of d.connections()) {
      if ((this.agents.has(a) || this.agents.has(b)) && !want.has(`${a}|${b}`)) d.disconnect(a, b);
    }
  }

  /** Mensagem do barramento local: do seu Claude para um representante, ou resposta a um ask do anfitrião. */
  #pump(id: string): void {
    const d = this.#d;
    const m = d.bus.get(id);
    if (!m || this.#closed) return;
    if (m.kind === 'reply' && m.corr && this.#hostAsk.has(m.corr) && m.from.kind === 'node' && this.agents.has(m.from.node)) {
      const corr = this.#hostAsk.get(m.corr)!;
      this.#hostAsk.delete(m.corr);
      if (m.to.kind === 'node' && m.status === 'queued') d.bus.read(m.to.node, m.id);
      void this.request('bridge.reply', { from: m.from.node, corr, text: m.body.text, ...(m.reply_status && { status: m.reply_status }) }).catch(() => {});
      return;
    }
    if (m.kind === 'reply' || m.to.kind !== 'node' || !d.node(m.to.node)?.proxy || m.status !== 'queued') return;
    const proxy = m.to;
    if (m.from.kind === 'human') {
      // Você (pelo painel) não fala direto com os agentes de outra pessoa: o seu agente, sim.
      d.bus.read(proxy.node, m.id);
      if (m.kind === 'ask') {
        d.bus.reply({ from: proxy, corr: m.id, text: `não entregue: ${proxy.name} é de ${this.info.host}. Fale pelo seu agente ligado a ele, ou peça a ${this.info.host}.`, status: 'error' });
      }
      return;
    }
    if (m.from.kind !== 'node' || !this.agents.has(m.from.node)) return;
    d.bus.read(proxy.node, m.id);
    this.request('bridge.send', { from: m.from.node, to: proxy.node, kind: m.kind, text: m.body.text, ref: m.id }).catch((e: Error) => {
      if (m.kind !== 'ask') return;
      try {
        d.bus.reply({ from: proxy, corr: m.id, text: `não entregue: ${e.message}`, status: 'error' });
      } catch {
        // o ask já fechou
      }
    });
  }

  /** Mensagem do anfitrião para o seu Claude. */
  #arrive(b: BridgeDelivery): void {
    const d = this.#d;
    if (!this.agents.has(b.to)) return;
    const from = b.from === 'user' ? ({ kind: 'human', name: this.info.host.slice(0, 40) || 'anfitrião' } as const) : d.node(b.from)?.ref;
    if (!from) return;
    try {
      if (b.kind === 'reply') {
        if (from.kind !== 'node' || !b.corr) return;
        d.bus.reply({ from, corr: b.corr, text: b.text, ...(b.status && { status: b.status }) });
        return;
      }
      const m = d.bus.send({ kind: b.kind, from, to: b.to, text: b.text });
      if (b.kind === 'ask') this.#hostAsk.set(m.id, b.id);
    } catch (e) {
      if (b.kind === 'ask') {
        void this.request('bridge.reply', { from: b.to, corr: b.id, text: `não entregue: ${e instanceof Error ? e.message : String(e)}`, status: 'error' }).catch(() => {});
      }
    }
  }

  /** Sai: fecha a conexão, tira tudo do workspace remoto da janela e apaga a cópia local. */
  dispose(reason: string, closeSocket = true): void {
    if (this.#closed) return;
    this.#closed = true;
    for (const off of this.#offs.splice(0)) off();
    for (const p of this.#pending.values()) {
      clearTimeout(p.timer);
      p.reject(new Error(reason));
    }
    this.#pending.clear();
    if (closeSocket && this.#sock && (this.#sock.readyState === this.#sock.OPEN || this.#sock.readyState === this.#sock.CONNECTING)) this.#sock.close(1000, reason);
    if (!this.#adopted) return;
    const d = this.#d;
    const ws = this.workspace.id;
    this.#shares.dropped(this);
    for (const id of this.remoteNodes.keys()) {
      this.#dropProxy(id);
      this.#emit({ method: 'node.removed', params: { id } });
    }
    for (const id of this.notes.keys()) this.#emit({ method: 'note.removed', params: { id } });
    for (const id of this.portals.keys()) this.#emit({ method: 'portal.removed', params: { id } });
    for (const id of this.attachments.keys()) this.#emit({ method: 'attachment.removed', params: { id } });
    for (const p of this.presence.values()) this.#emit({ method: 'presence', params: { ...p, x: null, y: null } });
    // Os seus agentes deste workspace são encerrados (eles só existiam para ele).
    for (const id of this.agents) void d.removeNode(id).catch(() => {});
    for (const n of d.nodes()) if (n.ref.ws === ws && n.proxy) void d.removeNode(n.ref.node).catch(() => {});
    d.removeForeignWorkspace(ws);
    rmSync(join(d.root, 'workspaces', ws), { recursive: true, force: true });
    this.#emit({ method: 'workspaces', params: { workspaces: [], active: '' } });
    this.#emit({ method: 'share.left', params: { ws, reason } });
  }
}
