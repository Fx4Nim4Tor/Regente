/**
 * Abre e fecha os apps de criação (H25). Cada item do canvas é um processo do app, aberto na
 * janela dele com o canal de controle numa porta livre de 127.0.0.1 e um token só desta abertura
 * (gravado em `<raiz>/run/craft/<id>.token`, que só o Regente lê). Fecham junto com o daemon.
 */
import { spawn, type ChildProcess } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { connect, createServer } from 'node:net';
import { join } from 'node:path';
import { CRAFT, type CraftApp } from './catalog.ts';

export interface CraftSession {
  app: CraftApp;
  pid: number;
  port: number;
  token: string;
  tokenFile: string;
  /** A CLI do app (para o MCP). */
  cli: string;
  startedAt: number;
}

export interface RunnerDeps {
  spawn: (exe: string, args: string[], o: { cwd: string; env: Record<string, string | undefined> }) => ChildProcess;
  freePort: () => Promise<number>;
  /** Espera a porta aceitar conexão; `false` se o tempo acabou. */
  waitPort: (port: number, ms: number, alive: () => boolean) => Promise<boolean>;
}

export const freePort = (): Promise<number> =>
  new Promise((res, rej) => {
    const s = createServer();
    s.once('error', rej);
    s.listen(0, '127.0.0.1', () => {
      const p = (s.address() as { port: number }).port;
      s.close(() => res(p));
    });
  });

export async function waitPort(port: number, ms: number, alive: () => boolean): Promise<boolean> {
  const t0 = Date.now();
  while (Date.now() - t0 < ms && alive()) {
    const ok = await new Promise<boolean>((r) => {
      const c = connect(port, '127.0.0.1', () => {
        c.destroy();
        r(true);
      });
      c.on('error', () => r(false));
    });
    if (ok) return true;
    await new Promise((r) => setTimeout(r, 300));
  }
  return false;
}

const realDeps: RunnerDeps = {
  spawn: (exe, args, o) => spawn(exe, args, { cwd: o.cwd, env: o.env, stdio: 'ignore', windowsHide: false }),
  freePort,
  waitPort,
};

export type RunnerEvent = { id: string; state: 'starting' | 'running' | 'stopped'; error: string | null };

export class CraftRunner {
  readonly #runDir: string;
  readonly #deps: RunnerDeps;
  readonly #sessions = new Map<string, CraftSession>();
  readonly #children = new Map<string, ChildProcess>();
  readonly #starting = new Map<string, Promise<CraftSession>>();
  readonly #listeners = new Set<(e: RunnerEvent) => void>();

  constructor(runDir: string, deps: Partial<RunnerDeps> = {}) {
    this.#runDir = join(runDir, 'craft');
    this.#deps = { ...realDeps, ...deps };
  }

  onChange(fn: (e: RunnerEvent) => void): () => void {
    this.#listeners.add(fn);
    return () => this.#listeners.delete(fn);
  }

  #emit(e: RunnerEvent): void {
    for (const l of this.#listeners) l(e);
  }

  session(id: string): CraftSession | null {
    return this.#sessions.get(id) ?? null;
  }

  starting(id: string): boolean {
    return this.#starting.has(id);
  }

  /**
   * Abre (ou devolve o já aberto). `dir`: a pasta do app instalado; `root`: a pasta liberada para
   * o app ler e gravar (a do workspace); `files`: o projeto a abrir.
   */
  open(id: string, app: CraftApp, o: { dir: string; root: string; files: string[]; timeoutMs?: number }): Promise<CraftSession> {
    const cur = this.#sessions.get(id);
    if (cur) return Promise.resolve(cur);
    const pending = this.#starting.get(id);
    if (pending) return pending;
    const p = this.#start(id, app, o).finally(() => this.#starting.delete(id));
    this.#starting.set(id, p);
    this.#emit({ id, state: 'starting', error: null });
    return p;
  }

  async #start(id: string, app: CraftApp, o: { dir: string; root: string; files: string[]; timeoutMs?: number }): Promise<CraftSession> {
    const def = CRAFT[app];
    const port = await this.#deps.freePort();
    const token = randomBytes(32).toString('hex');
    mkdirSync(this.#runDir, { recursive: true });
    const tokenFile = join(this.#runDir, `${id}.token`);
    writeFileSync(tokenFile, token, { mode: 0o600 });
    const env = { ...process.env, ...def.env(token) };
    delete env['ELECTRON_RUN_AS_NODE'];
    let exited = false;
    let child: ChildProcess;
    try {
      child = this.#deps.spawn(join(o.dir, def.exe), def.launchArgs({ port, tokenFile, root: o.root, files: o.files }), { cwd: o.root, env });
    } catch (e) {
      const error = `não consegui abrir o ${def.title}: ${(e as Error).message}`;
      this.#emit({ id, state: 'stopped', error });
      throw new Error(error, { cause: e });
    }
    child.once('error', () => (exited = true));
    child.once('exit', (code) => {
      exited = true;
      const was = this.#sessions.get(id);
      if (was?.pid === child.pid) {
        this.#sessions.delete(id);
        this.#children.delete(id);
        rmSync(tokenFile, { force: true });
        this.#emit({ id, state: 'stopped', error: code && code !== 0 ? `o ${def.title} fechou com erro (código ${code})` : null });
      }
    });
    const up = await this.#deps.waitPort(port, o.timeoutMs ?? 60_000, () => !exited);
    if (!up) {
      if (!exited) child.kill();
      rmSync(tokenFile, { force: true });
      const error = exited ? `o ${def.title} fechou ao abrir` : `o ${def.title} não abriu o canal de controle a tempo`;
      this.#emit({ id, state: 'stopped', error });
      throw new Error(error);
    }
    const s: CraftSession = { app, pid: child.pid ?? 0, port, token, tokenFile, cli: join(o.dir, def.cli), startedAt: Date.now() };
    this.#sessions.set(id, s);
    this.#children.set(id, child);
    this.#emit({ id, state: 'running', error: null });
    return s;
  }

  close(id: string): boolean {
    const child = this.#children.get(id);
    if (!child) return false;
    // Windows: fecha a árvore (o app pode ter aberto processos de apoio).
    if (process.platform === 'win32' && child.pid) {
      try {
        spawn('taskkill', ['/pid', String(child.pid), '/t', '/f'], { stdio: 'ignore', windowsHide: true });
      } catch {
        child.kill();
      }
    } else child.kill();
    return true;
  }

  /** Daemon saindo: fecha todos. */
  shutdown(): void {
    for (const id of [...this.#children.keys()]) this.close(id);
  }
}
