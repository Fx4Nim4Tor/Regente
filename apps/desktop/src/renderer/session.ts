/**
 * Sessão com o daemon, vista pela interface: um estado imutável (para o React) mais
 * o encaminhamento dos bytes dos terminais. Substitui o estado que vivia solto em `app.ts`.
 *
 * Os bytes de um terminal podem chegar antes de o componente dele existir (o nó é
 * anunciado e a tela vem logo atrás). Por isso ficam numa fila curta até o terminal
 * se ligar; sem isso a primeira tela do agente se perderia.
 */
import { useSyncExternalStore } from 'react';
import type { PortalCommand, UiAttachment, UiConnection, UiDrawing, UiHelloResult, UiLayout, UiNode, UiNote, UiNotification, UiPortal, UiPreset, UiSubscribeResult, UiWorkspace } from '@regente/protocol';
import { UiClient, type ClientStatus, type Connection, type SocketLike } from '../shared/client.ts';
import { MessageLog, type MessageView } from '../shared/model.ts';

declare global {
  interface Window {
    regente: {
      platform: string;
      connection(): Promise<Connection>;
      pickFolder(): Promise<string | null>;
      setTheme(theme: 'light' | 'dark'): void;
      saveTemplate(name: string, text: string): Promise<string | null>;
      openTemplate(): Promise<{ name: string; text: string } | null>;
      capturePortal(id: number): Promise<string>;
      pickFiles(): Promise<string[]>;
      pathForFile(file: File): string;
      openAttachment(ws: string, id: string, name: string): Promise<string>;
      setPortalDevice(id: number, device: string, landscape: boolean, reload?: boolean): Promise<boolean>;
    };
  }
}

export interface SessionState {
  status: ClientStatus;
  detail: string;
  presets: UiPreset[];
  defaultCwd: string;
  /** Só os nós com terminal próprio. */
  nodes: UiNode[];
  messages: MessageView[];
  /** Ligações entre nós (sem direção). */
  connections: UiConnection[];
  /** Só nós ligados conversam entre si. */
  connectionsRequired: boolean;
  /** Layout salvo, como veio na assinatura (objeto novo a cada sessão). */
  layout: UiLayout | null;
  notes: UiNote[];
  portals: UiPortal[];
  attachments: UiAttachment[];
  /** Desenhos por workspace, como vieram na assinatura (depois, só a janela os muda). */
  drawings: Record<string, UiDrawing[]>;
  workspaces: UiWorkspace[];
  /** O workspace aberto (nulo antes da primeira assinatura). */
  active: string | null;
  notice: string;
}

export interface PtySink {
  snapshot(data: string): void;
  data(data: string): void;
}

type Queued = ['snapshot' | 'data', string];
export type PortalRunner = (command: PortalCommand) => Promise<{ ok: boolean; output: string }>;
const MAX_QUEUED = 512;

class Session {
  #state: SessionState = {
    status: 'connecting',
    detail: '',
    presets: [],
    defaultCwd: '',
    nodes: [],
    messages: [],
    connections: [],
    connectionsRequired: false,
    layout: null,
    notes: [],
    portals: [],
    attachments: [],
    drawings: {},
    workspaces: [],
    active: null,
    notice: '',
  };
  readonly #listeners = new Set<() => void>();
  readonly #log = new MessageLog();
  readonly #nodes = new Map<string, UiNode>();
  readonly #sinks = new Map<string, PtySink>();
  readonly #queued = new Map<string, Queued[]>();
  readonly #client = new UiClient({
    connection: () => window.regente.connection(),
    socket: (url) => new WebSocket(url) as unknown as SocketLike,
    onSession: (hello, state) => this.#onSession(hello, state),
    onNotification: (n) => this.#onNotification(n),
    onStatus: (status, detail) => this.#set({ status, detail: detail ?? '' }),
  });

  start(): void {
    this.#client.start();
  }

  subscribe = (fn: () => void): (() => void) => {
    this.#listeners.add(fn);
    return () => this.#listeners.delete(fn);
  };

  getState = (): SessionState => this.#state;

  say(notice: string): void {
    this.#set({ notice });
  }

  request(method: string, params: Record<string, unknown>): Promise<unknown> {
    return this.#client.request(method, params);
  }

  input(node: string, data: string): void {
    this.#client.notify('pty.input', { node, data });
  }

  /** Abre outro workspace na janela (na hora; o daemon guarda para reabrir). */
  open(ws: string): void {
    if (this.#state.active === ws) return;
    this.#set({ active: ws });
    this.#client.request('workspace.open', { ws }).catch((e: Error) => this.say(`não consegui abrir o workspace: ${e.message}`));
  }

  resize(node: string, cols: number, rows: number): void {
    this.#client.request('pty.resize', { node, cols, rows }).catch(() => {});
  }

  /** Liga um terminal aos bytes do agente; devolve a função que desliga. */
  attach(node: string, sink: PtySink): () => void {
    this.#sinks.set(node, sink);
    const queue = this.#queued.get(node);
    if (queue) {
      this.#queued.delete(node);
      for (const [kind, data] of queue) sink[kind](data);
    }
    return () => {
      if (this.#sinks.get(node) === sink) this.#sinks.delete(node);
    };
  }

  /** Quem executa os comandos de cada portal montado na tela (PortalNode). */
  readonly #portalRunners = new Map<string, PortalRunner>();

  /** O portal montado se registra; devolve a função que o tira. */
  onPortalCommand(portal: string, run: PortalRunner): () => void {
    this.#portalRunners.set(portal, run);
    return () => {
      if (this.#portalRunners.get(portal) === run) this.#portalRunners.delete(portal);
    };
  }

  async #runPortal(req: string, portal: string, command: PortalCommand): Promise<void> {
    const run = this.#portalRunners.get(portal);
    let reply: { ok: boolean; output: string };
    if (!run) reply = { ok: false, output: 'o portal está em outro workspace (ou fechado); abra o workspace dele no app' };
    else {
      try {
        reply = await run(command);
      } catch (e) {
        reply = { ok: false, output: e instanceof Error ? e.message : String(e) };
      }
    }
    await this.#client.request('portal.result', { req, ...reply }).catch(() => {});
  }

  #set(patch: Partial<SessionState>): void {
    this.#state = { ...this.#state, ...patch };
    for (const fn of this.#listeners) fn();
  }

  #terminalNodes(): UiNode[] {
    return [...this.#nodes.values()].filter((n) => n.terminal);
  }

  #deliver(node: string, kind: 'snapshot' | 'data', data: string): void {
    const sink = this.#sinks.get(node);
    if (sink) return sink[kind](data);
    // A tela inteira substitui o que veio antes; só bytes soltos se acumulam.
    const queue = kind === 'snapshot' ? [] : (this.#queued.get(node) ?? []);
    if (queue.length < MAX_QUEUED) queue.push([kind, data]);
    this.#queued.set(node, queue);
  }

  #onSession(hello: UiHelloResult, state: UiSubscribeResult): void {
    this.#queued.clear();
    this.#nodes.clear();
    for (const n of state.nodes) this.#nodes.set(n.id, n);
    this.#log.clear();
    for (const m of state.messages) this.#log.upsert(m);
    this.#set({
      presets: hello.presets,
      defaultCwd: hello.defaultCwd,
      connectionsRequired: hello.connectionsRequired,
      nodes: this.#terminalNodes(),
      messages: this.#log.views(),
      connections: state.connections,
      layout: state.layout,
      notes: state.notes,
      portals: state.portals,
      attachments: state.attachments,
      drawings: state.drawings,
      workspaces: state.workspaces,
      active: state.active,
    });
  }

  #onNotification(n: UiNotification): void {
    switch (n.method) {
      case 'node.added':
      case 'node.state':
        this.#nodes.set(n.params.node.id, n.params.node);
        this.#set({ nodes: this.#terminalNodes() });
        break;
      case 'node.removed':
        this.#nodes.delete(n.params.id);
        this.#queued.delete(n.params.id);
        this.#set({ nodes: this.#terminalNodes() });
        break;
      case 'pty.snapshot':
        this.#deliver(n.params.node, 'snapshot', n.params.data);
        break;
      case 'pty.data':
        this.#deliver(n.params.node, 'data', n.params.data);
        break;
      case 'pty.exit':
        break;
      case 'message':
        this.#log.upsert(n.params.message);
        this.#set({ messages: this.#log.views() });
        break;
      case 'connections':
        this.#set({ connections: n.params.connections });
        break;
      case 'note': {
        const note = n.params.note;
        const has = this.#state.notes.some((x) => x.id === note.id);
        this.#set({ notes: has ? this.#state.notes.map((x) => (x.id === note.id ? note : x)) : [...this.#state.notes, note] });
        break;
      }
      case 'note.removed':
        this.#set({ notes: this.#state.notes.filter((x) => x.id !== n.params.id) });
        break;
      case 'portal': {
        const p = n.params.portal;
        const has = this.#state.portals.some((x) => x.id === p.id);
        this.#set({ portals: has ? this.#state.portals.map((x) => (x.id === p.id ? p : x)) : [...this.#state.portals, p] });
        break;
      }
      case 'portal.removed':
        this.#set({ portals: this.#state.portals.filter((x) => x.id !== n.params.id) });
        break;
      case 'attachment': {
        const a = n.params.attachment;
        const has = this.#state.attachments.some((x) => x.id === a.id);
        this.#set({ attachments: has ? this.#state.attachments.map((x) => (x.id === a.id ? a : x)) : [...this.#state.attachments, a] });
        break;
      }
      case 'attachment.removed':
        this.#set({ attachments: this.#state.attachments.filter((x) => x.id !== n.params.id) });
        break;
      case 'portal.command':
        void this.#runPortal(n.params.req, n.params.portal, n.params.command);
        break;
      case 'workspaces':
        this.#set({ workspaces: n.params.workspaces, active: n.params.active });
        break;
    }
  }
}

export const session = new Session();

export function useSession(): SessionState {
  return useSyncExternalStore(session.subscribe, session.getState);
}
