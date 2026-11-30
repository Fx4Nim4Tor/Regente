import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { GENERIC_PROFILE } from '@regente/adapters';
import { DaemonInfo, decodeInvite, encodeInvite, type UiNotification, type UiSubscribeResult, type UiWorkspace } from '@regente/protocol';
import { daemonInfoFile } from '@regente/storage';
import { afterEach, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import { Daemon } from '../daemon.ts';
import { FakePty } from '../pty/fake-pty.ts';
import type { PtySpawner } from '../pty/manager.ts';

/** C6: compartilhar um workspace entre dois daemons (anfitrião e convidado) na mesma máquina. */

const roots: string[] = [];
const daemons: Daemon[] = [];
const sockets: WebSocket[] = [];
afterEach(async () => {
  for (const s of sockets.splice(0)) s.terminate();
  for (const d of daemons.splice(0)) await d.stop();
  for (const r of roots.splice(0)) rmSync(r, { recursive: true, force: true });
});

async function start(humanName: string) {
  const root = mkdtempSync(join(tmpdir(), 'regente-share-'));
  roots.push(root);
  const ptys: FakePty[] = [];
  const spawner: PtySpawner = (_file, _args, opts) => {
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
    tickMs: 20,
    humanName,
    requireConnections: true,
    extraPresets: [
      {
        preset: { id: 'fake', label: 'Fake', needsCwd: false },
        create: ({ cwd }) => ({ profile: GENERIC_PROFILE, spawn: { file: 'fake', args: [], cwd } }),
      },
    ],
  });
  await daemon.start();
  daemons.push(daemon);
  const info = DaemonInfo.parse(JSON.parse(readFileSync(daemonInfoFile(root), 'utf8')));
  const ui = new Client(info.ui!.url);
  await ui.opened();
  await ui.call('ui.hello', { token: info.ui!.token });
  const sub = (await ui.call('ui.subscribe')).result as UiSubscribeResult;
  return { daemon, ptys, ui, sub, root };
}

type ParamsOf<M extends UiNotification['method']> = Extract<UiNotification, { method: M }>['params'];

class Client {
  readonly ws: WebSocket;
  readonly notes: UiNotification[] = [];
  #replies = new Map<number, { result?: unknown; error?: { code: number; message: string } }>();
  #waiters = new Set<() => void>();
  #id = 1;

  constructor(url: string) {
    this.ws = new WebSocket(url);
    sockets.push(this.ws);
    this.ws.on('message', (raw) => {
      const m = JSON.parse(raw.toString()) as { id?: number; method?: string };
      if (typeof m.id === 'number') this.#replies.set(m.id, m as never);
      else if (m.method) this.notes.push(m as UiNotification);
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

  async until<T>(get: () => T | undefined | false, timeoutMs = 5000): Promise<T> {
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
    return this.until(() => this.#replies.get(id), 10_000);
  }

  async ok<T = unknown>(method: string, params: unknown = {}): Promise<T> {
    const r = await this.call(method, params);
    if (r.error) throw new Error(`${method}: ${r.error.message}`);
    return r.result as T;
  }

  async note<M extends UiNotification['method']>(method: M, pred: (p: ParamsOf<M>) => boolean = () => true): Promise<ParamsOf<M>> {
    const n: UiNotification = await this.until(() => this.notes.find((x) => x.method === method && pred(x.params as ParamsOf<M>)));
    return n.params as ParamsOf<M>;
  }
}

/** Anfitrião com um agente e uma nota no workspace; convidado que entrou com o papel dado. */
async function pair(role: 'view' | 'edit') {
  const host = await start('Ana');
  const guest = await start('Bia');
  const ws = host.sub.active;
  const agent = await host.ui.ok<{ id: string }>('node.add', { ws, preset: 'fake', name: 'Lider', cwd: join(host.root, 'projeto') });
  const note = await host.ui.ok<{ id: string }>('note.add', { ws, title: 'Plano', x: 10, y: 20 });
  await host.ui.ok('note.update', { note: note.id, text: 'passo 1' });
  const invite = await host.daemon.shareHost.invite(ws, role, ['127.0.0.1']);
  const joined = await guest.ui.ok<UiWorkspace>('share.join', { invite: invite.text, name: 'Bia' });
  return { host, guest, ws, agent: agent.id, note: note.id, invite, joined };
}

describe('compartilhar: entrar e ver', () => {
  it('o convidado vê o workspace remoto, o agente (pasta só pelo nome), a nota e a tela ao vivo', async () => {
    const { host, guest, ws, agent, note, joined } = await pair('view');
    expect(joined.id).toBe(ws);
    expect(joined.remote).toEqual({ host: 'Ana', role: 'view', grants: [] });
    const wsList = await guest.ui.note('workspaces', (p) => p.active === ws);
    expect(wsList.active).toBe(ws);
    const added = await guest.ui.note('node.added', (p) => p.node.id === agent);
    expect(added.node.cwd).toBe('projeto');
    expect((await guest.ui.note('note', (p) => p.note.id === note)).note.text).toBe('passo 1');
    expect((await guest.ui.note('layout', (p) => !!p.nodes[note])).nodes[note]).toMatchObject({ x: 10, y: 20 });
    await guest.ui.note('pty.snapshot', (p) => p.node === agent);
    host.ptys[0]!.emit('olá do anfitrião');
    await guest.ui.note('pty.data', (p) => p.node === agent && p.data.includes('olá do anfitrião'));

    // O anfitrião vê quem entrou.
    const st = await host.ui.note('share.status', (p) => p.status.guests.length === 1);
    expect(st.status.guests[0]).toMatchObject({ name: 'Bia', role: 'view' });
    // Nada do caminho do disco no que o convidado recebeu.
    expect(JSON.stringify(guest.ui.notes)).not.toContain(host.root.replace(/\\/g, '\\\\'));
  });

  it('quem só vê não edita nem digita', async () => {
    const { guest, note, agent } = await pair('view');
    expect((await guest.ui.call('note.update', { note, text: 'x' })).error?.message).toMatch(/só para ver/);
    expect((await guest.ui.call('pty.input', { node: agent, data: 'ls\r' })).error?.message).toMatch(/não liberou/);
    expect((await guest.ui.call('node.remove', { node: agent })).error?.message).toMatch(/computador de Ana/);
  });

  it('convite com a chave errada não conecta; revogado também não', async () => {
    const host = await start('Ana');
    const guest = await start('Bia');
    const inv = await host.daemon.shareHost.invite(host.sub.active, 'view', ['127.0.0.1']);
    const bad = encodeInvite({ ...decodeInvite(inv.text), key: 'ab'.repeat(32) });
    expect((await guest.ui.call('share.join', { invite: bad, name: 'Bia' })).error?.message).toMatch(/recusado|conectar/);
    await host.ui.ok('share.stop', { ws: host.sub.active });
    expect((await guest.ui.call('share.join', { invite: inv.text, name: 'Bia' })).error?.message).toMatch(/recusado|conectar/);
  });

  it('parar de compartilhar derruba o convidado e tira o workspace da janela dele', async () => {
    const { host, guest, ws, agent } = await pair('view');
    await guest.ui.note('node.added', (p) => p.node.id === agent);
    await host.ui.ok('share.stop', { ws });
    const left = await guest.ui.note('share.left', (p) => p.ws === ws);
    expect(left.reason).toMatch(/parou de compartilhar/);
    await guest.ui.note('node.removed', (p) => p.id === agent);
    expect(guest.daemon.remotes.has(ws)).toBe(false);
  });
});

describe('compartilhar: editar', () => {
  it('nota, posição e desenho vão e voltam ao vivo', async () => {
    const { host, guest, ws, note } = await pair('edit');
    await guest.ui.note('note', (p) => p.note.id === note);
    await guest.ui.ok('note.update', { note, text: 'passo 2 (Bia)' });
    expect((await host.ui.note('note', (p) => p.note.text === 'passo 2 (Bia)')).note.id).toBe(note);

    await guest.ui.ok('layout.set', { nodes: [{ node: note, x: 300, y: 40, w: 280, h: 240 }], viewport: { x: 0, y: 0, zoom: 1 }, ws });
    expect((await host.ui.note('layout', (p) => p.nodes[note]?.x === 300)).nodes[note]).toMatchObject({ y: 40 });
    await host.ui.ok('layout.set', { nodes: [{ node: note, x: 500, y: 50, w: 280, h: 240 }], viewport: null, ws });
    await guest.ui.note('layout', (p) => p.nodes[note]?.x === 500);

    const drawing = { id: 'd1', kind: 'rect', points: [0, 0, 10, 10] };
    await guest.ui.ok('drawings.set', { ws, drawings: [drawing] });
    expect((await host.ui.note('drawings', (p) => p.ws === ws)).drawings).toEqual([drawing]);

    const created = await guest.ui.ok<{ id: string }>('note.add', { ws, title: 'Da Bia', x: 0, y: 0 });
    expect(host.daemon.notes.get(created.id)?.ws).toBe(ws);
    // Fora do workspace compartilhado não chega.
    const other = await host.ui.ok<UiWorkspace>('workspace.add', { name: 'Privado' });
    expect(guest.ui.notes.some((n) => n.method === 'workspaces' && n.params.workspaces.some((w) => w.id === other.id))).toBe(false);
  });

  it('H35: quem entra para editar digita em todos os terminais (acesso total), sem liberar um a um', async () => {
    const { host, guest, agent } = await pair('edit');
    await guest.ui.note('node.added', (p) => p.node.id === agent);
    await guest.ui.ok('pty.input', { node: agent, data: 'echo oi\r' });
    await guest.ui.until(() => host.ptys[0]!.written.join('').includes('echo oi'));
  });
});

describe('compartilhar: o Claude do convidado', () => {
  it('entra no canvas do anfitrião e troca mensagens com um agente de lá, nos dois sentidos', async () => {
    const { host, guest, ws, agent } = await pair('edit');
    await guest.ui.note('node.added', (p) => p.node.id === agent);
    const mine = await guest.ui.ok<{ id: string; ws: string }>('node.add', { ws, preset: 'fake', name: 'Ajudante' });
    expect(mine.ws).toBe(ws);
    const seen = await host.ui.note('node.added', (p) => p.node.id === mine.id);
    expect(seen.node).toMatchObject({ owner: 'Bia', terminal: false, name: 'Ajudante' });
    // No convidado o agente é dele: digita sem pedir liberação ao anfitrião.
    expect((await guest.ui.note('node.added', (p) => p.node.id === mine.id)).node.local).toBe(true);
    await guest.ui.ok('pty.input', { node: mine.id, data: 'oi' });
    await guest.ui.until(() => guest.ptys.at(-1)!.written.join('').includes('oi'));

    // Sem ligação, não conversam; ligando (pelo convidado), sim.
    await guest.ui.ok('connection.add', { a: mine.id, b: agent });
    await host.ui.note('connections', (p) => p.connections.some((c) => [c.a, c.b].includes(mine.id)));
    await guest.ui.until(() => guest.daemon.directory.connected(mine.id, agent));

    // Convidado → anfitrião (ask) e a resposta volta.
    const gref = guest.daemon.node(mine.id)!.ref;
    const ask = guest.daemon.bus.send({ kind: 'ask', from: gref, to: agent, text: 'qual o plano?' });
    const arrived = await host.ui.until(() => host.daemon.bus.all().find((m) => m.to.kind === 'node' && m.to.node === agent && m.body.text === 'qual o plano?'));
    host.daemon.bus.reply({ from: host.daemon.node(agent)!.ref, corr: arrived.id, text: 'passo 1' });
    const waited = await guest.daemon.bus.wait(ask.id, 5000);
    expect(waited.reply?.text).toBe('passo 1');

    // Anfitrião → convidado (ask) e a resposta volta.
    const hask = host.daemon.bus.send({ kind: 'ask', from: host.daemon.node(agent)!.ref, to: mine.id, text: 'pronto?' });
    const there = await guest.ui.until(() => guest.daemon.bus.all().find((m) => m.to.kind === 'node' && m.to.node === mine.id && m.body.text === 'pronto?'));
    guest.daemon.bus.reply({ from: gref, corr: there.id, text: 'sim' });
    expect((await host.daemon.bus.wait(hask.id, 5000)).reply?.text).toBe('sim');

    // H35: a tela do Claude do convidado chega ao anfitrião, ao vivo, e o anfitrião digita nele.
    await host.ui.note('pty.snapshot', (p) => p.node === mine.id);
    await host.ui.until(() => host.ui.notes.some((n) => n.method === 'node.state' && n.params.node.id === mine.id && n.params.node.terminal));
    guest.ptys.at(-1)!.emit('saida do ajudante');
    await host.ui.note('pty.data', (p) => p.node === mine.id && p.data.includes('saida do ajudante'));
    await host.ui.ok('pty.input', { node: mine.id, data: 'do anfitriao' });
    await guest.ui.until(() => guest.ptys.at(-1)!.written.join('').includes('do anfitriao'));

    // Saindo, o agente dele sai do canvas do anfitrião.
    await guest.ui.ok('share.leave', { ws });
    await host.ui.note('node.removed', (p) => p.id === mine.id);
  });
});

describe('compartilhar: mensagens do humano convidado', () => {
  it('pergunta direta a um agente do anfitrião volta recusada, com o motivo', async () => {
    const { guest, agent } = await pair('edit');
    await guest.ui.note('node.added', (p) => p.node.id === agent);
    const { id } = await guest.ui.ok<{ id: string }>('ask', { to: agent, text: 'oi?' });
    const reply = await guest.ui.until(() => guest.daemon.bus.replyTo(id));
    expect(reply.body.text).toMatch(/Fale pelo seu agente/);
  });
});
