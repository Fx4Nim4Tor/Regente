import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { delimiter, dirname, join } from 'node:path';
import {
  CLAUDE_CODE_PROFILE,
  GENERIC_PROFILE,
  claudeArgs,
  claudeEnv,
  claudeSettings,
  findClaude,
  type AgentProfile,
} from '@regente/adapters';
import { writeClaudePlugin } from '@regente/skills';
import {
  DEFAULT_CAPABILITIES,
  REGENTE_VERSION,
  newId,
  type Capability,
  type DaemonInfo,
  type NodeRef,
  type RpcResponse,
  type UiParamsOf,
  type UiDrawing,
  type UiNote,
  type UiPreset,
} from '@regente/protocol';
import {
  CANVAS_SCHEMA_VERSION,
  daemonInfoFile,
  readCanvas,
  runDir,
  writeCanvas,
  type SavedNode,
  type SavedRect,
  type SavedViewport,
} from '@regente/storage';
import { dispatch, type ApiContext, type NodeInfo } from './api/dispatch.ts';
import { RpcServer, defaultSocketPath } from './api/server.ts';
import { TokenRegistry } from './api/tokens.ts';
import { UiServer } from './api/ui-server.ts';
import type { MessageBus } from './bus/bus.ts';
import { StaticDirectory } from './bus/directory.ts';
import { openBus } from './bus/persist.ts';
import { NoteStore } from './notes.ts';
import { PtyManager, type PtySpawner, type SpawnSpec } from './pty/manager.ts';
import type { PtySession } from './pty/session.ts';
import { NodeRuntime, type RuntimeTimings } from './state/runtime.ts';

/**
 * O processo `regented` montado: armazenamento, barramento, PTYs, runtimes,
 * tokens e o servidor RPC. A UI (tarefa 10) e os testes criam nós com `addNode`.
 */

export interface DaemonOptions {
  /** Raiz dos dados (normalmente `~/.regente`). */
  root: string;
  /** Caminho da CLI que os nós recebem em `REGENTE_CLI`. */
  cliPath: string;
  socketPath?: string;
  humanName?: string;
  spawner?: PtySpawner;
  /** Intervalo do relógio dos runtimes (padrão 100 ms). */
  tickMs?: number;
  timings?: Partial<RuntimeTimings>;
  /** Só nós conectados conversam (PLANO 6.1). O app liga; testes e a demonstração da CLI não. */
  requireConnections?: boolean;
  /** Abre a ponte WebSocket da UI em 127.0.0.1 (porta livre) e a anuncia no `daemon.json`. */
  ui?: boolean;
  /** Workspace dos nós criados pela UI (padrão: um novo a cada execução). */
  workspace?: string;
  /** Presets além de `claude-code` e `shell` (ex.: o fakeagent na demonstração). */
  extraPresets?: readonly ExtraPreset[];
  /** Caminho do Claude Code para o preset `claude-code` (padrão: `findClaude()`; `null` desliga o preset). */
  claudePath?: string | null;
  /**
   * Guarda nós, ligações e layout em `workspaces/<ws>/workspace.json` e os recria ao subir
   * (o app liga; testes e a demonstração da CLI não).
   */
  persistCanvas?: boolean;
}

/** Espera as mudanças pararem antes de gravar o canvas (arrastar um nó gera dezenas). */
const SAVE_DEBOUNCE_MS = 400;
/** Tamanho de uma nota nova no canvas. */
const NOTE_W = 280;
const NOTE_H = 240;

/** Um tipo de nó que a UI pode criar. */
export interface ExtraPreset {
  preset: UiPreset;
  create(input: { name: string; ws: string; cwd: string }): Pick<AddNodeInput, 'profile' | 'spawn' | 'role'>;
}

export class NodeNameTaken extends Error {
  constructor(name: string) {
    super(`já existe um nó ativo chamado ${name} neste workspace`);
    this.name = 'NodeNameTaken';
  }
}

export interface AddNodeInput {
  name: string;
  ws: string;
  preset: string;
  role?: string | null;
  capabilities?: readonly Capability[];
  profile: AgentProfile;
  /** O processo do nó; como função, recebe a identidade já criada (para caminhos por nó). */
  spawn: SpawnSpec | ((ref: NodeRef) => SpawnSpec);
  /** Sessão do Claude Code (para `--resume`). */
  sessionId?: string;
  /** Id de um nó salvo que está sendo recriado (as threads já o conhecem). */
  id?: string;
  model?: string;
}

export interface AddClaudeCodeInput {
  id?: string;
  name: string;
  ws: string;
  cwd: string;
  role?: string | null;
  capabilities?: readonly Capability[];
  model?: string;
  /** Padrão: `claude` no PATH ou em `~/.local/bin`. */
  claudePath?: string;
  /** Perfil de conta (`CLAUDE_CONFIG_DIR`, PLANO 5.3). */
  configDir?: string;
  /** Retoma esta sessão em vez de criar uma. */
  resumeSessionId?: string;
  extraArgs?: readonly string[];
}

export class Daemon {
  readonly root: string;
  readonly socketPath: string;
  readonly directory: StaticDirectory;
  /** Notas do canvas (L6). */
  readonly notes: NoteStore;
  readonly tokens = new TokenRegistry();
  readonly manager: PtyManager;
  #opts: DaemonOptions;
  #bus: MessageBus | null = null;
  #server: RpcServer | null = null;
  #nodes = new Map<string, NodeInfo>();
  #nodeListeners = new Set<(info: NodeInfo) => void>();
  #connectionListeners = new Set<(connections: Array<[string, string]>) => void>();
  #layout = new Map<string, SavedRect>();
  #viewport: SavedViewport | null = null;
  #saveTimer: NodeJS.Timeout | null = null;
  #restoring = false;
  #stopping = false;
  #drawings: UiDrawing[] = [];
  #ctx: ApiContext | null = null;
  #ui: UiServer | null = null;
  #claudePath: string | null | undefined;
  readonly workspace: string;
  #timer: NodeJS.Timeout | null = null;
  #ticking = new Set<string>();
  #lastBusTick = 0;

  constructor(opts: DaemonOptions) {
    this.#opts = opts;
    this.root = opts.root;
    this.socketPath = opts.socketPath ?? defaultSocketPath(runDir(opts.root));
    this.directory = new StaticDirectory({ requireConnections: opts.requireConnections ?? false });
    this.manager = new PtyManager(opts.spawner ? { spawner: opts.spawner } : {});
    this.workspace = opts.workspace ?? newId('workspace');
    this.#claudePath = opts.claudePath;
    this.notes = new NoteStore(opts.persistCanvas ? { root: opts.root, ws: this.workspace } : null);
    this.notes.onChange((e) => {
      // Nota apagada leva junto as ligações dela.
      if (e.type === 'removed') {
        const gone = this.directory.connections().filter(([a, b]) => a === e.id || b === e.id);
        for (const [a, b] of gone) this.directory.disconnect(a, b);
        if (gone.length) this.#emitConnections();
        this.#layout.delete(e.id);
      }
      this.#scheduleSave();
    });
  }

  get humanName(): string {
    return this.#opts.humanName ?? 'Você';
  }

  /** Endereço da ponte da UI, se ligada e no ar. */
  get uiUrl(): string | null {
    return this.#ui?.url ?? null;
  }

  session(nodeId: string): PtySession | undefined {
    return this.manager.get(nodeId);
  }

  /** Avisa a cada nó criado (a UI assina). */
  onNodeAdded(listener: (info: NodeInfo) => void): () => void {
    this.#nodeListeners.add(listener);
    return () => this.#nodeListeners.delete(listener);
  }

  // ───────────────────────────── conexões (PLANO 6.1; docs/PLANO-LAYOUT-CANVAS.md, L3)

  /**
   * Liga dois nós, ou um agente e uma nota. Com `requireConnections`, só nós ligados conversam
   * (o humano fala com todos); e um agente só lê e escreve as notas ligadas a ele.
   */
  connect(a: string, b: string): Array<[string, string]> {
    if (a === b) throw new Error('um nó não se conecta a si mesmo');
    for (const id of [a, b]) if (!this.#nodes.has(id) && !this.notes.has(id)) throw new Error(`nó inexistente: ${id}`);
    if (!this.directory.connected(a, b)) {
      this.directory.connect(a, b);
      this.#emitConnections();
      this.#scheduleSave();
    }
    return this.directory.connections();
  }

  /** Desliga dois nós. Mensagens já enviadas seguem; as novas entre eles são recusadas. */
  disconnect(a: string, b: string): Array<[string, string]> {
    if (this.directory.disconnect(a, b)) {
      this.#emitConnections();
      this.#scheduleSave();
    }
    return this.directory.connections();
  }

  connections(): Array<[string, string]> {
    return this.directory.connections();
  }

  onConnectionsChanged(listener: (connections: Array<[string, string]>) => void): () => void {
    this.#connectionListeners.add(listener);
    return () => this.#connectionListeners.delete(listener);
  }

  #emitConnections(): void {
    const list = this.directory.connections();
    for (const l of this.#connectionListeners) l(list);
  }

  get bus(): MessageBus {
    if (!this.#bus) throw new Error('daemon não iniciado');
    return this.#bus;
  }

  node(id: string): NodeInfo | undefined {
    return this.#nodes.get(id);
  }

  nodes(): NodeInfo[] {
    return [...this.#nodes.values()];
  }

  /** Abre o armazenamento, escuta o pipe e grava `run/daemon.json`. Devolve avisos da leitura. */
  async start(): Promise<string[]> {
    const opened = openBus(this.root, { directory: this.directory });
    this.#bus = opened.bus;
    const ctx: ApiContext = {
      bus: opened.bus,
      directory: this.directory,
      tokens: this.tokens,
      node: (id) => this.#nodes.get(id),
      humanName: this.humanName,
      notes: this.notes,
    };
    this.#ctx = ctx;
    this.#server = new RpcServer(this.socketPath, (raw) => dispatch(ctx, raw));
    mkdirSync(runDir(this.root), { recursive: true });
    await this.#server.listen();
    if (this.#opts.ui) {
      this.#ui = new UiServer(this);
      await this.#ui.listen();
    }

    const info: DaemonInfo = {
      v: 1,
      pid: process.pid,
      sock: this.socketPath,
      token: this.tokens.humanToken,
      version: REGENTE_VERSION,
      started_at: new Date().toISOString(),
      ...(this.#ui && { ui: { url: this.#ui.url, token: this.#ui.token } }),
    };
    writeFileSync(daemonInfoFile(this.root), JSON.stringify(info, null, 2) + '\n', { mode: 0o600 });

    this.#timer = setInterval(() => this.#tick(), this.#opts.tickMs ?? 100);
    const warnings = [...opened.warnings];
    if (this.#opts.persistCanvas) warnings.push(...this.#restoreCanvas());
    return warnings;
  }

  // ───────────────────────────── canvas salvo (docs/PLANO-LAYOUT-CANVAS.md, L4)

  /** Posição e tamanho dos nós e o enquadramento, como a UI os deixou. */
  layout(): { nodes: Record<string, SavedRect>; viewport: SavedViewport | null } {
    return { nodes: Object.fromEntries(this.#layout), viewport: this.#viewport };
  }

  /** Nota nova na posição dada (pedido da UI). */
  addNote(input: { title?: string | undefined; x: number; y: number }): UiNote {
    const note = this.notes.add({ ...(input.title && { title: input.title }), by: this.humanName });
    this.#layout.set(note.id, { x: input.x, y: input.y, w: NOTE_W, h: NOTE_H });
    this.#scheduleSave();
    return note;
  }

  drawings(): UiDrawing[] {
    return this.#drawings;
  }

  /** A UI manda a lista inteira de desenhos quando ela para de mudar. */
  setDrawings(list: UiDrawing[]): void {
    this.#drawings = list;
    this.#scheduleSave();
  }

  /** A UI manda o layout quando ele para de mudar. Ids desconhecidos são ignorados. */
  setLayout(nodes: ReadonlyArray<{ node: string } & SavedRect>, viewport: SavedViewport | null): void {
    for (const n of nodes) if (this.#nodes.has(n.node) || this.notes.has(n.node)) this.#layout.set(n.node, { x: n.x, y: n.y, w: n.w, h: n.h });
    if (viewport) this.#viewport = viewport;
    this.#scheduleSave();
  }

  #restoreCanvas(): string[] {
    const { canvas, warning } = readCanvas(this.root, this.workspace);
    const warnings = warning ? [warning] : [];
    if (!canvas) return warnings;
    this.#restoring = true;
    try {
      for (const n of canvas.nodes) {
        try {
          this.addFromPreset(
            { preset: n.preset, name: n.name, ...(n.cwd && { cwd: n.cwd }), ...(n.model && { model: n.model }) },
            { id: n.id, ...(n.sessionId && { sessionId: n.sessionId }) },
          );
          if (n.layout) this.#layout.set(n.id, n.layout);
        } catch (e) {
          warnings.push(`não recriei ${n.name}: ${e instanceof Error ? e.message : String(e)}`);
        }
      }
      for (const n of canvas.notes) {
        this.notes.restore(n.id, n.title);
        if (n.layout) this.#layout.set(n.id, n.layout);
      }
      const known = (id: string) => this.#nodes.has(id) || this.notes.has(id);
      for (const [a, b] of canvas.connections) if (known(a) && known(b)) this.directory.connect(a, b);
      this.#viewport = canvas.viewport;
      this.#drawings = canvas.drawings;
    } finally {
      this.#restoring = false;
    }
    return warnings;
  }

  #scheduleSave(): void {
    if (!this.#opts.persistCanvas || this.#restoring || this.#stopping) return;
    if (this.#saveTimer) clearTimeout(this.#saveTimer);
    this.#saveTimer = setTimeout(() => {
      this.#saveTimer = null;
      this.#saveNow();
    }, SAVE_DEBOUNCE_MS);
  }

  #saveNow(): void {
    if (!this.#opts.persistCanvas) return;
    const nodes: SavedNode[] = [];
    for (const info of this.#nodes.values()) {
      if (!info.runtime || info.dismissed) continue;
      const layout = this.#layout.get(info.ref.node);
      nodes.push({
        id: info.ref.node,
        name: info.ref.name,
        preset: info.preset,
        cwd: info.cwd ?? null,
        ...(info.model && { model: info.model }),
        ...(info.sessionId && { sessionId: info.sessionId }),
        ...(layout && { layout }),
      });
    }
    const notes = this.notes.all().map((n) => {
      const layout = this.#layout.get(n.id);
      return { id: n.id, title: n.title, ...(layout && { layout }) };
    });
    const saved = new Set([...nodes.map((n) => n.id), ...notes.map((n) => n.id)]);
    try {
      writeCanvas(this.root, this.workspace, {
        schemaVersion: CANVAS_SCHEMA_VERSION,
        id: this.workspace,
        nodes,
        connections: this.directory.connections().filter(([a, b]) => saved.has(a) && saved.has(b)),
        viewport: this.#viewport,
        notes,
        drawings: this.#drawings,
      });
    } catch (e) {
      console.error('regented: não consegui gravar o canvas:', e);
    }
  }

  /** Cria um nó com terminal: identidade, token, PTY e runtime. */
  addNode(input: AddNodeInput): NodeInfo {
    const bus = this.bus;
    this.#checkName(input.name, input.ws);
    if (input.id && this.#nodes.has(input.id)) throw new Error(`nó já existe: ${input.id}`);
    const ref: NodeRef = { kind: 'node', node: input.id ?? newId('node'), name: input.name, ws: input.ws };
    this.directory.add(ref);
    const token = this.tokens.issue(ref.node);
    const spec = typeof input.spawn === 'function' ? input.spawn(ref) : input.spawn;
    const session = this.manager.spawn(ref.node, { ...spec, env: { ...spec.env, ...this.#cliOnPath(spec.env) } }, {
      nodeId: ref.node,
      token,
      sock: this.socketPath,
      cli: this.#opts.cliPath,
    });
    const runtime = new NodeRuntime({
      node: ref.node,
      session,
      bus,
      profile: input.profile,
      ...(this.#opts.timings && { timings: this.#opts.timings }),
      secrets: () => this.tokens.nodeTokens(),
    });
    const info: NodeInfo = {
      ref,
      preset: input.preset,
      role: input.role ?? null,
      capabilities: input.capabilities ?? DEFAULT_CAPABILITIES,
      runtime,
      ...(input.sessionId && { sessionId: input.sessionId }),
      ...(input.model && { model: input.model }),
      ...(spec.cwd && { cwd: spec.cwd }),
    };
    this.#nodes.set(ref.node, info);
    this.#scheduleSave();
    void session.whenExited().then(() => {
      this.directory.setAlive(ref.node, false);
      this.tokens.revoke(ref.node);
    });
    for (const l of this.#nodeListeners) l(info);
    return info;
  }

  /** Tipos de nó que a UI pode criar agora. */
  presets(): UiPreset[] {
    const list: UiPreset[] = [];
    if (this.#claude()) list.push({ id: 'claude-code', label: 'Claude Code', needsCwd: true });
    list.push({ id: 'shell', label: 'Terminal', needsCwd: false });
    for (const p of this.#opts.extraPresets ?? []) list.push(p.preset);
    return list;
  }

  /**
   * Cria um nó a partir de um preset (pedido da UI), no workspace do daemon. `restore`
   * recria um nó salvo: mesmo id e, no Claude Code, a mesma conversa se ela ainda existir.
   */
  addFromPreset(input: UiParamsOf<'node.add'>, restore: { id: string; sessionId?: string } | null = null): NodeInfo {
    const ws = this.workspace;
    const cwd = input.cwd?.trim() || homedir();
    const id = restore ? { id: restore.id } : {};
    if (input.preset === 'claude-code') {
      const claudePath = this.#claude();
      if (!claudePath) throw new Error('Claude Code não encontrado neste computador');
      const resume = restore?.sessionId && claudeSessionExists(restore.sessionId) ? { resumeSessionId: restore.sessionId } : {};
      return this.addClaudeCodeNode({ ...id, ...resume, name: input.name, ws, cwd, claudePath, ...(input.model && { model: input.model }) });
    }
    if (input.preset === 'shell') {
      const shell =
        process.platform === 'win32'
          ? { file: 'powershell.exe', args: ['-NoLogo'] }
          : { file: process.env['SHELL'] || '/bin/sh', args: [] as string[] };
      return this.addNode({ ...id, name: input.name, ws, preset: 'shell', profile: GENERIC_PROFILE, spawn: { ...shell, cwd } });
    }
    const extra = this.#opts.extraPresets?.find((p) => p.preset.id === input.preset);
    if (!extra) throw new Error(`preset desconhecido: ${input.preset}`);
    return this.addNode({ ...id, name: input.name, ws, preset: input.preset, ...extra.create({ name: input.name, ws, cwd }) });
  }

  /** Encerra o terminal de um nó (ele fica na lista como `exited`). */
  async stopNode(nodeId: string): Promise<void> {
    const s = this.manager.get(nodeId);
    if (!s) throw new Error(`nó sem terminal: ${nodeId}`);
    // Parado por você: não volta ao reabrir (um agente que caiu sozinho volta).
    const info = this.#nodes.get(nodeId);
    if (info) info.dismissed = true;
    this.#scheduleSave();
    await s.kill();
  }

  /** Atende um pedido do barramento como o humano local (a UI usa isto). */
  callAsHuman(id: string | number, method: string, params: unknown): Promise<RpcResponse> {
    if (!this.#ctx) throw new Error('daemon não iniciado');
    return dispatch(this.#ctx, { jsonrpc: '2.0', id, method, params, auth: { token: this.tokens.humanToken } });
  }

  /** Dois nós vivos com o mesmo nome no workspace deixariam `regente ask <nome>` ambíguo. */
  #checkName(name: string, ws: string): void {
    const lower = name.toLowerCase();
    for (const n of this.#nodes.values()) {
      if (n.ref.ws === ws && n.ref.name.toLowerCase() === lower && this.directory.get(n.ref.node)?.alive !== false) {
        throw new NodeNameTaken(name);
      }
    }
  }

  #claude(): string | null {
    if (this.#claudePath === undefined) this.#claudePath = findClaude();
    return this.#claudePath;
  }

  /**
   * Nó Claude Code (ADR-001, item 3): hooks por `--settings` gerado em
   * `run/<nó>/settings.json`, skill pelo plugin em `runtime/claude-plugin`,
   * env sem as marcas da sessão de quem lançou o daemon.
   */
  addClaudeCodeNode(input: AddClaudeCodeInput): NodeInfo {
    const claude = input.claudePath ?? findClaude();
    if (!claude) throw new Error('Claude Code não encontrado (instale ou passe claudePath)');
    const pluginDir = writeClaudePlugin(join(this.root, 'runtime', 'claude-plugin'));
    const sessionId = input.resumeSessionId ?? randomUUID();
    const settings = claudeSettings({ cliPath: this.#opts.cliPath });
    return this.addNode({
      ...(input.id && { id: input.id }),
      ...(input.model && { model: input.model }),
      name: input.name,
      ws: input.ws,
      preset: 'claude-code',
      role: input.role ?? null,
      ...(input.capabilities && { capabilities: input.capabilities }),
      profile: CLAUDE_CODE_PROFILE,
      sessionId,
      spawn: (ref) => {
        const dir = join(runDir(this.root), ref.node);
        mkdirSync(dir, { recursive: true });
        const settingsFile = join(dir, 'settings.json');
        writeFileSync(settingsFile, JSON.stringify(settings, null, 2) + '\n');
        return {
          file: claude,
          args: claudeArgs({
            sessionId,
            settingsFile,
            pluginDir,
            ...(input.resumeSessionId && { resume: true }),
            ...(input.model && { model: input.model }),
            ...(input.extraArgs && { extraArgs: input.extraArgs }),
          }),
          cwd: input.cwd,
          env: claudeEnv(process.env, input.configDir),
        };
      },
    });
  }

  /**
   * Nó externo, sem terminal (base do `regente attach`, UC4): recebe por pull
   * (`inbox`). Devolve o token, que quem registrou entrega à sessão externa.
   */
  addExternalNode(input: Omit<AddNodeInput, 'profile' | 'spawn'>): { info: NodeInfo; token: string } {
    this.#checkName(input.name, input.ws);
    const ref: NodeRef = { kind: 'node', node: newId('node'), name: input.name, ws: input.ws };
    this.directory.add(ref);
    const token = this.tokens.issue(ref.node);
    const info: NodeInfo = {
      ref,
      preset: input.preset,
      role: input.role ?? null,
      capabilities: input.capabilities ?? DEFAULT_CAPABILITIES,
    };
    this.#nodes.set(ref.node, info);
    for (const l of this.#nodeListeners) l(info);
    return { info, token };
  }

  async stop(): Promise<void> {
    if (this.#timer) clearInterval(this.#timer);
    this.#timer = null;
    // Grava o que estava pendente antes de matar os agentes; a saída deles não muda o canvas.
    if (this.#saveTimer) {
      clearTimeout(this.#saveTimer);
      this.#saveTimer = null;
      this.#saveNow();
    }
    this.#stopping = true;
    await this.#ui?.close();
    await this.#server?.close();
    await this.manager.shutdown();
    // Só apaga o daemon.json se ainda for o deste processo.
    try {
      const file = daemonInfoFile(this.root);
      const current = JSON.parse(readFileSync(file, 'utf8')) as { pid?: number };
      if (current.pid === process.pid) rmSync(file);
    } catch {
      // já não existe
    }
  }

  /** Põe a pasta da CLI no PATH do nó, para `regente` funcionar sem caminho (a skill usa assim). */
  #cliOnPath(extra: Record<string, string | undefined> = {}): Record<string, string> {
    const cli = this.#opts.cliPath;
    if (/\.[cm]?[jt]s$/i.test(cli)) return {};
    const keyOf = (env: Record<string, string | undefined>) => Object.keys(env).find((k) => k.toUpperCase() === 'PATH');
    const extraKey = keyOf(extra);
    const baseKey = keyOf(process.env);
    const current = (extraKey ? extra[extraKey] : baseKey ? process.env[baseKey] : '') ?? '';
    return { [extraKey ?? baseKey ?? 'PATH']: [dirname(cli), current].filter(Boolean).join(delimiter) };
  }

  #tick(): void {
    for (const info of this.#nodes.values()) {
      const rt = info.runtime;
      if (!rt || this.#ticking.has(rt.node)) continue;
      this.#ticking.add(rt.node);
      void rt
        .tick()
        .catch((e: unknown) => console.error(`regented: tick de ${info.ref.name} falhou:`, e))
        .finally(() => this.#ticking.delete(rt.node));
    }
    const now = Date.now();
    if (this.#bus && now - this.#lastBusTick >= 1000) {
      this.#lastBusTick = now;
      this.#bus.tick();
    }
  }
}

/**
 * A conversa do Claude Code ainda existe? (`--resume` de uma sessão que não existe sai na hora.)
 * Ela fica em `<config>/projects/<pasta>/<sessão>.jsonl`, onde `<config>` é `CLAUDE_CONFIG_DIR` ou `~/.claude`.
 */
export function claudeSessionExists(sessionId: string, configDir = process.env['CLAUDE_CONFIG_DIR'] || join(homedir(), '.claude')): boolean {
  if (!/^[A-Za-z0-9-]{1,128}$/.test(sessionId)) return false;
  const projects = join(configDir, 'projects');
  try {
    return readdirSync(projects, { withFileTypes: true }).some((d) => d.isDirectory() && existsSync(join(projects, d.name, `${sessionId}.jsonl`)));
  } catch {
    return false;
  }
}
