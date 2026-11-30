import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { GENERIC_PROFILE } from '@regente/adapters';
import { Daemon, type PtySpawner } from '@regente/daemon';
import { FakePty } from '@regente/daemon/testing';
import type { UiHelloResult, UiNotification, UiSubscribeResult } from '@regente/protocol';
import { afterEach, describe, expect, it } from 'vitest';
import { readUiConnection } from '../main/daemon-process.ts';
import { UiClient, UiRpcError, type ClientStatus, type SocketLike } from './client.ts';

let root: string | undefined;
const daemons: Daemon[] = [];
const clients: UiClient[] = [];
afterEach(async () => {
  for (const c of clients.splice(0)) c.stop();
  for (const d of daemons.splice(0)) await d.stop();
  if (root) rmSync(root, { recursive: true, force: true });
  root = undefined;
});

async function startDaemon(): Promise<{ daemon: Daemon; ptys: FakePty[] }> {
  root ??= mkdtempSync(join(tmpdir(), 'regente-client-'));
  const ptys: FakePty[] = [];
  const spawner: PtySpawner = (_f, _a, opts) => {
    const p = new FakePty(opts);
    ptys.push(p);
    return p;
  };
  const daemon = new Daemon({
    root,
    cliPath: join(root, 'regente.ts'),
    spawner,
    ui: true,
    claudePath: null,
    extraPresets: [
      {
        preset: { id: 'fake', label: 'Fake', needsCwd: false },
        create: ({ cwd }) => ({ profile: GENERIC_PROFILE, spawn: { file: 'fake', args: [], cwd } }),
      },
    ],
  });
  await daemon.start();
  daemons.push(daemon);
  return { daemon, ptys };
}

function client() {
  const sessions: Array<{ hello: UiHelloResult; state: UiSubscribeResult }> = [];
  const notes: UiNotification[] = [];
  const statuses: ClientStatus[] = [];
  const c = new UiClient({
    connection: async () => {
      const conn = readUiConnection(root!);
      if (!conn) throw new Error('daemon fora do ar');
      return conn;
    },
    socket: (url) => new WebSocket(url) as unknown as SocketLike,
    onSession: (hello, state) => sessions.push({ hello, state }),
    onNotification: (n) => notes.push(n),
    onStatus: (s) => statuses.push(s),
    retryMs: 50,
    maxRetryMs: 200,
  });
  clients.push(c);
  c.start();
  return { c, sessions, notes, statuses };
}

async function until<T>(get: () => T | undefined | false, timeoutMs = 5000): Promise<T> {
  const t0 = Date.now();
  for (;;) {
    const v = get();
    if (v) return v;
    if (Date.now() - t0 > timeoutMs) throw new Error('timeout');
    await new Promise((r) => setTimeout(r, 20));
  }
}

describe('UiClient contra o daemon de verdade', () => {
  it('abre sessão, recebe o estado e as notificações, e cria nó', async () => {
    const { daemon, ptys } = await startDaemon();
    daemon.addFromPreset({ preset: 'fake', name: 'Dev' });
    const t = client();
    const s = await until(() => t.sessions[0]);
    expect(s.hello.presets.map((p) => p.id)).toEqual(['claude-code', 'codex', 'shell', 'fake']);
    expect(s.state.nodes.map((n) => n.name)).toEqual(['Dev']);
    await until(() => t.notes.find((n) => n.method === 'pty.snapshot'));
    expect(t.statuses).toContain('open');
    expect(t.c.connected).toBe(true);

    ptys[0]!.emit('oi\r\n');
    await until(() => t.notes.find((n) => n.method === 'pty.data' && n.params.data.includes('oi')));

    const added = await t.c.request<{ name: string }>('node.add', { preset: 'fake', name: 'Revisor' });
    expect(added.name).toBe('Revisor');
    await until(() => t.notes.find((n) => n.method === 'node.added' && n.params.node.name === 'Revisor'));

    const err = await t.c.request('node.add', { preset: 'fake', name: 'Revisor' }).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(UiRpcError);
  });

  it('teclado vai como notificação, sem esperar resposta', async () => {
    const { daemon, ptys } = await startDaemon();
    const info = daemon.addFromPreset({ preset: 'fake', name: 'Dev' });
    const t = client();
    await until(() => t.sessions[0]);
    t.c.notify('pty.input', { node: info.ref.node, data: 'abc' });
    await until(() => ptys[0]!.written.includes('abc'));
  });

  it('reconecta sozinho quando o daemon reinicia (endereço e token novos)', async () => {
    const first = await startDaemon();
    first.daemon.addFromPreset({ preset: 'fake', name: 'Dev' });
    const t = client();
    await until(() => t.sessions[0]);
    const firstUrl = readUiConnection(root!)!.url;

    await first.daemon.stop();
    daemons.splice(daemons.indexOf(first.daemon), 1);
    await until(() => t.statuses.at(-1) === 'closed');
    const pending = await t.c.request('ui.subscribe').catch((e: unknown) => e);
    expect(pending).toBeInstanceOf(UiRpcError);

    const second = await startDaemon();
    second.daemon.addFromPreset({ preset: 'fake', name: 'Outro' });
    const s = await until(() => t.sessions[1]);
    expect(readUiConnection(root!)!.url).not.toBe(firstUrl);
    expect(s.state.nodes.map((n) => n.name)).toEqual(['Outro']);
  });
});
