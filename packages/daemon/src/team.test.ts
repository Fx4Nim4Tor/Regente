import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { MAESTRO_CAPABILITIES, TeamSpec, newId, type TeamProposal } from '@regente/protocol';
import { MASTER_SKILL } from '@regente/skills';
import { afterEach, describe, expect, it } from 'vitest';
import { Daemon } from './daemon.ts';
import { FakePty } from './pty/fake-pty.ts';
import type { PtySpawner } from './pty/manager.ts';

const running: Daemon[] = [];
let root: string | null = null;
afterEach(async () => {
  for (const d of running.splice(0)) await d.stop();
  if (root) rmSync(root, { recursive: true, force: true });
  root = null;
});

const ws = newId('workspace');

async function open() {
  const spawned: Array<{ args: string[] }> = [];
  const spawner: PtySpawner = (_file, args, opts) => {
    spawned.push({ args });
    return new FakePty(opts);
  };
  const d = new Daemon({ root: root!, cliPath: join(root!, 'regente.ts'), spawner, claudePath: 'claude', workspace: ws, persistCanvas: true, requireConnections: true });
  await d.start();
  running.push(d);
  // A "janela": recebe a proposta (o modal) e o aviso de que ela saiu.
  const shown: TeamProposal[] = [];
  const gone: string[] = [];
  d.team.addSink({ show: (p) => shown.push(p), gone: (r) => gone.push(r) });
  return { d, spawned, shown, gone };
}

const spec = (over: Record<string, unknown> = {}) =>
  TeamSpec.parse({
    summary: 'Migrar o site',
    agents: [
      { ref: 'a1', name: 'Dev', role: 'Porta as páginas', instructions: 'Porte src/pages para app/.', model: 'sonnet' },
      { ref: 'a2', name: 'QA', role: 'Confere as telas', instructions: 'Compare antes e depois.' },
    ],
    connections: [{ a: 'a1', b: 'a2', lead: 'a1' }],
    notes: [{ ref: 'n1', title: 'Briefing', text: '## Meta\nsite novo', connect: ['self', 'a1', 'a2'] }],
    ...over,
  });

const tick = () => new Promise((r) => setTimeout(r, 10));

describe('Mestre que monta a equipe (H32)', () => {
  it('o preset mestre é Claude com a capacidade de montar equipes e a skill do Mestre no system prompt', async () => {
    root = mkdtempSync(join(tmpdir(), 'regente-team-'));
    const { d, spawned } = await open();
    expect(d.presets().map((p) => p.id)).toContain('mestre');
    const m = d.addFromPreset({ ws, preset: 'mestre', name: 'Mestre', cwd: root });
    expect(m.preset).toBe('mestre');
    expect([...m.capabilities].sort()).toEqual([...MAESTRO_CAPABILITIES].sort());
    expect(m.role).toBe('Mestre');
    const sys = spawned[0]!.args[spawned[0]!.args.indexOf('--append-system-prompt-file') + 1]!;
    expect(readFileSync(sys, 'utf8')).toContain(MASTER_SKILL.slice(0, 60));
    // Agente comum: sem a capacidade.
    const c = d.addFromPreset({ ws, preset: 'claude-code', name: 'Comum', cwd: root });
    expect(c.capabilities).not.toContain('team');
    expect(c.capabilities).toContain('vault');
  });

  it('aprovada: cria agentes com papel, ligações com quem manda, notas ligadas e o lugar de cada um', async () => {
    root = mkdtempSync(join(tmpdir(), 'regente-team-'));
    const { d, shown, gone } = await open();
    const m = d.addFromPreset({ ws, preset: 'mestre', name: 'Mestre', cwd: root });
    d.setLayout([{ node: m.ref.node, x: 100, y: 50, w: 560, h: 360 }], null, ws);
    const result = d.proposeTeam(m.ref.node, spec(), 5000);
    await tick();
    expect(shown).toHaveLength(1);
    expect(shown[0]).toMatchObject({ ws, master: m.ref.node, masterName: 'Mestre' });
    expect(await d.team.decide(shown[0]!.req, 'approved')).toBe(true);
    const r = await result;
    expect(r.decision).toBe('approved');
    expect(gone).toEqual([shown[0]!.req]);
    const dev = d.nodes().find((n) => n.ref.node === r.created['a1'])!;
    const qa = d.nodes().find((n) => n.ref.node === r.created['a2'])!;
    expect(dev).toMatchObject({ preset: 'claude-code', role: 'Porta as páginas', model: 'sonnet' });
    expect(qa.role).toBe('Confere as telas');
    // Papel e instruções no MD do agente (o Claude lê como memória; você edita no painel).
    const papel = readFileSync(join(root, 'agents', dev.ref.node, '.claude', 'rules', 'papel.md'), 'utf8');
    expect(papel).toContain('# Seu papel neste workspace: Porta as páginas');
    expect(papel).toContain('Porte src/pages para app/.');
    // Dev manda no QA; ninguém manda no Dev: o Mestre manda nele. O QA não fica sob o Mestre.
    expect(d.linkLead(dev.ref.node, qa.ref.node)).toBe(dev.ref.node);
    expect(d.linkLead(m.ref.node, dev.ref.node)).toBe(m.ref.node);
    expect(d.directory.connected(m.ref.node, qa.ref.node)).toBe(false);
    // A nota, com o texto, ligada aos três.
    const note = d.notes.get(r.notes['n1']!)!;
    expect(note.text).toBe('## Meta\nsite novo');
    for (const id of [m.ref.node, dev.ref.node, qa.ref.node]) expect(d.directory.connected(note.id, id)).toBe(true);
    // À direita do Mestre, sem se sobrepor.
    const lay = d.layout().nodes;
    expect(lay[dev.ref.node]!.x).toBeGreaterThanOrEqual(100 + 560);
    expect(lay[qa.ref.node]!.x).toBeGreaterThan(lay[dev.ref.node]!.x + 500);
    expect(lay[note.id]!.y).toBeGreaterThan(lay[dev.ref.node]!.y + 300);
  });

  it('H39: com FilmCraft e PhotoCraft: o instalado entra junto, ligado a quem usa; o outro instala e entra ao terminar', async () => {
    root = mkdtempSync(join(tmpdir(), 'regente-team-'));
    const { d, shown } = await open();
    // O FilmCraft já está no computador; o PhotoCraft não (a "instalação" só marca como instalado).
    const have = new Set<string>(['filmcraft']);
    const inst = d.crafts.installer as unknown as { installed: (a: string) => unknown; install: (a: string) => Promise<unknown> };
    inst.installed = (a) => (have.has(a) ? { app: a, version: '1.0.0', dir: root } : null);
    inst.install = async (a) => {
      await tick();
      have.add(a);
      return { app: a, version: '1.0.0', dir: root };
    };
    const m = d.addFromPreset({ ws, preset: 'mestre', name: 'Mestre', cwd: root });
    d.setLayout([{ node: m.ref.node, x: 0, y: 0, w: 560, h: 360 }], null, ws);
    const result = d.proposeTeam(
      m.ref.node,
      spec({
        crafts: [
          { ref: 'c1', app: 'filmcraft', connect: ['a1'] },
          { ref: 'c2', app: 'photocraft' },
        ],
      }),
      5000,
    );
    await tick();
    await d.team.decide(shown[0]!.req, 'approved');
    const r = await result;
    const film = d.crafts.get(r.crafts!['c1']!)!;
    expect(film).toMatchObject({ app: 'filmcraft', ws });
    expect(d.directory.connected(film.id, r.created['a1']!)).toBe(true);
    expect(d.layout().nodes[film.id]!.y).toBeGreaterThan(d.layout().nodes[r.notes['n1']!]!.y);
    expect(r.installing).toEqual(['c2']);
    // Ao terminar de instalar, o PhotoCraft aparece ligado ao Mestre (ninguém foi indicado).
    await expect.poll(() => d.crafts.all().find((c) => c.app === 'photocraft'), { timeout: 3000 }).toBeTruthy();
    const photo = d.crafts.all().find((c) => c.app === 'photocraft')!;
    expect(d.directory.connected(photo.id, m.ref.node)).toBe(true);
    expect(d.layout().nodes[photo.id]!.x).toBeGreaterThan(d.layout().nodes[film.id]!.x);
  });

  it('H40: o Mestre vê o workspace inteiro e aproveita o que existe (liga e dá papel novo) sem recriar', async () => {
    root = mkdtempSync(join(tmpdir(), 'regente-team-'));
    const { d, shown } = await open();
    const m = d.addFromPreset({ ws, preset: 'mestre', name: 'Mestre', cwd: root });
    // Um agente e uma nota que o humano já tinha posto (não ligados ao Mestre).
    const designer = d.addFromPreset({ ws, preset: 'claude-code', name: 'Designer', cwd: root });
    const nota = d.notes.add({ ws, title: 'Ideias', text: 'x', by: 'Você' });
    const seen = d.teamShow(m.ref.node);
    expect(seen.agents.map((a) => [a.name, a.self, a.mine])).toEqual([
      ['Mestre', true, false],
      ['Designer', false, false],
    ]);
    expect(seen.notes).toEqual([{ id: nota.id, title: 'Ideias' }]);

    // Um id que não está no workspace é recusado na hora.
    await expect(d.proposeTeam(m.ref.node, TeamSpec.parse({ summary: 's', connections: [{ a: 'self', b: 'n_01M8P8PHDYABFZYXD8VW4F595V' }] }), 5000)).rejects.toThrow(/desconhecida/);

    const result = d.proposeTeam(
      m.ref.node,
      TeamSpec.parse({
        summary: 'Aproveitar o Designer',
        agents: [{ ref: 'a1', name: 'Dev', role: 'Implementa', instructions: 'Faça.' }],
        connections: [
          { a: 'self', b: designer.ref.node, lead: 'self' },
          { a: designer.ref.node, b: 'a1', lead: designer.ref.node },
        ],
        notes: [],
        update: [{ id: designer.ref.node, role: 'Líder de design', instructions: 'Coordene o Dev nas telas.' }],
      }),
      5000,
    );
    await tick();
    await d.team.decide(shown[0]!.req, 'approved');
    const r = await result;
    expect(r.updated).toEqual([designer.ref.node]);
    expect(d.nodes().length).toBe(3);
    expect(d.nodes().find((n) => n.ref.node === designer.ref.node)!.role).toBe('Líder de design');
    const papel = readFileSync(join(root, 'agents', designer.ref.node, '.claude', 'rules', 'papel.md'), 'utf8');
    expect(papel).toContain('# Seu papel neste workspace: Líder de design');
    expect(papel).toContain('Coordene o Dev nas telas.');
    expect(d.linkLead(m.ref.node, designer.ref.node)).toBe(m.ref.node);
    expect(d.linkLead(designer.ref.node, r.created['a1']!)).toBe(designer.ref.node);
    // O Dev é liderado pelo Designer: não fica também sob o Mestre.
    expect(d.directory.connected(m.ref.node, r.created['a1']!)).toBe(false);
  });

  it('cancelada ou sem resposta: nada é criado; editada: só o que ficou', async () => {
    root = mkdtempSync(join(tmpdir(), 'regente-team-'));
    const { d, shown } = await open();
    const m = d.addFromPreset({ ws, preset: 'mestre', name: 'Mestre', cwd: root });
    const before = d.nodes().length;

    const no = d.proposeTeam(m.ref.node, spec(), 5000);
    await tick();
    await d.team.decide(shown[0]!.req, 'rejected');
    expect((await no).decision).toBe('rejected');
    expect(d.nodes()).toHaveLength(before);

    const late = await d.proposeTeam(m.ref.node, spec(), 30);
    expect(late.decision).toBe('timeout');
    expect(d.nodes()).toHaveLength(before);
    expect(d.team.pending()).toEqual([]);

    const ed = d.proposeTeam(m.ref.node, spec(), 5000);
    await tick();
    const edited = TeamSpec.parse({ ...spec(), agents: [spec().agents[0]], connections: [], notes: [] });
    await d.team.decide(shown[2]!.req, 'edited', edited);
    const r = await ed;
    expect(r.decision).toBe('edited');
    expect(Object.keys(r.created)).toEqual(['a1']);
    expect(d.nodes()).toHaveLength(before + 1);
  });

  it('recusa na hora: proposta com problemas, sem janela, uma de cada vez, e tirar o que não é dele', async () => {
    root = mkdtempSync(join(tmpdir(), 'regente-team-'));
    const { d, shown } = await open();
    const m = d.addFromPreset({ ws, preset: 'mestre', name: 'Mestre', cwd: root });
    const other = d.addFromPreset({ ws, preset: 'claude-code', name: 'Dev', cwd: root });
    await expect(d.proposeTeam(m.ref.node, spec(), 5000)).rejects.toThrow(/já existe um agente chamado Dev/);
    await expect(d.proposeTeam(m.ref.node, spec({ agents: [], connections: [], notes: [], remove: [other.ref.node] }), 5000)).rejects.toThrow(/não é um agente criado por você/);
    const one = d.proposeTeam(m.ref.node, spec({ agents: [{ ref: 'a1', name: 'Novo', role: 'r', instructions: 'i' }], connections: [], notes: [] }), 5000);
    await tick();
    await expect(d.proposeTeam(m.ref.node, spec({ agents: [{ ref: 'a1', name: 'Outro', role: 'r', instructions: 'i' }], connections: [], notes: [] }), 5000)).rejects.toThrow(/esperando o humano/);
    await d.team.decide(shown[0]!.req, 'approved');
    const created = (await one).created['a1']!;
    // O que ele criou, ele tira (com a aprovação de novo).
    const rm = d.proposeTeam(m.ref.node, spec({ agents: [], connections: [], notes: [], remove: [created] }), 5000);
    await tick();
    await d.team.decide(shown[1]!.req, 'approved');
    expect((await rm).removed).toEqual([created]);
    expect(d.nodes().some((n) => n.ref.node === created)).toBe(false);
  });

  it('ao reabrir: o Mestre continua Mestre e os agentes dele, com o papel', async () => {
    root = mkdtempSync(join(tmpdir(), 'regente-team-'));
    let { d, shown } = await open();
    const m = d.addFromPreset({ ws, preset: 'mestre', name: 'Mestre', cwd: root });
    const p = d.proposeTeam(m.ref.node, spec({ agents: [spec().agents[0]], connections: [], notes: [] }), 5000);
    await tick();
    await d.team.decide(shown[0]!.req, 'approved');
    const dev = (await p).created['a1']!;
    await d.stop();
    running.splice(0);
    ({ d, shown } = await open());
    const m2 = d.nodes().find((n) => n.ref.node === m.ref.node)!;
    expect(m2.preset).toBe('mestre');
    expect(m2.capabilities).toContain('team');
    expect(d.nodes().find((n) => n.ref.node === dev)!.role).toBe('Porta as páginas');
    // E ainda pode tirar o agente que criou antes de reabrir.
    const rm = d.proposeTeam(m.ref.node, spec({ agents: [], connections: [], notes: [], remove: [dev] }), 5000);
    await tick();
    await d.team.decide(shown[0]!.req, 'approved');
    expect((await rm).removed).toEqual([dev]);
  });
});

describe('cofre do workspace no daemon (H32)', () => {
  it('cada resposta vira uma linha no resumo da conversa; o resumo do agente vai junto; o agente recebe o mapa do cofre', async () => {
    root = mkdtempSync(join(tmpdir(), 'regente-team-'));
    const { d, spawned } = await open();
    const a = d.addFromPreset({ ws, preset: 'claude-code', name: 'Ana', cwd: root });
    const b = d.addFromPreset({ ws, preset: 'claude-code', name: 'Beto', cwd: root });
    d.connect(a.ref.node, b.ref.node);
    const ask = d.bus.send({ kind: 'ask', from: a.ref, to: 'Beto', text: 'Revise o login\ndetalhes...' });
    d.bus.reply({ from: b.ref, corr: ask.id, text: 'Revisado: 2 problemas em auth.ts', status: 'ok' });
    const page = `conversas/${ask.created_at.slice(0, 7)}/${ask.thread}.md`;
    const v = d.vault(ws);
    const text = v.read(page).text;
    expect(text).toContain('# Conversa de Ana com Beto');
    expect(text).toContain('**Ana** pediu: Revise o login → **Beto**: Revisado: 2 problemas em auth.ts');
    expect(v.read(page).page.summary).toBe('Revise o login');
    // O índice já mostra a conversa; a página nova do agente aparece no próximo início dele.
    v.write('decisoes/2026-11-29-login.md', '# Login\n\nManter JWT.', { author: 'Beto' });
    expect(existsSync(join(v.dir, 'index.md'))).toBe(true);
    await d.restartNode(a.ref.node);
    const rules = join(root, 'agents', a.ref.node, '.claude', 'rules');
    mkdirSync(rules, { recursive: true });
    const cofre = readFileSync(join(rules, 'cofre.md'), 'utf8');
    expect(cofre).toContain('decisoes/2026-11-29-login.md — Manter JWT.');
    expect(spawned.length).toBeGreaterThan(2);
  });
});
