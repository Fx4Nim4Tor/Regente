import type { AgentProfile } from '@regente/adapters';
import { renderDelivery, type Envelope } from '@regente/protocol';
import { describe, expect, it } from 'vitest';
import { MessageBus } from '../bus/bus.ts';
import { StaticDirectory } from '../bus/directory.ts';
import { FakeClock, node } from '../bus/test-helpers.ts';
import { FakePty } from '../pty/fake-pty.ts';
import { PtySession } from '../pty/session.ts';
import { NodeRuntime, matchesDelivery, type RuntimeTimings } from './runtime.ts';

const LIDER = node('Líder');
const DEV = node('Dev');

const HOOKED: AgentProfile = {
  id: 'test-hooks',
  hooks: true,
  prompt: /^>(?: |$)/,
  dialogs: [{ pattern: /Do you trust the files/, reason: 'confiar na pasta' }],
  multilinePaste: true,
  enterDelayMs: 200,
};
const GENERIC: AgentProfile = { id: 'test-generic', hooks: false, prompt: /^\$ ?/, dialogs: [], multilinePaste: false, enterDelayMs: 100 };

function setup(profile: AgentProfile, timings: Partial<RuntimeTimings> = {}) {
  const clock = new FakeClock();
  const pty = new FakePty({ cols: 80, rows: 10, cwd: '/', env: {} });
  const session = new PtySession(DEV.node, pty, { cols: 80, rows: 10 }, () => clock.now());
  const bus = new MessageBus({ directory: new StaticDirectory().add(LIDER).add(DEV), clock });
  const rt = new NodeRuntime({ node: DEV.node, session, bus, profile, clock, timings });
  return {
    clock,
    pty,
    session,
    bus,
    rt,
    /** Avança o relógio e roda um tick. */
    step: async (ms: number) => {
      clock.advance(ms);
      await rt.tick();
    },
    /** O "agente" escreve na tela. */
    screen: async (data: string) => {
      pty.emit(data);
      await session.mirror.flush();
    },
    ask: (text = 'rode os testes') => bus.send({ kind: 'ask', from: LIDER, to: 'Dev', text }),
    written: () => pty.written.join(''),
  };
}

/** Leva um nó com hooks até `idle` com prompt na tela. */
async function readyHooked(timings: Partial<RuntimeTimings> = {}) {
  const t = setup(HOOKED, timings);
  await t.screen('\x1b[?2004hfakeagent\r\n> ');
  t.rt.hook('SessionStart', {});
  return t;
}

/** Faz a entrega até o Enter e devolve o texto colado. */
async function deliverUntilEnter(t: Awaited<ReturnType<typeof readyHooked>>, m: Envelope): Promise<string> {
  await t.step(300);
  const text = renderDelivery(m, { multiline: true }).text;
  expect(t.written()).toContain(`\x1b[200~${text}\x1b[201~`);
  await t.step(HOOKED.enterDelayMs);
  expect(t.written().endsWith('\r')).toBe(true);
  return text;
}

describe('NodeRuntime com hooks', () => {
  it('starting → idle no SessionStart; entrega só depois de 300 ms de silêncio', async () => {
    const t = setup(HOOKED);
    expect(t.rt.status.state).toBe('starting');
    await t.screen('\x1b[?2004h> ');
    t.rt.hook('SessionStart', { source: 'startup' });
    expect(t.rt.status.state).toBe('idle');
    const m = t.ask();
    await t.step(100);
    expect(t.pty.written).toEqual([]);
    await t.step(200);
    expect(t.rt.status.delivering).toBe(m.id);
    expect(t.bus.get(m.id)!.status).toBe('delivering');
  });

  it('ciclo completo: cola, Enter, ack pelo UserPromptSubmit, reply e fim de turno', async () => {
    const t = await readyHooked();
    const m = t.ask();
    const text = await deliverUntilEnter(t, m);

    t.rt.hook('UserPromptSubmit', { prompt: text });
    expect(t.bus.get(m.id)!.status).toBe('delivered');
    expect(t.rt.status).toMatchObject({ state: 'busy', delivering: null });
    expect(t.bus.processingOf(DEV.node)?.id).toBe(m.id);

    t.bus.reply({ from: DEV, corr: m.id, text: 'feito' });
    t.rt.hook('Stop', { last_assistant_message: 'feito' });
    expect(t.rt.status.state).toBe('idle');
    expect(t.bus.processingOf(DEV.node)).toBeUndefined();
    await t.step(20_000);
    expect(t.bus.replyTo(m.id)!.inferred).toBe(false);
  });

  it('um prompt que não é a mensagem não confirma a entrega', async () => {
    const t = await readyHooked();
    const m = t.ask();
    await deliverUntilEnter(t, m);
    t.rt.hook('UserPromptSubmit', { prompt: 'outra coisa que o humano mandou' });
    expect(t.bus.get(m.id)!.status).toBe('delivering');
  });

  it('sem ack: um novo Enter em 5 s, depois falha e pede atenção', async () => {
    const t = await readyHooked();
    const m = t.ask();
    await deliverUntilEnter(t, m);
    const enters = () => t.pty.written.filter((w) => w === '\r').length;
    await t.step(5000);
    expect(enters()).toBe(2);
    await t.step(5000);
    expect(t.bus.get(m.id)!.status).toBe('failed');
    expect(t.rt.status).toMatchObject({ delivering: null, reason: `entrega de ${m.id} sem confirmação` });
  });

  it('sem reply até 10 s depois do Stop: gera resposta inferida com last_assistant_message', async () => {
    const t = await readyHooked();
    const m = t.ask();
    t.rt.hook('UserPromptSubmit', { prompt: await deliverUntilEnter(t, m) });
    t.rt.hook('Stop', { last_assistant_message: 'O resultado é 42.' });
    await t.step(9_999);
    expect(t.bus.replyTo(m.id)).toBeUndefined();
    await t.step(1);
    expect(t.bus.replyTo(m.id)).toMatchObject({ inferred: true, body: { text: 'O resultado é 42.' } });
  });

  it('rascunho do humano bloqueia a entrega até ele enviar ou apagar', async () => {
    const t = await readyHooked();
    t.rt.humanInput('meu texto');
    expect(t.rt.status.humanDraft).toBe(true);
    await t.screen('meu texto');
    t.ask();
    await t.step(1000);
    expect(t.rt.status.delivering).toBeNull();

    // Apagou tudo: a tela mostra o prompt vazio e o rascunho some.
    t.rt.humanInput('\x7f'.repeat(9));
    await t.step(300);
    // A tela ainda mostra o texto: continua rascunho.
    expect(t.rt.status.humanDraft).toBe(true);
    await t.screen('\r\x1b[2K> ');
    await t.step(10);
    expect(t.rt.status.humanDraft).toBe(false);
    await t.step(300);
    expect(t.rt.status.delivering).not.toBeNull();
  });

  it('logo depois da tecla, antes do eco, a tela vazia não desfaz o rascunho', async () => {
    const t = await readyHooked();
    t.ask();
    t.rt.humanInput('abc');
    await t.step(1000);
    expect(t.rt.status).toMatchObject({ humanDraft: true, delivering: null });
  });

  it('F2: comando do Regente (/reload-skills) entra ocioso, uma vez, sem abrir turno e antes das mensagens', async () => {
    const t = await readyHooked();
    t.rt.humanInput('rascunho');
    await t.screen('rascunho');
    t.rt.command('/reload-skills');
    t.rt.command('/reload-skills');
    await t.step(1000);
    // Com rascunho do humano, espera.
    expect(t.written()).not.toContain('/reload-skills');
    t.rt.humanInput('\x7f'.repeat(8));
    await t.step(300);
    await t.screen('\r\x1b[2K> ');
    await t.step(10);
    expect(t.rt.status.humanDraft).toBe(false);
    const m = t.ask();
    await t.step(300);
    expect(t.pty.written.at(-1)).toBe('/reload-skills');
    await t.step(HOOKED.enterDelayMs);
    expect(t.pty.written.at(-1)).toBe('\r');
    expect(t.rt.status.state).toBe('idle');
    expect(t.pty.written.filter((w) => w === '/reload-skills')).toHaveLength(1);
    // A mensagem vem depois do comando.
    await t.step(300);
    expect(t.rt.status.delivering).toBe(m.id);
  });

  it('tecla do humano entre colar e Enter fica retida e vai depois do Enter', async () => {
    const t = await readyHooked();
    t.ask();
    await t.step(300);
    t.rt.humanInput('x');
    expect(t.pty.written.at(-1)).not.toBe('x');
    await t.step(HOOKED.enterDelayMs);
    expect(t.pty.written.slice(-2)).toEqual(['\r', 'x']);
  });

  it('pedido de permissão: waiting_input com motivo, nada entregue; tecla do humano retoma', async () => {
    const t = await readyHooked();
    t.rt.hook('UserPromptSubmit', { prompt: 'faça algo' });
    t.rt.hook('Notification', { message: 'Claude needs your permission to use Bash', notification_type: 'permission_prompt' });
    expect(t.rt.status).toMatchObject({ state: 'waiting_input', reason: 'Claude needs your permission to use Bash' });
    t.ask();
    await t.step(2000);
    expect(t.rt.status.delivering).toBeNull();
    t.rt.humanInput('1');
    expect(t.rt.status.state).toBe('busy');
    t.rt.hook('Notification', { message: 'waiting', notification_type: 'idle_prompt' });
    expect(t.rt.status.state).toBe('busy');
  });

  it('diálogo de primeiro uso: waiting_input enquanto está na tela, depois volta', async () => {
    const t = setup(HOOKED);
    await t.screen('Do you trust the files in this folder?\r\n1. Yes  2. No');
    await t.step(10);
    expect(t.rt.status).toMatchObject({ state: 'waiting_input', reason: 'confiar na pasta' });
    await t.screen('\x1b[2J\x1b[H> ');
    await t.step(10);
    expect(t.rt.status.state).toBe('starting');
  });

  it('ocupado sem Stop por 30 s com o prompt visível vira unknown', async () => {
    const t = await readyHooked();
    t.rt.hook('UserPromptSubmit', { prompt: 'x' });
    await t.step(29_999);
    expect(t.rt.status.state).toBe('busy');
    await t.step(1);
    expect(t.rt.status).toMatchObject({ state: 'unknown', reason: 'ocupado sem fim de turno, com o prompt visível' });
    t.rt.hook('Stop', {});
    expect(t.rt.status.state).toBe('idle');
  });

  it('G0: incerto com o prompt vazio e a tela estável volta a ocioso e recebe a mensagem da fila', async () => {
    const t = await readyHooked();
    t.rt.hook('UserPromptSubmit', { prompt: 'x' });
    await t.step(30_000);
    expect(t.rt.status.state).toBe('unknown');
    const m = t.ask();
    await t.step(100);
    expect(t.rt.status.state).toBe('idle');
    await t.step(300);
    expect(t.rt.status.delivering).toBe(m.id);
  });

  it('G0: linha de status redesenhada abaixo do prompt não vira conflito', async () => {
    const t = await readyHooked();
    // Prompt com um rodapé embaixo; o cursor fica na linha do prompt.
    await t.screen('\r\n status 0\x1b[A\x1b[3G');
    for (let i = 1; i <= 90; i++) {
      await t.screen(`\x1b7\x1b[B\r\x1b[2K status ${i}\x1b8`);
      await t.step(500);
    }
    expect(t.rt.status.state).toBe('idle');
    const m = t.ask();
    await t.screen(`\x1b7\x1b[B\r\x1b[2K status x\x1b8`);
    await t.step(300);
    expect(t.rt.status.delivering).toBe(m.id);
  });

  it('G0: conteúdo mudando acima do prompt com o nó ocioso por 30 s ainda é conflito', async () => {
    const t = await readyHooked();
    for (let i = 1; i <= 61; i++) {
      await t.screen(`\x1b[1;1H\x1b[2Klinha ${i}\x1b[2;3H`);
      await t.step(500);
    }
    expect(t.rt.status).toMatchObject({ state: 'unknown', reason: 'saída contínua com o nó ocioso' });
  });

  it('G0: ocupado com o corpo da tela mudando (spinner) não vira incerto', async () => {
    const t = await readyHooked();
    t.rt.hook('UserPromptSubmit', { prompt: 'x' });
    for (let i = 1; i <= 80; i++) {
      await t.screen(`\x1b[1;1H\x1b[2K* Thinking (${i}s)\x1b[2;3H`);
      await t.step(500);
    }
    expect(t.rt.status.state).toBe('busy');
  });

  it('G0: SessionStart perdido: iniciando com o prompt estável vira ocioso depois de 10 s', async () => {
    const t = setup(HOOKED);
    await t.screen('\x1b[?2004hfakeagent\r\n> ');
    const m = t.ask();
    await t.step(9_000);
    expect(t.rt.status.state).toBe('starting');
    await t.step(1_000);
    expect(t.rt.status.state).toBe('idle');
    await t.step(300);
    expect(t.rt.status.delivering).toBe(m.id);
  });

  it('G0: incerto com rascunho no prompt continua esperando', async () => {
    const t = await readyHooked();
    t.rt.hook('UserPromptSubmit', { prompt: 'x' });
    await t.step(30_000);
    await t.screen('texto pela metade');
    await t.step(5_000);
    expect(t.rt.status.state).toBe('unknown');
  });

  it('G0: destravar leva o nó incerto a ocioso na hora', async () => {
    const t = await readyHooked();
    t.rt.hook('UserPromptSubmit', { prompt: 'x' });
    await t.screen('texto');
    await t.step(30_000);
    expect(t.rt.status.state).toBe('unknown');
    t.rt.unstick();
    expect(t.rt.status).toMatchObject({ state: 'idle', reason: null });
  });

  it('blocked declarado não sai com o Stop, só com outro status', async () => {
    const t = await readyHooked();
    t.rt.selfStatus('blocked', 'falta a chave da API');
    t.rt.hook('Stop', {});
    expect(t.rt.status).toMatchObject({ state: 'blocked', reason: 'falta a chave da API' });
    t.rt.selfStatus('idle');
    expect(t.rt.status.state).toBe('idle');
  });

  it('processo saiu: exited com código e mensagens para ele falham', async () => {
    const t = await readyHooked();
    const m = t.ask();
    t.pty.emitExit(3);
    await t.session.whenExited();
    await Promise.resolve();
    expect(t.rt.status).toMatchObject({ state: 'exited', exitCode: 3 });
    expect(t.bus.get(m.id)!.status).toBe('failed');
  });
});

describe('NodeRuntime genérico (sem hooks)', () => {
  it('estado pela tela, ack pela tela e resposta inferida das últimas linhas', async () => {
    const t = setup(GENERIC, { inferAfterMs: 1000 });
    await t.screen('$ ');
    await t.step(1499);
    expect(t.rt.status.state).toBe('starting');
    await t.step(1);
    expect(t.rt.status.state).toBe('idle');

    const m = t.ask();
    await t.step(10);
    const text = renderDelivery(m, { multiline: false }).text;
    expect(t.pty.written).toEqual([text]);
    await t.screen(text);
    await t.step(GENERIC.enterDelayMs);
    expect(t.rt.status.state).toBe('busy');
    expect(t.bus.get(m.id)!.status).toBe('delivering');

    // O TUI aceitou: a linha com o cabeçalho subiu e o agente trabalha.
    await t.screen('\r\nworking...\r\nresultado: 42 testes ok\r\n');
    await t.step(10);
    expect(t.bus.get(m.id)!.status).toBe('delivered');

    await t.screen('$ ');
    await t.step(1500);
    expect(t.rt.status.state).toBe('idle');
    await t.step(1000);
    const r = t.bus.replyTo(m.id)!;
    expect(r.inferred).toBe(true);
    expect(r.body.text).toContain('resultado: 42 testes ok');
  });

  it('rascunho longo que quebra linha não conta como enviado', async () => {
    const t = setup(GENERIC);
    await t.screen('$ ');
    await t.step(1500);
    const m = t.ask('x'.repeat(150));
    await t.step(10);
    const text = renderDelivery(m, { multiline: false }).text;
    await t.screen(text);
    await t.step(GENERIC.enterDelayMs);
    await t.step(10);
    expect(t.bus.get(m.id)!.status).toBe('delivering');
  });

  it('humano envia com Enter: o nó fica ocupado', async () => {
    const t = setup(GENERIC);
    await t.screen('$ ');
    await t.step(1500);
    t.rt.humanInput('ls\r');
    expect(t.rt.status).toMatchObject({ state: 'busy', humanDraft: false });
  });
});

describe('matchesDelivery', () => {
  it('reconhece o cabeçalho de ask e de reply', () => {
    const t = setup(HOOKED);
    const ask = t.ask();
    expect(matchesDelivery(renderDelivery(ask, { multiline: true }).text, ask)).toBe(true);
    expect(matchesDelivery('  ' + renderDelivery(ask, { multiline: false }).text, ask)).toBe(true);
    t.bus.read(DEV.node, ask.id);
    const r = t.bus.reply({ from: DEV, corr: ask.id, text: 'ok' });
    expect(matchesDelivery(renderDelivery(r, { multiline: true }).text, r)).toBe(true);
    expect(matchesDelivery(renderDelivery(r, { multiline: true }).text, ask)).toBe(false);
  });
});

describe('NodeRuntime: tick sem saída nova', () => {
  it('não relê a tela quando ela não mudou, mas os relógios continuam valendo', async () => {
    const t = await readyHooked();
    const mirror = t.session.mirror;
    let reads = 0;
    const text = mirror.text.bind(mirror);
    mirror.text = (...args: Parameters<typeof mirror.text>) => {
      reads++;
      return text(...args);
    };
    await t.step(100);
    const after = reads;
    expect(after).toBeGreaterThan(0);
    // Tela parada: os ticks seguintes não leem a tela de novo…
    const m = t.ask();
    await t.step(100);
    await t.step(100);
    expect(reads).toBe(after);
    // …e a entrega sai pelo relógio (300 ms de silêncio), como antes.
    expect(t.rt.status.delivering).toBe(m.id);
    // Saída nova: relê.
    await t.screen('x');
    await t.step(100);
    expect(reads).toBe(after + 1);
  });

  it('diálogo na tela parada continua detectado depois de sair do estado de diálogo', async () => {
    const t = await readyHooked();
    await t.screen('\r\nDo you trust the files in this folder?');
    await t.step(100);
    expect(t.rt.status.state).toBe('waiting_input');
    // O humano destrava; a tela (sem mudança) ainda mostra o diálogo no próximo tick.
    t.rt.unstick();
    expect(t.rt.status.state).toBe('idle');
    await t.step(100);
    expect(t.rt.status.state).toBe('waiting_input');
  });
});
