import { spawn, type ChildProcess } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { connect } from 'node:net';
import { DaemonInfo } from '@regente/protocol';
import { daemonInfoFile } from '@regente/storage';

/**
 * Acha ou sobe o `regented` para a janela. Se já há um daemon vivo com ponte
 * da UI nesta raiz, a janela se liga a ele e não o encerra ao fechar. Senão,
 * lança o bundle `regented.cjs` com o próprio binário do Electron
 * (`ELECTRON_RUN_AS_NODE=1`) e o encerra ao sair, fechando o stdin dele.
 */

export interface SupervisorOptions {
  root: string;
  /** `apps/desktop/out/regented.cjs`. */
  script: string;
  cliPath: string;
  /** Binário que roda o script (o do Electron). */
  execPath: string;
  /** Agente simulado como preset (só em desenvolvimento). */
  fakeagent?: { main: string; node: string };
  readyTimeoutMs?: number;
  log?: (line: string) => void;
}

export interface Connection {
  url: string;
  token: string;
}

function isAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return (e as NodeJS.ErrnoException).code === 'EPERM';
  }
}

/** A ponte anunciada no `daemon.json`, se o daemon dono dela está vivo. */
export function readUiConnection(root: string): Connection | null {
  try {
    const parsed = DaemonInfo.safeParse(JSON.parse(readFileSync(daemonInfoFile(root), 'utf8')));
    if (!parsed.success || !parsed.data.ui || !isAlive(parsed.data.pid)) return null;
    return { url: parsed.data.ui.url, token: parsed.data.ui.token };
  } catch {
    return null;
  }
}

/**
 * A ponte do `daemon.json` responde? O número de processo sozinho engana: depois de atualizar ou
 * reiniciar o Windows ele pode ser de outro programa, e a janela ficava tentando um endereço morto
 * para sempre ("sem daemon, tentando de novo", H36).
 */
export function uiReachable(url: string, timeoutMs = 1500): Promise<boolean> {
  let port: number;
  let host: string;
  try {
    const u = new URL(url);
    port = Number(u.port);
    host = u.hostname.replace(/^\[|\]$/g, '');
  } catch {
    return Promise.resolve(false);
  }
  return new Promise((resolve) => {
    const c = connect({ host, port });
    const done = (v: boolean) => {
      clearTimeout(timer);
      c.destroy();
      resolve(v);
    };
    const timer = setTimeout(() => done(false), timeoutMs);
    c.once('connect', () => done(true));
    c.once('error', () => done(false));
  });
}

export class DaemonSupervisor {
  #opts: SupervisorOptions;
  #child: ChildProcess | null = null;
  #starting: Promise<Connection> | null = null;
  #stderrTail: string[] = [];
  /** Falhas seguidas ao subir; a partir de 2, sobe em modo seguro (sem reabrir os agentes). */
  #failures = 0;
  /** Fechando: não sobe outro daemon (a janela pode pedir a ponte de novo nesse meio tempo). */
  #stopped = false;

  constructor(opts: SupervisorOptions) {
    this.#opts = opts;
  }

  /** O daemon lançado por esta janela (null se ela usa um que já existia). */
  get child(): ChildProcess | null {
    return this.#child;
  }

  /** Endereço e token da ponte; sobe o daemon se preciso. */
  connection(): Promise<Connection> {
    this.#starting ??= this.#connect().finally(() => (this.#starting = null));
    return this.#starting;
  }

  async #connect(): Promise<Connection> {
    if (this.#stopped) throw new Error('o Regente está fechando');
    const existing = readUiConnection(this.#opts.root);
    // O daemon que esta janela lançou e ainda está vivo vale (pode estar ocupado ou subindo).
    if (existing && this.#child && this.#child.exitCode === null) return existing;
    if (existing && (await uiReachable(existing.url))) return existing;
    if (existing) this.#opts.log?.('o daemon.json apontava para um daemon que não responde; subindo um novo');
    try {
      const conn = await this.#start();
      this.#failures = 0;
      return conn;
    } catch (e) {
      this.#failures++;
      throw e;
    }
  }

  async #start(): Promise<Connection> {
    const o = this.#opts;
    const args = [o.script, '--root', o.root, '--cli', o.cliPath, '--parent-stdin'];
    // H36: falhou duas vezes seguidas: sobe sem reabrir os agentes salvos (eles continuam gravados).
    if (this.#failures >= 2) {
      args.push('--safe');
      o.log?.('subindo em modo seguro (sem reabrir os agentes) depois de falhas seguidas');
    }
    if (o.fakeagent) args.push('--fakeagent', o.fakeagent.main, '--node', o.fakeagent.node);
    const child = spawn(o.execPath, args, {
      env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' },
      stdio: ['pipe', 'pipe', 'pipe'],
      windowsHide: true,
    });
    this.#child = child;
    this.#stderrTail = [];
    child.stderr!.setEncoding('utf8').on('data', (s: string) => {
      for (const line of s.split(/\r?\n/).filter(Boolean)) {
        this.#stderrTail = [...this.#stderrTail.slice(-19), line];
        o.log?.(line);
      }
    });
    child.on('exit', () => {
      if (this.#child === child) this.#child = null;
    });

    await new Promise<void>((resolve, reject) => {
      let out = '';
      // H36: computador lento (antivírus, disco) pode levar mais que 20 s na primeira vez.
      const timer = setTimeout(() => fail(`o daemon não ficou pronto em ${o.readyTimeoutMs ?? 60_000} ms`), o.readyTimeoutMs ?? 60_000);
      const fail = (why: string) => {
        clearTimeout(timer);
        // H36: o motivo também vai para o registro (run/daemon.log).
        o.log?.(`não subiu: ${why}`);
        child.kill();
        reject(new Error(`${why}\n${this.#stderrTail.join('\n')}`.trim()));
      };
      child.stdout!.setEncoding('utf8').on('data', (s: string) => {
        out += s;
        if (out.includes('"event":"ready"')) {
          clearTimeout(timer);
          resolve();
        }
      });
      child.once('exit', (code) => fail(`o daemon saiu com código ${code}`));
    });

    const conn = readUiConnection(o.root);
    if (!conn) throw new Error('o daemon subiu mas não anunciou a ponte da UI');
    return conn;
  }

  /** Encerra o daemon que esta janela lançou (os agentes saem junto). */
  async stop(timeoutMs = 10_000): Promise<void> {
    this.#stopped = true;
    const child = this.#child;
    if (!child || child.exitCode !== null) return;
    const exited = new Promise<void>((resolve) => child.once('exit', () => resolve()));
    child.stdin!.end();
    const timer = setTimeout(() => child.kill(), timeoutMs);
    await exited;
    clearTimeout(timer);
  }
}
