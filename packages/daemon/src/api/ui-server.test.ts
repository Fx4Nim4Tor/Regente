import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { GENERIC_PROFILE } from '@regente/adapters';
import { DaemonInfo, RpcErrorCode, type UiNotification } from '@regente/protocol';
import { daemonInfoFile } from '@regente/storage';
import { afterEach, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import { Daemon } from '../daemon.ts';
import { FakePty } from '../pty/fake-pty.ts';
import type { PtySpawner } from '../pty/manager.ts';
import { isAllowedOrigin } from './ui-server.ts';

let root: string | undefined;
let daemon: Daemon | undefined;
const sockets: WebSocket[] = [];
afterEach(async () => {
  for (const s of sockets.splice(0)) s.terminate();
  await daemon?.stop();
  if (root) rmSync(root, { recursive: true, force: true });
  daemon = undefined;
  root = undefined;
});

async function start(opts: { requireConnections?: boolean } = {}) {
  root = mkdtempSync(join(tmpdir(), 'regente-ui-'));
  const ptys: FakePty[] = [];
  const spawner: PtySpawner = (_file, _args, opts) => {
    const p = new FakePty(opts);
    ptys.push(p);
    return p;
  };
  daemon = new Daemon({
    root,
    cliPath: join(root, 'regente.ts'),
    spawner,
    ui: true,
    claudePath: null,
    tickMs: 20,
    ...opts,
    extraPresets: [
      {
        preset: { id: 'fake', label: 'Fake', needsCwd: false },
        create: ({ cwd }) => ({ profile: GENERIC_PROFILE, spawn: { file: 'fake', args: [], cwd } }),
      },
    ],
  });
  await daemon.start();
  const info = DaemonInfo.parse(JSON.parse(readFileSync(daemonInfoFile(root), 'utf8')));
  return { daemon, ptys, ui: info.ui!, humanToken: info.token };
}

type ParamsOf<M extends UiNotification['method']> = Extract<UiNotification, { method: M }>['params'];

/** Cliente de teste: guarda tudo o que chega e responde pedidos por id. */
class Client {
  readonly ws: WebSocket;
  readonly notes: UiNotification[] = [];
  #replies = new Map<number, { result?: unknown; error?: { code: number; message: string } }>();
  #waiters = new Set<() => void>();
  #id = 1;
  closed: { code: number; reason: string } | null = null;

  constructor(url: string, origin?: string) {
    this.ws = new WebSocket(url, origin === undefined ? {} : { headers: { Origin: origin } });
    sockets.push(this.ws);
    this.ws.on('message', (raw) => {
      const m = JSON.parse(raw.toString()) as { id?: number; method?: string; params?: unknown };
      if (typeof m.id === 'number') this.#replies.set(m.id, m as never);
      else if (m.method) this.notes.push(m as UiNotification);
      for (const w of this.#waiters) w();
    });
    this.ws.on('close', (code, reason) => {
      this.closed = { code, reason: reason.toString() };
      for (const w of this.#waiters) w();
    });
    this.ws.on('error', () => {});
  }

  opened(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.ws.once('open', () => resolve());
      this.ws.once('error', reject);
    });
  }

  async until<T>(get: () => T | undefined | false, timeoutMs = 3000): Promise<T> {
    const t0 = Date.now();
    for (;;) {
      const v = get();
      if (v) return v;
      if (Date.now() - t0 > timeoutMs) throw new Error('timeout no cliente de teste');
      await new Promise<void>((r) => {
        const w = () => {
          this.#waiters.delete(w);
          r();
        };
        this.#waiters.add(w);
        setTimeout(w, 50);
      });
    }
  }

  async call(method: string, params: unknown = {}) {
    const id = this.#id++;
    this.ws.send(JSON.stringify({ jsonrpc: '2.0', id, method, params }));
    return this.until(() => this.#replies.get(id));
  }

  async note<M extends UiNotification['method']>(method: M, pred: (p: ParamsOf<M>) => boolean = () => true): Promise<ParamsOf<M>> {
    const n: UiNotification = await this.until(() => this.notes.find((x) => x.method === method && pred(x.params as ParamsOf<M>)));
    return n.params as ParamsOf<M>;
  }
}

async function connected(url: string, token: string) {
  const c = new Client(url);
  await c.opened();
  const hello = await c.call('ui.hello', { token });
  expect(hello.error).toBeUndefined();
  return c;
}

describe('ponte da UI: acesso', () => {
  it('anuncia endereço e token próprios no daemon.json, diferentes do token do humano', async () => {
    const t = await start();
    expect(t.ui.url).toMatch(/^ws:\/\/127\.0\.0\.1:\d+$/);
    expect(t.ui.token).not.toBe(t.humanToken);
  });

  it('recusa no handshake uma página do navegador (Origin http)', async () => {
    const t = await start();
    const c = new Client(t.ui.url, 'http://example.com');
    await expect(c.opened()).rejects.toThrow(/401/);
    expect(isAllowedOrigin('https://localhost:3000')).toBe(false);
    expect(isAllowedOrigin('file://')).toBe(true);
    expect(isAllowedOrigin(undefined)).toBe(true);
  });

  it('exige ui.hello antes de tudo e fecha a conexão sem ele', async () => {
    const t = await start();
    const c = new Client(t.ui.url);
    await c.opened();
    const r = await c.call('ui.subscribe');
    expect(r.error?.code).toBe(RpcErrorCode.UNAUTHORIZED);
    await c.until(() => c.closed);
    expect(c.closed?.code).toBe(4003);
  });

  it('token errado fecha a conexão; o token do humano da CLI não serve', async () => {
    const t = await start();
    const c = new Client(t.ui.url);
    await c.opened();
    const r = await c.call('ui.hello', { token: t.humanToken });
    expect(r.error?.code).toBe(RpcErrorCode.UNAUTHORIZED);
    await c.until(() => c.closed);
  });

  it('métodos só de agente não existem para a UI', async () => {
    const t = await start();
    const c = await connected(t.ui.url, t.ui.token);
    for (const method of ['reply', 'hook', 'status.set']) {
      const r = await c.call(method, {});
      expect(r.error?.code, method).toBe(RpcErrorCode.METHOD_NOT_FOUND);
    }
  });
});

describe('ponte da UI: terminais, estados e mensagens', () => {
  it('cria nó por preset, transmite tela e teclado, e redimensiona', async () => {
    const t = await start();
    const c = await connected(t.ui.url, t.ui.token);
    const hello = await c.call('ui.hello', { token: t.ui.token });
    expect((hello.result as { presets: Array<{ id: string }> }).presets.map((p) => p.id)).toEqual(['claude-code', 'codex', 'shell', 'fake']);
    const sub = await c.call('ui.subscribe');
    expect(sub.result).toMatchObject({ nodes: [], messages: [], connections: [], layout: { nodes: {}, viewports: {} }, notes: [], drawings: {}, active: t.daemon.workspace });
    expect((sub.result as { workspaces: unknown[] }).workspaces).toEqual([expect.objectContaining({ id: t.daemon.workspace, name: 'Colmeia', parent: null })]);

    const add = await c.call('node.add', { preset: 'fake', name: 'Dev' });
    const node = (add.result as { id: string; name: string; terminal: boolean }).id;
    expect(add.result).toMatchObject({ name: 'Dev', preset: 'fake', terminal: true, state: 'starting' });
    await c.note('node.added', (p) => p.node.id === node);
    await c.note('pty.snapshot', (p) => p.node === node);

    t.ptys[0]!.emit('olá do agente\r\n$ ');
    const data = await c.note('pty.data', (p) => p.node === node);
    expect(data.data).toContain('olá do agente');

    await c.call('pty.input', { node, data: 'ls' });
    expect(t.ptys[0]!.written).toContain('ls');
    await c.call('pty.resize', { node, cols: 100, rows: 40 });
    expect(t.ptys[0]!.size).toEqual([100, 40]);

    // O shell genérico vira ocioso pelo prompt; a UI vê a mudança.
    await c.note('node.state', (p) => p.node.id === node && p.node.state === 'idle');

    const dup = await c.call('node.add', { preset: 'fake', name: 'dev' });
    expect(dup.error?.message).toMatch(/já existe/);
    const bad = await c.call('node.add', { preset: 'nada', name: 'Outro' });
    expect(bad.error?.message).toMatch(/preset desconhecido/);
  });

  it('assinatura tardia: a tela atual chega serializada e os bytes seguintes uma vez só', async () => {
    const t = await start();
    const info = t.daemon.addFromPreset({ preset: 'fake', name: 'Dev' });
    t.ptys[0]!.emit('ANTES\r\n');
    const c = await connected(t.ui.url, t.ui.token);
    c.ws.send(JSON.stringify({ jsonrpc: '2.0', id: 99, method: 'ui.subscribe', params: {} }));
    // Emite enquanto a assinatura acontece: cada byte tem de aparecer exatamente uma vez.
    for (let i = 0; i < 20; i++) {
      t.ptys[0]!.emit(`x${i};`);
      await new Promise((r) => setImmediate(r));
    }
    const snap = await c.note('pty.snapshot', (p) => p.node === info.ref.node);
    expect(snap.data).toContain('ANTES');
    // A UI zera o terminal ao receber o snapshot: bytes mandados antes dele se perderiam.
    const at = c.notes.findIndex((n) => n.method === 'pty.snapshot');
    expect(c.notes.slice(0, at).filter((n) => n.method === 'pty.data')).toEqual([]);
    const liveData = () =>
      c.notes
        .slice(at)
        .filter((n) => n.method === 'pty.data')
        .map((n) => (n.params as { data: string }).data)
        .join('');
    await c.until(() => (snap.data + liveData()).includes('x19;'));
    const live = liveData();
    expect(snap.data + live).toMatch(/x0;[^]*x19;/);
    for (let i = 0; i < 20; i++) {
      const inSnap = snap.data.includes(`x${i};`);
      const inLive = live.split(`x${i};`).length - 1;
      expect(Number(inSnap) + inLive, `x${i}`).toBe(1);
    }
  });

  it('junta a saída do terminal em poucas mensagens, na ordem, e tudo chega antes do pty.exit', async () => {
    const t = await start();
    const info = t.daemon.addFromPreset({ preset: 'fake', name: 'Dev' });
    const c = await connected(t.ui.url, t.ui.token);
    await c.call('ui.subscribe');
    await c.note('pty.snapshot', (p) => p.node === info.ref.node);
    const at = c.notes.length;
    for (let i = 0; i < 200; i++) t.ptys[0]!.emit(`c${i};`);
    t.ptys[0]!.emitExit(0);
    await c.note('pty.exit', (p) => p.node === info.ref.node);
    const after = c.notes.slice(at);
    const exitAt = after.findIndex((n) => n.method === 'pty.exit');
    const data = after.filter((n) => n.method === 'pty.data');
    expect(data.length).toBeLessThan(5);
    expect(after.slice(exitAt).some((n) => n.method === 'pty.data')).toBe(false);
    expect(data.map((n) => (n.params as { data: string }).data).join('')).toBe(Array.from({ length: 200 }, (_, i) => `c${i};`).join(''));
  });

  it('pergunta como o humano e vê a mensagem e a mudança de status na lista', async () => {
    const t = await start();
    t.daemon.addFromPreset({ preset: 'fake', name: 'Dev' });
    const c = await connected(t.ui.url, t.ui.token);
    await c.call('ui.subscribe');
    const ask = await c.call('ask', { to: 'Dev', text: 'rode os testes' });
    const id = (ask.result as { id: string }).id;
    const m = await c.note('message', (p) => p.message.id === id);
    expect(m.message).toMatchObject({ kind: 'ask', from: 'Você', to: 'Dev', text: 'rode os testes', status: 'queued' });

    const stop = await c.call('node.stop', { node: t.daemon.nodes()[0]!.ref.node });
    expect(stop.error).toBeUndefined();
    await c.note('pty.exit');
    await c.note('node.state', (p) => p.node.state === 'exited');
    // Alvo saiu: a pergunta falha e a lista mostra.
    await c.note('message', (p) => p.message.id === id && p.message.status === 'failed');
  });

  it('conexões: só nós ligados conversam, o humano fala com todos, e a UI acompanha', async () => {
    const t = await start({ requireConnections: true });
    const lider = t.daemon.addFromPreset({ preset: 'fake', name: 'Líder' }).ref;
    const dev = t.daemon.addFromPreset({ preset: 'fake', name: 'Dev' }).ref;
    const c = new Client(t.ui.url);
    await c.opened();
    const hello = await c.call('ui.hello', { token: t.ui.token });
    expect((hello.result as { connectionsRequired: boolean }).connectionsRequired).toBe(true);
    const sub = await c.call('ui.subscribe');
    expect((sub.result as { connections: unknown[] }).connections).toEqual([]);

    const ask = () => t.daemon.bus.send({ kind: 'ask', from: lider, to: 'Dev', text: 'oi' });
    expect(ask).toThrow(/não conectado/);
    expect(t.daemon.directory.reachable(lider)).toEqual([]);
    expect((await c.call('ask', { to: 'Dev', text: 'do humano' })).error).toBeUndefined();

    const added = await c.call('connection.add', { a: dev.node, b: lider.node });
    const pair = [lider.node, dev.node].sort();
    expect(added.result).toEqual({ connections: [{ a: pair[0], b: pair[1] }] });
    await c.note('connections', (p) => p.connections.length === 1);
    expect(ask().to).toMatchObject({ name: 'Dev' });
    expect(t.daemon.directory.reachable(lider).map((n) => n.ref.name)).toEqual(['Dev']);

    expect((await c.call('connection.add', { a: dev.node, b: dev.node })).error?.message).toMatch(/si mesmo/);
    await c.call('connection.remove', { a: lider.node, b: dev.node });
    await c.note('connections', (p) => p.connections.length === 0);
    expect(ask).toThrow(/não conectado/);
  });

  it('assinatura traz nós e mensagens que já existiam', async () => {
    const t = await start();
    t.daemon.addFromPreset({ preset: 'fake', name: 'Dev' });
    t.daemon.addFromPreset({ preset: 'shell', name: 'Shell', cwd: root! });
    const c = await connected(t.ui.url, t.ui.token);
    await c.call('ask', { to: 'Dev', text: 'oi' });
    const sub = await c.call('ui.subscribe');
    const r = sub.result as { nodes: Array<{ name: string; cwd: string | null }>; messages: Array<{ text: string }> };
    expect(r.nodes.map((n) => n.name)).toEqual(['Dev', 'Shell']);
    expect(r.nodes[1]!.cwd).toBe(root);
    expect(r.messages.map((m) => m.text)).toEqual(['oi']);
  });
});
