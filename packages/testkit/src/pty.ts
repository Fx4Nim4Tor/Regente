import { fileURLToPath } from 'node:url';
import { spawn as ptySpawn, type IPty } from 'node-pty';
import type { Scenario, ScenarioName } from './fakeagent/scenarios.ts';

/** Caminho do executável do fakeagent (rodar com `process.execPath`). */
export const FAKEAGENT_MAIN = fileURLToPath(new URL('./fakeagent/main.ts', import.meta.url));
/** Caminho da CLI de mentira (ver `stub-cli.ts`). */
export const STUB_CLI = fileURLToPath(new URL('./stub-cli.ts', import.meta.url));

// CSI, OSC (BEL ou ST) e escapes de dois caracteres.
// eslint-disable-next-line no-control-regex
const ANSI_RE = /\x1b\[[0-?]*[ -/]*[@-~]|\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)|\x1b[@-Z\\-_78=>]/g;

export function stripAnsi(s: string): string {
  return s.replace(ANSI_RE, '');
}

export interface PtyExit {
  exitCode: number;
  signal?: number | undefined;
}

export interface SpawnPtyOptions {
  env?: Record<string, string | undefined>;
  cwd?: string;
  cols?: number;
  rows?: number;
}

/** Um processo num PTY real (ConPTY no Windows), com espera por saída. */
export class PtyHarness {
  readonly pty: IPty;
  #out = '';
  #listeners = new Set<() => void>();
  #exit: Promise<PtyExit>;
  #exited = false;

  constructor(pty: IPty) {
    this.pty = pty;
    pty.onData((d) => {
      this.#out += d;
      for (const l of this.#listeners) l();
    });
    this.#exit = new Promise((resolve) =>
      pty.onExit((e) => {
        this.#exited = true;
        resolve(e);
      }),
    );
  }

  /** Saída bruta acumulada, com ANSI. */
  get raw(): string {
    return this.#out;
  }

  /** Saída acumulada sem sequências ANSI. */
  get text(): string {
    return stripAnsi(this.#out);
  }

  /** Posição atual da saída, para esperar só pelo que vier depois. */
  mark(): number {
    return this.#out.length;
  }

  write(data: string): void {
    this.pty.write(data);
  }

  /** Cola como um terminal faria (bracketed paste), sem Enter. */
  paste(text: string): void {
    this.pty.write(`\x1b[200~${text}\x1b[201~`);
  }

  /** Espera `pattern` aparecer na saída sem ANSI, a partir de `since` (posição bruta). */
  waitFor(pattern: RegExp | string, opts: { timeoutMs?: number; since?: number } = {}): Promise<string> {
    const { timeoutMs = 10_000, since = 0 } = opts;
    const test = () => {
      const t = stripAnsi(this.#out.slice(since));
      return typeof pattern === 'string' ? t.includes(pattern) : pattern.test(t);
    };
    if (test()) return Promise.resolve(stripAnsi(this.#out.slice(since)));
    return new Promise((resolve, reject) => {
      const listener = () => {
        if (!test()) return;
        cleanup();
        resolve(stripAnsi(this.#out.slice(since)));
      };
      const timer = setTimeout(() => {
        cleanup();
        reject(new Error(`timeout esperando ${String(pattern)}; saída:\n${this.text.slice(-2000)}`));
      }, timeoutMs);
      const cleanup = () => {
        clearTimeout(timer);
        this.#listeners.delete(listener);
      };
      this.#listeners.add(listener);
    });
  }

  waitExit(timeoutMs = 10_000): Promise<PtyExit> {
    return Promise.race([
      this.#exit,
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('timeout esperando o processo sair')), timeoutMs).unref(),
      ),
    ]);
  }

  get exited(): boolean {
    return this.#exited;
  }

  /** Mata o processo se ainda estiver vivo (no Windows, matar um PTY já morto gera ruído no stderr). */
  kill(): void {
    if (this.#exited) return;
    try {
      this.pty.kill();
    } catch {
      // já saiu
    }
  }
}

export function spawnPty(file: string, args: string[], opts: SpawnPtyOptions = {}): PtyHarness {
  const env: Record<string, string> = {};
  for (const [k, v] of Object.entries({ ...process.env, ...opts.env })) if (v !== undefined) env[k] = v;
  const pty = ptySpawn(file, args, {
    name: 'xterm-256color',
    cols: opts.cols ?? 120,
    rows: opts.rows ?? 30,
    cwd: opts.cwd ?? process.cwd(),
    env,
  });
  return new PtyHarness(pty);
}

export interface SpawnFakeAgentOptions extends SpawnPtyOptions {
  scenario?: ScenarioName;
  config?: Partial<Scenario>;
}

/** Sobe o fakeagent num PTY. Por padrão usa a CLI de mentira como `REGENTE_CLI`. */
export function spawnFakeAgent(opts: SpawnFakeAgentOptions = {}): PtyHarness {
  return spawnPty(process.execPath, [FAKEAGENT_MAIN, '--scenario', opts.scenario ?? 'echo'], {
    ...opts,
    env: {
      REGENTE_CLI: STUB_CLI,
      FAKEAGENT_CONFIG: opts.config ? JSON.stringify(opts.config) : undefined,
      ...opts.env,
    },
  });
}
