import { appendFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { SessionUsage, UsageTally } from './usage.ts';

/** D3: contexto e tokens lidos do registro da conversa do Claude Code. */

const line = (id: string, u: Partial<Record<'input_tokens' | 'cache_read_input_tokens' | 'cache_creation_input_tokens' | 'output_tokens', number>>, extra: Record<string, unknown> = {}) =>
  JSON.stringify({ type: 'assistant', ...extra, message: { id, model: 'claude-sonnet-5-5', usage: u } }) + '\n';

let dir: string | undefined;
afterEach(() => {
  if (dir) rmSync(dir, { recursive: true, force: true });
  dir = undefined;
});

describe('UsageTally', () => {
  it('conta cada resposta uma vez; contexto = a última chamada; total = soma', () => {
    const t = new UsageTally();
    t.feed(line('m1', { input_tokens: 10, cache_creation_input_tokens: 1000, output_tokens: 50 }));
    // A mesma resposta repetida (um bloco por linha) não soma de novo.
    t.feed(line('m1', { input_tokens: 10, cache_creation_input_tokens: 1000, output_tokens: 50 }));
    t.feed(line('m2', { input_tokens: 5, cache_read_input_tokens: 1000, cache_creation_input_tokens: 200, output_tokens: 30 }));
    const v = t.value!;
    expect(v.calls).toBe(2);
    expect(v.context).toBe(5 + 1000 + 200 + 30);
    expect(v.total).toBe(1060 + 1235);
    expect(v.limit).toBe(200_000);
    expect(v.model).toBe('claude-sonnet-5-5');
  });

  it('linha cortada no meio espera o resto; subagente soma no total mas não é o contexto', () => {
    const t = new UsageTally();
    const l = line('m1', { input_tokens: 100, output_tokens: 1 });
    expect(t.feed(l.slice(0, 20))).toBe(false);
    expect(t.feed(l.slice(20))).toBe(true);
    t.feed(line('s1', { input_tokens: 9000, output_tokens: 1 }, { isSidechain: true }));
    expect(t.value!.context).toBe(101);
    expect(t.value!.total).toBe(101 + 9001);
    t.feed('lixo não-JSON com "usage"\n');
    expect(t.value!.calls).toBe(2);
  });

  it('acima de 200 mil, a janela é a de 1 milhão', () => {
    const t = new UsageTally();
    t.feed(line('m1', { cache_read_input_tokens: 250_000, output_tokens: 10 }));
    expect(t.value!.limit).toBe(1_000_000);
  });
});

describe('SessionUsage', () => {
  it('acha o arquivo da sessão em qualquer pasta de projeto e lê só o que cresceu', async () => {
    dir = mkdtempSync(join(tmpdir(), 'regente-usage-'));
    const sid = '11111111-2222-3333-4444-555555555555';
    const proj = join(dir, 'projects', 'C--algum-projeto');
    const u = new SessionUsage(sid, dir);
    expect(await u.poll(10_000)).toBe(false);
    mkdirSync(proj, { recursive: true });
    writeFileSync(join(proj, `${sid}.jsonl`), line('m1', { input_tokens: 3, output_tokens: 4 }));
    expect(await u.poll(20_000)).toBe(true);
    expect(u.value!.total).toBe(7);
    expect(await u.poll(21_000)).toBe(false);
    appendFileSync(join(proj, `${sid}.jsonl`), line('m2', { input_tokens: 1, output_tokens: 1 }));
    expect(await u.poll(22_000)).toBe(true);
    expect(u.value!.total).toBe(9);
  });
});
