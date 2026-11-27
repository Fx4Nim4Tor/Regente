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
