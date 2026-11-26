import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AgentProfile } from '@regente/adapters';
import { Daemon, type NodeInfo } from '@regente/daemon';
import { ExitCode, newId } from '@regente/protocol';
import { FAKEAGENT_MAIN } from '@regente/testkit';
import { describe, expect, it } from 'vitest';
import { run } from './commands.ts';

/**
 * Teste de contrato @real (PLANO 8): Claude Code de verdade, conta do usuário.
 * Só roda com REGENTE_REAL_CLAUDE=1 e com `pnpm build:cli` feito antes.
 *
 *   $env:REGENTE_REAL_CLAUDE=1; pnpm vitest run packages/cli/src/claude.real.test.ts
 *
 * Cenário do marco M1: você pede ao Líder (Claude Code, Haiku) que pergunte ao
 * Dev (fakeagent) pelo `regente` e devolva a resposta. Passa pelos hooks, pela
 * skill do plugin, pela CLI empacotada no PATH do agente e pela entrega no TUI real.
 */

const REPO = fileURLToPath(new URL('../../../', import.meta.url));
const EXE = join(REPO, 'dist', 'cli', process.platform === 'win32' ? 'regente.exe' : 'regente');
const FAKEAGENT: AgentProfile = { id: 'fakeagent', hooks: true, prompt: /^>(?: |$)/, dialogs: [], multilinePaste: true, enterDelayMs: 150 };

async function until(cond: () => boolean, what: string, leader: NodeInfo, timeoutMs: number): Promise<void> {
  const t0 = Date.now();
  while (!cond()) {
    const s = leader.runtime!.status;
    if (s.state === 'waiting_input' || s.state === 'exited' || s.state === 'unknown') {
      throw new Error(`Líder ficou ${s.state} (${s.reason ?? '-'}) esperando ${what}`);
    }
    if (Date.now() - t0 > timeoutMs) throw new Error(`timeout esperando ${what}`);
    await new Promise((r) => setTimeout(r, 200));
  }
}

describe.runIf(process.env['REGENTE_REAL_CLAUDE'] === '1')('Claude Code real', () => {
  it('Líder pergunta ao Dev pelo regente e devolve a resposta (M1)', async () => {
    expect(existsSync(EXE), 'rode pnpm build:cli antes').toBe(true);
    const root = mkdtempSync(join(tmpdir(), 'regente-real-'));
    const daemon = new Daemon({ root, cliPath: EXE });
    await daemon.start();
    const states: string[] = [];
    try {
      const ws = newId('workspace');
      const leader = daemon.addClaudeCodeNode({ name: 'Líder', ws, cwd: REPO, model: 'haiku' });
      leader.runtime!.onChange((s) => {
        const label = `${s.state}${s.reason ? `(${s.reason})` : ''}`;
        if (states.at(-1) !== label) states.push(label);
      });
      daemon.addNode({
        name: 'Dev',
        ws,
        preset: 'fakeagent',
        profile: FAKEAGENT,
        spawn: { file: process.execPath, args: [FAKEAGENT_MAIN, '--scenario', 'echo'], cwd: REPO },
      });

      await until(() => leader.runtime!.status.state === 'idle', 'o SessionStart', leader, 60_000);

      let out = '';
      let err = '';
      const code = await run(
        [
          'ask',
          'Líder',
          'Use the regente command to ask the agent named Dev exactly this text: ping. ' +
            'Then reply to this message with exactly the text Dev answered, nothing else.',
          '--timeout',
          '4m',
        ],
        {
          env: { REGENTE_HOME: root },
          stdout: (s) => (out += s),
          stderr: (s) => (err += s),
          readStdin: async () => '',
          readFile: () => '',
        },
      );

      const all = daemon.bus.all();
      const toDev = all.find((m) => m.kind === 'ask' && m.to.kind === 'node' && m.to.name === 'Dev');
      const finalReply = all.find((m) => m.kind === 'reply' && m.to.kind === 'human');
      console.warn(
        `[real] estados do Líder: ${states.join(' → ')}\n[real] stdout: ${out.trim()}\n[real] stderr: ${err.trim()}\n` +
          `[real] Líder→Dev: ${toDev ? `${toDev.id} hops=${toDev.hops} ${toDev.status}` : 'nenhum'}\n` +
          `[real] resposta ao humano inferida? ${finalReply?.inferred}`,
      );
      expect(code).toBe(ExitCode.OK);
      expect(out).toContain('echo(4): ping');
      expect(toDev).toMatchObject({ hops: 2, status: 'replied' });
    } finally {
      await daemon.stop();
      rmSync(root, { recursive: true, force: true });
    }
  }, 300_000);
});
