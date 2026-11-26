import { execFile } from 'node:child_process';
import { ScreenMirror } from '../mirror/screen-mirror.ts';

/** O mínimo de um PTY que o daemon usa (node-pty implementa isto). */
export interface PtyProcess {
  readonly pid: number;
  onData(listener: (data: string) => void): { dispose(): void };
  onExit(listener: (e: { exitCode: number; signal?: number | undefined }) => void): { dispose(): void };
  write(data: string): void;
  resize(cols: number, rows: number): void;
  kill(signal?: string): void;
}

export interface PtyExitInfo {
  exitCode: number;
  signal?: number | undefined;
}

export class PtyGoneError extends Error {
  constructor(id: string) {
    super(`o terminal do nó ${id} já foi encerrado`);
    this.name = 'PtyGoneError';
  }
}

type Listener<T> = (value: T) => void;

/** Mata o processo e os filhos dele à força (último recurso do `kill`). */
function forceKill(proc: PtyProcess): void {
  try {
    if (process.platform === 'win32' && proc.pid > 0) {
      execFile('taskkill', ['/PID', String(proc.pid), '/T', '/F'], { windowsHide: true }, () => {});
    } else {
      proc.kill('SIGKILL');
    }
  } catch {
    // já saiu
  }
}

/**
 * Um nó vivo: processo no PTY + espelho de tela alimentado com os mesmos bytes.
 * Depois que o processo sai, o espelho continua legível (última tela do agente).
 */
export class PtySession {
  readonly id: string;
  readonly mirror: ScreenMirror;
  readonly startedAt: number;
  #proc: PtyProcess;
  #now: () => number;
  #exit: PtyExitInfo | null = null;
  #exitPromise: Promise<PtyExitInfo>;
  #dataListeners = new Set<Listener<string>>();
  #lastOutputAt: number;
  #lastInputAt = 0;
  #disposables: Array<{ dispose(): void }> = [];

  constructor(id: string, proc: PtyProcess, size: { cols: number; rows: number }, now: () => number = Date.now) {
    this.id = id;
    this.#proc = proc;
    this.#now = now;
    this.startedAt = now();
    this.#lastOutputAt = this.startedAt;
    this.mirror = new ScreenMirror(size);

    this.#disposables.push(
      proc.onData((data) => {
        this.#lastOutputAt = this.#now();
        this.mirror.write(data);
        for (const l of this.#dataListeners) l(data);
      }),
    );
    this.#exitPromise = new Promise((resolve) => {
      this.#disposables.push(
        proc.onExit((e) => {
          this.#exit = { exitCode: e.exitCode, signal: e.signal };
          resolve(this.#exit);
        }),
      );
    });
  }

  get pid(): number {
    return this.#proc.pid;
  }
  get exited(): boolean {
    return this.#exit !== null;
  }
  get exitInfo(): PtyExitInfo | null {
    return this.#exit;
  }
  /** Momento da última saída do processo (base para a regra de silêncio). */
  get lastOutputAt(): number {
    return this.#lastOutputAt;
  }
  /** Momento da última escrita do daemon no PTY. */
  get lastInputAt(): number {
    return this.#lastInputAt;
  }

  /** Bytes crus da saída, na ordem em que chegaram (para a UI e o scrollback). */
  onData(listener: Listener<string>): () => void {
    this.#dataListeners.add(listener);
    return () => this.#dataListeners.delete(listener);
  }

  /** Resolve quando o processo sai. */
  whenExited(): Promise<PtyExitInfo> {
    return this.#exitPromise;
  }

  write(data: string): void {
    if (this.#exit) throw new PtyGoneError(this.id);
    this.#lastInputAt = this.#now();
    this.#proc.write(data);
  }

  /**
   * Cola texto como um terminal faria: com marcadores de bracketed paste se o
   * programa ligou esse modo (visto no espelho), sem eles se não ligou. Não manda Enter.
   */
  paste(text: string): void {
    this.write(this.mirror.bracketedPaste ? `\x1b[200~${text}\x1b[201~` : text);
  }

  resize(cols: number, rows: number): void {
    if (!Number.isInteger(cols) || !Number.isInteger(rows) || cols < 2 || rows < 1) {
      throw new RangeError(`tamanho inválido: ${cols}x${rows}`);
    }
    this.mirror.resize(cols, rows);
    if (!this.#exit) this.#proc.resize(cols, rows);
  }

  /**
   * Espera até `predicate(mirror)` ser verdadeiro, reavaliando a cada saída
   * (com o espelho já atualizado). Falha se o processo sair antes ou no timeout.
   */
  async waitForScreen(predicate: (m: ScreenMirror) => boolean, timeoutMs = 10_000): Promise<void> {
    await this.mirror.flush();
    if (predicate(this.mirror)) return;
    await new Promise<void>((resolve, reject) => {
      let settled = false;
      const finish = (err?: Error) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        off();
        if (err) reject(err);
        else resolve();
      };
      const check = () => {
        void this.mirror.flush().then(() => {
          if (predicate(this.mirror)) finish();
        });
      };
      const off = this.onData(check);
      const timer = setTimeout(
        () => finish(new Error(`timeout esperando a tela do nó ${this.id}:\n${this.mirror.text()}`)),
        timeoutMs,
      );
      void this.#exitPromise.then(() =>
        this.mirror.flush().then(() =>
          predicate(this.mirror) ? finish() : finish(new PtyGoneError(this.id)),
        ),
      );
    });
  }

  /**
   * Encerra o processo e espera ele sair. Se não sair na primeira metade do prazo (um TUI preso
   * num diálogo, um filho segurando o console), força: no Windows `taskkill /T /F` na árvore
   * inteira; nos outros, SIGKILL.
   */
  async kill(timeoutMs = 5000): Promise<PtyExitInfo> {
    if (this.#exit) return this.#exit;
    try {
      this.#proc.kill();
    } catch {
      // pode ter saído entre a checagem e o kill
    }
    const exited = await this.#waitExit(timeoutMs / 2);
    if (exited) return exited;
    forceKill(this.#proc);
    const late = await this.#waitExit(timeoutMs / 2);
    if (late) return late;
    throw new Error(`o nó ${this.id} não saiu em ${timeoutMs} ms`);
  }

  #waitExit(ms: number): Promise<PtyExitInfo | null> {
    let timer: NodeJS.Timeout | undefined;
    return Promise.race([this.#exitPromise, new Promise<null>((r) => (timer = setTimeout(() => r(null), ms)))]).finally(() => clearTimeout(timer));
  }

  /** Solta listeners e o espelho. Só depois que o processo saiu. */
  dispose(): void {
    for (const d of this.#disposables.splice(0)) d.dispose();
    this.#dataListeners.clear();
    this.mirror.dispose();
  }
}
