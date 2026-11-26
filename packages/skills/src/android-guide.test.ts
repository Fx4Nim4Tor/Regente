import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ANDROID_SKILL_NAME, androidConnectedNotice, androidGuide, androidProfile } from './android-guide.ts';
import { SKILL_BODY, writeClaudePlugin } from './regente-skill.ts';

/** E5: guia do Android embutido, por modelo, e a skill própria no plugin. */

describe('guia do Android', () => {
  it('perfil por modelo; por enquanto todos usam o do Claude', () => {
    expect(androidProfile('claude-opus-5-5')).toBe('claude');
    expect(androidProfile('sonnet[1m]')).toBe('claude');
    expect(androidProfile(null)).toBe('claude');
    expect(androidProfile('gpt-5')).toBe('claude');
    expect(androidGuide('gpt-5')).toBe(androidGuide('claude-sonnet-5-5'));
  });

  it('o guia cobre o ciclo, a economia e todos os comandos; cabe em ~1000 tokens', () => {
    const g = androidGuide();
    for (const s of ['regente android read', 'tap 4', "do 'tap 2", 'screenshot', '--quiet', 'launch', 'wait', 'scroll', 'key back', 'type', 'install', 'rotate', 'swipe', 'clear', 'long']) {
      expect(g, s).toContain(s);
    }
    // ~4 caracteres por token.
    expect(g.length / 4).toBeLessThan(1000);
    expect(androidConnectedNotice(['Pixel 7', 'Tablet'])).toBe(
      'Regente: the Android simulator "Pixel 7", "Tablet" is now connected to you. To operate it, use `regente android <command>` (load the regente:android skill first, or run `regente android guide`).',
    );
  });

  it('o plugin traz a skill android, e a skill geral só aponta para ela', () => {
    const dir = mkdtempSync(join(tmpdir(), 'regente-plugin-'));
    try {
      writeClaudePlugin(dir);
      const md = readFileSync(join(dir, 'skills', ANDROID_SKILL_NAME, 'SKILL.md'), 'utf8');
      expect(md).toMatch(/^---\nname: android\ndescription: Operate the Android simulator/);
      expect(md).toContain('# Using the Android simulator in Regente');
      expect(SKILL_BODY).toContain('regente:android');
      expect(SKILL_BODY).not.toContain('click "x,y"');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
