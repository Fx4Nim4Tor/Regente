import type { SpawnerOptions } from './manager.ts';
import type { PtyProcess } from './session.ts';

/** PTY de mentira: registra o que o daemon escreve e deixa o teste emitir saída e saída do processo. */
export class FakePty implements PtyProcess {
  /** Nunca um pid real: o `kill` forçado (taskkill) ignora pid ≤ 0. */
  readonly pid = -1;
  written: string[] = [];
  size: [number, number];
  killed = false;
  #data = new Set<(d: string) => void>();
  #exit = new Set<(e: { exitCode: number; signal?: number }) => void>();

  readonly opts: SpawnerOptions;

  constructor(opts: SpawnerOptions = { cols: 80, rows: 24, cwd: '/', env: {} }) {
    this.opts = opts;
    this.size = [opts.cols, opts.rows];
  }
  onData(l: (d: string) => void) {
    this.#data.add(l);
    return { dispose: () => this.#data.delete(l) };
  }
  onExit(l: (e: { exitCode: number; signal?: number }) => void) {
    this.#exit.add(l);
    return { dispose: () => this.#exit.delete(l) };
  }
  write(d: string) {
    this.written.push(d);
  }
  resize(c: number, r: number) {
    this.size = [c, r];
  }
  /** Simula um processo preso (ex.: TUI num diálogo): ignora o kill comum; só SIGKILL o derruba. */
  stuck = false;
  kill(signal?: string) {
    this.killed = true;
    if (this.stuck && signal !== 'SIGKILL') return;
    queueMicrotask(() => this.emitExit(1));
  }
  emit(d: string) {
    for (const l of this.#data) l(d);
  }
  emitExit(code: number) {
    for (const l of this.#exit) l({ exitCode: code });
  }
}
