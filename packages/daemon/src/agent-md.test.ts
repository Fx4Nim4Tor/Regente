import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { listAgentMd, mdAllowed, mdFileName, mdKey, newAgentMdPath } from './agent-md.ts';

const dirs: string[] = [];
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

function fixture() {
  const root = mkdtempSync(join(tmpdir(), 'regente-md-'));
  dirs.push(root);
  const configDir = join(root, 'config');
  const repo = join(root, 'repo');
  const cwd = join(repo, 'app');
  const agentDir = join(root, 'agents', 'n_1');
  for (const d of [join(configDir, 'rules'), join(cwd, '.claude', 'rules'), join(agentDir, '.claude', 'rules'), join(repo, 'docs')]) mkdirSync(d, { recursive: true });
  writeFileSync(join(configDir, 'CLAUDE.md'), 'global');
  writeFileSync(join(configDir, 'rules', 'estilo.md'), 'curto');
  writeFileSync(join(repo, 'CLAUDE.md'), 'repo\nVeja @docs/guia.md\n```\n@nao/importa.md\n```');
  writeFileSync(join(repo, 'docs', 'guia.md'), 'guia');
  writeFileSync(join(cwd, 'CLAUDE.md'), 'app');
  writeFileSync(join(cwd, 'CLAUDE.local.md'), 'meu');
  writeFileSync(join(cwd, '.claude', 'rules', 'testes.md'), '---\npaths: ["src/**"]\n---\nrode os testes');
  writeFileSync(join(agentDir, '.claude', 'rules', 'papel.md'), 'você é o revisor');
  return { root, configDir, repo, cwd, agentDir };
}

describe('MDs de um agente (H18)', () => {
  it('lista na ordem do Claude: global, regras, projeto de cima para baixo, local, regras do projeto, do agente e imports', () => {
    const f = fixture();
    const list = listAgentMd({ cwd: f.cwd, configDir: f.configDir, agentDir: f.agentDir, excludes: [] });
    // Só o que está na pasta do teste (as pastas acima dela podem ter CLAUDE.md de verdade).
    expect(list.filter((e) => e.path.startsWith(f.root)).map((e) => [e.scope, e.path.slice(f.root.length + 1).replace(/\\/g, '/')])).toEqual([
      ['global', 'config/CLAUDE.md'],
      ['global-rule', 'config/rules/estilo.md'],
      ['project', 'repo/CLAUDE.md'],
      ['project', 'repo/app/CLAUDE.md'],
      ['project-local', 'repo/app/CLAUDE.local.md'],
      ['project-rule', 'repo/app/.claude/rules/testes.md'],
      ['agent', 'agents/n_1/.claude/rules/papel.md'],
      ['import', 'repo/docs/guia.md'],
    ]);
    expect(list.find((e) => e.scope === 'project-rule')!.lazy).toBe(true);
    expect(list.find((e) => e.scope === 'agent')!.remove).toBe('delete');
    expect(list.find((e) => e.scope === 'project')!.remove).toBe('exclude');
    expect(list[0]!.tokens).toBe(2);
  });

  it('tirado deste agente fica marcado (e o import dele some); só lê e grava o que está na lista', () => {
    const f = fixture();
    const repoMd = join(f.repo, 'CLAUDE.md');
    const list = listAgentMd({ cwd: f.cwd, configDir: f.configDir, agentDir: f.agentDir, excludes: [mdKey(repoMd)] });
    expect(list.find((e) => e.path === repoMd)!.excluded).toBe(true);
    expect(list.some((e) => e.scope === 'import')).toBe(false);
    const place = { cwd: f.cwd, configDir: f.configDir, agentDir: f.agentDir, excludes: [] };
    expect(mdAllowed(place, join(f.cwd, 'CLAUDE.md'))).toBe(true);
    expect(mdAllowed(place, join(f.agentDir, '.claude', 'rules', 'novo.md'))).toBe(true);
    expect(mdAllowed(place, join(f.root, 'outro.md'))).toBe(false);
    expect(mdAllowed(place, join(f.cwd, 'segredo.txt'))).toBe(false);
  });

  it('nome seguro e sem sobrescrever; chave com barras normais', () => {
    const f = fixture();
    expect(mdFileName('Regras de Revisão!')).toBe('Regras-de-Revisao.md');
    expect(mdFileName('../../x')).toBe('x.md');
    expect(newAgentMdPath(f.agentDir, 'papel')).toBe(join(f.agentDir, '.claude', 'rules', 'papel-2.md'));
    expect(mdKey('C:\\a\\b\\CLAUDE.md')).toBe('C:/a/b/CLAUDE.md');
  });
});
