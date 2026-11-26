import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { GENERIC_PROFILE } from '@regente/adapters';
import { newId } from '@regente/protocol';
import { readCanvas } from '@regente/storage';
import { afterEach, describe, expect, it } from 'vitest';
import { Daemon, claudeSessionExists } from './daemon.ts';
import { FakePty } from './pty/fake-pty.ts';
import type { PtySpawner } from './pty/manager.ts';

/** L4 (docs/PLANO-LAYOUT-CANVAS.md): fechar e abrir o app devolve o mesmo canvas. */

let root: string | undefined;
const running: Daemon[] = [];
afterEach(async () => {
  for (const d of running.splice(0)) await d.stop();
  if (root) rmSync(root, { recursive: true, force: true });
  root = undefined;
});

const ws = newId('workspace');

async function open(): Promise<{ daemon: Daemon; warnings: string[]; spawned: FakePty[] }> {
  const spawned: FakePty[] = [];
  const spawner: PtySpawner = (_file, _args, opts) => {
    const p = new FakePty(opts);
    spawned.push(p);
    return p;
  };
  const daemon = new Daemon({
    root: root!,
    cliPath: join(root!, 'regente.ts'),
    spawner,
    claudePath: null,
    workspace: ws,
    persistCanvas: true,
    requireConnections: true,
    extraPresets: [
      {
        preset: { id: 'fake', label: 'Fake', needsCwd: false },
        create: ({ cwd }) => ({ profile: GENERIC_PROFILE, spawn: { file: 'fake', args: [], cwd } }),
      },
    ],
  });
  const warnings = await daemon.start();
  running.push(daemon);
  return { daemon, warnings, spawned };
}

async function close(d: Daemon): Promise<void> {
  running.splice(running.indexOf(d), 1);
  await d.stop();
}

describe('canvas salvo e recriado ao reabrir', () => {
  it('nós (mesmo id e nome), ligações, layout e enquadramento voltam; o que você parou não', async () => {
    root = mkdtempSync(join(tmpdir(), 'regente-canvas-'));
    const first = await open();
    const lider = first.daemon.addFromPreset({ preset: 'fake', name: 'Líder', cwd: root }).ref;
    const dev = first.daemon.addFromPreset({ preset: 'fake', name: 'Dev' }).ref;
    const velho = first.daemon.addFromPreset({ preset: 'fake', name: 'Velho' }).ref;
    first.daemon.connect(lider.node, dev.node);
    first.daemon.connect(lider.node, velho.node);
    first.daemon.setLayout(
      [
        { node: lider.node, x: 10, y: 20, w: 600, h: 400 },
        { node: dev.node, x: 700, y: 20, w: 560, h: 360 },
        { node: 'n_00000000000000000000000000', x: 0, y: 0, w: 1, h: 1 },
      ],
      { x: -30, y: 40, zoom: 0.8 },
    );
    await first.daemon.stopNode(velho.node);
    await close(first.daemon);

    const saved = readCanvas(root, ws).canvas!;
    expect(saved.nodes.map((n) => n.name)).toEqual(['Líder', 'Dev']);
    expect(saved.connections).toEqual([[lider.node, dev.node].sort()]);

    const second = await open();
    expect(second.warnings).toEqual([]);
    const nodes = second.daemon.nodes();
    expect(nodes.map((n) => [n.ref.node, n.ref.name])).toEqual([
      [lider.node, 'Líder'],
      [dev.node, 'Dev'],
    ]);
    expect(nodes[0]!.cwd).toBe(root);
    expect(second.spawned).toHaveLength(2);
    expect(second.daemon.connections()).toEqual([[lider.node, dev.node].sort()]);
    expect(second.daemon.layout()).toEqual({
      nodes: { [lider.node]: { x: 10, y: 20, w: 600, h: 400 }, [dev.node]: { x: 700, y: 20, w: 560, h: 360 } },
      viewports: { [ws]: { x: -30, y: 40, zoom: 0.8 } },
    });
    // A ligação recriada vale como regra: Líder ainda fala com Dev.
    expect(second.daemon.bus.send({ kind: 'ask', from: nodes[0]!.ref, to: 'Dev', text: 'oi' }).to).toMatchObject({ name: 'Dev' });
  });

  it('nó que não dá para recriar vira aviso, e o resto abre', async () => {
    root = mkdtempSync(join(tmpdir(), 'regente-canvas-'));
    const [ok, gone] = [newId('node'), newId('node')];
    mkdirSync(join(root, 'workspaces', ws), { recursive: true });
    const canvas = {
      schemaVersion: 1,
      id: ws,
      nodes: [
        { id: gone, name: 'Sumiu', preset: 'preset-que-nao-existe-mais', cwd: null },
        { id: ok, name: 'Dev', preset: 'fake', cwd: null },
      ],
      connections: [[ok, gone]],
      viewport: null,
    };
    writeFileSync(join(root, 'workspaces', ws, 'workspace.json'), JSON.stringify(canvas));
    const { daemon, warnings } = await open();
    expect(warnings).toEqual([expect.stringMatching(/não recriei Sumiu: preset desconhecido/)]);
    expect(daemon.nodes().map((n) => n.ref.node)).toEqual([ok]);
    expect(daemon.connections()).toEqual([]);
  });
});

describe('remover agente (C1)', () => {
  it('tira do canvas, das ligações e do arquivo, mesmo com o processo preso', { timeout: 15_000 }, async () => {
    root = mkdtempSync(join(tmpdir(), 'regente-rm-'));
    const first = await open();
    const d = first.daemon;
    const a = d.addFromPreset({ preset: 'fake', name: 'Preso' }).ref;
    const b = d.addFromPreset({ preset: 'fake', name: 'Dev' }).ref;
    d.connect(a.node, b.node);
    first.spawned[0]!.stuck = true;
    const removed: string[] = [];
    d.onNodeRemoved((id) => removed.push(id));
    await d.removeNode(a.node);
    expect(removed).toEqual([a.node]);
    expect(d.nodes().map((n) => n.ref.name)).toEqual(['Dev']);
    expect(d.connections()).toEqual([]);
    expect(d.layout().nodes[a.node]).toBeUndefined();
    // O nome fica livre de novo.
    expect(d.addFromPreset({ preset: 'fake', name: 'Preso' }).ref.node).not.toBe(a.node);
    await close(d);
    expect(readCanvas(root, ws).canvas!.nodes.map((n) => n.id)).not.toContain(a.node);
  });
});

describe('workspaces (L7)', () => {
  it('cada workspace tem seus nós, notas, desenhos e enquadramento; tudo volta ao reabrir, no workspace aberto', async () => {
    root = mkdtempSync(join(tmpdir(), 'regente-ws-'));
    const first = await open();
    const d = first.daemon;
    const a = d.addFromPreset({ preset: 'fake', name: 'Dev' }).ref;
    d.setLayout([], { x: 1, y: 2, zoom: 1 });
    const api = d.addWorkspace({ name: 'API', folder: root });
    expect(api).toMatchObject({ name: 'API', color: 1, folder: root, parent: null });
    expect(d.workspace).toBe(api.id); // o novo fica aberto
    // Mesmo nome em outro workspace pode; a pasta padrão é a do projeto.
    const b = d.addFromPreset({ preset: 'fake', name: 'Dev' });
    expect(b.ref.ws).toBe(api.id);
    expect(b.cwd).toBe(root);
    const note = d.addNote({ x: 0, y: 0, title: 'Plano' });
    expect(note.ws).toBe(api.id);
    d.setDrawings([{ id: 'd1', kind: 'rect', points: [0, 0, 10, 10] }]);
    d.setLayout([], { x: 5, y: 6, zoom: 0.5 });
    expect(() => d.connect(a.node, b.ref.node)).toThrow(/mesmo workspace/);
    d.connect(b.ref.node, note.id);
    d.updateWorkspace(api.id, { name: 'Backend', color: 5 });
    await close(d);

    const second = await open();
    const e = second.daemon;
    expect(second.warnings).toEqual([]);
    expect(e.workspace).toBe(api.id);
    expect(e.workspaces().map((w) => [w.name, w.color])).toEqual([
      ['Regente', 0],
      ['Backend', 5],
    ]);
    expect(e.nodes().map((n) => [n.ref.name, n.ref.ws])).toEqual([
      ['Dev', ws],
      ['Dev', api.id],
    ]);
    expect(e.notes.all().map((n) => [n.title, n.ws])).toEqual([['Plano', api.id]]);
    expect(e.drawings()).toEqual({ [api.id]: [{ id: 'd1', kind: 'rect', points: [0, 0, 10, 10] }] });
    expect(e.layout().viewports).toEqual({ [ws]: { x: 1, y: 2, zoom: 1 }, [api.id]: { x: 5, y: 6, zoom: 0.5 } });
    expect(e.connections()).toEqual([[b.ref.node, note.id].sort()]);

    // Remover: encerra os agentes, tira notas e ligações; o aberto volta a ser outro.
    await e.removeWorkspace(api.id);
    expect(e.workspaces().map((w) => w.id)).toEqual([ws]);
    expect(e.workspace).toBe(ws);
    expect(e.notes.all()).toEqual([]);
    expect(e.connections()).toEqual([]);
    await expect(e.removeWorkspace(ws)).rejects.toThrow(/único workspace/);
    await close(e);
    const third = await open();
    expect(third.daemon.nodes().map((n) => n.ref.ws)).toEqual([ws]);
  });

  it.skipIf(!hasGit())('andar = worktree do git num branch novo; recusa remover com mudanças e mantém o branch', async () => {
    root = mkdtempSync(join(tmpdir(), 'regente-floor-'));
    const repo = join(root, 'projeto');
    mkdirSync(join(repo, 'app'), { recursive: true });
    const git = (...args: string[]) => execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8' }).trim();
    git('init', '-q');
    writeFileSync(join(repo, 'app', 'a.txt'), 'a\n');
    git('add', '.');
    git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'inicio');

    const { daemon: d } = await open();
    await expect(Promise.resolve().then(() => d.addWorkspace({ name: 'X', parent: d.workspace }))).rejects.toThrow(/pasta do projeto/);
    d.updateWorkspace(d.workspace, { folder: join(repo, 'app') });
    const floor = d.addWorkspace({ name: 'Correção do Login', parent: ws });
    expect(floor).toMatchObject({ parent: ws, branch: 'regente/correcao-do-login', worktree: join(root, 'floors', floor.id) });
    expect(floor.folder).toBe(join(root, 'floors', floor.id, 'app'));
    expect(existsSync(join(floor.folder!, 'a.txt'))).toBe(true);
    // Segundo andar com o mesmo nome: branch com sufixo.
    expect(d.addWorkspace({ name: 'Correção do Login', parent: ws }).branch).toBe('regente/correcao-do-login-2');
    expect(() => d.addWorkspace({ name: 'Y', parent: floor.id })).toThrow(/andar não tem andares/);
    await expect(d.removeWorkspace(ws)).rejects.toThrow(/remova os andares/);

    const agent = d.addFromPreset({ ws: floor.id, preset: 'fake', name: 'Dev' });
    expect(agent.cwd).toBe(floor.folder);
    writeFileSync(join(floor.folder!, 'novo.txt'), 'x');
    await expect(d.removeWorkspace(floor.id)).rejects.toThrow(/mudanças não salvas/);
    rmSync(join(floor.folder!, 'novo.txt'));
    d.openWorkspace(floor.id);
    expect(await d.removeWorkspace(floor.id)).toEqual({});
    expect(existsSync(floor.worktree!)).toBe(false);
    expect(git('branch', '--list', 'regente/correcao-do-login')).toContain('regente/correcao-do-login');
    expect(d.workspace).toBe(ws);
  });
});

function hasGit(): boolean {
  try {
    execFileSync('git', ['--version']);
    return true;
  } catch {
    return false;
  }
}

describe('sessão do Claude Code para retomar', () => {
  it('existe só se houver o .jsonl em projects/<pasta>/', () => {
    root = mkdtempSync(join(tmpdir(), 'regente-claude-'));
    const id = '6f1c2f7e-0b7a-4d6e-9a59-1b0a3c3f2a10';
    expect(claudeSessionExists(id, root)).toBe(false);
    mkdirSync(join(root, 'projects', 'C--proj'), { recursive: true });
    writeFileSync(join(root, 'projects', 'C--proj', `${id}.jsonl`), '{}\n');
    expect(claudeSessionExists(id, root)).toBe(true);
    expect(claudeSessionExists('../../etc', root)).toBe(false);
  });
});
