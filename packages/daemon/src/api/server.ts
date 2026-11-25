import { chmodSync, existsSync, rmSync } from 'node:fs';
import { createServer, type Server, type Socket } from 'node:net';
import { userInfo } from 'node:os';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { NdjsonDecoder, RpcErrorCode, encodeFrame, errorResponse, type RpcResponse } from '@regente/protocol';

/**
 * Servidor JSON-RPC sobre named pipe (Windows) ou socket Unix, uma mensagem por
 * linha. Cada linha é atendida independentemente: um `wait` longo não segura as
 * outras requisições da mesma conexão.
 */

/**
 * Endereço do pipe/socket com sufixo aleatório (PLANO 6.1): o nome não é
 * previsível e fica só em `run/daemon.json` e no env dos nós.
 */
export function defaultSocketPath(runDir: string): string {
  const suffix = randomBytes(8).toString('hex');
  if (process.platform === 'win32') {
    const user = userInfo().username.replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 32) || 'user';
    return `\\\\.\\pipe\\regente-${user}-${suffix}`;
  }
  return join(runDir, `regented-${suffix}.sock`);
}

export class RpcServer {
  readonly path: string;
  #handle: (raw: unknown) => Promise<RpcResponse>;
  #server: Server;
  #sockets = new Set<Socket>();

  constructor(path: string, handle: (raw: unknown) => Promise<RpcResponse>) {
    this.path = path;
    this.#handle = handle;
    this.#server = createServer((socket) => this.#onConnection(socket));
  }

  listen(): Promise<void> {
    if (process.platform !== 'win32' && existsSync(this.path)) rmSync(this.path);
    return new Promise((resolve, reject) => {
      this.#server.once('error', reject);
      this.#server.listen(this.path, () => {
        this.#server.off('error', reject);
        if (process.platform !== 'win32') chmodSync(this.path, 0o600);
        resolve();
      });
    });
  }

  close(): Promise<void> {
    for (const s of this.#sockets) s.destroy();
    return new Promise((resolve) => this.#server.close(() => resolve()));
  }

  #onConnection(socket: Socket): void {
    this.#sockets.add(socket);
    const decoder = new NdjsonDecoder();
    const send = (r: RpcResponse) => {
      if (!socket.destroyed) socket.write(encodeFrame(r));
    };
    socket.on('data', (chunk: Buffer) => {
      for (const frame of decoder.push(chunk)) {
        if (!frame.ok) {
          const code = frame.error === 'too_long' ? RpcErrorCode.INVALID_REQUEST : RpcErrorCode.PARSE_ERROR;
          send(errorResponse(null, code, frame.error === 'too_long' ? 'linha longa demais' : 'JSON inválido'));
          continue;
        }
        void this.#handle(frame.value).then(send, () =>
          send(errorResponse(null, RpcErrorCode.INTERNAL, 'erro interno do daemon')),
        );
      }
    });
    socket.on('error', () => {});
    socket.on('close', () => this.#sockets.delete(socket));
  }
}
