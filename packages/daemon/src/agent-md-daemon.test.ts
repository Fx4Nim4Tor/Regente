import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { newId } from '@regente/protocol';
import { readCanvas } from '@regente/storage';
import { afterEach, describe, expect, it } from 'vitest';
import { COMPACT_FOCUS, Daemon } from './daemon.ts';
import { mdKey } from './agent-md.ts';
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
  const spawned: Array<{ args: string[]; env: Record<string, string | undefined> }> = [];
  const spawner: PtySpawner = (_file, args, opts) => {
    spawned.push({ args, env: opts.env as Record<string, string | undefined> });
    return new FakePty(opts);
  };
  const d = new Daemon({ root: root!, cliPath: join(root!, 'regente.ts'), spawner, claudePath: 'claude', workspace: ws, persistCanvas: true, requireConnections: true });
  await d.start();
  running.push(d);
  return { d, spawned };
}

describe('MDs e contexto de um agente Claude (H18)', () => {
  it('lista, cria, edita, tira só deste agente (claudeMdExcludes) e reinicia mantendo id, conversa e pasta', async () => {
    root = mkdtempSync(join(tmpdir(), 'regente-mdd-'));
    const cwd = join(root, 'proj');
    mkdirSync(cwd);
    writeFileSync(join(cwd, 'CLAUDE.md'), 'regras do projeto');
    const { d, spawned } = await open();
    const info = d.addClaudeCodeNode({ name: 'Rev', ws, cwd, claudePath: 'claude', configDir: join(root, 'cfg') });
    const id = info.ref.node;
    const sessionId = info.sessionId!;
    // Ambiente: MDs da pasta do agente e o limiar padrão para o próprio Claude.
    expect(spawned[0]!.env['CLAUDE_CODE_ADDITIONAL_DIRECTORIES_CLAUDE_MD']).toBe('1');
    expect(spawned[0]!.env['CLAUDE_AUTOCOMPACT_PCT_OVERRIDE']).toBe('75');

    const proj = join(cwd, 'CLAUDE.md');
    expect(d.agentMd(id).entries.some((e) => e.path === proj && e.scope === 'project')).toBe(true);
    const mine = d.addAgentMd(id, 'Papel do revisor', { text: 'revise com cuidado' });
    expect(mine.endsWith(join('.claude', 'rules', 'Papel-do-revisor.md'))).toBe(true);
    d.writeAgentMd(id, mine, 'revise com muito cuidado');
    expect(d.readAgentMd(id, mine)).toBe('revise com muito cuidado');
    expect(() => d.readAgentMd(id, join(root!, 'fora.md'))).toThrow(/não é um MD/);

    d.removeAgentMd(id, proj);
    expect(d.agentMd(id).entries.find((e) => e.path === proj)!.excluded).toBe(true);
    expect(existsSync(proj)).toBe(true); // o do projeto fica no disco
    d.setAutoCompact(id, 50);

    const back = await d.restartNode(id);
    expect(back.ref.node).toBe(id);
    expect(spawned).toHaveLength(2);
    // Sem a conversa no disco (teste), não dá `--resume`; a sessão continua a mesma.
    expect(back.sessionId).toBe(sessionId);
    expect(existsSync(mine)).toBe(true); // a pasta do agente não foi apagada
    const settingsFile = spawned[1]!.args[spawned[1]!.args.indexOf('--settings') + 1]!;
    expect(JSON.parse(readFileSync(settingsFile, 'utf8')).claudeMdExcludes).toEqual([mdKey(proj)]);
    expect(spawned[1]!.env['CLAUDE_AUTOCOMPACT_PCT_OVERRIDE']).toBe('50');

    d.includeAgentMd(id, proj);
    expect(d.agentMd(id).entries.find((e) => e.path === proj)!.excluded).toBe(false);
    d.removeAgentMd(id, mine);
    expect(existsSync(mine)).toBe(false); // o dele é apagado
    d.removeAgentMd(id, proj);
    await d.stop();
    running.splice(0);
    // Salvo no canvas: volta ao reabrir.
    const saved = readCanvas(root!, ws).canvas!.nodes.find((n) => n.id === id)!;
    expect(saved.mdExcludes).toEqual([mdKey(proj)]);
    expect(saved.autoCompactPct).toBe(50);
  });

  it('compacta sozinho no limiar do agente, uma vez a cada 15 min; desligado não compacta', async () => {
    root = mkdtempSync(join(tmpdir(), 'regente-mdc-'));
    const { d } = await open();
    const info = d.addClaudeCodeNode({ name: 'Dev', ws, cwd: root, claudePath: 'claude', configDir: join(root, 'cfg') });
    const id = info.ref.node;
    const sent: string[] = [];
    info.runtime!.command = (t: string) => void sent.push(t);
    const usage = (context: number) => ({ context, limit: 200_000, total: context, input: 0, cacheRead: 0, cacheWrite: 0, output: 0, calls: 1, model: null });
    d.setAutoCompact(id, 50);
    expect(d.autoCompactCheck(id, usage(96_000), 0)).toBe(false); // 48%
    expect(d.autoCompactCheck(id, usage(104_000), 1000)).toBe(true); // 52%
    expect(sent).toEqual([COMPACT_FOCUS]);
    expect(d.autoCompactCheck(id, usage(150_000), 1000 + 60_000)).toBe(false); // ainda no intervalo
    expect(d.autoCompactCheck(id, usage(150_000), 1000 + 16 * 60_000)).toBe(true);
    d.setAutoCompact(id, null);
    expect(d.autoCompactCheck(id, usage(199_000), 1000 + 40 * 60_000)).toBe(false);
    expect(d.compactedAt(id)).toBe(1000 + 16 * 60_000);
  });
});
