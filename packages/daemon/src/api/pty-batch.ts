/**
 * Junta a saída dos terminais antes de mandar para a UI: um TUI ocupado solta centenas de
 * pedaços pequenos por segundo, e cada um virava uma mensagem WebSocket (JSON, envio, parse e
 * escrita no xterm do outro lado). Aqui os pedaços de cada nó esperam até `delayMs` (um quadro)
 * ou até somar `maxBytes`, e saem juntos, na mesma ordem.
 *
 * Quem usa chama `flush()` antes de mandar qualquer outra coisa, para a saída nunca chegar
 * depois de uma mensagem que veio depois dela (ex.: `pty.exit`).
 */

export interface PtyBatchOptions {
  delayMs?: number;
  maxBytes?: number;
}

export const PTY_BATCH_DELAY_MS = 16;
export const PTY_BATCH_MAX_BYTES = 64 * 1024;

export class PtyBatcher {
  #send: (node: string, data: string) => void;
  #delayMs: number;
  #maxBytes: number;
  #pending = new Map<string, { parts: string[]; bytes: number }>();
  #timer: NodeJS.Timeout | null = null;
  #disposed = false;

  constructor(send: (node: string, data: string) => void, opts: PtyBatchOptions = {}) {
    this.#send = send;
    this.#delayMs = opts.delayMs ?? PTY_BATCH_DELAY_MS;
    this.#maxBytes = opts.maxBytes ?? PTY_BATCH_MAX_BYTES;
  }

  push(node: string, data: string): void {
    if (this.#disposed || !data) return;
    let p = this.#pending.get(node);
    if (!p) {
      p = { parts: [], bytes: 0 };
      this.#pending.set(node, p);
    }
    p.parts.push(data);
    p.bytes += data.length;
    if (p.bytes >= this.#maxBytes) {
      this.#flushNode(node);
      return;
    }
    this.#timer ??= setTimeout(() => {
      this.#timer = null;
      this.flush();
    }, this.#delayMs);
  }

  /** Manda agora tudo que está esperando. */
  flush(): void {
    if (this.#timer) {
      clearTimeout(this.#timer);
      this.#timer = null;
    }
    for (const node of [...this.#pending.keys()]) this.#flushNode(node);
  }

  #flushNode(node: string): void {
    const p = this.#pending.get(node);
    if (!p) return;
    this.#pending.delete(node);
    if (!this.#pending.size && this.#timer) {
      clearTimeout(this.#timer);
      this.#timer = null;
    }
    this.#send(node, p.parts.length === 1 ? p.parts[0]! : p.parts.join(''));
  }

  /** Conexão fechada: descarta o que esperava. */
  dispose(): void {
    this.#disposed = true;
    if (this.#timer) clearTimeout(this.#timer);
    this.#timer = null;
    this.#pending.clear();
  }
}
