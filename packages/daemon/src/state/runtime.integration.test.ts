import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { AgentProfile } from '@regente/adapters';
import type { HookEvent, ReplyStatus } from '@regente/protocol';
import { FAKEAGENT_MAIN, STUB_CLI } from '@regente/testkit';
import { afterEach, describe, expect, it } from 'vitest';
import { MessageBus } from '../bus/bus.ts';
import { StaticDirectory } from '../bus/directory.ts';
import { node } from '../bus/test-helpers.ts';
import { PtyManager } from '../pty/manager.ts';
import { NodeRuntime } from './runtime.ts';

/**
 * Daemon de ponta a ponta com o fakeagent num PTY real: a fila entrega no
 * terminal, o agente chama a CLI, e a CLI de mentira grava a chamada num log.
 * Até o servidor RPC existir (tarefa 8), este teste faz o papel dele: lê o log
 * e repassa hooks e replies ao daemon.
 */

const LIDER = node('Líder');
const DEV = node('Dev');

/** O prompt do fakeagent é `> `; o ConPTY corta o espaço do fim. */
const FAKEAGENT_HOOKS: AgentProfile = { id: 'fakeagent', hooks: true, prompt: /^>(?: |$)/, dialogs: [], multilinePaste: true, enterDelayMs: 150 };
const FAKEAGENT_GENERIC: AgentProfile = { ...FAKEAGENT_HOOKS, id: 'fakeagent-generic', hooks: false, multilinePaste: false };

let stop: (() => Promise<void>) | undefined;
afterEach(async () => {
  await stop?.();
  stop = undefined;
});

function start(scenario: string, profile: AgentProfile, config: object = { thinkMs: 100 }) {
  const dir = mkdtempSync(join(tmpdir(), 'regente-rt-'));
  const cliLog = join(dir, 'cli.jsonl');
  const directory = new StaticDirectory().add(LIDER).add(DEV);
  const bus = new MessageBus({ directory });
  const manager = new PtyManager();
  const session = manager.spawn(
    DEV.node,
    {
      file: process.execPath,
      args: [FAKEAGENT_MAIN, '--scenario', scenario],
      cwd: process.cwd(),
      env: { FAKEAGENT_CONFIG: JSON.stringify(config), STUB_CLI_LOG: cliLog },
      cols: 120,
      rows: 30,
    },
    { nodeId: DEV.node, token: 'd'.repeat(64), sock: 'unused', cli: STUB_CLI },
  );
  const rt = new NodeRuntime({ node: DEV.node, session, bus, profile, timings: { inferAfterMs: 500 } });

  // Repassa ao daemon o que o agente pediu à CLI (papel do servidor RPC).
  let seen = 0;
  const relay = () => {
    if (!existsSync(cliLog)) return;
    const lines = readFileSync(cliLog, 'utf8').split('\n').filter(Boolean);
    for (const line of lines.slice(seen)) {
      const { argv, stdin } = JSON.parse(line) as { argv: string[]; stdin: string };
      if (argv[0] === 'hook') rt.hook(argv[1] as HookEvent, JSON.parse(stdin || '{}') as Record<string, unknown>);
      if (argv[0] === 'reply') {
        const status = (argv[3] === '--status' ? argv[4] : 'ok') as ReplyStatus;
        bus.reply({ from: DEV, corr: argv[1]!, text: argv[2]!, status });
      }
    }
    seen = lines.length;
  };
  let ticking = false;
  const timer = setInterval(() => {
    if (ticking) return;
    ticking = true;
    relay();
    void rt.tick().finally(() => (ticking = false));
  }, 50);

  const states: string[] = [rt.status.state];
  rt.onChange((s) => {
    if (states.at(-1) !== s.state) states.push(s.state);
  });

  stop = async () => {
    clearInterval(timer);
    await manager.shutdown();
    rmSync(dir, { recursive: true, force: true });
  };
  const until = async (cond: () => boolean, timeoutMs = 15_000) => {
    const t0 = Date.now();
    while (!cond()) {
      if (Date.now() - t0 > timeoutMs) throw new Error(`timeout; estados: ${states.join(' → ')}\n${session.mirror.text()}`);
      await new Promise((r) => setTimeout(r, 25));
    }
  };
  const ask = (text: string) => bus.send({ kind: 'ask', from: LIDER, to: 'Dev', text });
  return { bus, rt, session, states, until, ask };
}

describe('NodeRuntime + fakeagent num PTY real', () => {
  it('três asks concorrentes: entregues um por vez, cada um com a sua resposta', async () => {
    const t = start('echo', FAKEAGENT_HOOKS);
    const asks = ['primeiro', 'segundo pedido', 'terceiro, com ação 🎻'].map((text) => t.ask(text));
    const results = await Promise.all(asks.map((m) => t.bus.wait(m.id, 30_000)));
    results.forEach((r, i) => {
      const text = asks[i]!.body.text;
      expect(r).toMatchObject({ status: 'replied', timedOut: false });
      expect(r.reply).toMatchObject({ text: `echo(${text.length}): ${text}`, inferred: false });
    });
    // Entregas em ordem: cada ask foi confirmado antes do próximo começar.
    const delivered = asks.map((m) => Date.parse(t.bus.get(m.id)!.status_history.find((h) => h.s === 'delivered')!.at));
    expect(delivered).toEqual([...delivered].sort((a, b) => a - b));
    expect(t.states).toEqual(expect.arrayContaining(['starting', 'idle', 'busy']));
  }, 40_000);

  it('agente esquece o reply: resposta inferida do Stop', async () => {
    const t = start('forget', FAKEAGENT_HOOKS);
    const m = t.ask('calcule');
    const r = await t.bus.wait(m.id, 20_000);
    expect(r.reply).toMatchObject({ text: 'echo(7): calcule', inferred: true });
  }, 30_000);

  it('sem hooks: estado e ack pela tela, mensagem em linha única', async () => {
    const t = start('generic', FAKEAGENT_GENERIC);
    const m = t.ask('sem hooks');
    const r = await t.bus.wait(m.id, 20_000);
    expect(r.reply?.text).toBe('echo(9): sem hooks');
    await t.until(() => t.rt.status.state === 'idle');
    expect(t.states.slice(0, 3)).toEqual(['starting', 'idle', 'busy']);
  }, 30_000);

  it('pedido de permissão segura a fila até o humano responder', async () => {
    const t = start('permission', FAKEAGENT_HOOKS);
    const a = t.ask('apague o cache');
    const b = t.ask('depois isto');
    await t.until(() => t.rt.status.state === 'waiting_input');
    expect(t.rt.status.reason).toContain('permission');
    await new Promise((r) => setTimeout(r, 600));
    expect(t.bus.get(b.id)!.status).toBe('queued');

    t.rt.humanInput('y');
    expect((await t.bus.wait(a.id, 15_000)).status).toBe('replied');
    await t.until(() => t.rt.status.state === 'waiting_input' && t.bus.get(b.id)!.status === 'delivered');
    t.rt.humanInput('y');
    expect((await t.bus.wait(b.id, 15_000)).reply?.text).toBe('echo(11): depois isto');
  }, 40_000);

  it('rascunho do humano no terminal segura a entrega; apagado, a mensagem segue', async () => {
    const t = start('echo', FAKEAGENT_HOOKS);
    await t.until(() => t.rt.status.state === 'idle');
    t.rt.humanInput('abc');
    await t.until(() => t.session.mirror.findPrompt(/^>(?: |$)/)?.draft === 'abc');
    const m = t.ask('espere');
    await new Promise((r) => setTimeout(r, 800));
    expect(t.bus.get(m.id)!.status).toBe('queued');

    t.rt.humanInput('\x7f\x7f\x7f');
    const r = await t.bus.wait(m.id, 15_000);
    expect(r.reply?.text).toBe('echo(6): espere');
  }, 30_000);
});
