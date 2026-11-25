import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createEnvelope, newId, renderDelivery } from '@regente/protocol';
import { FAKEAGENT_MAIN, STUB_CLI } from '@regente/testkit';
import { afterEach, describe, expect, it } from 'vitest';
import { checkScreen } from '../mirror/check.ts';
import type { ScreenMirror } from '../mirror/screen-mirror.ts';
import { PtyManager } from './manager.ts';

/**
 * Daemon + fakeagent num PTY real (ConPTY no Windows). O prompt do fakeagent é
 * `> `, mas o ConPTY corta o espaço do fim: a regex aceita os dois.
 */
const PROMPT = /^>(?: |$)/;

const WS = newId('workspace');
const LIDER = { kind: 'node' as const, node: newId('node'), name: 'Líder', ws: WS };
const DEV = { kind: 'node' as const, node: newId('node'), name: 'Dev', ws: WS };

let manager: PtyManager | undefined;
let dir: string | undefined;

afterEach(async () => {
  await manager?.shutdown();
  manager = undefined;
  if (dir) rmSync(dir, { recursive: true, force: true });
  dir = undefined;
});

function startAgent(scenario: string, config: object = { thinkMs: 50 }, extraEnv: Record<string, string> = {}) {
  manager = new PtyManager();
  const identity = { nodeId: DEV.node, token: 'c'.repeat(64), sock: 'unused', cli: STUB_CLI };
  return manager.spawn(
    DEV.node,
    {
      file: process.execPath,
      args: [FAKEAGENT_MAIN, '--scenario', scenario],
      cwd: process.cwd(),
      env: { FAKEAGENT_CONFIG: JSON.stringify(config), ...extraEnv },
      cols: 100,
      rows: 20,
    },
    identity,
  );
}

const idlePrompt = (draft = '') => (m: ScreenMirror) =>
  m.findPrompt(PROMPT, { lookback: 0 })?.draft === draft;

describe('PtyManager + fakeagent num PTY real', () => {
  it('vê o prompt, o rascunho do humano e a resposta pelas células do espelho', async () => {
    dir = mkdtempSync(join(tmpdir(), 'regente-pty-'));
    const cliLog = join(dir, 'cli.jsonl');
    const s = startAgent('echo', { thinkMs: 50 }, { STUB_CLI_LOG: cliLog });

    await s.waitForScreen((m) => m.text().includes('ready') && idlePrompt()(m));
    expect(s.mirror.bracketedPaste).toBe(true);

    // Humano digitando: o espelho enxerga o rascunho; apagando, volta a vazio.
    s.write('abc');
    await s.waitForScreen(idlePrompt('abc'));
    s.write('\x7f\x7f\x7f');
    await s.waitForScreen(idlePrompt(''));

    const m = createEnvelope({ kind: 'ask', thread: newId('thread'), from: LIDER, to: DEV, text: 'rode os testes' });
    s.paste(renderDelivery(m, { multiline: s.mirror.bracketedPaste }).text);
    s.write('\r');
    await s.waitForScreen((mi) => mi.text().includes(`Replied to ${m.id}`) && idlePrompt()(mi));

    const screen = checkScreen(s.mirror, { lines: 10, secrets: manager!.knownSecrets() });
    expect(screen).toContain(`[regente msg=${m.id} from=Líder] rode os testes`);
    expect(screen).toContain(`Replied to ${m.id}: echo(14): rode os testes`);

    // A CLI foi chamada com a identidade que o daemon deu ao nó.
    const calls = readFileSync(cliLog, 'utf8').trim().split('\n').map((l) => JSON.parse(l) as { argv: string[]; node: string });
    expect(calls.find((c) => c.argv[0] === 'reply')).toMatchObject({ argv: ['reply', m.id, 'echo(14): rode os testes'], node: DEV.node });
  });

  it('acompanha a tela alternativa e o título do roteiro ANSI e redimensiona', async () => {
    const s = startAgent('ansi', { thinkMs: 50 });
    await s.waitForScreen((m) => m.altScreen && m.text().includes('ready'));
    expect(s.mirror.title).toBe('fakeagent — ansi');
    expect(s.mirror.text()).toContain('指揮者');

    s.resize(60, 15);
    expect(s.mirror.snapshot()).toMatchObject({ cols: 60, rows: 15 });

    s.write('\x04');
    const exit = await s.whenExited();
    expect(exit.exitCode).toBe(0);
    await s.mirror.flush();
    expect(s.mirror.altScreen).toBe(false);
  });

  it('crash: guarda o código de saída e a última tela continua legível', async () => {
    const s = startAgent('crash');
    await s.waitForScreen(idlePrompt());
    const m = createEnvelope({ kind: 'ask', thread: newId('thread'), from: LIDER, to: DEV, text: 'vai' });
    s.paste(renderDelivery(m, { multiline: true }).text);
    s.write('\r');
    expect((await s.whenExited()).exitCode).toBe(3);
    await s.mirror.flush();
    expect(checkScreen(s.mirror)).toContain(`panic: simulated crash while handling ${m.id}`);
  });

  it('kill encerra um agente ocupado', async () => {
    const s = startAgent('slow', { startupMs: 0, thinkMs: 60_000 });
    await s.waitForScreen(idlePrompt());
    s.write('trabalhe\r');
    await s.waitForScreen((m) => m.text().includes('thinking'));
    const exit = await s.kill();
    expect(s.exited).toBe(true);
    expect(typeof exit.exitCode).toBe('number');
  });
});
