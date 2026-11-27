import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { BROWSER_SKILL_NAME, browserConnectedNotice, browserGuide } from './browser-guide.ts';
import { SKILL_BODY, writeClaudePlugin } from './regente-skill.ts';

/** F3: guia do navegador embutido e a skill própria no plugin. */

/** Comandos que `regente browser` aceita (main/browser/commands.ts). O guia não pode citar outro. */
const COMMANDS = ['read', 'click', 'dblclick', 'hover', 'type', 'clear', 'key', 'select', 'check', 'uncheck', 'upload', 'scroll', 'open', 'back', 'forward', 'reload', 'url', 'wait', 'console', 'network', 'eval', 'viewport', 'screenshot', 'do', 'guide'];

describe('guia do navegador', () => {
  it('cobre o ciclo, os testes, a economia e todos os comandos; cabe em ~1000 tokens', () => {
    const g = browserGuide('claude-opus-5-5');
    for (const s of ['regente browser read', 'click 4', '--enter', "do '", 'screenshot', '--quiet', 'console', 'network', 'wait --url', '`!`', 'css:']) {
      expect(g, s).toContain(s);
    }
    for (const c of COMMANDS.filter((c) => c !== 'guide')) expect(g, c).toMatch(new RegExp(`\\b${c}\\b`));
    // Só comandos que existem: `regente browser <cmd>` no texto.
    for (const m of g.matchAll(/`regente browser (?:"<name>" )?([a-z]+)/g)) expect(COMMANDS.includes(m[1]!) || m[1] === 'command', m[1]).toBe(true);
    expect(g.length / 4).toBeLessThan(1000);
    expect(browserGuide('gpt-5')).toBe(g);
    expect(browserConnectedNotice(['Loja'])).toContain('the browser "Loja" is now connected to you');
  });

  it('o plugin traz a skill browser, e a skill geral só aponta para ela', () => {
    const dir = mkdtempSync(join(tmpdir(), 'regente-plugin-'));
    try {
      writeClaudePlugin(dir);
      const md = readFileSync(join(dir, 'skills', BROWSER_SKILL_NAME, 'SKILL.md'), 'utf8');
      expect(md).toMatch(/^---\nname: browser\ndescription: Use the browser portal/);
      expect(md).toContain('# Using the browser in Regente');
      expect(SKILL_BODY).toContain('regente:browser');
      expect(SKILL_BODY).not.toContain('css selector');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
