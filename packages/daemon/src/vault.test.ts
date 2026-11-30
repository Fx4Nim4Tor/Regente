import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { VAULT_MEMORY_MAX, VaultStore, parseFrontmatter, slug } from './vault.ts';

let dir: string | null = null;
afterEach(() => {
  if (dir) rmSync(dir, { recursive: true, force: true });
  dir = null;
});

function open(now = () => new Date('2026-11-29T12:00:00Z')) {
  dir = mkdtempSync(join(tmpdir(), 'regente-vault-'));
  let changed = 0;
  const v = new VaultStore(join(dir, 'vault'), { now, notes: () => [{ id: 'o_1', title: 'Briefing' }], onChange: () => changed++ });
  return { v, changed: () => changed };
}

describe('cofre do workspace (H32)', () => {
  it('nasce como cofre do Obsidian (.obsidian e index.md) e grava páginas com cabeçalho', () => {
    const { v, changed } = open();
    v.ensure();
    expect(existsSync(join(v.dir, '.obsidian'))).toBe(true);
    expect(existsSync(join(v.dir, 'index.md'))).toBe(true);
    const page = v.write('decisoes/2026-11-29-banco.md', '# Banco: Postgres\n\nUsar Postgres 16 pelo suporte a JSON.', { author: 'Dev' });
    expect(page).toMatchObject({ path: 'decisoes/2026-11-29-banco.md', title: 'Banco: Postgres', summary: 'Usar Postgres 16 pelo suporte a JSON.', author: 'Dev' });
    expect(changed()).toBe(1);
    const { meta, body } = parseFrontmatter(v.read('decisoes/2026-11-29-banco.md').text);
    expect(meta).toMatchObject({ title: 'Banco: Postgres', author: 'Dev', updated: '2026-11-29T12:00:00.000Z' });
    expect(body.startsWith('# Banco: Postgres')).toBe(true);
    // O índice lista a página com o resumo, em [[links]] do Obsidian, e aponta as notas do canvas.
    const index = readFileSync(join(v.dir, 'index.md'), 'utf8');
    expect(index).toContain('## Decisões');
    expect(index).toContain('[[decisoes/2026-11-29-banco|Banco: Postgres]] — Usar Postgres 16');
    expect(index).toContain('[Briefing](../notes/o_1.md)');
  });

  it('acrescenta mantendo o cabeçalho; o resumo dado vence', () => {
    const { v } = open();
    v.write('memoria/dev.md', '---\nsummary: O que o Dev aprendeu\n---\n- testes rodam com vitest', { author: 'Dev' });
    v.write('memoria/dev.md', '- o build usa esbuild', { mode: 'append', author: 'Dev' });
    const r = v.read('memoria/dev.md');
    expect(r.page.summary).toBe('O que o Dev aprendeu');
    expect(parseFrontmatter(r.text).body).toBe('- testes rodam com vitest\n- o build usa esbuild\n');
  });

  it('só .md dentro do cofre; index.md e .obsidian não se escrevem; limites pedem resumo', () => {
    const { v } = open();
    for (const bad of ['../fora.md', 'a/../../x.md', 'x.txt', '.obsidian/app.md', 'C:/x.md', 'a/.git/x.md']) expect(() => v.write(bad, 'x')).toThrow(/cofre|\.md/);
    expect(() => v.write('index.md', 'x')).toThrow(/feito pelo Regente/);
    expect(() => v.read('nao-existe.md')).toThrow(/inexistente/);
    expect(() => v.write('memoria/dev.md', 'x'.repeat(VAULT_MEMORY_MAX))).toThrow(/resuma/);
    expect(() => v.write('conhecimento/grande.md', 'y'.repeat(40 * 1024))).toThrow(/resuma/);
  });

  it('busca por palavras: título vale mais, sem acento; devolve a linha que achou', () => {
    const { v } = open();
    v.write('conhecimento/deploy.md', '# Deploy na Vercel\n\nO deploy roda com `vercel --prod`.');
    v.write('conhecimento/testes.md', '# Testes\n\nPara o deploy local use npm run preview.');
    v.write('decisoes/x.md', '# Outra coisa\n\nnada a ver');
    const hits = v.search('DEPLOY produção');
    expect(hits.map((h) => h.path)).toEqual(['conhecimento/deploy.md', 'conhecimento/testes.md']);
    expect(hits[1]!.line).toContain('deploy local');
    expect(v.search('ação')).toEqual([]);
    expect(v.search('a')).toEqual([]);
  });

  it('resumo para o começo do agente: mapa das páginas e a memória dele, pequeno', () => {
    const { v } = open();
    expect(v.digest('Dev')).toBe('');
    v.write('projeto.md', '# Projeto\n\nMigrar o site para Next.js.');
    v.write(`memoria/${slug('Dev')}.md`, '- usar pnpm, não npm');
    const d = v.digest('Dev');
    expect(d).toContain('- projeto.md — Migrar o site para Next.js.');
    expect(d).toContain('## Sua memória (memoria/dev.md)');
    expect(d).toContain('usar pnpm');
    for (let i = 0; i < 60; i++) v.write(`conhecimento/item-${i}.md`, `# Item ${i}\n\n${'texto '.repeat(30)}`);
    expect(Buffer.byteLength(v.digest('Dev'))).toBeLessThanOrEqual(3001);
  });

  it('conversas velhas viram uma linha no arquivo do ano e saem do índice', () => {
    let now = new Date('2026-01-10T10:00:00Z');
    const { v } = open(() => now);
    v.saveConversation('t_antiga', now, 'Conversa de Dev com QA', '- Dev pediu: revisar → QA: ok');
    now = new Date('2026-11-29T10:00:00Z');
    v.saveConversation('t_nova', now, 'Conversa de Mestre com Dev', '- Mestre pediu: portar → Dev: feito');
    expect(v.prune()).toBe(1);
    const pages = v.list('conversas').map((p) => p.path);
    expect(pages).toContain('conversas/2026-11/t_nova.md');
    expect(pages).toContain('conversas/arquivo-2026.md');
    expect(pages).not.toContain('conversas/2026-01/t_antiga.md');
    expect(v.read('conversas/arquivo-2026.md').text).toContain('2026-01-10 Conversa de Dev com QA');
    const index = readFileSync(join(v.dir, 'index.md'), 'utf8');
    expect(index).toContain('Conversa de Mestre com Dev');
    expect(index).not.toContain('arquivo-2026');
  });

  it('grafo: links entre páginas, os que ainda não existem; renomear atualiza quem citava (H33)', () => {
    const { v } = open();
    v.write('projeto.md', '# Projeto\n\nDecisões em [[banco]] e [[deploy]].');
    v.write('decisoes/banco.md', '# Banco\n\nVolta ao [[projeto|projeto]].');
    const g = v.graph();
    expect(g.pages.map((p) => p.path).sort()).toEqual(['decisoes/banco.md', 'projeto.md']);
    expect(g.links).toEqual(expect.arrayContaining([{ from: 'projeto.md', to: 'decisoes/banco.md' }, { from: 'decisoes/banco.md', to: 'projeto.md' }]));
    expect(g.missing).toEqual([{ from: 'projeto.md', target: 'deploy' }]);
    const r = v.rename('decisoes/banco.md', 'decisoes/postgres.md');
    expect(r.path).toBe('decisoes/postgres.md');
    expect(v.read('projeto.md').text).toContain('[[decisoes/postgres]]');
    expect(() => v.read('decisoes/banco.md')).toThrow(/inexistente/);
    expect(() => v.rename('projeto.md', 'decisoes/postgres.md')).toThrow(/já existe/);
  });
});
