/**
 * Cliente MCP mínimo por stdio (H25): abre um servidor MCP (a CLI do FilmCraft ou do PhotoCraft),
 * faz o `initialize` e chama `tools/list` e `tools/call`. Mensagens JSON-RPC, uma por linha.
 */
import { spawn, type ChildProcess } from 'node:child_process';

export interface McpTool {
  name: string;
  description?: string;
  inputSchema?: Record<string, unknown>;
  [k: string]: unknown;
}

export interface McpCallResult {
  content?: Array<Record<string, unknown>>;
  isError?: boolean;
  [k: string]: unknown;
}

export class McpError extends Error {
  readonly code: number;
  constructor(code: number, message: string) {
    super(message);
    this.code = code;
  }
}

export interface McpClientOptions {
  command: string;
  args: string[];
  env?: Record<string, string | undefined>;
  cwd?: string;
  /** Tempo máximo de cada pedido (exportar um vídeo pode levar minutos). */
  timeoutMs?: number;
}

export class McpClient {
  readonly #child: ChildProcess;
  readonly #waiting = new Map<number, { ok: (v: unknown) => void; fail: (e: Error) => void; timer: NodeJS.Timeout }>();
  readonly #timeoutMs: number;
  #next = 0;
  #buf = '';
  #closed = false;
  #stderr = '';
  readonly ready: Promise<{ instructions?: string; serverInfo?: unknown }>;

  constructor(o: McpClientOptions) {
    this.#timeoutMs = o.timeoutMs ?? 30 * 60_000;
    this.#child = spawn(o.command, o.args, { env: o.env ?? process.env, cwd: o.cwd, stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });
    this.#child.stdout!.setEncoding('utf8').on('data', (d: string) => this.#data(d));
    this.#child.stderr!.setEncoding('utf8').on('data', (d: string) => (this.#stderr = (this.#stderr + d).slice(-4000)));
    this.#child.once('error', (e) => this.#end(`não consegui abrir o MCP (${e.message})`));
    this.#child.once('exit', (c) => this.#end(`o MCP fechou (código ${c})`));
    this.#child.stdin!.on('error', () => {});
    this.ready = this.request('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'regente', version: '1' } }).then((r) => {
      this.#send({ jsonrpc: '2.0', method: 'notifications/initialized' });
      return r as { instructions?: string; serverInfo?: unknown };
    });
    this.ready.catch(() => {});
  }

  #end(why: string): void {
    if (this.#closed) return;
    this.#closed = true;
    const err = this.#stderr.trim() ? `: ${this.#stderr.trim().split('\n').slice(-3).join(' ')}` : '';
    for (const w of this.#waiting.values()) {
      clearTimeout(w.timer);
      w.fail(new Error(why + err));
    }
    this.#waiting.clear();
  }

  get closed(): boolean {
    return this.#closed;
  }

  #send(msg: unknown): void {
    if (!this.#closed) this.#child.stdin!.write(JSON.stringify(msg) + '\n');
  }

  #data(d: string): void {
    this.#buf += d;
    let i: number;
    while ((i = this.#buf.indexOf('\n')) >= 0) {
      const line = this.#buf.slice(0, i).trim();
      this.#buf = this.#buf.slice(i + 1);
      if (!line) continue;
      let m: { id?: number; result?: unknown; error?: { code: number; message: string } };
      try {
        m = JSON.parse(line) as typeof m;
      } catch {
        continue;
      }
      if (typeof m.id !== 'number') continue;
      const w = this.#waiting.get(m.id);
      if (!w) continue;
      this.#waiting.delete(m.id);
      clearTimeout(w.timer);
      if (m.error) w.fail(new McpError(m.error.code, m.error.message));
      else w.ok(m.result);
    }
  }

  request(method: string, params?: unknown): Promise<unknown> {
    if (this.#closed) return Promise.reject(new Error('o MCP está fechado'));
    const id = ++this.#next;
    return new Promise((ok, fail) => {
      const timer = setTimeout(() => {
        this.#waiting.delete(id);
        fail(new Error(`sem resposta do MCP (${method})`));
      }, this.#timeoutMs);
      this.#waiting.set(id, { ok, fail, timer });
      this.#send({ jsonrpc: '2.0', id, method, ...(params !== undefined && { params }) });
    });
  }

  async tools(): Promise<McpTool[]> {
    await this.ready;
    const r = (await this.request('tools/list', {})) as { tools?: McpTool[] };
    return r.tools ?? [];
  }

  async call(name: string, args: Record<string, unknown> = {}): Promise<McpCallResult> {
    await this.ready;
    return (await this.request('tools/call', { name, arguments: args })) as McpCallResult;
  }

  /**
   * Chama e, enquanto o app avisa que ainda está abrindo ("still starting"), espera e tenta de novo.
   * O canal de controle abre a porta antes de o app terminar de carregar (alguns segundos no FilmCraft).
   */
  async callReady(name: string, args: Record<string, unknown> = {}, waitMs = 60_000): Promise<McpCallResult> {
    const t0 = Date.now();
    for (;;) {
      const r = await this.call(name, args);
      if (!(r.isError && stillStarting(r)) || Date.now() - t0 > waitMs) return r;
      await new Promise((res) => setTimeout(res, 500));
    }
  }

  close(): void {
    if (this.#closed) return;
    this.#end('o MCP foi fechado');
    try {
      this.#child.stdin!.end();
    } catch {
      // já fechado
    }
    this.#child.kill();
  }
}

export const stillStarting = (r: McpCallResult): boolean => (r.content ?? []).some((c) => typeof c['text'] === 'string' && /still starting/i.test(c['text']));

/**
 * O MCP do Regente (H25) para os agentes: `regente mcp`, com a CLI do Regente (`.ts/.js` pelo
 * Node em desenvolvimento). Repassa as ferramentas dos apps de criação ligados ao agente.
 */
export function regenteMcpServer(cliPath: string, nodePath: string = process.execPath): { command: string; args: string[] } {
  return /\.[cm]?[jt]s$/i.test(cliPath) ? { command: nodePath, args: [cliPath, 'mcp'] } : { command: cliPath, args: ['mcp'] };
}

/** Variáveis que o `regente mcp` precisa para falar com o daemon como o agente. */
export const REGENTE_MCP_ENV_VARS = ['REGENTE_SOCK', 'REGENTE_TOKEN', 'REGENTE_NODE_ID', 'REGENTE_HOME'] as const;

/** Arquivo do `--mcp-config` do Claude Code. */
export function claudeMcpConfig(cliPath: string, nodePath?: string): Record<string, unknown> {
  const s = regenteMcpServer(cliPath, nodePath);
  return { mcpServers: { regente: { type: 'stdio', command: s.command, args: s.args } } };
}
