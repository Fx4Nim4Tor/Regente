/**
 * Cliente do servidor adb pela porta TCP dele (E3), sem lançar o programa `adb` a cada comando
 * (cada lançamento custava ~170 ms no Windows).
 *
 * Protocolo (o mesmo que o próprio `adb` usa): cada pedido é `<4 dígitos hex do tamanho><texto>`;
 * o servidor responde `OKAY` ou `FAIL<4 hex><motivo>`. Depois de `host:transport:<serial>`, a
 * conexão passa a falar com o aparelho (`shell:`, `exec:`, `sync:`).
 */
import { spawn } from 'node:child_process';
import { readFileSync, statSync } from 'node:fs';
import { connect, type Socket } from 'node:net';
import { dirname } from 'node:path';

export const ADB_PORT = 5037;

/** Lê exatamente `n` bytes do socket (junta pedaços; guarda o que sobrar). */
class Reader {
  #buf: Buffer = Buffer.alloc(0);
  #wait: (() => void) | null = null;
  #ended = false;
  #error: Error | null = null;

  constructor(sock: Socket) {
    sock.on('data', (d: Buffer) => {
      this.#buf = this.#buf.length ? Buffer.concat([this.#buf, d]) : d;
      this.#wake();
    });
    sock.on('end', () => {
      this.#ended = true;
      this.#wake();
    });
    sock.on('error', (e) => {
      this.#error = e;
      this.#wake();
    });
    sock.on('close', () => {
      this.#ended = true;
      this.#wake();
    });
  }

  #wake(): void {
    const w = this.#wait;
    this.#wait = null;
    w?.();
  }

  async take(n: number): Promise<Buffer> {
    while (this.#buf.length < n) {
      if (this.#error) throw this.#error;
      if (this.#ended) throw new Error('o adb fechou a conexão');
      await new Promise<void>((r) => (this.#wait = r));
    }
    const out = this.#buf.subarray(0, n);
    this.#buf = this.#buf.subarray(n);
    return out;
  }

  /** Tudo até o servidor fechar. */
  async rest(): Promise<Buffer> {
    while (!this.#ended) {
      if (this.#error) throw this.#error;
      await new Promise<void>((r) => (this.#wait = r));
    }
    const out = this.#buf;
    this.#buf = Buffer.alloc(0);
    return out;
  }
}

export interface AdbStream {
  sock: Socket;
  reader: Reader;
}

export class Adb {
  readonly #adbPath: string;
  readonly #port: number;
  #started: Promise<void> | null = null;

  constructor(adbPath: string, port = ADB_PORT) {
    this.#adbPath = adbPath;
    this.#port = port;
  }

  async #open(): Promise<AdbStream> {
    const tryOnce = () =>
      new Promise<Socket>((resolve, reject) => {
        const s = connect(this.#port, '127.0.0.1');
        s.once('connect', () => resolve(s));
        s.once('error', reject);
      });
    let sock: Socket;
    try {
      sock = await tryOnce();
    } catch {
      // Servidor ainda não está rodando: o próprio adb o sobe.
      this.#started ??= new Promise<void>((resolve) => {
        // O servidor do adb fica ligado: na pasta dele, não na do app (que ele travaria).
        const p = spawn(this.#adbPath, ['-P', String(this.#port), 'start-server'], { stdio: 'ignore', windowsHide: true, cwd: dirname(this.#adbPath) });
        p.on('exit', () => resolve());
        p.on('error', () => resolve());
      });
      await this.#started;
      this.#started = null;
      sock = await tryOnce();
    }
    sock.setNoDelay(true);
    return { sock, reader: new Reader(sock) };
  }

  static async request(s: AdbStream, text: string): Promise<void> {
    const body = Buffer.from(text, 'utf8');
    s.sock.write(Buffer.concat([Buffer.from(body.length.toString(16).padStart(4, '0')), body]));
    const status = (await s.reader.take(4)).toString('latin1');
    if (status === 'OKAY') return;
    if (status === 'FAIL') {
      const n = parseInt((await s.reader.take(4)).toString('latin1'), 16);
      throw new Error((await s.reader.take(n)).toString('utf8'));
    }
    throw new Error(`resposta inesperada do adb: ${status}`);
  }

  /** Abre uma conexão com o aparelho e manda o serviço (`shell:...`, `exec:...`, `sync:`). */
  async service(serial: string, service: string): Promise<AdbStream> {
    const s = await this.#open();
    try {
      await Adb.request(s, `host:transport:${serial}`);
      await Adb.request(s, service);
      return s;
    } catch (e) {
      s.sock.destroy();
      throw e;
    }
  }

  /** Roda um comando no aparelho e devolve a saída (stdout e stderr juntos, como o `adb shell`). */
  async shell(serial: string, command: string, timeoutMs = 30_000): Promise<string> {
    const s = await this.service(serial, `shell:${command}`);
    const t = setTimeout(() => s.sock.destroy(new Error(`o comando no Android passou de ${timeoutMs / 1000} s: ${command}`)), timeoutMs);
    try {
      return (await s.reader.rest()).toString('utf8');
    } finally {
      clearTimeout(t);
      s.sock.destroy();
    }
  }

  /** `host-serial:<serial>:forward:tcp:<porta>;localabstract:<nome>`. */
  async forward(serial: string, localPort: number, remote: string): Promise<void> {
    const s = await this.#open();
    try {
      await Adb.request(s, `host-serial:${serial}:forward:tcp:${localPort};${remote}`);
      // O forward responde dois OKAY (um do pedido, outro do resultado).
      const status = (await s.reader.take(4)).toString('latin1');
      if (status === 'FAIL') {
        const n = parseInt((await s.reader.take(4)).toString('latin1'), 16);
        throw new Error((await s.reader.take(n)).toString('utf8'));
      }
    } finally {
      s.sock.destroy();
    }
  }

  /** Envia um arquivo ao aparelho pelo protocolo `sync:` (como o `adb push`). */
  async push(serial: string, local: string, remote: string, mode = 0o644): Promise<void> {
    const data = readFileSync(local);
    const mtime = Math.floor(statSync(local).mtimeMs / 1000);
    const s = await this.service(serial, 'sync:');
    try {
      const head = (id: string, n: number) => {
        const b = Buffer.alloc(8);
        b.write(id, 0, 'latin1');
        b.writeUInt32LE(n, 4);
        return b;
      };
      const target = Buffer.from(`${remote},${mode}`, 'utf8');
      const parts: Buffer[] = [head('SEND', target.length), target];
      for (let i = 0; i < data.length; i += 64 * 1024) {
        const chunk = data.subarray(i, i + 64 * 1024);
        parts.push(head('DATA', chunk.length), chunk);
      }
      parts.push(head('DONE', mtime));
      s.sock.write(Buffer.concat(parts));
      const reply = await s.reader.take(8);
      const id = reply.toString('latin1', 0, 4);
      if (id !== 'OKAY') {
        const n = reply.readUInt32LE(4);
        throw new Error(`push recusado: ${(await s.reader.take(n)).toString('utf8')}`);
      }
      s.sock.write(head('QUIT', 0));
    } finally {
      s.sock.destroy();
    }
  }
}
