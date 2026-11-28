/**
 * `regente mcp` (H25): o servidor MCP do Regente, por stdio, que todo agente recebe (`--mcp-config`
 * no Claude, `mcp_servers.regente` no Codex). Ele repassa as ferramentas dos apps de criação
 * ligados ao agente no canvas, com o nome do app na frente (`filmcraft_command_run`,
 * `photocraft_doc_open`…):
 *
 * - a lista vem do MCP da CLI do app sem o app aberto (as mesmas ferramentas), guardada por versão;
 * - a chamada abre o app se estiver fechado (`craft.open` no daemon) e vai pelo MCP da CLI ligado
 *   ao app aberto (`--bridge`), esperando enquanto ele ainda está carregando;
 * - ligou ou desligou um app no canvas: avisa `tools/list_changed`, sem reiniciar o agente.
 *
 * O token do canal de controle fica com o daemon e com este processo; o agente não o vê.
 */
import { createInterface } from 'node:readline';
import { McpClient, type McpCallResult, type McpTool } from '@regente/adapters';
import { REGENTE_VERSION, type CraftInfo } from '@regente/protocol';

export interface CraftBackend {
  linked(): Promise<CraftInfo[]>;
  open(id: string): Promise<CraftInfo>;
}

export interface McpServeOptions {
  backend: CraftBackend;
  input: NodeJS.ReadableStream;
  write: (line: string) => void;
  /** De quanto em quanto tempo confere as ligações. */
  pollMs?: number;
  /** Testes: tempo máximo de um pedido ao app. */
  timeoutMs?: number;
}

const INSTRUCTIONS =
  'Regente: tools of the creative apps (FilmCraft video editor, PhotoCraft image editor) connected to you on the canvas. Tool names start with the app (filmcraft_…, photocraft_…). The app runs live inside its block on the canvas (the human watches) and opens itself on the first call. Start with <app>_command_list (filter by a word), inspect with <app>_doc_inspect, check results with <app>_render_preview or <app>_ui_screenshot. Keep files in the workspace folder.';

/** Ferramentas e chamadas dos apps ligados (o mesmo para `regente mcp` e `regente craft`). */
export class CraftTools {
  readonly #backend: CraftBackend;
  readonly #timeoutMs: number;
  readonly #lists = new Map<string, McpTool[]>();
  readonly #bridges = new Map<string, { key: string; client: McpClient }>();
  #linked: CraftInfo[] = [];

  constructor(backend: CraftBackend, timeoutMs = 30 * 60_000) {
    this.#backend = backend;
    this.#timeoutMs = timeoutMs;
  }

  async refresh(): Promise<CraftInfo[]> {
    this.#linked = await this.#backend.linked();
    return this.#linked;
  }

  get linked(): CraftInfo[] {
    return this.#linked;
  }

  /** O que muda a lista de ferramentas (ligações e versões; abrir e fechar não muda). */
  signature(): string {
    return this.#linked.map((c) => `${c.label}@${c.version ?? '-'}`).join(',');
  }

  async #toolsOf(c: CraftInfo): Promise<McpTool[]> {
    if (!c.list) return [];
    const key = `${c.app}@${c.version}`;
    const cached = this.#lists.get(key);
    if (cached) return cached;
    const client = new McpClient({ command: c.list.command, args: c.list.args, timeoutMs: 60_000 });
    try {
      const tools = await client.tools();
      this.#lists.set(key, tools);
      return tools;
    } finally {
      client.close();
    }
  }

  async tools(): Promise<McpTool[]> {
    const out: McpTool[] = [];
    for (const c of this.#linked) {
      let tools: McpTool[];
      try {
        tools = await this.#toolsOf(c);
      } catch {
        continue;
      }
      for (const t of tools) out.push({ ...t, name: `${c.label}_${t.name}`, description: `[${c.title}] ${t.description ?? ''}`.trim() });
    }
    return out;
  }

  /** O app e a ferramenta pelo nome com prefixo (o prefixo mais longo ganha: `filmcraft_2_…`). */
  resolve(name: string): { craft: CraftInfo; tool: string } | null {
    const c = [...this.#linked].sort((a, b) => b.label.length - a.label.length).find((k) => name.startsWith(`${k.label}_`));
    return c ? { craft: c, tool: name.slice(c.label.length + 1) } : null;
  }

  async #bridge(c: CraftInfo): Promise<McpClient> {
    let info = c;
    if (!info.running || !info.bridge) info = await this.#backend.open(c.id);
    if (!info.bridge) throw new Error(`o ${c.title} não abriu`);
    const key = JSON.stringify(info.bridge.args);
    const cur = this.#bridges.get(c.id);
    if (cur && cur.key === key && !cur.client.closed) return cur.client;
    cur?.client.close();
    const client = new McpClient({ command: info.bridge.command, args: info.bridge.args, env: { ...process.env, ...info.bridge.env }, cwd: info.root, timeoutMs: this.#timeoutMs });
    this.#bridges.set(c.id, { key, client });
    return client;
  }

  async call(name: string, args: Record<string, unknown>): Promise<McpCallResult> {
    let r = this.resolve(name);
    if (!r) {
      await this.refresh();
      r = this.resolve(name);
    }
    if (!r) return { content: [{ type: 'text', text: `ferramenta desconhecida ou app não ligado a você: ${name}` }], isError: true };
    const { craft, tool } = r;
    for (let attempt = 1; ; attempt++) {
      try {
        const client = await this.#bridge(craft);
        return await client.callReady(tool, args);
      } catch (e) {
        // O app foi fechado no meio: abre de novo uma vez.
        this.#bridges.get(craft.id)?.client.close();
        this.#bridges.delete(craft.id);
        if (attempt >= 2) return { content: [{ type: 'text', text: (e as Error).message }], isError: true };
        const fresh = (await this.refresh()).find((k) => k.id === craft.id);
        if (!fresh) return { content: [{ type: 'text', text: `o ${craft.title} não está mais ligado a você` }], isError: true };
        craft.running = false;
      }
    }
  }

  close(): void {
    for (const b of this.#bridges.values()) b.client.close();
    this.#bridges.clear();
  }
}

/** Serve o MCP por stdio até a entrada fechar. */
export async function serveMcp(o: McpServeOptions): Promise<void> {
  const crafts = new CraftTools(o.backend, o.timeoutMs);
  const send = (msg: unknown) => o.write(JSON.stringify(msg) + '\n');
  let ready = false;
  try {
    await crafts.refresh();
  } catch {
    // daemon fora do ar agora: tenta de novo no próximo pedido
  }
  let sig = crafts.signature();
  const poll = setInterval(() => {
    crafts
      .refresh()
      .then(() => {
        const now = crafts.signature();
        if (now !== sig) {
          sig = now;
          if (ready) send({ jsonrpc: '2.0', method: 'notifications/tools/list_changed' });
        }
      })
      .catch(() => {});
  }, o.pollMs ?? 2000);
  poll.unref?.();

  const handle = async (m: { id?: string | number; method?: string; params?: Record<string, unknown> }) => {
    const reply = (result: unknown) => send({ jsonrpc: '2.0', id: m.id, result });
    const fail = (code: number, message: string) => send({ jsonrpc: '2.0', id: m.id, error: { code, message } });
    switch (m.method) {
      case 'initialize':
        return reply({
          protocolVersion: typeof m.params?.['protocolVersion'] === 'string' ? m.params['protocolVersion'] : '2025-06-18',
          capabilities: { tools: { listChanged: true } },
          serverInfo: { name: 'regente', version: REGENTE_VERSION },
          instructions: INSTRUCTIONS,
        });
      case 'notifications/initialized':
        ready = true;
        return;
      case 'ping':
        return reply({});
      case 'tools/list': {
        try {
          await crafts.refresh();
          sig = crafts.signature();
        } catch {
          // usa a última lista
        }
        return reply({ tools: await crafts.tools() });
      }
      case 'tools/call': {
        const name = typeof m.params?.['name'] === 'string' ? m.params['name'] : '';
        const args = (m.params?.['arguments'] ?? {}) as Record<string, unknown>;
        return reply(await crafts.call(name, args));
      }
      default:
        if (m.id !== undefined) return fail(-32601, `método desconhecido: ${m.method}`);
    }
  };

  const rl = createInterface({ input: o.input, crlfDelay: Infinity });
  const inflight = new Set<Promise<void>>();
  for await (const line of rl) {
    if (!line.trim()) continue;
    let m: { id?: string | number; method?: string; params?: Record<string, unknown> };
    try {
      m = JSON.parse(line) as typeof m;
    } catch {
      send({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'JSON inválido' } });
      continue;
    }
    // Pedidos em paralelo (um export longo não trava a lista).
    const p = handle(m).catch((e: Error) => {
      if (m.id !== undefined) send({ jsonrpc: '2.0', id: m.id, error: { code: -32603, message: e.message } });
    });
    inflight.add(p);
    void p.finally(() => inflight.delete(p));
  }
  await Promise.allSettled([...inflight]);
  clearInterval(poll);
  crafts.close();
}
