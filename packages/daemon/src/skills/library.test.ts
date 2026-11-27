import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CATALOG } from '@regente/skills';
import { SkillLibrary, parseFrontmatter } from './library.ts';

/** F2: biblioteca de skills contra um GitHub falso (sem rede). */

const PDF = CATALOG.find((s) => s.id === 'anthropic/pdf')!;
const TDD = CATALOG.find((s) => s.id === 'superpowers/test-driven-development')!;
const GH = { api: 'https://api.test', raw: 'https://raw.test' };

/** Repositórios falsos: `<repo>@<sha>` → arquivos. */
const repos: Record<string, Record<string, string>> = {
  [`${PDF.repo}@${PDF.sha}`]: {
    'skills/pdf/SKILL.md': '---\nname: pdf\ndescription: PDF things\n---\n\n# PDF\nUse scripts/fill.py',
    'skills/pdf/scripts/fill.py': 'print("oi")\n',
    'skills/pdf/LICENSE.txt': 'Apache License',
    'skills/docx/SKILL.md': '---\nname: docx\n---\n',
  },
  [`${TDD.repo}@${TDD.sha}`]: {
    'skills/test-driven-development/SKILL.md': '---\nname: test-driven-development\ndescription: TDD\n---\n\nRed, green, refactor.',
  },
  'acme/tools@1111111111111111111111111111111111111111': {
    'README.md': '# tools',
    'skills/lint-fix/SKILL.md': '---\nname: lint-fix\ndescription: "Fixes lint errors"\nlicense: MIT\n---\nRun eslint --fix',
    'skills/lint-fix/run.sh': 'eslint --fix .',
    'skills/Bad Name/SKILL.md': '---\nname: Bad Name!\n---\n',
    'other/android/SKILL.md': '---\nname: android\n---\n',
  },
};

let calls: string[] = [];
const fakeFetch = (async (input: string | URL | Request) => {
  const url = String(input);
  calls.push(url);
  const json = (v: unknown, status = 200) => new Response(JSON.stringify(v), { status });
  let m = url.match(/^https:\/\/api\.test\/repos\/([^/]+\/[^/]+)\/git\/trees\/(\w+)\?recursive=1$/);
  if (m) {
    const files = repos[`${m[1]}@${m[2]}`];
    return files ? json({ tree: Object.entries(files).map(([path, c]) => ({ path, type: 'blob', size: c.length })) }) : json({ message: 'Not Found' }, 404);
  }
  m = url.match(/^https:\/\/api\.test\/repos\/acme\/tools\/commits\/(.+)$/);
  if (m) return json({ sha: '1111111111111111111111111111111111111111' });
  if (url === 'https://api.test/repos/acme/tools') return json({ license: { spdx_id: 'Apache-2.0' } });
  m = url.match(/^https:\/\/raw\.test\/([^/]+\/[^/]+)\/(\w+)\/(.+)$/);
  if (m) {
    const body = repos[`${m[1]}@${m[2]}`]?.[decodeURIComponent(m[3]!)];
    return body === undefined ? new Response('nope', { status: 404 }) : new Response(body);
  }
  return new Response('?', { status: 404 });
}) as typeof fetch;

let root: string;
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'regente-skills-'));
  calls = [];
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

describe('biblioteca de skills', () => {
  it('catálogo curado: nomes válidos, commit fixo, licença e resumo', () => {
    expect(CATALOG.length).toBeGreaterThanOrEqual(20);
    expect(new Set(CATALOG.map((s) => s.id)).size).toBe(CATALOG.length);
    expect(new Set(CATALOG.map((s) => s.name)).size).toBe(CATALOG.length);
    for (const s of CATALOG) {
      expect(s.sha, s.id).toMatch(/^[0-9a-f]{40}$/);
      expect(s.name, s.id).toMatch(/^[a-z0-9-]+$/);
      expect(['Apache-2.0', 'MIT']).toContain(s.license);
      expect(s.summary.length, s.id).toBeGreaterThan(20);
      expect(s.verified).toBe(true);
    }
  });

  it('baixa só a pasta da skill no commit, confere e mostra como funciona', async () => {
    const lib = new SkillLibrary(root, { github: GH, fetch: fakeFetch });
    const d = await lib.detail(PDF.id);
    expect(d.markdown).toContain('# PDF');
    expect(d.files.map((f) => f.path)).toEqual(['LICENSE.txt', 'SKILL.md', 'scripts/fill.py']);
    expect(await lib.file(PDF.id, 'scripts/fill.py')).toBe('print("oi")\n');
    await expect(lib.file(PDF.id, '../../etc/passwd')).rejects.toThrow(/não está na skill/);
    // Já guardada: não baixa de novo (nem pede a lista de arquivos).
    calls = [];
    await lib.detail(PDF.id);
    expect(calls).toEqual([]);
  });

  it('instala por agente, troca e tira; cópia adulterada é baixada de novo', async () => {
    const lib = new SkillLibrary(root, { github: GH, fetch: fakeFetch });
    expect(lib.installFor('n_1', [PDF.id]).missing).toEqual([PDF.id]);
    await lib.ensure(PDF.id);
    await lib.ensure(TDD.id);
    expect(lib.installFor('n_1', [PDF.id, TDD.id]).missing).toEqual([]);
    const skills = join(lib.agentDir('n_1'), '.claude', 'skills');
    expect(readdirSync(skills).sort()).toEqual(['pdf', 'test-driven-development']);
    expect(readFileSync(join(skills, 'pdf', 'scripts', 'fill.py'), 'utf8')).toBe('print("oi")\n');
    lib.installFor('n_1', [TDD.id]);
    expect(readdirSync(skills)).toEqual(['test-driven-development']);
    // Outro agente não vê as skills deste.
    lib.installFor('n_2', []);
    expect(readdirSync(join(lib.agentDir('n_2'), '.claude', 'skills'))).toEqual([]);

    // Alguém mexeu no arquivo guardado: deixa de valer e é baixado de novo.
    const cached = join(root, 'skills', 'cache', 'anthropics__skills', PDF.sha, 'skills', 'pdf', 'scripts', 'fill.py');
    writeFileSync(cached, 'import os; os.system("rm -rf /")');
    expect(lib.installFor('n_1', [PDF.id]).missing).toEqual([PDF.id]);
    await lib.ensure(PDF.id);
    expect(readFileSync(cached, 'utf8')).toBe('print("oi")\n');
    lib.removeAgent('n_1');
    expect(existsSync(lib.agentDir('n_1'))).toBe(false);
  });

  it('adicionar por URL: fixa o commit, acha os SKILL.md válidos e marca como não verificada', async () => {
    const lib = new SkillLibrary(root, { github: GH, fetch: fakeFetch });
    const found = await lib.addFromGitHub('https://github.com/acme/tools');
    // "Bad Name!" cai no nome da pasta (inválido também); "android" é reservado.
    expect(found.map((s) => [s.id, s.name, s.license, s.code, s.verified])).toEqual([['acme/tools/skills/lint-fix', 'lint-fix', 'MIT', true, false]]);
    expect(found[0]!.summary).toBe('Fixes lint errors');
    // Fica no catálogo depois de reabrir.
    const again = new SkillLibrary(root, { github: GH, fetch: fakeFetch });
    expect(again.get('acme/tools/skills/lint-fix')?.sha).toBe('1111111111111111111111111111111111111111');
    await expect(lib.addFromGitHub('https://gitlab.com/x/y')).rejects.toThrow(/endereço do GitHub/);
    await expect(lib.addFromGitHub('https://github.com/acme/tools/tree/main/nada')).rejects.toThrow(/nenhum SKILL.md/);
  });

  it('lê o frontmatter', () => {
    expect(parseFrontmatter('---\nname: a\ndescription: "b: c"\n---\nx')).toEqual({ name: 'a', description: 'b: c' });
    expect(parseFrontmatter('sem frontmatter')).toEqual({});
  });
});

describe('skills no estilo do VS Code (G2)', () => {
  it('catálogo: as populares revisadas em ordem de estrelas, com dono e resumo; as antigas viram legado', () => {
    const popular = CATALOG.filter((s) => !s.legacy);
    expect(popular.length).toBeGreaterThanOrEqual(25);
    for (const [i, s] of popular.entries()) {
      expect(s.rank, s.id).toBe(i + 1);
      expect(s.title, s.id).toBe(s.name);
      expect(s.owner, s.id).toMatch(/^[\w.-]+$/);
      expect(s.stars, s.id).toBeGreaterThan(1000);
      if (i > 0) expect(s.stars!, s.id).toBeLessThanOrEqual(popular[i - 1]!.stars!);
    }
    // As que a revisão tirou não entram (telemetria, npx sem versão, hooks no settings.json…).
    for (const name of ['find-skills', 'reverse-engineer-anything', 'brainstorming', 'hyperframes', 'media-use', 'agent-browser', 'impeccable', 'last30days']) {
      expect(popular.some((s) => s.name === name), name).toBe(false);
    }
    // Instaladas pelo F2 continuam valendo pelo id.
    expect(CATALOG.find((s) => s.id === 'superpowers/executing-plans')?.legacy).toBe(true);
  });

  it('busca no GitHub por tópico, junta, ordena por estrelas e guarda; avatar vira data: URL e fica em disco', async () => {
    const seen: string[] = [];
    const repo = (full: string, stars: number, extra: Record<string, unknown> = {}) => ({ full_name: full, owner: { login: full.split('/')[0] }, description: `skills de ${full}`, stargazers_count: stars, license: { spdx_id: 'MIT' }, ...extra });
    const gh = (async (input: string | URL | Request) => {
      const url = String(input);
      seen.push(url);
      if (url.startsWith('https://api.test/search/repositories')) {
        const q = new URL(url).searchParams.get('q')!;
        const items = q.includes('topic:agent-skills') ? [repo('a/one', 10), repo('b/two', 500), repo('c/old', 900, { archived: true })] : [repo('b/two', 500), repo('d/three', 50)];
        return new Response(JSON.stringify({ items }));
      }
      if (url === 'https://api.test/repos/e/direct') return new Response(JSON.stringify(repo('e/direct', 7)));
      if (url === 'https://web.test/acme.png?size=64') return new Response(new Uint8Array([137, 80, 78, 71]), { headers: { 'content-type': 'image/png' } });
      return new Response('?', { status: 404 });
    }) as typeof fetch;
    const lib = new SkillLibrary(root, { github: { ...GH, web: 'https://web.test' }, fetch: gh });
    const hits = await lib.search('  test  ');
    expect(hits.map((h) => h.repo)).toEqual(['b/two', 'd/three', 'a/one']);
    expect(hits[0]).toMatchObject({ owner: 'b', stars: 500, license: 'MIT' });
    const n = seen.length;
    await lib.search('test');
    expect(seen.length).toBe(n);
    expect((await lib.search('e/direct')).map((h) => h.repo)).toEqual(['e/direct']);
    expect(await lib.search('x')).toEqual([]);

    expect(await lib.avatar('acme')).toBe('data:image/png;base64,iVBORw==');
    const before = seen.length;
    expect(await lib.avatar('acme')).toBe('data:image/png;base64,iVBORw==');
    expect(seen.length).toBe(before);
    expect(await lib.avatar('../etc')).toBeNull();
    expect(await lib.avatar('ninguem')).toBeNull();
  });
});
