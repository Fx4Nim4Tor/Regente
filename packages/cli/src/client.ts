import { existsSync, readFileSync } from 'node:fs';
import { connect, type Socket } from 'node:net';
import {
  DaemonInfo,
  ExitCode,
  NdjsonDecoder,
  buildRequest,
  encodeFrame,
  exitCodeForError,
  type Auth,
  type MethodName,
  type ParamsOf,
  type ResultOf,
} from '@regente/protocol';
import { daemonInfoFile, regenteHome } from '@regente/storage';

/** Erro que vira código de saída da CLI. */
export class CliError extends Error {
  readonly exitCode: ExitCode;
  readonly data: unknown;
  constructor(exitCode: ExitCode, message: string, data?: unknown) {
    super(message);
    this.exitCode = exitCode;
    this.data = data;
  }
}

export type Env = Record<string, string | undefined>;

export interface Identity {
  kind: 'node' | 'human';
  sock: string;
  auth: Auth;
  /** De onde veio o endereço do daemon. */
  source: 'env' | 'daemon.json';
}

/**
 * Identidade (PLANO 5.1): dentro de um nó, o env do PTY (`REGENTE_NODE_ID`,
 * `REGENTE_TOKEN`, `REGENTE_SOCK`); fora, o humano local via `run/daemon.json`.
 */
export function resolveIdentity(env: Env): Identity {
  const node = env['REGENTE_NODE_ID'];
  const token = env['REGENTE_TOKEN'];
  const sock = env['REGENTE_SOCK'];
  if (node || token) {
    if (!node || !token || !sock) {
      throw new CliError(ExitCode.PERMISSION_DENIED, 'incomplete agent identity: REGENTE_NODE_ID, REGENTE_TOKEN and REGENTE_SOCK must all be set');
    }
    return { kind: 'node', sock, auth: { node, token }, source: 'env' };
  }
  const file = daemonInfoFile(regenteHome(env));
  if (!existsSync(file)) throw new CliError(ExitCode.DAEMON_UNREACHABLE, `daemon is not running (no ${file})`);
  let info: DaemonInfo;
  try {
    info = DaemonInfo.parse(JSON.parse(readFileSync(file, 'utf8')));
  } catch {
    throw new CliError(ExitCode.DAEMON_UNREACHABLE, `invalid ${file}`);
  }
  return { kind: 'human', sock: info.sock, auth: { token: info.token }, source: 'daemon.json' };
}

interface Pending {
  resolve: (value: unknown) => void;
  reject: (e: CliError) => void;
}

/** Cliente JSON-RPC sobre o pipe; várias chamadas simultâneas na mesma conexão. */
export class RpcClient {
  #socket: Socket;
  #auth: Auth;
  #next = 1;
  #pending = new Map<number, Pending>();
  #closed: CliError | null = null;

  private constructor(socket: Socket, auth: Auth) {
    this.#socket = socket;
    this.#auth = auth;
    const decoder = new NdjsonDecoder();
    socket.on('data', (chunk: Buffer) => {
      for (const frame of decoder.push(chunk)) {
        if (!frame.ok) continue;
        const msg = frame.value as { id?: number; result?: unknown; error?: { code: number; message: string; data?: unknown } };
        const p = typeof msg.id === 'number' ? this.#pending.get(msg.id) : undefined;
        if (!p) continue;
        this.#pending.delete(msg.id!);
        if (msg.error) p.reject(new CliError(exitCodeForError(msg.error.code), msg.error.message, msg.error.data));
        else p.resolve(msg.result);
      }
    });
    const fail = () => {
      this.#closed ??= new CliError(ExitCode.DAEMON_UNREACHABLE, 'connection to the daemon was closed');
      for (const p of this.#pending.values()) p.reject(this.#closed);
      this.#pending.clear();
    };
    socket.on('close', fail);
    socket.on('error', fail);
  }

  static open(id: Identity): Promise<RpcClient> {
    return new Promise((resolve, reject) => {
      const socket = connect(id.sock);
      socket.once('connect', () => resolve(new RpcClient(socket, id.auth)));
      socket.once('error', (e: NodeJS.ErrnoException) =>
        reject(new CliError(ExitCode.DAEMON_UNREACHABLE, `cannot reach the daemon at ${id.sock} (${e.code ?? e.message})`)),
      );
    });
  }

  call<M extends MethodName>(method: M, params: ParamsOf<M>): Promise<ResultOf<M>> {
    if (this.#closed) return Promise.reject(this.#closed);
    const id = this.#next++;
    return new Promise((resolve, reject) => {
      this.#pending.set(id, { resolve: resolve as (v: unknown) => void, reject });
      this.#socket.write(encodeFrame(buildRequest(id, method, params, this.#auth)));
    });
  }

  close(): void {
    this.#socket.end();
    this.#socket.destroy();
  }
}
