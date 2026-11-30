import { execFile } from 'node:child_process';
import { statSync } from 'node:fs';
import { homedir } from 'node:os';
import { spawn as nodePtySpawn, type IPty } from 'node-pty';
import type { PtyProcess } from './session.ts';

/**
 * node-pty com o ciclo de vida que o daemon precisa no Windows (medido na
 * tarefa 5 com node-pty 1.1.0, ver PLANO 9.1):
 *
 * - Quando o processo sai sozinho, o node-pty **não** solta o pseudoconsole nem
 *   a worker thread de saída; só `kill()` solta. Sem isso, cada agente encerrado
 *   vaza handles. Então chamamos `kill()` depois da saída.
 * - `kill()` num processo vivo fecha o console, mas a listagem de processos do
 *   node-pty falha (`AttachConsole failed` no stderr de um processo auxiliar) e
 *   filhos desligados do console podem sobrar. Então matamos a árvore com
 *   `taskkill /T /F` antes.
 * - O ConPTY empacotado (`useConptyDll`) evita o auxiliar, mas avisa a saída
 *   ~3 s depois (contra ~1 s) e vaza a worker no `kill()` após a saída. Fica desligado.
 */
export class NodePtyProcess implements PtyProcess {
  readonly #pty: IPty;
  #exited = false;
  #released = false;

  constructor(pty: IPty) {
    this.#pty = pty;
    pty.onExit(() => {
      this.#exited = true;
      // Solta os recursos depois que os outros ouvintes de saída rodarem.
      setImmediate(() => this.#release());
    });
  }

  get pid(): number {
    return this.#pty.pid;
  }

  onData(listener: (data: string) => void) {
    return this.#pty.onData(listener);
  }

  onExit(listener: (e: { exitCode: number; signal?: number | undefined }) => void) {
    return this.#pty.onExit(listener);
  }

  write(data: string): void {
    this.#pty.write(data);
  }

  resize(cols: number, rows: number): void {
    this.#pty.resize(cols, rows);
  }

  kill(): void {
    if (this.#exited || this.#released) return;
    if (process.platform !== 'win32') {
      this.#release();
      return;
    }
    // Mata a árvore; o node-pty vê a saída e `#release` fecha o console.
    // Se o taskkill falhar (processo já saindo), fecha direto.
    execFile('taskkill', ['/PID', String(this.#pty.pid), '/T', '/F'], { windowsHide: true }, (err) => {
      if (err && !this.#exited) this.#release();
    });
  }

  #release(): void {
    if (this.#released) return;
    this.#released = true;
    try {
      this.#pty.kill();
    } catch {
      // já liberado
    }
  }
}

export interface NodePtySpawnOptions {
  cols: number;
  rows: number;
  cwd: string;
  env: Record<string, string>;
}

/**
 * H38: pasta que não existe neste computador (a de outro PC, de um workspace importado ou
 * compartilhado, uma pasta apagada) faz o Windows recusar o terminal (erro 267) e o agente não
 * nasce. Nesse caso o terminal abre na pasta do usuário.
 */
export function usableCwd(cwd: string): string {
  try {
    if (statSync(cwd).isDirectory()) return cwd;
  } catch {
    // não existe ou sem acesso
  }
  console.error(`regented: a pasta ${cwd} não existe neste computador; usando ${homedir()}`);
  return homedir();
}

export function spawnNodePty(file: string, args: string[], opts: NodePtySpawnOptions): NodePtyProcess {
  return new NodePtyProcess(nodePtySpawn(file, args, { name: 'xterm-256color', ...opts, cwd: usableCwd(opts.cwd) }));
}
