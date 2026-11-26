import { randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { delimiter, dirname, join } from 'node:path';
import {
  CLAUDE_CODE_PROFILE,
  claudeArgs,
  claudeEnv,
  claudeSettings,
  findClaude,
  type AgentProfile,
} from '@regente/adapters';
import { writeClaudePlugin } from '@regente/skills';
import { DEFAULT_CAPABILITIES, REGENTE_VERSION, newId, type Capability, type DaemonInfo, type NodeRef } from '@regente/protocol';
import { daemonInfoFile, runDir } from '@regente/storage';
import { dispatch, type ApiContext, type NodeInfo } from './api/dispatch.ts';
import { RpcServer, defaultSocketPath } from './api/server.ts';
import { TokenRegistry } from './api/tokens.ts';
import type { MessageBus } from './bus/bus.ts';
import { StaticDirectory } from './bus/directory.ts';
import { openBus } from './bus/persist.ts';
import { PtyManager, type PtySpawner, type SpawnSpec } from './pty/manager.ts';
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
  /** Só nós conectados conversam (PLANO 6.1). Desligado até a UI de conexões existir. */
  requireConnections?: boolean;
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
}

export interface AddClaudeCodeInput {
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
  readonly tokens = new TokenRegistry();
  readonly manager: PtyManager;
  #opts: DaemonOptions;
  #bus: MessageBus | null = null;
  #server: RpcServer | null = null;
  #nodes = new Map<string, NodeInfo>();
  #timer: NodeJS.Timeout | null = null;
  #ticking = new Set<string>();
  #lastBusTick = 0;

  constructor(opts: DaemonOptions) {
    this.#opts = opts;
    this.root = opts.root;
    this.socketPath = opts.socketPath ?? defaultSocketPath(runDir(opts.root));
    this.directory = new StaticDirectory({ requireConnections: opts.requireConnections ?? false });
    this.manager = new PtyManager(opts.spawner ? { spawner: opts.spawner } : {});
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
      humanName: this.#opts.humanName ?? 'Você',
    };
    this.#server = new RpcServer(this.socketPath, (raw) => dispatch(ctx, raw));
    mkdirSync(runDir(this.root), { recursive: true });
    await this.#server.listen();

    const info: DaemonInfo = {
      v: 1,
      pid: process.pid,
      sock: this.socketPath,
      token: this.tokens.humanToken,
      version: REGENTE_VERSION,
      started_at: new Date().toISOString(),
    };
    writeFileSync(daemonInfoFile(this.root), JSON.stringify(info, null, 2) + '\n', { mode: 0o600 });

    this.#timer = setInterval(() => this.#tick(), this.#opts.tickMs ?? 100);
    return opened.warnings;
  }

  /** Cria um nó com terminal: identidade, token, PTY e runtime. */
  addNode(input: AddNodeInput): NodeInfo {
    const bus = this.bus;
    const ref: NodeRef = { kind: 'node', node: newId('node'), name: input.name, ws: input.ws };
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
    };
    this.#nodes.set(ref.node, info);
    void session.whenExited().then(() => {
      this.directory.setAlive(ref.node, false);
      this.tokens.revoke(ref.node);
    });
    return info;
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
    return { info, token };
  }

  async stop(): Promise<void> {
    if (this.#timer) clearInterval(this.#timer);
    this.#timer = null;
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
