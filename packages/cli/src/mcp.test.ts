import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { PassThrough } from 'node:stream';
import { fileURLToPath } from 'node:url';
import { Daemon, GPU_CRASH_RULE } from '@regente/daemon';
import { ExitCode, newId } from '@regente/protocol';
import { FAKE_CRAFT } from '@regente/testkit';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { RpcClient } from './client.ts';
import { run, type CliIO } from './commands.ts';
import { serveMcp } from './mcp.ts';

/**
 * H25: apps de criação. Daemon de verdade, "GitHub" de mentira com um zip de verdade (descompactado
 * com o `tar` do sistema) e um app falso em Node no lugar do FilmCraft e da CLI dele.
 */

const CLI_MAIN = fileURLToPath(new URL('./main.ts', import.meta.url));
const WS = newId('workspace');
const TAR = process.platform === 'win32' ? join(process.env['SystemRoot'] ?? 'C:\\Windows', 'System32', 'tar.exe') : 'tar';

let root: string;
let daemon: Daemon;
let gh: Server;
let log: string;
let tokens: Record<string, { node: string; token: string }>;

/** Zip como o do FilmCraft: uma pasta com o app e a CLI. */
function makeZip(dir: string): Buffer {
  const src = join(dir, 'zip-src', 'filmcraft-0.20.1-windows-x64-portable');
  mkdirSync(src, { recursive: true });
  writeFileSync(join(src, 'filmcraft.exe'), 'app');
  writeFileSync(join(src, 'filmcraft-cli.exe'), 'cli');
  writeFileSync(join(src, 'portable.txt'), 'portátil');
  const zip = join(dir, 'fc.zip');
  execFileSync(TAR, ['-a', '-c', '-f', zip, '-C', join(dir, 'zip-src'), basename(src)]);
  return readFileSync(zip);
}

beforeEach(async () => {
  root = mkdtempSync(join(tmpdir(), 'regente-craft-cli-'));
  log = join(root, 'fake-craft.log');
  process.env['FAKE_CRAFT_LOG'] = log;
  const zip = makeZip(root);
  const asset = 'filmcraft-0.20.1-windows-x64-portable.zip';
  gh = createServer((req, res) => {
    if (req.url === '/storytold/filmcraft/releases/latest') return res.writeHead(302, { location: 'https://github.com/storytold/filmcraft/releases/tag/v0.20.1' }).end();
    if (req.url === '/storytold/photocraft/releases/latest') return res.writeHead(302, { location: 'https://github.com/storytold/photocraft/releases/tag/v0.23.1' }).end();
    if (req.url === '/storytold/filmcraft/releases/download/v0.20.1/SHA256SUMS.txt') return res.end(`${createHash('sha256').update(zip).digest('hex')}  ${asset}\n`);
    if (req.url === `/storytold/filmcraft/releases/download/v0.20.1/${asset}`) return res.end(zip);
    res.writeHead(404).end();
  });
  await new Promise<void>((r) => gh.listen(0, '127.0.0.1', r));
  daemon = new Daemon({
    root,
    cliPath: CLI_MAIN,
    workspace: WS,
    craft: { github: `http://127.0.0.1:${(gh.address() as AddressInfo).port}`, command: (exe) => ({ command: process.execPath, args: [FAKE_CRAFT, basename(exe)] }) },
  });
  await daemon.start();
  tokens = {};
  for (const name of ['Editor', 'Outro']) {
    const { info, token } = daemon.addExternalNode({ name, ws: WS, preset: 'external' });
    tokens[name] = { node: info.ref.node, token };
  }
});

afterEach(async () => {
  await daemon.stop();
  gh.close();
  delete process.env['FAKE_CRAFT_LOG'];
  rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
});

const agentEnv = (name: string) => ({ REGENTE_HOME: join(root, 'nao-usado'), REGENTE_NODE_ID: tokens[name]!.node, REGENTE_TOKEN: tokens[name]!.token, REGENTE_SOCK: daemon.socketPath });

async function cli(argv: string[], env: Record<string, string>): Promise<{ code: ExitCode; out: string; err: string }> {
  let out = '';
  let err = '';
  const io: CliIO = { env, stdout: (s) => (out += s), stderr: (s) => (err += s), readStdin: async () => '', readFile: () => '' };
  const code = await run(argv, io);
  return { code, out, err };
}

async function installAndPlace() {
  const d = daemon;
  expect(d.crafts.catalog().find((e) => e.app === 'filmcraft')).toMatchObject({ installed: null, title: 'FilmCraft' });
  expect(() => d.addCraft({ ws: WS, app: 'filmcraft', x: 0, y: 0 })).toThrow(/instale o FilmCraft/);
  await d.crafts.refreshCatalog();
  expect(d.crafts.entry('filmcraft').latest).toBe('0.20.1');
  d.crafts.install('filmcraft');
  await d.crafts.installing('filmcraft');
  expect(d.crafts.entry('filmcraft')).toMatchObject({ installed: '0.20.1', progress: null, error: null });
  expect(existsSync(join(root, 'apps', 'filmcraft', '0.20.1', 'portable.txt'))).toBe(true);
  return d.addCraft({ ws: WS, app: 'filmcraft', x: 10, y: 20 });
}

describe('apps de criação pelos agentes (H25)', () => {
  it('só o agente ligado vê e usa; a chamada abre o app e espera ele terminar de abrir', async () => {
    const craft = await installAndPlace();
    const note = daemon.addNote({ ws: WS, x: 0, y: 0, title: 'Roteiro' });
    expect(() => daemon.connect(craft.id, note.id)).toThrow(/só a agentes/);
    expect((await cli(['craft'], agentEnv('Editor'))).out).toMatch(/no creative apps/);
    daemon.connect(craft.id, tokens['Editor']!.node);

    const list = await cli(['craft'], agentEnv('Editor'));
    expect(list.out).toMatch(/^filmcraft\tFilmCraft 0\.20\.1\tclosed\tfolder: /);
    expect((await cli(['craft'], agentEnv('Outro'))).out).toMatch(/no creative apps/);
    expect((await cli(['craft', 'filmcraft', 'command_run', '{}'], agentEnv('Outro'))).code).toBe(ExitCode.TARGET_NOT_FOUND);
    expect((await cli(['craft', 'filmcraft', 'tools'], agentEnv('Editor'))).out).toMatch(/^command_list\t.*\ncommand_run\t/);

    // Chamar abre o app (fechado) e passa do "still starting".
    const r = await cli(['craft', 'filmcraft', 'command_run', '{"id":"timeline.razor","params":{"seconds":3}}'], agentEnv('Editor'));
    expect(r).toMatchObject({ code: ExitCode.OK });
    expect(r.out).toBe('ran {"id":"timeline.razor","params":{"seconds":3}}\n');
    expect(daemon.crafts.ui(craft.id)).toMatchObject({ running: true, error: null });
    const calls = readFileSync(log, 'utf8');
    expect(calls).toMatch(/^app \d+ --control \d+/m);
    // O token não vai na linha de comando do app (FilmCraft: pela variável de ambiente).
    expect(calls).not.toMatch(/[0-9a-f]{64}/);
    const shot = await cli(['craft', 'filmcraft', 'ui_screenshot'], agentEnv('Editor'));
    expect(shot.out).toMatch(/^image: .*\.png\nscreenshot\n$/);
    // A janela do Regente acha a janela do app pelo processo (H27).
    expect(daemon.crafts.ui(craft.id)?.pid).toBeGreaterThan(0);

    // Fechou: o agente chama de novo e ele abre outra vez.
    daemon.crafts.close(craft.id);
    await expect.poll(() => daemon.crafts.ui(craft.id)?.running, { timeout: 10_000 }).toBe(false);
    expect((await cli(['craft', 'filmcraft', 'doc_inspect'], agentEnv('Editor'))).out).toBe('{"name":"Demo"}\n');
  });

  it('MCP do Regente: ferramentas com o nome do app, chamada repassada e aviso ao ligar e desligar', async () => {
    const craft = await installAndPlace();
    const client = await RpcClient.open({ kind: 'node', sock: daemon.socketPath, auth: { node: tokens['Editor']!.node, token: tokens['Editor']!.token }, source: 'env' });
    const input = new PassThrough();
    const got: Array<{ id?: number; method?: string; result?: { tools?: Array<{ name: string; description: string }>; content?: Array<{ text?: string }> } }> = [];
    const served = serveMcp({
      backend: {
        linked: async () => (await client.call('craft.linked', {})).crafts,
        open: async (id) => (await client.call('craft.open', { craft: id })).craft,
      },
      input,
      write: (s) => got.push(JSON.parse(s) as (typeof got)[number]),
      pollMs: 100,
    });
    const ask = async (id: number, method: string, params: unknown = {}) => {
      input.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
      await expect.poll(() => got.find((m) => m.id === id), { timeout: 20_000 }).toBeTruthy();
      return got.find((m) => m.id === id)!;
    };
    expect((await ask(1, 'initialize', { protocolVersion: '2025-06-18' })).result).toMatchObject({ capabilities: { tools: { listChanged: true } }, serverInfo: { name: 'regente' } });
    input.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');
    // Nada ligado: nenhuma ferramenta.
    expect((await ask(2, 'tools/list')).result?.tools).toEqual([]);

    // Ligou: aviso de lista nova e as ferramentas com o prefixo do app.
    daemon.connect(craft.id, tokens['Editor']!.node);
    await expect.poll(() => got.some((m) => m.method === 'notifications/tools/list_changed'), { timeout: 5000 }).toBe(true);
    const tools = (await ask(3, 'tools/list')).result!.tools!;
    expect(tools.map((t) => t.name)).toEqual(['filmcraft_command_list', 'filmcraft_command_run', 'filmcraft_doc_inspect', 'filmcraft_ui_screenshot']);
    expect(tools[0]!.description).toBe('[FilmCraft] List every command.');
    // Listar não abre o app.
    expect(daemon.crafts.ui(craft.id)?.running).toBe(false);

    const call = await ask(4, 'tools/call', { name: 'filmcraft_command_run', arguments: { id: 'file.save' } });
    expect(call.result?.content?.[0]?.text).toBe('ran {"id":"file.save"}');
    const bad = await ask(5, 'tools/call', { name: 'photocraft_doc_open', arguments: {} });
    expect(bad.result).toMatchObject({ isError: true });

    // Desligou: some da lista.
    const before = got.filter((m) => m.method === 'notifications/tools/list_changed').length;
    daemon.disconnect(craft.id, tokens['Editor']!.node);
    await expect.poll(() => got.filter((m) => m.method === 'notifications/tools/list_changed').length, { timeout: 5000 }).toBe(before + 1);
    expect((await ask(6, 'tools/list')).result?.tools).toEqual([]);
    input.end();
    await served;
    client.close();
  });

  it('gravado no canvas, volta ao reabrir, entra no desfazer e fecha o app junto com o daemon', async () => {
    const craft = await installAndPlace();
    daemon.connect(craft.id, tokens['Editor']!.node);
    daemon.crafts.update(craft.id, { project: 'C:\\videos\\corte.fcproj' });
    await daemon.crafts.open(craft.id);
    const pid = Number(/^app (\d+)/m.exec(readFileSync(log, 'utf8'))![1]);
    expect(await daemon.trashItem(craft.id)).toBe(true);
    // Apagar fecha o app.
    await expect.poll(() => alive(pid), { timeout: 10_000 }).toBe(false);
    expect(daemon.restoreItems([craft.id])).toEqual([craft.id]);
    await expect.poll(() => daemon.crafts.ui(craft.id)?.running, { timeout: 10_000 }).toBe(false);
    expect(daemon.crafts.ui(craft.id)).toMatchObject({ app: 'filmcraft', project: 'C:\\videos\\corte.fcproj' });
    expect(daemon.connections()).toHaveLength(1);
  });
});

function alive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

describe('argumentos do regente craft (H25)', () => {
  it('JSON, JSON sem aspas (PowerShell 5.1) e chave=valor', async () => {
    const { craftParams } = await import('./commands.ts');
    expect(craftParams(['{"id":"timeline.razor","params":{"seconds":3}}'])).toEqual({ id: 'timeline.razor', params: { seconds: 3 } });
    expect(craftParams(['{id:timeline.razor}'])).toEqual({ id: 'timeline.razor' });
    expect(craftParams(['{id:file.save,', 'wait:false}'])).toEqual({ id: 'file.save', wait: false });
    expect(craftParams(['id=timeline.razor', 'seconds=3.5', 'params={"a":1}'])).toEqual({ id: 'timeline.razor', seconds: 3.5, params: { a: 1 } });
    expect(craftParams([])).toEqual({});
    expect(() => craftParams(['solto'])).toThrow(/key=value/);
  });
});

describe('app de criação que cai (H27)', () => {
  it('caiu sozinho: reabre até 3 vezes em 10 minutos; depois mostra a causa; Fechar não é erro', async () => {
    const craft = await installAndPlace();
    await daemon.crafts.open(craft.id);
    const first = daemon.crafts.ui(craft.id)!.pid;
    expect(first).toBeGreaterThan(0);
    // Fechar pelo Regente: sem erro e sem reabrir.
    daemon.crafts.close(craft.id);
    await expect.poll(() => daemon.crafts.ui(craft.id)?.running, { timeout: 10_000 }).toBe(false);
    expect(daemon.crafts.ui(craft.id)?.error).toBeNull();
    // Agora o app cai sozinho logo depois de abrir.
    process.env['FAKE_CRAFT_CRASH_MS'] = '1500';
    try {
      await daemon.crafts.open(craft.id);
      const pids = new Set<number>();
      await expect
        .poll(
          () => {
            const u = daemon.crafts.ui(craft.id)!;
            if (u.pid) pids.add(u.pid);
            return u.error;
          },
          { timeout: 40_000, interval: 100 },
        )
        .toMatch(/fechou com erro \(código 101\): Failed to create staging buffer/);
      // A primeira abertura e as 3 reaberturas.
      expect(pids.size).toBe(4);
      expect(daemon.crafts.ui(craft.id)?.running).toBe(false);
      // Queda da placa de vídeo (H28): cada queda desce um degrau na escada de modos de desenho
      // (OpenGL → o do próprio app → processador) e fica no último.
      expect(daemon.crafts.installer.settings('filmcraft')).toMatchObject({ graphics: 'software' });
      const launches = readFileSync(log, 'utf8').split(/\r?\n/).filter((l) => l.startsWith('app ')).slice(-4);
      // H42: pasta de dados própria do bloco; as reaberturas depois de cair recuperam sem perguntar.
      expect(launches[0]).toMatch(/^app \d+ --control \d+ --data-dir \S+k_\w+\.data\b(?!.*--recover).*\[WGPU_BACKEND=gl\]$/);
      expect(launches[1]).toMatch(/^app \d+ --graphics default --control \d+ --data-dir \S+ --recover$/);
      expect(launches[2]).toMatch(/^app \d+ --graphics software --control \d+ --data-dir \S+ --recover/);
      expect(launches[3]).toMatch(/^app \d+ --graphics software --control \d+ --data-dir \S+ --recover/);
    } finally {
      delete process.env['FAKE_CRAFT_CRASH_MS'];
    }
  });

  it('H41: queda da placa no meio do uso reabre no MESMO modo (rápido); só desce se repetir', async () => {
    const craft = await installAndPlace();
    daemon.crafts.installer.saveSettings('filmcraft', { graphics: 'auto', graphicsRev: 2 });
    const rule = { ...GPU_CRASH_RULE };
    GPU_CRASH_RULE.earlyMs = 500;
    process.env['FAKE_CRAFT_CRASH_MS'] = '1500';
    const launches = () => (existsSync(log) ? readFileSync(log, 'utf8') : '').split(/\r?\n/).filter((l) => l.startsWith('app '));
    const before = launches().length;
    try {
      await daemon.crafts.open(craft.id);
      // Caiu depois de 1,5 s rodando (mais que o "logo ao abrir" do teste): reabre no modo auto.
      await expect.poll(() => launches().length - before, { timeout: 20_000 }).toBeGreaterThanOrEqual(3);
      const mine = launches().slice(before);
      expect(mine[0]).toMatch(/--graphics default/);
      expect(mine[1]).toMatch(/--graphics default/);
      expect(mine[2]).toMatch(/--graphics default/);
      // A terceira queda seguida rebaixa (o modo rápido não está aguentando).
      await expect.poll(() => daemon.crafts.installer.settings('filmcraft').graphics, { timeout: 20_000 }).toBe('software');
    } finally {
      delete process.env['FAKE_CRAFT_CRASH_MS'];
      Object.assign(GPU_CRASH_RULE, rule);
      daemon.crafts.close(craft.id);
    }
  });

  it('H41: quem ficou no modo lento por uma queda no meio do uso volta ao rápido (uma vez)', () => {
    daemon.crafts.installer.saveSettings('filmcraft', { graphics: 'software', reason: 'o FilmCraft fechou com erro (código 101): Failed to create staging buffer for index data' });
    expect(daemon.crafts.graphicsMode('filmcraft').name).toBe('auto');
    expect(daemon.crafts.installer.settings('filmcraft')).toMatchObject({ graphics: 'auto', graphicsRev: 2 });
    // Rebaixado de novo pela regra nova: fica.
    daemon.crafts.installer.saveSettings('filmcraft', { graphics: 'software', reason: 'Failed to create staging buffer' });
    expect(daemon.crafts.graphicsMode('filmcraft').name).toBe('software');
  });

  it('instalação no desenho seguro antigo (H27) volta a tentar o OpenGL', async () => {
    const craft = await installAndPlace();
    daemon.crafts.installer.saveSettings('filmcraft', { safeGraphics: true });
    expect(daemon.crafts.graphicsMode('filmcraft').name).toBe('gl');
    await daemon.crafts.open(craft.id);
    const launches = readFileSync(log, 'utf8').split(/\r?\n/).filter((l) => l.startsWith('app '));
    expect(launches.at(-1)).toMatch(/\[WGPU_BACKEND=gl\]$/);
    daemon.crafts.close(craft.id);
    await expect.poll(() => daemon.crafts.ui(craft.id)?.running, { timeout: 10_000 }).toBe(false);
  });
});
