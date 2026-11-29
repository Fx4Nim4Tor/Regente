/**
 * App de criação falso (H25), para testes: faz o papel do FilmCraft/PhotoCraft e da CLI deles.
 *
 *   node fake-craft.ts filmcraft.exe --control <porta> [arquivos]   o "app": abre a porta e fica
 *   node fake-craft.ts filmcraft-cli.exe mcp [--bridge 127.0.0.1:P] o MCP da CLI, por stdio
 *
 * O MCP tem `command_list`, `command_run` (devolve o que recebeu), `ui_screenshot` (um PNG de 1x1)
 * e `doc_inspect`. Ligado ao app (`--bridge`), a primeira chamada responde "still starting" como o
 * FilmCraft de verdade logo depois de abrir. `FAKE_CRAFT_LOG`: arquivo onde cada chamada é anotada.
 */
import { appendFileSync } from 'node:fs';
import { connect, createServer } from 'node:net';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

export const FAKE_CRAFT = fileURLToPath(import.meta.url);
/** H27: o app falso com janela de verdade (Windows). */
export const FAKE_CRAFT_WINDOW = fileURLToPath(new URL('./fake-craft-window.ps1', import.meta.url));

const PNG_1X1 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

const TOOLS = [
  { name: 'command_list', description: 'List every command.', inputSchema: { type: 'object', properties: { filter: { type: 'string' } } } },
  { name: 'command_run', description: 'Run a command by id.', inputSchema: { type: 'object', properties: { id: { type: 'string' }, params: { type: 'object' } }, required: ['id'] } },
  { name: 'doc_inspect', description: 'The project as JSON.', inputSchema: { type: 'object', properties: {} } },
  { name: 'ui_screenshot', description: 'Live app: screenshot.', inputSchema: { type: 'object', properties: { max_side: { type: 'number' } } } },
];

const log = (s: string) => {
  const f = process.env['FAKE_CRAFT_LOG'];
  if (f) appendFileSync(f, `${s}\n`);
};

function app(args: string[]): void {
  const port = Number(args[args.indexOf('--control') + 1]);
  log(`app ${process.pid} ${args.join(' ')}${process.env['WGPU_BACKEND'] ? ` [WGPU_BACKEND=${process.env['WGPU_BACKEND']}]` : ''}`);
  // Testes de queda (H27): cai como um pânico do Rust depois de tantos ms.
  const crash = Number(process.env['FAKE_CRAFT_CRASH_MS'] ?? 0);
  if (crash > 0) {
    setTimeout(() => {
      process.stderr.write("thread 'main' (1) panicked at renderer.rs:1033:17:\nFailed to create staging buffer for index data.\n");
      process.exit(101);
    }, crash);
  }
  const server = createServer((s) => s.on('error', () => {}).end('ok\n'));
  // Como o app de verdade, demora um pouco para abrir o canal.
  setTimeout(() => server.listen(port, '127.0.0.1'), 300);
  process.on('SIGTERM', () => process.exit(0));
}

async function mcp(args: string[]): Promise<void> {
  const at = args.indexOf('--bridge');
  const bridge = at >= 0 ? args[at + 1]! : null;
  let starting = !!bridge;
  const send = (m: unknown) => process.stdout.write(JSON.stringify(m) + '\n');
  const appAlive = () =>
    new Promise<boolean>((r) => {
      if (!bridge) return r(false);
      const [host, port] = bridge.split(':');
      const c = connect(Number(port), host!, () => (c.destroy(), r(true)));
      c.on('error', () => r(false));
    });
  for await (const line of createInterface({ input: process.stdin })) {
    if (!line.trim()) continue;
    const m = JSON.parse(line) as { id?: number; method: string; params?: { name?: string; arguments?: Record<string, unknown> } };
    if (m.method === 'initialize') send({ jsonrpc: '2.0', id: m.id, result: { protocolVersion: '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'fake-craft', version: '0.0.1' } } });
    else if (m.method === 'tools/list') send({ jsonrpc: '2.0', id: m.id, result: { tools: TOOLS } });
    else if (m.method === 'tools/call') {
      const name = m.params?.name ?? '';
      const a = m.params?.arguments ?? {};
      log(`call ${bridge ?? 'headless'} ${name} ${JSON.stringify(a)}`);
      const text = (t: string, isError = false) => send({ jsonrpc: '2.0', id: m.id, result: { content: [{ type: 'text', text: t }], ...(isError && { isError }) } });
      if (!bridge) text('headless: open the app', true);
      else if (!(await appAlive())) text('app: not reachable', true);
      else if (starting) {
        starting = false;
        text('app: FakeCraft is still starting; send the request again', true);
      } else if (name === 'ui_screenshot') send({ jsonrpc: '2.0', id: m.id, result: { content: [{ type: 'image', data: PNG_1X1, mimeType: 'image/png' }, { type: 'text', text: 'screenshot' }] } });
      else if (name === 'command_run') text(`ran ${JSON.stringify(a)}`);
      else if (name === 'command_list') text('[{"id":"timeline.razor"}]');
      else text('{"name":"Demo"}');
    } else if (m.id !== undefined) send({ jsonrpc: '2.0', id: m.id, error: { code: -32601, message: 'unknown' } });
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const [exe = '', ...args] = process.argv.slice(2);
  if (/-cli(\.exe)?$/i.test(exe)) void mcp(args.slice(1));
  else app(args);
}
