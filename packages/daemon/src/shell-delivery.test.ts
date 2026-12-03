import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { newId } from '@regente/protocol';
import { afterEach, describe, expect, it } from 'vitest';
import { Daemon } from './daemon.ts';

const running: Daemon[] = [];
let root: string | null = null;
afterEach(async () => {
  for (const d of running.splice(0)) await d.stop();
  if (root) rmSync(root, { recursive: true, force: true });
  root = null;
});

const ws = newId('workspace');

describe.runIf(process.platform === 'win32')('H48: mensagem para um terminal comum (PowerShell de verdade)', () => {
  it('chega só o comando (sem o cabeçalho que o PowerShell tentava rodar) e a resposta é a tela depois dele', async () => {
    root = mkdtempSync(join(tmpdir(), 'regente-shell-'));
    const d = new Daemon({ root, cliPath: join(root, 'regente.ts'), claudePath: null, codexPath: null, workspace: ws, timings: { inferAfterMs: 500 } });
    await d.start();
    running.push(d);
    const ia = d.addFromPreset({ ws, preset: 'shell', name: 'IA', cwd: root });
    // O PowerShell sobe e fica no prompt.
    await expect.poll(() => d.node(ia.ref.node)!.runtime!.status.state, { timeout: 30_000, interval: 200 }).toBe('idle');

    const asked = (await d.callAsHuman(1, 'ask', { to: 'IA', text: 'Write-Output ("ola" + 123)' })) as { result?: { id: string } };
    const id = asked.result!.id;
    const waited = (await d.callAsHuman(2, 'wait', { id, timeout_ms: 30_000 })) as { result?: { status: string; reply: { text: string } | null } };
    const screen = d.session(ia.ref.node)!.mirror;
    const esc = new RegExp(`${String.fromCharCode(27)}\\[[0-9;?]*[a-zA-Z]`, 'g');
    const shown = (await screen.serializeNow()).replace(esc, '');
    expect(shown).not.toContain('[regente msg=');
    expect(shown).not.toContain('ParserError');
    expect(waited.result!.status).toBe('replied');
    expect(waited.result!.reply!.text).toContain('ola123');
  }, 60_000);
});
