import { createEnvelope, newId, renderDelivery, type Envelope } from '@regente/protocol';
import { describe, expect, it } from 'vitest';
import { FakeAgent, type AgentIO, type CliResult } from './agent.ts';
import { DEFAULT_SCENARIO, SCENARIOS, resolveScenario, type Scenario } from './scenarios.ts';

const WS = newId('workspace');
const LIDER = { kind: 'node' as const, node: newId('node'), name: 'Líder', ws: WS };
const DEV = { kind: 'node' as const, node: newId('node'), name: 'Dev', ws: WS };

function ask(text: string, attachments: Envelope['body']['attachments'] = []): Envelope {
  return createEnvelope({ kind: 'ask', thread: newId('thread'), from: LIDER, to: DEV, text, attachments });
}

function delivered(m: Envelope, multiline = true): string {
  return renderDelivery(m, { multiline }).text;
}

interface Call {
  args: string[];
  stdin: string | undefined;
}

function setup(overrides: Partial<Scenario> = {}, cli?: (args: string[]) => CliResult | undefined) {
  const out: string[] = [];
  const calls: Call[] = [];
  let exitCode: number | null = null;
  const io: AgentIO = {
    write: (s) => out.push(s),
    exit: (c) => (exitCode = c),
    runCli: async (args, stdin) => {
      calls.push({ args, stdin });
      return cli?.(args) ?? { code: 0, stdout: 'ok\n', stderr: '' };
    },
    sleep: () => new Promise((r) => setImmediate(r)),
  };
  const scenario = { ...DEFAULT_SCENARIO, thinkMs: 30, spinnerMs: 10, ...overrides };
  const agent = new FakeAgent(scenario, io, { sessionId: 'sess-1', cwd: '/work' });
  return {
    agent,
    output: () => out.join(''),
    exitCode: () => exitCode,
    hooks: () => calls.filter((c) => c.args[0] === 'hook').map((c) => c.args[1]),
    hookPayload: (event: string) =>
      calls.filter((c) => c.args[0] === 'hook' && c.args[1] === event).map((c) => JSON.parse(c.stdin ?? '{}')),
    replies: () => calls.filter((c) => c.args[0] === 'reply').map((c) => c.args.slice(1)),
    calls,
  };
}

/** Manda um prompt como o daemon faria: paste + Enter. */
function send(agent: FakeAgent, text: string): void {
  agent.feed(`\x1b[200~${text}\x1b[201~\r`);
}

async function until(cond: () => boolean): Promise<void> {
  for (let i = 0; i < 1000 && !cond(); i++) await new Promise((r) => setImmediate(r));
  if (!cond()) throw new Error('condição não atingida');
}

describe('FakeAgent: ciclo básico', () => {
  it('sobe, dispara SessionStart e fica ocioso', async () => {
    const t = setup();
    await t.agent.start();
    expect(t.agent.state).toBe('idle');
    expect(t.hooks()).toEqual(['SessionStart']);
    expect(t.output()).toContain('\x1b[?2004h');
  });

  it('responde a um ask com regente reply e dispara os hooks na ordem', async () => {
    const t = setup();
    await t.agent.start();
    const m = ask('rode os testes');
    send(t.agent, delivered(m));
    await t.agent.whenIdle();

    expect(t.agent.received).toEqual([delivered(m)]);
    expect(t.replies()).toEqual([[m.id, 'echo(14): rode os testes']]);
    expect(t.hooks()).toEqual(['SessionStart', 'UserPromptSubmit', 'Stop']);
    expect(t.hookPayload('UserPromptSubmit')[0]).toMatchObject({ session_id: 'sess-1', prompt: delivered(m) });
    expect(t.hookPayload('Stop')[0].last_assistant_message).toContain(`Replied to ${m.id}`);
  });

  it('lê o corpo pela caixa de entrada quando a entrega é um ponteiro', async () => {
    const long = 'x'.repeat(2000);
    const m = ask(long);
    const t = setup({}, (args) => (args[0] === 'inbox' ? { code: 0, stdout: `${long}\n`, stderr: '' } : undefined));
    await t.agent.start();
    send(t.agent, delivered(m));
    await t.agent.whenIdle();
    expect(t.calls.some((c) => c.args.join(' ') === `inbox read ${m.id}`)).toBe(true);
    expect(t.replies()[0]).toEqual([m.id, `echo(2000): ${long}`]);
  });

  it('say não gera reply', async () => {
    const t = setup();
    await t.agent.start();
    const m = createEnvelope({ kind: 'say', thread: newId('thread'), from: LIDER, to: DEV, text: 'fyi' });
    send(t.agent, delivered(m));
    await t.agent.whenIdle();
    expect(t.replies()).toEqual([]);
    expect(t.agent.lastAssistantMessage).toContain('Noted message');
  });

  it('enfileira prompts enviados enquanto está ocupado', async () => {
    const t = setup();
    await t.agent.start();
    const a = ask('primeiro');
    const b = ask('segundo');
    send(t.agent, delivered(a));
    send(t.agent, delivered(b));
    await t.agent.whenIdle();
    expect(t.replies().map((r) => r[0])).toEqual([a.id, b.id]);
    expect(t.hooks().filter((h) => h === 'Stop')).toHaveLength(2);
  });

  it('guarda o rascunho do humano digitado durante o trabalho', async () => {
    const t = setup();
    await t.agent.start();
    send(t.agent, delivered(ask('trabalho')));
    t.agent.feed('ainda digit');
    await t.agent.whenIdle();
    expect(t.agent.draft).toBe('ainda digit');
    expect(t.output().endsWith('> ainda digit')).toBe(true);
  });

  it('Ctrl-C interrompe o trabalho sem Stop e sem reply', async () => {
    const t = setup({ thinkMs: 10_000 });
    await t.agent.start();
    send(t.agent, delivered(ask('demorado')));
    t.agent.feed('\x03');
    await t.agent.whenIdle();
    expect(t.replies()).toEqual([]);
    expect(t.hooks()).not.toContain('Stop');
    expect(t.output()).toContain('Interrupted');
  });

  it('Ctrl-D com rascunho vazio sai com SessionEnd e código 0', async () => {
    const t = setup();
    await t.agent.start();
    t.agent.feed('\x04');
    await until(() => t.exitCode() !== null);
    expect(t.exitCode()).toBe(0);
    expect(t.hooks()).toContain('SessionEnd');
    expect(t.output()).toContain('\x1b[?2004l');
  });
});

describe('FakeAgent: roteiros', () => {
  it('forget: não chama reply e o Stop leva a resposta', async () => {
    const t = setup(SCENARIOS.forget);
    await t.agent.start();
    send(t.agent, delivered(ask('calcule')));
    await t.agent.whenIdle();
    expect(t.replies()).toEqual([]);
    expect(t.hookPayload('Stop')[0].last_assistant_message).toBe('echo(7): calcule');
  });

  it('error: responde com --status error', async () => {
    const t = setup(SCENARIOS.error);
    await t.agent.start();
    const m = ask('impossível');
    send(t.agent, delivered(m));
    await t.agent.whenIdle();
    expect(t.replies()).toEqual([[m.id, 'could not do it: impossível', '--status', 'error']]);
  });

  it('crash: sai com o código do roteiro, sem Stop', async () => {
    const t = setup(SCENARIOS.crash);
    await t.agent.start();
    send(t.agent, delivered(ask('vai')));
    await t.agent.whenIdle();
    expect(t.exitCode()).toBe(3);
    expect(t.agent.state).toBe('exited');
    expect(t.hooks()).toEqual(['SessionStart', 'UserPromptSubmit']);
  });

  it('permission: espera o humano, dispara Notification e respeita y/n', async () => {
    for (const [key, expectReply] of [
      ['y', true],
      ['n', false],
    ] as const) {
      const t = setup(SCENARIOS.permission);
      await t.agent.start();
      send(t.agent, delivered(ask('apague o cache')));
      await until(() => t.agent.state === 'permission' && t.hooks().includes('Notification'));
      expect(t.hookPayload('Notification')[0].notification_type).toBe('permission_prompt');
      // Paste do daemon enquanto o humano decide não pode responder à pergunta.
      send(t.agent, 'y');
      expect(t.agent.state).toBe('permission');
      t.agent.feed(key);
      await t.agent.whenIdle();
      expect(t.replies().length > 0, key).toBe(expectReply);
    }
  });

  it('single-line: quebra de linha colada envia o prompt na hora', async () => {
    const t = setup(SCENARIOS['single-line']);
    await t.agent.start();
    expect(t.output()).not.toContain('\x1b[?2004h');
    send(t.agent, 'parte 1\nparte 2');
    await t.agent.whenIdle();
    expect(t.agent.received).toEqual(['parte 1', 'parte 2']);
  });

  it('generic: não dispara hooks', async () => {
    const t = setup(SCENARIOS.generic);
    await t.agent.start();
    send(t.agent, delivered(ask('oi')));
    await t.agent.whenIdle();
    expect(t.hooks()).toEqual([]);
    expect(t.replies()).toHaveLength(1);
  });

  it('ansi: usa tela alternativa, título, truecolor e sai dela no fim', async () => {
    const t = setup({ ...SCENARIOS.ansi, thinkMs: 1000 });
    await t.agent.start();
    send(t.agent, delivered(ask('desenhe')));
    await t.agent.whenIdle();
    t.agent.feed('\x04');
    await until(() => t.exitCode() !== null);
    const out = t.output();
    for (const seq of ['\x1b[?1049h', '\x1b]0;', '\x1b[38;2;', '\x1b[38;5;', '\x1b7', '\x1b8', '漢字', '\x1b[?1049l']) {
      expect(out, JSON.stringify(seq)).toContain(seq);
    }
  });
});

describe('resolveScenario', () => {
  it('aplica ajustes em JSON sobre o roteiro', () => {
    expect(resolveScenario('slow', '{"thinkMs":5}')).toMatchObject({ name: 'slow', thinkMs: 5 });
  });

  it('recusa roteiro e campo desconhecidos', () => {
    expect(() => resolveScenario('nope')).toThrow(/roteiro desconhecido/);
    expect(() => resolveScenario('echo', '{"thinkMS":5}')).toThrow(/campo desconhecido/);
  });
});
