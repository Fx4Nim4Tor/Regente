import type { UiHelloResult, UiNotification, UiSubscribeResult } from '@regente/protocol';

/**
 * Cliente da ponte da UI (JSON-RPC sobre WebSocket). Não depende do DOM: recebe
 * uma fábrica de sockets (o `WebSocket` do navegador na janela, o do Node nos testes).
 *
 * A cada conexão: `ui.hello` com o token → `ui.subscribe` → `onSession` com o
 * estado inteiro → notificações. Se a conexão cai, tenta de novo pedindo o
 * endereço e o token outra vez (o daemon pode ter reiniciado com outros).
 */

export interface SocketLike {
  readonly readyState: number;
  onopen: ((ev: unknown) => void) | null;
  onmessage: ((ev: { data: unknown }) => void) | null;
  onclose: ((ev: unknown) => void) | null;
  onerror: ((ev: unknown) => void) | null;
  send(data: string): void;
  close(code?: number, reason?: string): void;
}

export type SocketFactory = (url: string) => SocketLike;

export interface Connection {
  url: string;
  token: string;
}

export type ClientStatus = 'connecting' | 'open' | 'closed';

export interface UiClientOptions {
  connection: () => Promise<Connection>;
  socket: SocketFactory;
  onSession: (hello: UiHelloResult, state: UiSubscribeResult) => void;
  onNotification: (n: UiNotification) => void;
  onStatus?: (s: ClientStatus, detail?: string) => void;
  /** Primeira espera antes de reconectar; dobra até `maxRetryMs`. */
  retryMs?: number;
  maxRetryMs?: number;
}

export class UiRpcError extends Error {
  readonly code: number;
  constructor(code: number, message: string) {
    super(message);
    this.name = 'UiRpcError';
    this.code = code;
  }
}

const OPEN = 1;

interface Pending {
  resolve: (v: unknown) => void;
  reject: (e: Error) => void;
}

export class UiClient {
  #opts: UiClientOptions;
  #ws: SocketLike | null = null;
  #nextId = 1;
  #pending = new Map<number, Pending>();
  /** Notificações que chegam antes do `onSession` (não deveriam, mas a ordem importa). */
  #early: UiNotification[] | null = null;
  #stopped = false;
  #retry: number;
  #timer: ReturnType<typeof setTimeout> | null = null;

  constructor(opts: UiClientOptions) {
    this.#opts = opts;
    this.#retry = opts.retryMs ?? 500;
  }

  start(): void {
    this.#stopped = false;
    void this.#connect();
  }

  stop(): void {
    this.#stopped = true;
    if (this.#timer) clearTimeout(this.#timer);
    this.#ws?.close(1000, 'UI fechando');
  }

  get connected(): boolean {
    return this.#ws?.readyState === OPEN && this.#early === null;
  }

  request<T = unknown>(method: string, params: unknown = {}): Promise<T> {
    const ws = this.#ws;
    if (!ws || ws.readyState !== OPEN) return Promise.reject(new UiRpcError(-32000, 'sem conexão com o daemon'));
    const id = this.#nextId++;
    return new Promise<T>((resolve, reject) => {
      this.#pending.set(id, { resolve: resolve as (v: unknown) => void, reject });
      ws.send(JSON.stringify({ jsonrpc: '2.0', id, method, params }));
    });
  }

  /** Sem resposta (teclado do terminal): perder uma tecla com a conexão caída é aceitável. */
  notify(method: string, params: unknown): void {
    if (this.#ws?.readyState === OPEN) this.#ws.send(JSON.stringify({ jsonrpc: '2.0', method, params }));
  }

  async #connect(): Promise<void> {
    if (this.#stopped) return;
    this.#opts.onStatus?.('connecting');
    let conn: Connection;
    try {
      conn = await this.#opts.connection();
    } catch (e) {
      return this.#scheduleRetry(e instanceof Error ? e.message : String(e));
    }
    if (this.#stopped) return;
    const ws = this.#opts.socket(conn.url);
    this.#ws = ws;
    this.#early = [];
    ws.onmessage = (ev) => this.#onMessage(ev.data);
    ws.onerror = () => {};
    ws.onclose = () => {
      if (this.#ws !== ws) return;
      this.#ws = null;
      for (const p of this.#pending.values()) p.reject(new UiRpcError(-32000, 'conexão com o daemon caiu'));
      this.#pending.clear();
      this.#scheduleRetry('conexão com o daemon caiu');
    };
    ws.onopen = () => {
      void (async () => {
        try {
          const hello = await this.request<UiHelloResult>('ui.hello', { token: conn.token });
          const state = await this.request<UiSubscribeResult>('ui.subscribe');
          this.#retry = this.#opts.retryMs ?? 500;
          this.#opts.onSession(hello, state);
          const early = this.#early ?? [];
          this.#early = null;
          this.#opts.onStatus?.('open');
          for (const n of early) this.#opts.onNotification(n);
        } catch (e) {
          this.#opts.onStatus?.('closed', e instanceof Error ? e.message : String(e));
          ws.close();
        }
      })();
    };
  }

  #scheduleRetry(detail: string): void {
    if (this.#stopped) return;
    this.#opts.onStatus?.('closed', detail);
    const wait = this.#retry;
    this.#retry = Math.min(this.#retry * 2, this.#opts.maxRetryMs ?? 5000);
    this.#timer = setTimeout(() => void this.#connect(), wait);
  }

  #onMessage(data: unknown): void {
    if (typeof data !== 'string') return;
    let msg: { id?: unknown; result?: unknown; error?: { code: number; message: string }; method?: unknown; params?: unknown };
    try {
      msg = JSON.parse(data) as typeof msg;
    } catch {
      return;
    }
    if (typeof msg.id === 'number' && this.#pending.has(msg.id)) {
      const p = this.#pending.get(msg.id)!;
      this.#pending.delete(msg.id);
      if (msg.error) p.reject(new UiRpcError(msg.error.code, msg.error.message));
      else p.resolve(msg.result);
      return;
    }
    if (typeof msg.method === 'string') {
      const n = { method: msg.method, params: msg.params } as UiNotification;
      if (this.#early) this.#early.push(n);
      else this.#opts.onNotification(n);
    }
  }
}
