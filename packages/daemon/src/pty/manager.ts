import { spawnNodePty } from './node-pty.ts';
import { buildNodeEnv, type Env, type NodeIdentity } from './env.ts';
import { PtySession, type PtyProcess } from './session.ts';

export interface SpawnSpec {
  file: string;
  args?: string[];
  cwd: string;
  /** Variáveis extras do adaptador (não podem começar com `REGENTE_`). */
  env?: Env;
  cols?: number;
  rows?: number;
}

export interface SpawnerOptions {
  cols: number;
  rows: number;
  cwd: string;
  env: Record<string, string>;
}

export type PtySpawner = (file: string, args: string[], opts: SpawnerOptions) => PtyProcess;

/** node-pty de verdade (ConPTY do sistema no Windows); ver `node-pty.ts`. */
export const nodePtySpawner: PtySpawner = spawnNodePty;

export interface PtyManagerOptions {
  spawner?: PtySpawner;
  /** Ambiente herdado pelos nós (padrão: o do daemon, sem `REGENTE_*`). */
  baseEnv?: Env;
  defaultCols?: number;
  defaultRows?: number;
  now?: () => number;
}

/** Dono de todos os PTYs do daemon, um por nó. */
export class PtyManager {
  #spawner: PtySpawner;
  #baseEnv: Env;
  #cols: number;
  #rows: number;
  #now: () => number;
  #sessions = new Map<string, PtySession>();
  #tokens = new Map<string, string>();

  constructor(opts: PtyManagerOptions = {}) {
    this.#spawner = opts.spawner ?? nodePtySpawner;
    this.#baseEnv = opts.baseEnv ?? process.env;
    this.#cols = opts.defaultCols ?? 120;
    this.#rows = opts.defaultRows ?? 30;
    this.#now = opts.now ?? Date.now;
  }

  /**
   * Abre o PTY de um nó. Um id só pode ser reutilizado depois que a sessão
   * anterior saiu e foi removida.
   */
  spawn(id: string, spec: SpawnSpec, identity?: NodeIdentity): PtySession {
    const existing = this.#sessions.get(id);
    if (existing && !existing.exited) throw new Error(`o nó ${id} já tem um terminal ativo`);
    // Sessão já encerrada: remover é síncrono na prática (não há kill a esperar).
    if (existing) void this.remove(id);

    const cols = spec.cols ?? this.#cols;
    const rows = spec.rows ?? this.#rows;
    const env = buildNodeEnv(this.#baseEnv, spec.env, identity);
    const proc = this.#spawner(spec.file, spec.args ?? [], { cols, rows, cwd: spec.cwd, env });
    const session = new PtySession(id, proc, { cols, rows }, this.#now);
    this.#sessions.set(id, session);
    if (identity) this.#tokens.set(id, identity.token);
    return session;
  }

  get(id: string): PtySession | undefined {
    return this.#sessions.get(id);
  }

  list(): PtySession[] {
    return [...this.#sessions.values()];
  }

  /** Tokens de todos os nós, para `check` removê-los de qualquer tela. */
  knownSecrets(): string[] {
    return [...this.#tokens.values()];
  }

  /** Mata (se preciso), solta o espelho e esquece o nó. */
  async remove(id: string): Promise<void> {
    const s = this.#sessions.get(id);
    if (!s) return;
    this.#sessions.delete(id);
    this.#tokens.delete(id);
    if (!s.exited) await s.kill().catch(() => {});
    s.dispose();
  }

  /** Encerra todos os nós (desligamento do daemon). */
  async shutdown(): Promise<void> {
    await Promise.all([...this.#sessions.keys()].map((id) => this.remove(id)));
  }
}
