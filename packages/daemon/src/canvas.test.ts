import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { GENERIC_PROFILE } from '@regente/adapters';
import { newId } from '@regente/protocol';
import { parseTemplate, readCanvas } from '@regente/storage';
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

describe('gravação do canvas', () => {
  it('grava sem bloquear e só os workspaces que mudaram; o que falta sai no stop', async () => {
    root = mkdtempSync(join(tmpdir(), 'regente-save-'));
    const { daemon: d } = await open();
    const api = d.addWorkspace({ name: 'API' });
    d.addFromPreset({ ws, preset: 'fake', name: 'Dev' });
    const fileOf = (w: string) => join(root!, 'workspaces', w, 'workspace.json');
    await expect.poll(() => existsSync(fileOf(ws)) && existsSync(fileOf(api.id)), { timeout: 5000 }).toBe(true);
    await expect.poll(() => readCanvas(root!, ws).canvas?.nodes.length, { timeout: 5000 }).toBe(1);
    const apiBefore = statSync(fileOf(api.id)).mtimeMs;
    const wsBefore = statSync(fileOf(ws)).mtimeMs;
    await new Promise((r) => setTimeout(r, 50));

    // Só o workspace principal muda: o arquivo do API fica como estava.
    d.addFromPreset({ ws, preset: 'fake', name: 'Revisor' });
    await expect.poll(() => readCanvas(root!, ws).canvas?.nodes.length, { timeout: 5000 }).toBe(2);
    expect(statSync(fileOf(ws)).mtimeMs).toBeGreaterThan(wsBefore);
    expect(statSync(fileOf(api.id)).mtimeMs).toBe(apiBefore);

    // Mudança ainda no debounce: o stop grava antes de sair.
    d.addFromPreset({ ws: api.id, preset: 'fake', name: 'Novo' });
    await close(d);
    expect(readCanvas(root, api.id).canvas!.nodes.map((n) => n.name)).toEqual(['Novo']);
  });
});

describe('modelo de workspace (C3)', () => {
  it('exporta sem nada pessoal e importa com agentes novos na pasta de quem importa', async () => {
    root = mkdtempSync(join(tmpdir(), 'regente-tpl-'));
    const { daemon: d } = await open();
    const api = d.addWorkspace({ name: 'API', folder: join(root, 'meu-projeto') });
    d.updateWorkspace(api.id, { color: 4 });
    const lider = d.addFromPreset({ ws: api.id, preset: 'fake', name: 'Líder', cwd: join(root, 'segredo') });
    const dev = d.addFromPreset({ ws: api.id, preset: 'fake', name: 'Dev' });
    const note = d.addNote({ ws: api.id, x: 5, y: 6, title: 'Plano' });
    d.notes.update(note.id, { text: '- revisar login' }, 'Você');
    d.connect(lider.ref.node, dev.ref.node);
    d.connect(dev.ref.node, note.id);
    d.setLayout([{ node: lider.ref.node, x: 10, y: 20, w: 600, h: 400 }], { x: 1, y: 2, zoom: 0.5 }, api.id);
    d.setDrawings([{ id: 'r1', kind: 'rect', points: [0, 0, 5, 5] }], api.id);

    const t = d.exportWorkspace(api.id);
    const text = JSON.stringify(t);
    expect(text).not.toContain(root.replace(/\\/g, '\\\\'));
    expect(text).not.toMatch(/"[nwo]_[0-9A-Z]{26}"/); // nenhum id de nó, workspace ou nota
    expect(t).toMatchObject({ kind: 'regente-workspace', v: 1, name: 'API', color: 4, viewport: { x: 1, y: 2, zoom: 0.5 } });
    expect(t.agents).toEqual([
      { ref: 'a1', name: 'Líder', preset: 'fake', layout: { x: 10, y: 20, w: 600, h: 400 } },
      { ref: 'a2', name: 'Dev', preset: 'fake' },
    ]);
    expect(t.notes).toEqual([{ ref: 'n1', title: 'Plano', text: '- revisar login', layout: { x: 5, y: 6, w: 280, h: 240 } }]);
    expect(t.connections.map((c) => [...c].sort())).toEqual([['a1', 'a2'], ['a2', 'n1']]);

    // Outra pessoa importa: outra pasta, um tipo de agente que ela não tem vira aviso.
    const other = { ...t, agents: [...t.agents, { ref: 'a3', name: 'Codex', preset: 'nao-instalado' }] };
    const folder = join(root, 'pasta-dela');
    const { workspace, warnings } = d.importWorkspace(other, { folder });
    expect(warnings).toEqual([expect.stringMatching(/não criei Codex/)]);
    expect(workspace).toMatchObject({ name: 'API', color: 4, folder, parent: null });
    const mine = d.nodes().filter((n) => n.ref.ws === workspace.id);
    expect(mine.map((n) => [n.ref.name, n.cwd])).toEqual([
      ['Líder', folder],
      ['Dev', folder],
    ]);
    expect(mine.map((n) => n.ref.node)).not.toContain(lider.ref.node);
    const newNote = d.notes.of(workspace.id)[0]!;
    expect(newNote).toMatchObject({ text: '- revisar login', updatedBy: null });
    const pairs = d.connections().filter(([a]) => mine.some((n) => n.ref.node === a) || a === newNote.id);
    expect(pairs).toHaveLength(2);
    expect(d.drawings()[workspace.id]).toEqual([{ id: 'r1', kind: 'rect', points: [0, 0, 5, 5] }]);
    expect(d.layout().nodes[mine[0]!.ref.node]).toEqual({ x: 10, y: 20, w: 600, h: 400 });
  });

  it('recusa arquivo que não é modelo, com mensagem legível', () => {
    expect(() => parseTemplate('{"a":1}')).toThrow(/não é um modelo de workspace/);
    expect(() => parseTemplate('nada')).toThrow(/não é JSON/);
    const base = { kind: 'regente-workspace', v: 1, name: 'X', color: 0, agents: [], notes: [], drawings: [], viewport: null };
    expect(() => parseTemplate(JSON.stringify({ ...base, connections: [['a1', 'n9']] }))).toThrow(/ligação para item inexistente/);
    expect(parseTemplate(JSON.stringify({ ...base, connections: [] })).name).toBe('X');
  });
});

describe('anexos e portais (C4, C5)', () => {
  it('voltam ao reabrir, entram no modelo (anexo pequeno embutido) e a ligação vale', async () => {
    root = mkdtempSync(join(tmpdir(), 'regente-anexos-'));
    const src = join(root, 'specs.txt');
    writeFileSync(src, 'especificação');
    const first = await open();
    const d = first.daemon;
    const dev = d.addFromPreset({ preset: 'fake', name: 'Dev' });
    const a = d.addAttachment({ path: src, x: 10, y: 20 });
    expect(a).toMatchObject({ name: 'specs.txt', kind: 'text', size: Buffer.byteLength('especificação') });
    const portal = d.addPortal({ x: 0, y: 0, w: 800, h: 560, url: 'https://exemplo.dev/', device: 'iphone' });
    d.connect(dev.ref.node, a.id);
    d.connect(dev.ref.node, portal.id);
    await close(d);

    const second = await open();
    const e = second.daemon;
    expect(second.warnings).toEqual([]);
    expect(e.attachments.all()).toEqual([a]);
    expect(e.attachments.readText(a)).toBe('especificação');
    expect(e.portals.all()).toEqual([portal]);
    expect(e.layout().nodes[a.id]).toEqual({ x: 10, y: 20, w: 420, h: 340 });
    expect(e.connections()).toHaveLength(2);

    const t = e.exportWorkspace(ws);
    expect(t.attachments).toEqual([{ ref: 'f1', name: 'specs.txt', kind: 'text', data: Buffer.from('especificação').toString('base64'), layout: { x: 10, y: 20, w: 420, h: 340 } }]);
    expect(t.portals).toEqual([expect.objectContaining({ ref: 'p1', url: 'https://exemplo.dev/', device: 'iphone' })]);
    const { workspace } = e.importWorkspace(t, { name: 'Cópia' });
    const copy = e.attachments.of(workspace.id)[0]!;
    expect(copy.id).not.toBe(a.id);
    expect(e.attachments.readText(copy)).toBe('especificação');
    expect(e.portals.of(workspace.id)).toEqual([expect.objectContaining({ url: 'https://exemplo.dev/', device: 'iphone' })]);

    // Apagar o anexo apaga a cópia e as ligações.
    const file = e.attachments.pathOf(a);
    e.attachments.remove(a.id);
    expect(existsSync(file)).toBe(false);
    expect(e.connections().some(([x, y]) => x === a.id || y === a.id)).toBe(false);
  });

  it('H10: pasta de downloads nasce ligada ao navegador e ao agente que o usava; volta ao reabrir', async () => {
    root = mkdtempSync(join(tmpdir(), 'regente-pasta-'));
    const dl = join(root, 'downloads');
    mkdirSync(dl);
    const first = await open();
    const d = first.daemon;
    const dev = d.addFromPreset({ preset: 'fake', name: 'Dev' });
    const portal = d.addPortal({ x: 0, y: 0, w: 800, h: 560, url: 'https://exemplo.dev/' });
    const pair = (a: string, b: string) => d.connections().some(([x, y]) => (x === a && y === b) || (x === b && y === a));

    // Você baixou (nenhum agente usando o navegador): só a ligação com o navegador.
    const mine = d.addFolder({ portal: portal.id, path: dl, x: 900, y: 0 });
    expect(pair(mine.id, portal.id)).toBe(true);
    expect(pair(mine.id, dev.ref.node)).toBe(false);

    // O agente pediu um comando que baixou: a pasta nova (a do mesmo navegador é trocada) liga aos dois.
    let answer: ((r: { ok: boolean; output: string }) => void) | null = null;
    const off = d.portalBroker.addSink((req) => {
      answer = (r) => d.portalBroker.result(req, r);
    });
    const running = d.portalCommand(portal.id, { cmd: 'browser', script: 'download "Relatório"' }, dev.ref.node);
    const theirs = d.addFolder({ portal: portal.id, path: dl, x: 900, y: 0 });
    answer!({ ok: true, output: 'downloaded' });
    await running;
    off();
    expect(d.folders.all()).toEqual([theirs]);
    expect(pair(theirs.id, portal.id)).toBe(true);
    expect(pair(theirs.id, dev.ref.node)).toBe(true);
    expect(d.layout().nodes[theirs.id]).toEqual({ x: 900, y: 0, w: 300, h: 260 });
    await close(d);

    const second = await open();
    expect(second.daemon.folders.all()).toEqual([theirs]);
    expect(second.daemon.connections()).toHaveLength(2);
  });

  it('H17: apagar pela UI e desfazer volta tudo com o mesmo id, lugar, texto, arquivo e ligações', async () => {
    root = mkdtempSync(join(tmpdir(), 'regente-desfazer-'));
    const src = join(root, 'specs.txt');
    writeFileSync(src, 'especificação');
    const dl = join(root, 'dl');
    mkdirSync(dl);
    const { daemon: d } = await open();
    const dev = d.addFromPreset({ preset: 'fake', name: 'Dev' });
    const lider = d.addFromPreset({ preset: 'fake', name: 'Líder' });
    const note = d.addNote({ x: 10, y: 20, title: 'Plano' });
    d.notes.update(note.id, { text: '- revisar' }, null);
    const a = d.addAttachment({ path: src, x: 400, y: 0 });
    const portal = d.addPortal({ x: 0, y: 600, w: 800, h: 560, url: 'https://exemplo.dev/' });
    const folder = d.addFolder({ portal: portal.id, path: dl, x: 900, y: 600 });
    d.setLayout([{ node: dev.ref.node, x: 5, y: 6, w: 500, h: 300 }], null);
    for (const x of [lider.ref.node, note.id, a.id]) d.connect(dev.ref.node, x);
    const ids = [dev.ref.node, note.id, a.id, portal.id, folder.id];
    const before = { layout: d.layout().nodes, links: d.connections().length };

    for (const id of ids) expect(await d.trashItem(id)).toBe(true);
    expect(d.node(dev.ref.node)).toBeUndefined();
    expect(d.notes.get(note.id)).toBeUndefined();
    expect(d.connections()).toEqual([]);
    // O arquivo do anexo continua até a lixeira esquecer.
    expect(existsSync(d.attachments.pathOf(a))).toBe(true);

    expect(d.restoreItems(ids).sort()).toEqual([...ids].sort());
    expect(d.node(dev.ref.node)?.ref.name).toBe('Dev');
    expect(d.notes.get(note.id)?.text).toBe('- revisar');
    expect(d.attachments.readText(d.attachments.get(a.id)!)).toBe('especificação');
    expect(d.portals.get(portal.id)?.url).toBe('https://exemplo.dev/');
    expect(d.folders.get(folder.id)?.portal).toBe(portal.id);
    expect(d.connections()).toHaveLength(before.links);
    for (const id of ids) expect(d.layout().nodes[id]).toEqual(before.layout[id]);
    // Já voltou: não volta de novo; id desconhecido não faz nada.
    expect(d.restoreItems(ids)).toEqual([]);
    expect(await d.trashItem('o_00000000000000000000000000')).toBe(false);
  });

  it('modelo não escreve anexo fora da pasta dele', () => {
    const base = { kind: 'regente-workspace', v: 1, name: 'X', color: 0, agents: [], notes: [], connections: [], drawings: [], viewport: null };
    expect(() => parseTemplate(JSON.stringify({ ...base, attachments: [{ ref: 'f1', name: '..\\..\\evil.txt', kind: 'text', data: '' }] }))).toThrow(/nome de arquivo inválido/);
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
    await expect(d.addFloor({ name: 'X', parent: d.workspace })).rejects.toThrow(/pasta do projeto/);
    d.updateWorkspace(d.workspace, { folder: join(repo, 'app') });
    const floor = await d.addFloor({ name: 'Correção do Login', parent: ws });
    expect(floor).toMatchObject({ parent: ws, branch: 'regente/correcao-do-login', worktree: join(root, 'floors', floor.id) });
    expect(floor.folder).toBe(join(root, 'floors', floor.id, 'app'));
    expect(existsSync(join(floor.folder!, 'a.txt'))).toBe(true);
    // Segundo andar com o mesmo nome: branch com sufixo.
    expect((await d.addFloor({ name: 'Correção do Login', parent: ws })).branch).toBe('regente/correcao-do-login-2');
    await expect(d.addFloor({ name: 'Y', parent: floor.id })).rejects.toThrow(/andar não tem andares/);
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

describe('imagens nas notas (D4)', () => {
  it('colada ou do disco: arquivo no workspace, volta ao reabrir, o agente ligado recebe o caminho; tirar apaga', async () => {
    root = mkdtempSync(join(tmpdir(), 'regente-noteimg-'));
    const first = await open();
    const d = first.daemon;
    const note = d.addNote({ x: 0, y: 0, title: 'Tela' });
    const png = join(root!, 'print.png');
    writeFileSync(png, Buffer.from('89504e47', 'hex'));
    d.addNoteImage({ note: note.id, path: png });
    const withTwo = d.addNoteImage({ note: note.id, data: Buffer.from('gif').toString('base64'), name: 'a/b\\colada.gif' });
    expect(withTwo.images.map((i) => i.name)).toEqual(['print.png', 'colada.gif']);
    expect(() => d.addNoteImage({ note: note.id, path: join(root!, 'regente.ts'), name: 'x.exe' })).toThrow(/só imagens/);
    const paths = withTwo.images.map((i) => d.noteImagePath(withTwo, i));
    for (const p of paths) expect(existsSync(p)).toBe(true);
    await close(d);

    const second = await open();
    const e = second.daemon;
    const back = e.notes.get(note.id)!;
    expect(back.images.map((i) => i.name)).toEqual(['print.png', 'colada.gif']);
    const r = await e.callAsHuman(1, 'note.read', { note: 'Tela' });
    expect((r as { result: { images: string[] } }).result.images).toEqual(paths);
    e.removeNoteImage(note.id, back.images[0]!.id);
    expect(existsSync(paths[0]!)).toBe(false);
    e.notes.remove(note.id);
    expect(existsSync(paths[1]!)).toBe(false);
  });
});

describe('ligação "um manda e o outro obedece" (H20)', () => {
  it('volta ao reabrir, ao desfazer e no modelo; o arquivo antigo ([a, b]) continua valendo', async () => {
    root = mkdtempSync(join(tmpdir(), 'regente-lead-'));
    const first = await open();
    const lider = first.daemon.addFromPreset({ preset: 'fake', name: 'Líder' }).ref;
    const dev = first.daemon.addFromPreset({ preset: 'fake', name: 'Dev' }).ref;
    const rev = first.daemon.addFromPreset({ preset: 'fake', name: 'Revisor' }).ref;
    first.daemon.connect(lider.node, dev.node);
    first.daemon.connect(lider.node, rev.node);
    expect(() => first.daemon.setLinkLead(dev.node, rev.node, dev.node)).toThrow(/não estão ligados/);
    expect(() => first.daemon.setLinkLead(lider.node, dev.node, rev.node)).toThrow(/um dos dois/);
    first.daemon.setLinkLead(lider.node, dev.node, lider.node);
    expect(first.daemon.linkLead(dev.node, lider.node)).toBe(lider.node);

    // Modelo: a ligação leva quem manda (por referência).
    const t = first.daemon.exportWorkspace(ws);
    const leadLink = t.connections.find((c) => c.length === 3)!;
    expect(leadLink[2]).toEqual({ lead: t.agents.find((a) => a.name === 'Líder')!.ref });
    await close(first.daemon);

    const saved = readCanvas(root, ws).canvas!;
    const [x, y] = [lider.node, dev.node].sort();
    expect(saved.connections).toContainEqual([x, y, { lead: lider.node }]);
    expect(saved.connections).toContainEqual([lider.node, rev.node].sort());

    const second = await open();
    const d = second.daemon;
    expect(d.linkLead(lider.node, dev.node)).toBe(lider.node);
    expect(d.linkLead(lider.node, rev.node)).toBeNull();
    // O seguidor não manda aviso ao líder; pergunta pode.
    const devRef = d.node(dev.node)!.ref;
    expect(() => d.bus.send({ kind: 'say', from: devRef, to: 'Líder', text: 'faça' })).toThrow(/você segue Líder/);
    expect(d.bus.send({ kind: 'ask', from: devRef, to: 'Líder', text: 'qual pasta?' }).kind).toBe('ask');

    // Apagar o Dev e desfazer: a ligação volta com o mesmo modo.
    expect(await d.trashItem(dev.node)).toBe(true);
    expect(d.restoreItems([dev.node])).toEqual([dev.node]);
    expect(d.linkLead(lider.node, dev.node)).toBe(lider.node);

    // Importar o modelo cria a ligação com o líder novo.
    const { workspace } = d.importWorkspace(t, { folder: root });
    const mine = d.nodes().filter((n) => n.ref.ws === workspace.id);
    const [nl, nd] = ['Líder', 'Dev'].map((name) => mine.find((n) => n.ref.name === name)!.ref.node);
    expect(d.linkLead(nl!, nd!)).toBe(nl);
  });
});

describe('automações (H21)', () => {
  it('liga só a agentes, manda pelo barramento com o nome dela, volta ao reabrir e ao desfazer', async () => {
    root = mkdtempSync(join(tmpdir(), 'regente-auto-'));
    const first = await open();
    const d = first.daemon;
    const dev = d.addFromPreset({ preset: 'fake', name: 'Dev' }).ref;
    const rev = d.addFromPreset({ preset: 'fake', name: 'Revisor' }).ref;
    const note = d.addNote({ x: 0, y: 0, title: 'Plano' });
    const a = d.addAutomation({ x: 50, y: 60 });
    expect(() => d.connect(a.id, note.id)).toThrow(/só a agentes/);
    d.connect(a.id, dev.node);
    d.connect(a.id, rev.node);
    d.automations.update(a.id, { name: 'Revisão', trigger: { kind: 'turn-end', from: dev.node }, to: rev.node, text: 'Revise: {resposta}', enabled: true });

    d.automations.turnEnded(dev.node, 'login pronto');
    const m = d.bus.all().at(-1)!;
    expect(m).toMatchObject({ kind: 'ask', to: { node: rev.node }, from: { kind: 'human', via: 'Revisão' } });
    expect(m.body.text).toBe('Revise: login pronto');
    // Sem ligação, o Revisor não recebe mais.
    d.disconnect(a.id, rev.node);
    expect(d.automations.run(a.id).runs.at(-1)).toMatchObject({ ok: false, note: 'Revisor não está ligado ao bloco' });
    d.connect(a.id, rev.node);
    await close(d);

    const second = await open();
    const e = second.daemon;
    expect(e.automations.get(a.id)).toMatchObject({ name: 'Revisão', enabled: true, to: rev.node, rounds: 0, runs: [] });
    expect(e.layout().nodes[a.id]).toMatchObject({ x: 50, y: 60 });
    expect(e.connections()).toHaveLength(2);
    expect(await e.trashItem(a.id)).toBe(true);
    expect(e.automations.has(a.id)).toBe(false);
    expect(e.connections()).toHaveLength(0);
    expect(e.restoreItems([a.id])).toEqual([a.id]);
    expect(e.automations.get(a.id)?.name).toBe('Revisão');
    expect(e.connections()).toHaveLength(2);
  });
});

describe('apps de criação (H25)', () => {
  it('o item volta ao reabrir, com o lugar, o projeto e a ligação ao agente', async () => {
    root = mkdtempSync(join(tmpdir(), 'regente-craft-'));
    // Um FilmCraft "instalado" (o instalador grava isto depois de conferir o zip).
    const dir = join(root, 'apps', 'filmcraft', '0.20.1');
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'filmcraft.exe'), '');
    writeFileSync(join(root, 'apps', 'filmcraft', 'current.json'), JSON.stringify({ app: 'filmcraft', version: '0.20.1', dir, installedAt: '2026-11-28' }));
    const first = await open();
    const d = first.daemon;
    const dev = d.addFromPreset({ preset: 'fake', name: 'Editor' }).ref;
    const c = d.addCraft({ app: 'filmcraft', x: 40, y: 50 });
    expect(() => d.connect(c.id, d.addNote({ x: 0, y: 0, title: 'N' }).id)).toThrow(/só a agentes/);
    d.connect(c.id, dev.node);
    d.crafts.update(c.id, { project: 'C:/v/corte.fcproj' });
    await close(d);

    const e = (await open()).daemon;
    expect(e.crafts.ui(c.id)).toMatchObject({ app: 'filmcraft', project: 'C:/v/corte.fcproj', running: false, starting: false, error: null });
    expect(e.layout().nodes[c.id]).toMatchObject({ x: 40, y: 50, w: 1282, h: 756 });
    expect(e.connections()).toHaveLength(1);
  });
});
