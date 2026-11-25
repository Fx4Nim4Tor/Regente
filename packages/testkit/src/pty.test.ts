import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createEnvelope, newId, renderDelivery } from '@regente/protocol';
import { afterEach, describe, expect, it } from 'vitest';
import { spawnFakeAgent, type PtyHarness } from './pty.ts';

/**
 * Integração num PTY real (ConPTY no Windows): o mesmo caminho que o daemon
 * vai usar para injetar mensagens.
 */

const WS = newId('workspace');
const LIDER = { kind: 'node' as const, node: newId('node'), name: 'Líder', ws: WS };
const DEV = { kind: 'node' as const, node: newId('node'), name: 'Dev', ws: WS };

let harness: PtyHarness | undefined;
let dir: string | undefined;

afterEach(() => {
  harness?.kill();
  harness = undefined;
  if (dir) rmSync(dir, { recursive: true, force: true });
  dir = undefined;
});

function readJsonl(file: string): Array<Record<string, unknown>> {
  return readFileSync(file, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((l) => JSON.parse(l) as Record<string, unknown>);
}

describe('fakeagent num PTY', () => {
  it('recebe um ask multilinha por bracketed paste e responde pela CLI', async () => {
    dir = mkdtempSync(join(tmpdir(), 'regente-fa-'));
    const cliLog = join(dir, 'cli.jsonl');
    const agentLog = join(dir, 'agent.jsonl');
    const h = (harness = spawnFakeAgent({
      config: { thinkMs: 50 },
      env: { STUB_CLI_LOG: cliLog, FAKEAGENT_LOG: agentLog, REGENTE_NODE_ID: DEV.node },
    }));
    await h.waitFor('ready');

    const m = createEnvelope({ kind: 'ask', thread: newId('thread'), from: LIDER, to: DEV, text: 'linha 1\nação 🎻' });
    const text = renderDelivery(m, { multiline: true }).text;
    const mark = h.mark();
    h.paste(text);
    h.write('\r');
    await h.waitFor(`Replied to ${m.id}`, { since: mark });
    await h.waitFor(/>\s*$/, { since: mark });

    // O texto chegou inteiro, com a quebra de linha, num único prompt.
    const prompts = readJsonl(agentLog).filter((e) => e['ev'] === 'prompt');
    expect(prompts.map((p) => p['text'])).toEqual([text]);

    const calls = readJsonl(cliLog);
    expect(calls.map((c) => (c['argv'] as string[]).slice(0, 2).join(' '))).toEqual([
      'hook SessionStart',
      'hook UserPromptSubmit',
      `reply ${m.id}`,
      'hook Stop',
    ]);
    const reply = calls[2]!;
    expect(reply['argv']).toEqual(['reply', m.id, `echo(${m.body.text.length}): ${m.body.text}`]);
    expect(reply['node']).toBe(DEV.node);

    h.write('\x04');
    expect((await h.waitExit()).exitCode).toBe(0);
  });

  it('crash: o processo morre com o código do roteiro', async () => {
    const h = (harness = spawnFakeAgent({ scenario: 'crash', env: { REGENTE_CLI: undefined } }));
    await h.waitFor('ready');
    const m = createEnvelope({ kind: 'ask', thread: newId('thread'), from: LIDER, to: DEV, text: 'vai' });
    h.paste(renderDelivery(m, { multiline: true }).text);
    h.write('\r');
    expect((await h.waitExit()).exitCode).toBe(3);
    expect(h.text).toContain('simulated crash');
  });
});
