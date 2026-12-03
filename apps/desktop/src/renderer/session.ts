/**
 * Sessão com o daemon, vista pela interface: um estado imutável (para o React) mais
 * o encaminhamento dos bytes dos terminais. Substitui o estado que vivia solto em `app.ts`.
 *
 * Os bytes de um terminal podem chegar antes de o componente dele existir (o nó é
 * anunciado e a tela vem logo atrás). Por isso ficam numa fila curta até o terminal
 * se ligar; sem isso a primeira tela do agente se perderia.
 */
import { useRef, useSyncExternalStore } from 'react';
import type { PortalCommand, PresenceView, ShareStatus, TeamProposal, UiAttachment, UiAutomation, UiConnection, UiCraft, UiCraftCatalogEntry, UiFolder, UiDrawing, UiHelloResult, UiLayout, UiRect, UiNode, UiNote, UiNotification, UiPortal, UiPreset, UiSubscribeResult, UiWorkspace } from '@regente/protocol';
import { UiClient, type ClientStatus, type Connection, type SocketLike } from '../shared/client.ts';
import { noteRemoval } from './undo-store.ts';
import { MessageLog, type MessageView } from '../shared/model.ts';

/** Método de remoção → campo do id (o que o Ctrl+Z pode trazer de volta, H17). */
const REMOVALS: Record<string, string> = { 'node.remove': 'node', 'note.remove': 'note', 'portal.remove': 'portal', 'attachment.remove': 'attachment', 'folder.remove': 'folder', 'automation.remove': 'automation', 'craft.remove': 'craft' };

/** RAM, núcleos e vídeo de um aparelho Android (F1). */
export interface AndroidPerf {
  ramMb: number;
  cores: number;
  gpu: 'host' | 'auto';
}

export interface AndroidPerfInfo {
  perf: AndroidPerf;
  saved: boolean;
  limits: { totalMb: number; freeMb: number; logical: number; maxRamMb: number; maxCores: number };
  ram: number[];
  cores: number[];
  gpuNow: string | null;
  software: boolean;
  fallback: string | null;
}

/** Aparelho Android na lista (G3). */
export interface AvdEntry {
  name: string;
  api: number | null;
  recommended: boolean;
  warning: string | null;
}

export interface InstallProgress {
  phase: 'download' | 'verify' | 'extract' | 'done';
  done: number;
  total: number;
}

/** Situação do Android 14 do Regente (G3). */
export interface PhoneSetup {
  sdk: boolean;
  installed: boolean;
  exists: boolean;
  sizeMb: number | null;
  license: { id: string; text: string; accepted: boolean } | null;
  installing: InstallProgress | null;
}

/** Eventos do processo principal sobre um portal (G1), pelo id do webContents. */
export type PortalEvent =
  | { kind: 'find'; wc: number }
  | { kind: 'found'; wc: number; active: number; matches: number }
  | { kind: 'notice'; wc: number; text: string }
  /** H8: pasta de downloads escolhida no primeiro download do navegador. */
  | { kind: 'download-folder'; wc: number; dir: string }
  | { kind: 'download'; wc: number; state: 'progressing' | 'completed' | 'cancelled' | 'interrupted'; name: string; dir: string };

declare global {
  interface Window {
    regente: {
      platform: string;
      connection(): Promise<Connection>;
      pickFolder(): Promise<string | null>;
      copyText(text: string): Promise<boolean>;
      readText(): Promise<string>;
      setTheme(theme: 'light' | 'dark'): void;
      ready(): void;
      saveTemplate(name: string, text: string): Promise<string | null>;
      openTemplate(): Promise<{ name: string; text: string } | null>;
      capturePortal(id: number): Promise<string>;
      pickFiles(): Promise<string[]>;
      craftAttach(pid: number, width: number, height: number): Promise<{ hwnd: number; sourceId: string; width: number; height: number } | null>;
      craftSize(hwnd: number, width: number, height: number): Promise<{ width: number; height: number; alive: boolean } | null>;
      craftEdit(hwnd: number, rect: { x: number; y: number; width: number; height: number }): Promise<boolean>;
      craftPark(hwnd: number): Promise<boolean>;
      craftCapture(hwnd: number): Promise<boolean>;
      craftArm(): Promise<boolean>;
      onCraftEditEnd(cb: (hwnd: number) => void): () => void;
      pathForFile(file: File): string;
      openAttachment(ws: string, id: string, name: string): Promise<string>;
      setPortalDevice(id: number, device: string, landscape: boolean, reload?: boolean): Promise<boolean>;
      setPortalView(id: number, width: number, height: number, scale: number): Promise<boolean>;
      captureRegion(x: number, y: number, width: number, height: number): Promise<string | null>;
      captureSharp(x: number, y: number, width: number, height: number, scale: number): Promise<string | null>;
      copyImage(dataUrl: string): Promise<boolean>;
      setPortalDownloads(id: number, dir: string | null): Promise<boolean>;
      folderList(dir: string): Promise<Array<{ name: string; size: number; mtime: number }> | null>;
      folderOpen(dir: string, name: string | null): Promise<string>;
      vaultOpen(ws: string, how: 'obsidian' | 'folder'): Promise<string>;
      browserExec(id: number, script: string, quiet: boolean): Promise<{ ok: boolean; output: string }>;
      /** Portal (G1). */
      portal: {
        find(id: number, text: string, forward: boolean, next: boolean): Promise<boolean>;
        stopFind(id: number): Promise<boolean>;
        onEvent(fn: (ev: PortalEvent) => void): () => void;
      };
      /** Simulador Android (D5). */
      android: {
        list(): Promise<{ sdk: string | null; avds: string[]; devices: AvdEntry[] }>;
        setup(): Promise<PhoneSetup>;
        install(accept: boolean): Promise<string>;
        warming(avd: string): Promise<boolean>;
        onProgress(fn: (p: InstallProgress) => void): () => void;
        info(avd: string): Promise<{ boot: 'running' | 'ready' | 'none' | 'changed'; poster: string | null }>;
        perf(avd: string): Promise<AndroidPerfInfo>;
        perf(avd: string, set: AndroidPerf): Promise<{ restarted: boolean }>;
        keep(avds: string[]): Promise<boolean>;
        start(avd: string): Promise<{ width: number; height: number }>;
        restart(avd: string): Promise<{ width: number; height: number }>;
        stream(view: string, avd: string, w: number, h: number): Promise<boolean>;
        unstream(view: string): Promise<boolean>;
        input(avd: string, ev: unknown): Promise<void>;
        run(avd: string, op: string, arg?: unknown): Promise<unknown>;
        onFrame(fn: (f: { view: string; width: number; height: number; data: Uint8Array }) => void): () => void;
      };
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
  /** Pastas de downloads dos navegadores (H8). */
  folders: UiFolder[];
  /** H21. */
  automations: UiAutomation[];
  /** H25: apps de criação no canvas e o catálogo. */
  crafts: UiCraft[];
  craftCatalog: UiCraftCatalogEntry[];
  /** Desenhos por workspace, como vieram na assinatura (depois, só a janela os muda). */
  drawings: Record<string, UiDrawing[]>;
  workspaces: UiWorkspace[];
  /** O workspace aberto (nulo antes da primeira assinatura). */
  active: string | null;
  notice: string;
  /** Seu nome (o do daemon), sugerido ao entrar num workspace de outra pessoa. */
  human: string;
  /** Workspaces seus sendo compartilhados (C6), por id. */
  shares: Record<string, ShareStatus>;
  /** Cursores de outras pessoas, por id. */
  presence: Record<string, PresenceView>;
  /** Posições mudadas por outra pessoa; `seq` cresce a cada lote (o canvas aplica uma vez). */
  moves: { seq: number; nodes: Record<string, UiRect> };
  /** Desenhos mudados por outra pessoa. */
  drawn: { seq: number; ws: string; drawings: UiDrawing[] } | null;
  /** H32: propostas de equipe do Mestre esperando você (o modal mostra a primeira). */
  proposals: TeamProposal[];
  /** H32: cresce quando uma página do cofre muda (o painel relê). */
  vaultRev: number;
}

export interface PtySink {
  /** Tela inteira; `cols` × `rows` do terminal de origem (num terminal remoto, a janela usa o mesmo tamanho). */
  snapshot(data: string, cols?: number, rows?: number): void;
  data(data: string): void;
}

type Queued = ['snapshot' | 'data', string, number | undefined, number | undefined];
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
    folders: [],
    automations: [],
    crafts: [],
    craftCatalog: [],
    drawings: {},
    workspaces: [],
    active: null,
    notice: '',
    human: '',
    shares: {},
    presence: {},
    moves: { seq: 0, nodes: {} },
    drawn: null,
    proposals: [],
    vaultRev: 0,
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
    // Remoções pela UI entram no desfazer (H17): o daemon guarda o item para voltar.
    const removed = REMOVALS[method];
    if (removed && typeof params[removed] === 'string') noteRemoval(params[removed]);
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
      for (const [kind, data, cols, rows] of queue) sink[kind](data, cols, rows);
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

  /** Nós com terminal, e o Claude de um convidado (sem tela aqui, mas no canvas). */
  #terminalNodes(): UiNode[] {
    return [...this.#nodes.values()].filter((n) => n.terminal || n.owner);
  }

  #deliver(node: string, kind: 'snapshot' | 'data', data: string, cols?: number, rows?: number): void {
    const sink = this.#sinks.get(node);
    if (sink) return sink[kind](data, cols, rows);
    // A tela inteira substitui o que veio antes; só bytes soltos se acumulam.
    const queue = kind === 'snapshot' ? [] : (this.#queued.get(node) ?? []);
    if (queue.length < MAX_QUEUED) queue.push([kind, data, cols, rows]);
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
      folders: state.folders ?? [],
      automations: state.automations ?? [],
      crafts: state.crafts ?? [],
      craftCatalog: state.craftCatalog ?? [],
      drawings: state.drawings,
      workspaces: state.workspaces,
      active: state.active,
      human: hello.human,
      shares: Object.fromEntries((state.shares ?? []).map((x) => [x.ws, x])),
      presence: Object.fromEntries((state.presence ?? []).map((x) => [x.id, x])),
      proposals: [],
    });
    // H32: propostas que esperavam enquanto a janela estava fechada ou reconectando.
    void this.request('team.pending', {})
      .then((r) => this.#set({ proposals: (r as { proposals: TeamProposal[] }).proposals }))
      .catch(() => {});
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
        this.#deliver(n.params.node, 'snapshot', n.params.data, n.params.cols, n.params.rows);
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
      case 'folder': {
        const f = n.params.folder;
        // Um navegador tem uma pasta: a nova substitui a antiga dele.
        this.#set({ folders: [...this.#state.folders.filter((x) => x.id !== f.id && !(f.portal && x.portal === f.portal)), f] });
        break;
      }
      case 'folder.removed':
        this.#set({ folders: this.#state.folders.filter((x) => x.id !== n.params.id) });
        break;
      case 'automation': {
        const a = n.params.automation;
        const has = this.#state.automations.some((x) => x.id === a.id);
        this.#set({ automations: has ? this.#state.automations.map((x) => (x.id === a.id ? a : x)) : [...this.#state.automations, a] });
        break;
      }
      case 'automation.removed':
        this.#set({ automations: this.#state.automations.filter((x) => x.id !== n.params.id) });
        break;
      case 'craft': {
        const c = n.params.craft;
        // H28: app abrindo (pelo botão, por um agente ou ao abrir o workspace): a janela dele
        // nasce escondida em vez de aparecer maximizada no Windows.
        if (c.starting && !this.#state.crafts.find((x) => x.id === c.id)?.starting) void window.regente?.craftArm?.().catch(() => {});
        const has = this.#state.crafts.some((x) => x.id === c.id);
        this.#set({ crafts: has ? this.#state.crafts.map((x) => (x.id === c.id ? c : x)) : [...this.#state.crafts, c] });
        break;
      }
      case 'craft.removed':
        this.#set({ crafts: this.#state.crafts.filter((x) => x.id !== n.params.id) });
        break;
      case 'craft.catalog': {
        const e = n.params.entry;
        const has = this.#state.craftCatalog.some((x) => x.app === e.app);
        this.#set({ craftCatalog: has ? this.#state.craftCatalog.map((x) => (x.app === e.app ? e : x)) : [...this.#state.craftCatalog, e] });
        break;
      }
      case 'portal.command':
        void this.#runPortal(n.params.req, n.params.portal, n.params.command);
        break;
      case 'workspaces':
        this.#set({ workspaces: n.params.workspaces, active: n.params.active });
        break;
      case 'layout': {
        // Guarda também no layout (um item que chega depois nasce no lugar certo).
        const layout = this.#state.layout ?? { nodes: {}, viewports: {} };
        this.#set({
          layout: { ...layout, nodes: { ...layout.nodes, ...n.params.nodes } },
          moves: { seq: this.#state.moves.seq + 1, nodes: n.params.nodes },
        });
        break;
      }
      case 'drawings':
        this.#set({ drawn: { seq: (this.#state.drawn?.seq ?? 0) + 1, ws: n.params.ws, drawings: n.params.drawings } });
        break;
      case 'share.status': {
        const { [n.params.status.ws]: _old, ...rest } = this.#state.shares;
        this.#set({ shares: n.params.status.active ? { ...rest, [n.params.status.ws]: n.params.status } : rest });
        break;
      }
      case 'presence': {
        const { [n.params.id]: _old, ...rest } = this.#state.presence;
        this.#set({ presence: n.params.x === null ? rest : { ...rest, [n.params.id]: n.params } });
        break;
      }
      case 'share.left':
        this.say(`saiu do workspace compartilhado: ${n.params.reason}`);
        break;
      case 'team.proposal': {
        const p = n.params.proposal;
        this.#set({ proposals: [...this.#state.proposals.filter((x) => x.req !== p.req), p] });
        break;
      }
      case 'team.gone':
        this.#set({ proposals: this.#state.proposals.filter((x) => x.req !== n.params.req) });
        break;
      case 'vault.changed':
        this.#set({ vaultRev: this.#state.vaultRev + 1 });
        break;
    }
  }
}

export const session = new Session();

/**
 * Abre um app de criação (H31): primeiro arma o vigia das janelas (a janela do app nasce já
 * escondida, sem aparecer no Windows), depois pede ao daemon. Sem o vigia (fora do Windows ou
 * se falhar), abre mesmo assim.
 */
export async function openCraft(id: string): Promise<unknown> {
  await Promise.race([window.regente?.craftArm?.().catch(() => false), new Promise((r) => setTimeout(r, 8000))]);
  return session.request('craft.open', { craft: id });
}

/**
 * O estado da sessão. Com nomes de campos (H28), o componente só redesenha quando um deles muda;
 * sem nomes, a cada mensagem do daemon (só para quem usa quase tudo, como o Shell).
 */
export function useSession(): SessionState;
export function useSession<K extends keyof SessionState>(...keys: K[]): Pick<SessionState, K>;
export function useSession<K extends keyof SessionState>(...keys: K[]): Pick<SessionState, K> | SessionState {
  const last = useRef<Pick<SessionState, K> | null>(null);
  const get = (): Pick<SessionState, K> | SessionState => {
    const s = session.getState();
    if (!keys.length) return s;
    const prev = last.current;
    if (prev && keys.every((k) => prev[k] === s[k])) return prev;
    const next = {} as Pick<SessionState, K>;
    for (const k of keys) next[k] = s[k];
    last.current = next;
    return next;
  };
  return useSyncExternalStore(session.subscribe, get);
}
