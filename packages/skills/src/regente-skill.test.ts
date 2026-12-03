import { mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { MASTER_SKILL, SKILL_BODY, SKILL_CORE, manualText, skillMarkdown, writeClaudePlugin } from './regente-skill.ts';

let dir: string | undefined;
afterEach(() => {
  if (dir) rmSync(dir, { recursive: true, force: true });
  dir = undefined;
});

/** Subcomandos que a CLI tem hoje (tarefa 8). A skill não pode ensinar comando inexistente. */
const CLI_COMMANDS = new Set(['whoami', 'list', 'ask', 'say', 'reply', 'wait', 'orders', 'inbox', 'status', 'debug', 'hook', 'note', 'portal', 'attach', 'folder', 'android', 'browser', 'craft', 'mcp', 'vault', 'team']);

describe('skill regente', () => {
  it('tem frontmatter com nome e descrição', () => {
    const md = skillMarkdown();
    expect(md).toMatch(/^---\nname: regente\ndescription: .+\n---\n/);
  });

  it('só cita comandos que a CLI tem', () => {
    const used = [...SKILL_BODY.matchAll(/`regente ([a-z]+)/g)].map((m) => m[1]!);
    expect(used.length).toBeGreaterThan(5);
    for (const c of used) expect(CLI_COMMANDS.has(c), c).toBe(true);
  });

  it('a skill do Mestre (H32) só cita comandos que a CLI tem e não usa marca de terceiros', () => {
    const used = [...MASTER_SKILL.matchAll(/`regente ([a-z]+)/g)].map((m) => m[1]!);
    expect(used).toContain('team');
    for (const c of used) expect(CLI_COMMANDS.has(c), c).toBe(true);
    expect(MASTER_SKILL.toLowerCase()).not.toMatch(/maestri|maestro\b/);
  });

  it('descreve os cabeçalhos exatamente como o daemon os entrega', () => {
    for (const s of ['[regente msg=<id> from=<Name>]', '[regente reply to=<id> from=<Name>', 'Read it with: regente inbox read <id>', '(answer with: regente reply <id>']) {
      expect(SKILL_BODY).toContain(s);
    }
  });

  it('não usa marca de terceiros', () => {
    expect(skillMarkdown().toLowerCase()).not.toMatch(/maestri|maestro\b/);
  });

  it('escreve o plugin e não reescreve arquivo igual', () => {
    dir = mkdtempSync(join(tmpdir(), 'regente-plugin-'));
    writeClaudePlugin(dir);
    const skill = join(dir, 'skills', 'regente', 'SKILL.md');
    const manifest = JSON.parse(readFileSync(join(dir, '.claude-plugin', 'plugin.json'), 'utf8')) as { name: string };
    expect(manifest.name).toBe('regente');
    expect(readFileSync(skill, 'utf8')).toBe(skillMarkdown());
    const before = statSync(skill).mtimeMs;
    writeClaudePlugin(dir);
    expect(statSync(skill).mtimeMs).toBe(before);
  });
});

describe('H47: núcleo do manual e o resto sob demanda', () => {
  it('o núcleo tem receber, responder e falar com os outros, e aponta para regente manual; é bem menor', () => {
    expect(SKILL_CORE).toContain('## Incoming messages');
    expect(SKILL_CORE).toContain('regente reply <id>');
    expect(SKILL_CORE).toContain('regente manual <topic>');
    expect(SKILL_CORE).not.toContain('## Workspace vault');
    expect(SKILL_CORE.length).toBeLessThan(SKILL_BODY.length * 0.5);
  });

  it('regente manual <tópico> devolve só as seções do tópico; sem tópico, tudo; desconhecido lista as seções', () => {
    expect(manualText()).toBe(SKILL_BODY);
    const vault = manualText('vault');
    expect(vault.startsWith('## Workspace vault')).toBe(true);
    expect(vault).not.toContain('## Notes');
    expect(manualText('nada-disso')).toMatch(/Sections:[\s\S]*Incoming messages/);
  });
});
