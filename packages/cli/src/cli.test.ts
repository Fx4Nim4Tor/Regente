import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AgentProfile } from '@regente/adapters';
import { Daemon } from '@regente/daemon';
import { ExitCode, MAESTRO_CAPABILITIES, newId } from '@regente/protocol';
import { FAKEAGENT_MAIN } from '@regente/testkit';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { parseDuration, run, type CliIO } from './commands.ts';

/** CLI de verdade contra um daemon de verdade, num pipe de verdade. */

const CLI_MAIN = fileURLToPath(new URL('./main.ts', import.meta.url));
const WS = newId('workspace');

let root: string;
let daemon: Daemon;
let tokens: Record<string, { node: string; token: string }>;

beforeEach(async () => {
  root = mkdtempSync(join(tmpdir(), 'regente-cli-'));
  daemon = new Daemon({ root, cliPath: CLI_MAIN, timings: { inferAfterMs: 500 } });
  await daemon.start();
  tokens = {};
  for (const name of ['Líder', 'Dev', 'QA']) {
    const { info, token } = daemon.addExternalNode({ name, ws: WS, preset: 'external' });
    tokens[name] = { node: info.ref.node, token };
  }
});

afterEach(async () => {
  await daemon.stop();
  rmSync(root, { recursive: true, force: true });
});

interface Result {
  code: ExitCode;
  out: string;
  err: string;
}

const humanEnv = () => ({ REGENTE_HOME: root });
const agentEnv = (name: string) => ({
  REGENTE_HOME: join(root, 'nao-usado'),
  REGENTE_NODE_ID: tokens[name]!.node,
  REGENTE_TOKEN: tokens[name]!.token,
  REGENTE_SOCK: daemon.socketPath,
});

async function cli(argv: string[], env: Record<string, string>, stdin = ''): Promise<Result> {
  let out = '';
  let err = '';
  const io: CliIO = {
    env,
    stdout: (s) => (out += s),
    stderr: (s) => (err += s),
    readStdin: async () => stdin,
    readFile: (p) => (p === 'spec.md' ? 'conteúdo do arquivo' : (() => { throw new Error('nope'); })()),
  };
  const code = await run(argv, io);
  return { code, out, err };
}

/** Responde automaticamente as mensagens de um nó externo (como um agente faria). */
async function answerOnce(name: string, reply: (text: string) => string, status = 'ok'): Promise<void> {
  const r = await cli(['inbox', 'wait', '--timeout', '10s', '--json'], agentEnv(name));
  const m = JSON.parse(r.out) as { id: string; body: { text: string } };
  await cli(['reply', m.id, reply(m.body.text), '--status', status], agentEnv(name));
}

describe('regente (humano)', () => {
  it('whoami e list pelo daemon.json', async () => {
    const who = await cli(['whoami'], humanEnv());
    expect(who).toMatchObject({ code: ExitCode.OK });
    expect(who.out).toContain('(human)');
    const list = await cli(['list'], humanEnv());
    expect(list.out).toContain('you: user (human)');
    for (const n of ['Líder', 'Dev', 'QA']) expect(list.out).toContain(n);
    const json = JSON.parse((await cli(['list', '--json'], humanEnv())).out) as { peers: unknown[] };
    expect(json.peers).toHaveLength(3);
  });

  it('humano não pode responder nem declarar estado', async () => {
    const r = await cli(['reply', newId('message'), 'x'], humanEnv());
    expect(r.code).toBe(ExitCode.PERMISSION_DENIED);
    expect((await cli(['status', 'idle'], humanEnv())).code).toBe(ExitCode.PERMISSION_DENIED);
  });
});

describe('regente (agentes)', () => {
  it('ask espera a resposta: corpo no stdout, metadados no stderr', async () => {
    const asking = cli(['ask', 'Dev', 'rode', 'os', 'testes', '--timeout', '10s'], agentEnv('Líder'));
    await answerOnce('Dev', (t) => `feito: ${t}`);
    const r = await asking;
    expect(r).toMatchObject({ code: ExitCode.OK, out: 'feito: rode os testes\n' });
    expect(r.err).toMatch(/asked Dev \(m_\w+\)/);
    expect(r.err).toMatch(/reply from Dev/);
  });

  it('resposta com --status error sai com 8', async () => {
    const asking = cli(['ask', 'Dev', 'impossível', '--timeout', '10s'], agentEnv('Líder'));
    await answerOnce('Dev', () => 'não deu', 'error');
    expect(await asking).toMatchObject({ code: ExitCode.REMOTE_ERROR, out: 'não deu\n' });
  });

  it('timeout sai com 3 e ensina a esperar de novo; wait pega a resposta tardia', async () => {
    const r = await cli(['ask', 'Dev', 'demorado', '--timeout', '300ms'], agentEnv('Líder'));
    expect(r.code).toBe(ExitCode.TIMEOUT);
    const id = /regente wait (m_\w+)/.exec(r.err)![1]!;
    await answerOnce('Dev', () => 'enfim');
    expect(await cli(['wait', id, '--timeout', '5s'], agentEnv('Líder'))).toMatchObject({ code: ExitCode.OK, out: 'enfim\n' });
  });

  it('--no-wait e say imprimem só o id; inbox lista e lê', async () => {
    const a = await cli(['ask', 'Dev', 'depois', '--no-wait'], agentEnv('Líder'));
    const s = await cli(['say', 'Dev', 'fyi'], agentEnv('Líder'));
    for (const r of [a, s]) expect(r.out).toMatch(/^m_[0-9A-Z]{26}\n$/);
    const list = await cli(['inbox', '--unread'], agentEnv('Dev'));
    expect(list.out).toContain(a.out.trim());
    expect(list.out).toContain('fyi');
    const read = await cli(['inbox', 'read', a.out.trim()], agentEnv('Dev'));
    expect(read.out).toBe('depois\n');
    expect(read.err).toContain(`regente reply ${a.out.trim()}`);
  });

  it('texto por --stdin e --file', async () => {
    const viaStdin = await cli(['say', 'Dev', '--stdin'], agentEnv('Líder'), 'do stdin\n');
    const viaFile = await cli(['say', 'Dev', '--file', 'spec.md'], agentEnv('Líder'));
    const inbox = (await cli(['inbox', 'list'], agentEnv('Dev'))).out;
    expect([viaStdin.code, viaFile.code]).toEqual([0, 0]);
    expect(inbox).toContain('do stdin');
    expect(inbox).toContain('conteúdo do arquivo');
  });

  it('ask --batch pergunta em paralelo e devolve JSON', async () => {
    const asking = cli(['ask', '--batch', '{"Dev":"a","QA":"b"}', '--timeout', '10s'], agentEnv('Líder'));
    await Promise.all([answerOnce('Dev', (t) => `dev:${t}`), answerOnce('QA', (t) => `qa:${t}`)]);
    const r = await asking;
    expect(r.code).toBe(ExitCode.OK);
    expect(JSON.parse(r.out)).toMatchObject([
      { name: 'Dev', status: 'replied', body: 'dev:a' },
      { name: 'QA', status: 'replied', body: 'qa:b' },
    ]);
  });
});

describe('regente orders e ligação líder/seguidor (H20)', () => {
  it('o seguidor não manda aviso ao líder; o líder vê as ordens e as respostas; list mostra quem manda', async () => {
    daemon.connect(tokens['Líder']!.node, tokens['Dev']!.node);
    daemon.setLinkLead(tokens['Líder']!.node, tokens['Dev']!.node, tokens['Líder']!.node);
    expect((await cli(['list'], agentEnv('Dev'))).out).toMatch(/Líder\t\S+\texternal\tleads you/);
    expect((await cli(['list'], agentEnv('Líder'))).out).toMatch(/Dev\t\S+\texternal\tyou lead/);

    const say = await cli(['say', 'Líder', 'faça isso'], agentEnv('Dev'));
    expect(say.code).toBe(ExitCode.PERMISSION_DENIED);
    expect(say.err).toMatch(/você segue Líder/);

    expect((await cli(['orders'], agentEnv('Líder'))).out).toMatch(/no orders/);
    const order = (await cli(['ask', 'Dev', 'rode os testes', '--no-wait'], agentEnv('Líder'))).out.trim();
    await answerOnce('Dev', () => 'passaram 12');
    const orders = await cli(['orders', '--json'], agentEnv('Líder'));
    const list = JSON.parse(orders.out) as { orders: Array<{ id: string; to: string; progress: string; reply: string | null }> };
    expect(list.orders).toEqual([expect.objectContaining({ id: order, to: 'Dev', progress: 'replied', reply: 'passaram 12' })]);
    // Sem liderar o QA, a ordem a ele só aparece com --all.
    await cli(['ask', 'QA', 'oi', '--no-wait'], agentEnv('Líder'));
    expect(JSON.parse((await cli(['orders', '--json'], agentEnv('Líder'))).out).orders).toHaveLength(1);
    expect(JSON.parse((await cli(['orders', '--all', '--json'], agentEnv('Líder'))).out).orders).toHaveLength(2);
  });
});

describe('regente note (L6)', () => {
  it('agente só vê, lê e escreve notas ligadas a ele; o humano vê todas', async () => {
    const plano = daemon.notes.add({ ws: WS, title: 'Plano', text: '- tarefa 1' });
    daemon.notes.add({ ws: WS, title: 'Segredo do QA', text: 'x' });
    daemon.connect(tokens['Dev']!.node, plano.id);

    expect((await cli(['note'], agentEnv('Dev'))).out).toBe('Plano\t10 chars\t-\n');
    expect((await cli(['note', 'list'], agentEnv('Líder'))).out).toBe('no connected notes\n');
    expect((await cli(['note', 'list', '--json'], humanEnv())).out).toContain('Segredo do QA');

    const read = await cli(['note', 'read', 'plano'], agentEnv('Dev'));
    expect(read).toMatchObject({ code: ExitCode.OK, out: '- tarefa 1\n' });
    const hidden = await cli(['note', 'read', 'Segredo do QA'], agentEnv('Dev'));
    expect(hidden.code).toBe(ExitCode.TARGET_NOT_FOUND);
    expect(hidden.err).toMatch(/não ligada/);

    expect(await cli(['note', 'append', 'Plano', '--stdin'], agentEnv('Dev'), '- tarefa 2')).toMatchObject({ code: ExitCode.OK });
    expect(daemon.notes.find('Plano')).toMatchObject({ text: '- tarefa 1\n- tarefa 2', updatedBy: 'Dev' });
    expect(await cli(['note', 'write', 'Plano', 'tudo', 'feito'], agentEnv('Dev'))).toMatchObject({ code: ExitCode.OK, err: 'wrote Plano (10 chars)\n' });
    expect(daemon.notes.find('Plano')?.text).toBe('tudo feito');
    // Item de lista ("- ...") é texto, não opção.
    expect(await cli(['note', 'append', 'Plano', '- item novo'], agentEnv('Dev'))).toMatchObject({ code: ExitCode.OK });
    expect(daemon.notes.find('Plano')?.text).toBe('tudo feito\n- item novo');
    expect((await cli(['note', 'write', 'Plano', 'x'], agentEnv('Líder'))).code).toBe(ExitCode.TARGET_NOT_FOUND);
  });
});

describe('regente vault e regente team (H32)', () => {
  it('o cofre do workspace: gravar, acrescentar, listar, ler e procurar; o humano não tem cofre pela CLI', async () => {
    expect(await cli(['vault', 'write', 'decisoes/2026-11-29-db.md', '--stdin'], agentEnv('Dev'), '# Banco\n\nUsar Postgres 16.')).toMatchObject({ code: ExitCode.OK });
    expect((await cli(['vault', 'append', 'memoria/dev.md', '- testes com vitest'], agentEnv('Dev'))).code).toBe(ExitCode.OK);
    const list = await cli(['vault'], agentEnv('QA'));
    expect(list.out).toContain('decisoes/2026-11-29-db.md\tUsar Postgres 16.');
    expect(list.out).toContain('index.md');
    expect((await cli(['vault', 'read', 'memoria/dev.md'], agentEnv('QA'))).out).toContain('- testes com vitest');
    const found = await cli(['vault', 'search', 'postgres'], agentEnv('QA'));
    expect(found.out).toBe('decisoes/2026-11-29-db.md\tBanco\n  Usar Postgres 16.\n');
    expect((await cli(['vault', 'write', 'index.md', 'x'], agentEnv('Dev'))).code).toBe(ExitCode.REJECTED);
    expect((await cli(['vault', 'read', '../workspace.json'], agentEnv('Dev'))).code).toBe(ExitCode.REJECTED);
    expect((await cli(['vault'], humanEnv())).code).toBe(ExitCode.PERMISSION_DENIED);
  });

  it('team propose: só o Mestre; espera o humano; aprovada cria, cancelada não', async () => {
    const { info, token } = daemon.addExternalNode({ name: 'Mestre', ws: WS, preset: 'external', capabilities: MAESTRO_CAPABILITIES });
    const env = { ...agentEnv('Dev'), REGENTE_NODE_ID: info.ref.node, REGENTE_TOKEN: token };
    const spec = JSON.stringify({ summary: 'Só o briefing', notes: [{ ref: 'n1', title: 'Briefing', text: '## Meta', connect: ['self'] }] });
    expect((await cli(['team', 'propose', '--stdin'], agentEnv('Dev'), spec)).code).toBe(ExitCode.PERMISSION_DENIED);
    // Sem a janela aberta, ninguém aprova: erro claro.
    const closed = await cli(['team', 'propose', '--stdin'], env, spec);
    expect(closed.code).toBe(ExitCode.REJECTED);
    expect(closed.err).toMatch(/precisa estar aberto/);
    const decisions: Array<'approved' | 'rejected'> = ['approved', 'rejected'];
    daemon.team.addSink({ show: (p) => void daemon.team.decide(p.req, decisions.shift()!), gone: () => {} });
    const ok = await cli(['team', 'propose', '--stdin'], env, spec);
    expect(ok.code).toBe(ExitCode.OK);
    expect(ok.out).toMatch(/^decision: approved\nnote n1: o_/);
    expect(ok.err).toMatch(/waiting for the human/);
    const note = daemon.notes.find('Briefing')!;
    expect(daemon.directory.connected(note.id, info.ref.node)).toBe(true);
    const no = await cli(['team', 'propose', '--stdin'], env, spec.replace('Briefing', 'Outro'));
    expect(no.code).toBe(ExitCode.REJECTED);
    expect(no.out).toMatch(/decision: rejected/);
    expect(daemon.notes.find('Outro')).toBeUndefined();
    expect((await cli(['team', 'propose', '--stdin'], env, '{ruim')).code).toBe(ExitCode.USAGE);
  });
});

describe('regente portal (C4)', () => {
  it('só portais ligados; o comando vai à janela e a resposta volta; sem janela, erro claro', async () => {
    const site = daemon.portals.add({ ws: WS, url: 'https://exemplo.dev/', title: 'Site' });
    daemon.portals.add({ ws: WS, url: 'https://interno.dev/', title: 'Interno' });
    daemon.connect(tokens['Dev']!.node, site.id);

    // Sem janela aberta: erro de "outro lado".
    const closed = await cli(['portal', 'Site', 'read'], agentEnv('Dev'));
    expect(closed.code).toBe(ExitCode.REMOTE_ERROR);
    expect(closed.err).toMatch(/precisa estar aberto/);

    // Janela de mentira: responde ao que o agente pede.
    const seen: unknown[] = [];
    const off = daemon.portalBroker.addSink((req, portal, command) => {
      seen.push({ portal, command });
      const output = command.cmd === 'read' ? 'Olá da página' : command.cmd === 'screenshot' ? Buffer.from('PNG!').toString('base64') : 'ok';
      daemon.portalBroker.result(req, { ok: command.cmd !== 'click', output: command.cmd === 'click' ? 'nada com o seletor #x' : output });
    });
    try {
      expect((await cli(['portal'], agentEnv('Dev'))).out).toBe('Site\tdesktop\thttps://exemplo.dev/\n');
      expect((await cli(['portal', 'list'], agentEnv('Líder'))).out).toBe('no connected portals\n');
      expect(await cli(['portal', 'site', 'read'], agentEnv('Dev'))).toMatchObject({ code: ExitCode.OK, out: 'Olá da página\n' });
      expect((await cli(['portal', 'Site', 'open', 'exemplo.dev/login'], agentEnv('Dev'))).code).toBe(ExitCode.OK);
      expect(seen.at(-1)).toEqual({ portal: site.id, command: { cmd: 'open', url: 'https://exemplo.dev/login' } });
      expect(await cli(['portal', 'Site', 'type', '#email', 'eu@exemplo.dev'], agentEnv('Dev'))).toMatchObject({ code: ExitCode.OK });
      expect(seen.at(-1)).toEqual({ portal: site.id, command: { cmd: 'type', selector: '#email', text: 'eu@exemplo.dev' } });

      // Captura: o PNG vira arquivo e o agente recebe o caminho.
      const shot = await cli(['portal', 'Site', 'screenshot'], agentEnv('Dev'));
      expect(shot.code).toBe(ExitCode.OK);
      expect(readFileSync(shot.out.trim(), 'utf8')).toBe('PNG!');

      const miss = await cli(['portal', 'Site', 'click', '#x'], agentEnv('Dev'));
      expect(miss).toMatchObject({ code: ExitCode.REMOTE_ERROR });
      expect(miss.err).toMatch(/nada com o seletor/);
      // Portal não ligado: mesmo erro de inexistente.
      expect((await cli(['portal', 'Interno', 'read'], agentEnv('Dev'))).code).toBe(ExitCode.TARGET_NOT_FOUND);
      expect((await cli(['portal', 'Site'], agentEnv('Dev'))).code).toBe(ExitCode.USAGE);
    } finally {
      off();
    }
  });
});

describe('regente android (E4)', () => {
  it('aparelho opcional quando só há um; roteiro com aspas; capturas viram arquivos; navegador recusa', async () => {
    const phone = daemon.portals.add({ ws: WS, url: 'about:blank', title: 'Pixel', device: 'android', avd: 'Pixel_7' });
    const site = daemon.portals.add({ ws: WS, url: 'https://exemplo.dev/', title: 'Loja' });
    daemon.connect(tokens['Dev']!.node, phone.id);
    daemon.connect(tokens['Dev']!.node, site.id);
    const seen: unknown[] = [];
    const off = daemon.portalBroker.addSink((req, portal, command) => {
      seen.push({ portal, command });
      const script = command.cmd === 'android' ? command.script : '';
      const output = script === 'screenshot' ? `[[regente-image:${Buffer.from('JPG!').toString('base64')}]]` : script.startsWith('tap 9') ? 'error: nothing on screen matches "9"' : `tela depois de: ${script}`;
      daemon.portalBroker.result(req, { ok: !script.startsWith('tap 9'), output });
    });
    try {
      // E5: no próximo prompt, o agente fica sabendo do Android pelo hook (uma vez só).
      const hook = await cli(['hook', 'UserPromptSubmit'], agentEnv('Dev'), '{"prompt":"oi"}');
      expect(JSON.parse(hook.out)).toEqual({ hookSpecificOutput: { hookEventName: 'UserPromptSubmit', additionalContext: expect.stringContaining('"Pixel" is now connected to you') } });
      expect((await cli(['hook', 'UserPromptSubmit'], agentEnv('Dev'), '{"prompt":"de novo"}')).out).toBe('');
      expect((await cli(['hook', 'UserPromptSubmit'], agentEnv('QA'), '{}')).out).toBe('');

      expect((await cli(['android'], agentEnv('Dev'))).out).toBe('Pixel\n');
      expect((await cli(['android', 'list'], agentEnv('Líder'))).out).toMatch(/no Android connected/);
      // `guide` responde sem ir à janela.
      expect((await cli(['android', 'guide'], agentEnv('Dev'))).out).toMatch(/^# Using the Android simulator in Regente/);
      // Sem nome: o único Android ligado. Na primeira vez, um agente sem a skill recebe o guia junto.
      const first = await cli(['android', 'type', '1', 'olá mundo'], agentEnv('Dev'));
      expect(first.code).toBe(ExitCode.OK);
      expect(first.out).toMatch(/^# Using the Android simulator[\s\S]*\n---\ntela depois de: type 1 "olá mundo"\n$/);
      expect(seen.at(-1)).toEqual({ portal: phone.id, command: { cmd: 'android', script: 'type 1 "olá mundo"' } });
      expect(await cli(['android', 'type', '1', 'olá mundo'], agentEnv('Dev'))).toMatchObject({ code: ExitCode.OK, out: 'tela depois de: type 1 "olá mundo"\n' });
      expect(seen.at(-1)).toEqual({ portal: phone.id, command: { cmd: 'android', script: 'type 1 "olá mundo"' } });
      // Com nome, --quiet e do.
      await cli(['android', 'Pixel', 'do', 'tap 1; key enter', '--quiet'], agentEnv('Dev'));
      expect(seen.at(-1)).toEqual({ portal: phone.id, command: { cmd: 'android', script: 'tap 1; key enter', quiet: true } });
      const shot = await cli(['android', 'screenshot'], agentEnv('Dev'));
      expect(readFileSync(shot.out.trim(), 'utf8')).toBe('JPG!');
      expect(shot.out.trim()).toMatch(/\.png$|\.jpg$/);
      const miss = await cli(['android', 'tap', '9'], agentEnv('Dev'));
      expect(miss.code).toBe(ExitCode.REMOTE_ERROR);
      expect(miss.out).toMatch(/nothing on screen matches/);
      // Roteiro do Android num navegador: recusado antes de ir à janela.
      expect((await cli(['android', 'Loja', 'read'], agentEnv('Dev'))).code).toBe(ExitCode.USAGE);
    } finally {
      off();
    }
  });
});

describe('regente browser (F3)', () => {
  it('portal opcional quando só há um; roteiro com aspas; aviso pelo hook; Android recusa', async () => {
    const site = daemon.portals.add({ ws: WS, url: 'http://localhost:3000/', title: 'Painel' });
    const phone = daemon.portals.add({ ws: WS, url: 'about:blank', title: 'Moto', device: 'android', avd: 'Moto' });
    daemon.connect(tokens['QA']!.node, site.id);
    daemon.connect(tokens['QA']!.node, phone.id);
    const seen: unknown[] = [];
    const off = daemon.portalBroker.addSink((req, portal, command) => {
      seen.push({ portal, command });
      const script = command.cmd === 'browser' ? command.script : '';
      const output = script === 'screenshot' ? `[[regente-image:${Buffer.from('JPG!').toString('base64')}]]` : `página depois de: ${script}`;
      daemon.portalBroker.result(req, { ok: true, output });
    });
    try {
      const hook = await cli(['hook', 'UserPromptSubmit'], agentEnv('QA'), '{"prompt":"oi"}');
      const ctx = (JSON.parse(hook.out) as { hookSpecificOutput: { additionalContext: string } }).hookSpecificOutput.additionalContext;
      expect(ctx).toContain('the browser "Painel" is now connected to you');
      expect(ctx).toContain('the Android simulator "Moto"');

      expect((await cli(['browser'], agentEnv('QA'))).out).toBe('Painel\thttp://localhost:3000/\n');
      expect((await cli(['browser', 'guide'], agentEnv('QA'))).out).toMatch(/^# Using the browser in Regente/);
      const first = await cli(['browser', 'type', '2', 'a@b.com', '--enter'], agentEnv('QA'));
      expect(first.code).toBe(ExitCode.OK);
      expect(first.out).toMatch(/^# Using the browser in Regente[\s\S]*\n---\npágina depois de: type 2 a@b.com --enter\n$/);
      expect(seen.at(-1)).toEqual({ portal: site.id, command: { cmd: 'browser', script: 'type 2 a@b.com --enter' } });
      await cli(['browser', 'Painel', 'do', 'click "Entrar"; wait --url /home', '--quiet'], agentEnv('QA'));
      expect(seen.at(-1)).toEqual({ portal: site.id, command: { cmd: 'browser', script: 'click "Entrar"; wait --url /home', quiet: true } });
      const shot = await cli(['browser', 'screenshot'], agentEnv('QA'));
      expect(readFileSync(shot.out.trim(), 'utf8')).toBe('JPG!');
      // Roteiro do navegador num Android: recusado antes de ir à janela.
      expect((await cli(['browser', 'Moto', 'read'], agentEnv('QA'))).code).toBe(ExitCode.USAGE);
    } finally {
      off();
    }
  });
});

describe('regente attach (C5)', () => {
  it('só anexos ligados; texto sai direto, imagem dá o caminho; a cópia não depende do original', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'regente-anexo-'));
    try {
      const md = join(dir, 'Requisitos.md');
      writeFileSync(md, '# Login\n- e-mail e senha\n');
      writeFileSync(join(dir, 'tela.png'), Buffer.from([0x89, 0x50, 0x4e, 0x47]));
      const req = daemon.attachments.add({ ws: WS, path: md });
      const img = daemon.attachments.add({ ws: WS, path: join(dir, 'tela.png') });
      daemon.attachments.add({ ws: WS, path: md }); // outro anexo, não ligado
      daemon.connect(tokens['Dev']!.node, req.id);
      daemon.connect(tokens['Dev']!.node, img.id);
      writeFileSync(md, 'mudou depois'); // o anexo é uma cópia

      const list = (await cli(['attach'], agentEnv('Dev'))).out;
      expect(list).toMatch(/^Requisitos\.md\ttext\t25 bytes\t.+Requisitos\.md\ntela\.png\timage\t4 bytes\t.+tela\.png\n$/);
      expect((await cli(['attach', 'list'], agentEnv('Líder'))).out).toBe('no connected attachments\n');
      expect(await cli(['attach', 'read', 'requisitos.md'], agentEnv('Dev'))).toMatchObject({ code: ExitCode.OK, out: '# Login\n- e-mail e senha\n' });
      const pic = await cli(['attach', 'read', 'tela.png'], agentEnv('Dev'));
      expect(pic.out.trim()).toBe(daemon.attachments.pathOf(img));
      expect(pic.err).toMatch(/image file/);
      expect(readFileSync(pic.out.trim())).toEqual(Buffer.from([0x89, 0x50, 0x4e, 0x47]));
      expect((await cli(['attach', 'read', 'Requisitos.md'], agentEnv('Líder'))).code).toBe(ExitCode.TARGET_NOT_FOUND);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('códigos de saída e erros', () => {
  it.each<[string, string[], ExitCode]>([
    ['alvo inexistente', ['ask', 'Ninguém', 'x', '--no-wait'], ExitCode.TARGET_NOT_FOUND],
    ['sem alvo', ['ask'], ExitCode.USAGE],
    ['duração inválida', ['ask', 'Dev', 'x', '--timeout', 'logo'], ExitCode.USAGE],
    ['texto e --stdin juntos', ['say', 'Dev', 'x', '--stdin'], ExitCode.USAGE],
    ['mensagem vazia', ['say', 'Dev', '  '], ExitCode.USAGE],
    ['opção desconhecida', ['list', '--nope'], ExitCode.USAGE],
    ['status inválido', ['status', 'dormindo'], ExitCode.USAGE],
    ['nó externo não declara estado', ['status', 'idle'], ExitCode.PERMISSION_DENIED],
    ['reply de quem não recebeu', ['reply', newId('message'), 'x'], ExitCode.TARGET_NOT_FOUND],
  ])('%s', async (_l, argv, code) => {
    const r = await cli(argv, agentEnv('Líder'));
    expect(r.code).toBe(code);
    expect(r.err).toMatch(/^regente: /);
  });

  it('token errado: 5; identidade incompleta: 5; daemon fora do ar: 2', async () => {
    expect((await cli(['list'], { ...agentEnv('Líder'), REGENTE_TOKEN: 'f'.repeat(64) })).code).toBe(ExitCode.PERMISSION_DENIED);
    expect((await cli(['list'], { REGENTE_NODE_ID: tokens['Dev']!.node })).code).toBe(ExitCode.PERMISSION_DENIED);
    expect((await cli(['list'], { ...agentEnv('Líder'), REGENTE_SOCK: daemon.socketPath + '-x' })).code).toBe(
      ExitCode.DAEMON_UNREACHABLE,
    );
  });

  it('capacidades: nó só com reply não pode perguntar', async () => {
    const { info, token } = daemon.addExternalNode({ name: 'Leitor', ws: WS, preset: 'external', capabilities: ['reply'] });
    const env = { REGENTE_NODE_ID: info.ref.node, REGENTE_TOKEN: token, REGENTE_SOCK: daemon.socketPath };
    const r = await cli(['ask', 'Dev', 'x', '--no-wait'], env);
    expect(r).toMatchObject({ code: ExitCode.PERMISSION_DENIED });
    expect(r.err).toContain('falta a capacidade ask');
  });

  it('hook nunca falha alto, nem com o daemon fora do ar', async () => {
    expect((await cli(['hook', 'Stop'], agentEnv('Dev'), '{"last_assistant_message":"x"}')).code).toBe(ExitCode.OK);
    expect((await cli(['hook', 'Inventado'], agentEnv('Dev'))).code).toBe(ExitCode.OK);
    const down = await cli(['hook', 'Stop'], { ...agentEnv('Dev'), REGENTE_SOCK: daemon.socketPath + '-x' }, '{}');
    expect(down.code).toBe(ExitCode.OK);
    expect(down.err).toContain('regente hook Stop');
  });

  it('debug mostra o diagnóstico sem vazar o token', async () => {
    const r = await cli(['debug'], agentEnv('Dev'));
    expect(r.code).toBe(ExitCode.OK);
    expect(r.out).toContain('connection: ok, you are Dev');
    expect(r.out).not.toContain(tokens['Dev']!.token);
  });

  it('durações', () => {
    expect([parseDuration('500ms'), parseDuration('30'), parseDuration('10m'), parseDuration('1.5h')]).toEqual([
      500, 30_000, 600_000, 5_400_000,
    ]);
    expect(() => parseDuration('25h')).toThrow(/24h/);
  });
});

describe('ponta a ponta', () => {
  const PROFILE: AgentProfile = { id: 'fakeagent', hooks: true, prompt: /^>(?: |$)/, dialogs: [], multilinePaste: true, enterDelayMs: 150 };

  /** Roda a CLI como processo separado (o daemon está neste processo: nada de spawnSync). */
  function subprocess(argv: string[], env: Record<string, string>): Promise<Result> {
    return new Promise((resolve) => {
      const child = spawn(process.execPath, [CLI_MAIN, ...argv], { env: { ...process.env, ...env }, windowsHide: true });
      let out = '';
      let err = '';
      child.stdout.setEncoding('utf8').on('data', (d: string) => (out += d));
      child.stderr.setEncoding('utf8').on('data', (d: string) => (err += d));
      child.on('close', (code) => resolve({ code: (code ?? 9) as ExitCode, out, err }));
    });
  }

  it('humano pergunta a um agente num terminal; o agente usa a CLI real para hooks e reply', async () => {
    const dev = daemon.addNode({
      name: 'Agente',
      ws: WS,
      preset: 'fakeagent',
      profile: PROFILE,
      spawn: {
        file: process.execPath,
        args: [FAKEAGENT_MAIN, '--scenario', 'echo'],
        cwd: process.cwd(),
        env: { FAKEAGENT_CONFIG: JSON.stringify({ thinkMs: 100 }) },
      },
    });
    const r = await subprocess(['ask', 'Agente', 'rode os testes', '--timeout', '30s'], humanEnv());
    expect(r).toMatchObject({ code: ExitCode.OK, out: 'echo(14): rode os testes\n' });
    expect(r.err).toContain('reply from Agente');
    // O estado veio dos hooks que o agente mandou pela CLI.
    expect(['idle', 'busy']).toContain(dev.runtime!.status.state);
    const list = await subprocess(['list'], humanEnv());
    expect(list.out).toMatch(/Agente@w_\w+\t(idle|busy)\tfakeagent/);
  }, 40_000);

  it('o daemon.json é lido pela CLI e apagado quando o daemon para', async () => {
    writeFileSync(join(root, 'marca'), '');
    expect((await subprocess(['whoami'], humanEnv())).code).toBe(ExitCode.OK);
    await daemon.stop();
    expect((await subprocess(['whoami'], humanEnv())).code).toBe(ExitCode.DAEMON_UNREACHABLE);
    daemon = new Daemon({ root, cliPath: CLI_MAIN });
    await daemon.start();
  });
});

describe('Codex como agente (H22, com um Codex de mentira)', () => {
  it('nasce com as instruções do Regente e o notify; o fim da resposta encerra o turno e guarda a conversa para retomar', async () => {
    const out = join(root, 'codex-fake.json');
    // O "Codex" grava os argumentos e o token que recebeu, e fica parado.
    const script = "require('fs').writeFileSync(process.env.CODEXTEST_OUT, JSON.stringify({ token: process.env.REGENTE_TOKEN, argv: process.argv.slice(1) })); setInterval(() => {}, 1e9)";
    process.env['CODEXTEST_OUT'] = out;
    const d = new Daemon({ root: join(root, 'codex'), cliPath: CLI_MAIN, codexPath: { file: process.execPath, prefix: ['-e', script, '--'] }, checkLogin: false });
    try {
      await d.start();
      expect(d.presets().map((p) => p.id)).toContain('codex');
      const info = d.addFromPreset({ preset: 'codex', name: 'Codex', cwd: root });
      await expect.poll(() => { try { return readFileSync(out, 'utf8'); } catch { return ''; } }, { timeout: 15_000 }).not.toBe('');
      const got = JSON.parse(readFileSync(out, 'utf8')) as { token: string; argv: string[] };
      expect(got.argv).toEqual(expect.arrayContaining(['--cd', root, '--sandbox', 'workspace-write', '--ask-for-approval', 'on-request']));
      expect(got.argv.find((a) => a.startsWith('developer_instructions='))).toMatch(/regente list/);
      expect(got.argv.find((a) => a.startsWith('notify='))).toMatch(/"hook","Stop","--codex"\]$/);

      const env = { REGENTE_HOME: join(root, 'nao-usado'), REGENTE_NODE_ID: info.ref.node, REGENTE_TOKEN: got.token, REGENTE_SOCK: d.socketPath };
      const json = JSON.stringify({ type: 'agent-turn-complete', 'thread-id': 'th-123', 'last-assistant-message': 'pronto' });
      expect((await cli(['hook', 'Stop', '--codex', json], env)).code).toBe(ExitCode.OK);
      await expect.poll(() => d.node(info.ref.node)?.sessionId).toBe('th-123');
      expect(d.node(info.ref.node)!.runtime!.status.state).toBe('idle');
    } finally {
      delete process.env['CODEXTEST_OUT'];
      await d.stop();
    }
  });
});

describe('Codex não instalado (H22)', () => {
  it('fica na lista dizendo como instalar, e criar dá um erro claro', async () => {
    // Sem a preparação automática (H37): o modo antigo, que só diz como instalar.
    const d = new Daemon({ root: join(root, 'sem-codex'), cliPath: CLI_MAIN, codexPath: null, checkLogin: false });
    try {
      await d.start();
      const codex = d.presets().find((p) => p.id === 'codex');
      expect(codex).toMatchObject({ label: expect.stringMatching(/não instalado/), missing: expect.stringMatching(/npm i -g @openai\/codex/) });
      expect(() => d.addFromPreset({ preset: 'codex', name: 'Codex', cwd: root })).toThrow(/Codex não encontrado/);
    } finally {
      await d.stop();
    }
  });
});
