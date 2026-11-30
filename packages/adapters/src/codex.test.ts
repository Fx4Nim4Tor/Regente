import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CODEX_PROFILE, codexArgs, codexEnv, codexNotify, codexNotifyPayload, findCodex } from './codex.ts';

describe('adaptador Codex (H22)', () => {
  it('sessão nova e retomada, com instruções e notify em TOML (aspas e quebras de linha escapadas)', () => {
    const args = codexArgs({ cwd: 'C:\\proj', instructions: 'Use "regente".\nSempre responda.', notify: ['C:\\R\\regente.exe', 'hook', 'Stop', '--codex'] });
    expect(args).toEqual([
      '--cd', 'C:\\proj', '--sandbox', 'workspace-write', '--ask-for-approval', 'on-request',
      '-c', 'developer_instructions="Use \\"regente\\".\\nSempre responda."',
      '-c', 'notify=["C:\\\\R\\\\regente.exe","hook","Stop","--codex"]',
    ]);
    expect(codexArgs({ cwd: '/p', instructions: 'x', notify: ['r'], resume: 'th-1', model: 'gpt-x' }).slice(0, 2)).toEqual(['resume', 'th-1']);
    expect(codexArgs({ cwd: '/p', instructions: 'x', notify: ['r'], model: 'gpt-x' })).toContain('gpt-x');
    // H34: esforço do Codex (até high; acima disso, high).
    expect(codexArgs({ cwd: '/p', instructions: 'x', notify: ['r'], effort: 'medium' })).toContain('model_reasoning_effort="medium"');
    expect(codexArgs({ cwd: '/p', instructions: 'x', notify: ['r'], effort: 'max' })).toContain('model_reasoning_effort="high"');
    expect(codexArgs({ cwd: '/p', instructions: 'x', notify: ['r'] }).join(' ')).not.toContain('model_reasoning_effort');
  });

  it('notify: o JSON do fim de resposta vira o hook Stop; em desenvolvimento a CLI roda pelo Node', () => {
    expect(codexNotify('C:\\R\\regente.exe')).toEqual(['C:\\R\\regente.exe', 'hook', 'Stop', '--codex']);
    expect(codexNotify('/repo/cli/main.ts', '/bin/node')).toEqual(['/bin/node', '/repo/cli/main.ts', 'hook', 'Stop', '--codex']);
    const json = JSON.stringify({ type: 'agent-turn-complete', 'thread-id': 't-9', 'turn-id': 'u', cwd: '/p', 'input-messages': ['oi'], 'last-assistant-message': 'feito' });
    expect(codexNotifyPayload(json)).toEqual({ last_assistant_message: 'feito', session_id: 't-9', cwd: '/p' });
    expect(codexNotifyPayload('{"type":"outro"}')).toBeNull();
    expect(codexNotifyPayload('não é json')).toBeNull();
  });

  it('perfil: prompt do compositor e diálogos que pedem você', () => {
    expect(CODEX_PROFILE.prompt.test('› ')).toBe(true);
    expect(CODEX_PROFILE.prompt.test('> Escreva aqui')).toBe(true);
    expect(CODEX_PROFILE.prompt.test('Working (3s • esc to interrupt)')).toBe(false);
    const reason = (s: string) => CODEX_PROFILE.dialogs.find((d) => d.pattern.test(s))?.reason;
    expect(reason('Sign in with ChatGPT')).toMatch(/login/);
    expect(reason('Would you like to run the following command?')).toMatch(/aprovação/);
    expect(reason('Do you trust the files in this folder?')).toMatch(/confiar/);
    expect(codexEnv({ PATH: 'x', CODEX_THREAD_ID: 'y', CODEX_HOME: 'z' })).toEqual({ PATH: 'x', CODEX_HOME: 'z' });
  });

  it.runIf(process.platform === 'win32')('no Windows troca o codex.cmd do npm pelo script do pacote rodado pelo Node', () => {
    const d = mkdtempSync(join(tmpdir(), 'regente-codex-'));
    try {
      writeFileSync(join(d, 'codex.cmd'), '@echo off');
      writeFileSync(join(d, 'node.exe'), '');
      // H38: sem o pacote ao lado (pnpm, yarn, nvm...), roda o próprio .cmd pelo cmd.
      expect(findCodex({ PATH: d })).toEqual({ file: 'cmd.exe', prefix: ['/d', '/c', join(d, 'codex.cmd')] });
      mkdirSync(join(d, 'node_modules', '@openai', 'codex', 'bin'), { recursive: true });
      writeFileSync(join(d, 'node_modules', '@openai', 'codex', 'bin', 'codex.js'), '');
      expect(findCodex({ PATH: d })).toEqual({ file: join(d, 'node.exe'), prefix: [join(d, 'node_modules', '@openai', 'codex', 'bin', 'codex.js')] });
      writeFileSync(join(d, 'codex.exe'), '');
      expect(findCodex({ PATH: d })).toEqual({ file: join(d, 'codex.exe'), prefix: [] });
    } finally {
      rmSync(d, { recursive: true, force: true });
    }
  });
});

describe('MCP do Regente no Codex (H25)', () => {
  it('liga o servidor regente com as variáveis que ele precisa herdar', () => {
    const args = codexArgs({ cwd: 'C:/p', instructions: 'x', notify: ['regente'], mcp: { command: 'C:/r/regente.exe', args: ['mcp'], envVars: ['REGENTE_TOKEN'] } });
    expect(args).toContain('mcp_servers.regente.command="C:/r/regente.exe"');
    expect(args).toContain('mcp_servers.regente.args=["mcp"]');
    expect(args).toContain('mcp_servers.regente.env_vars=["REGENTE_TOKEN"]');
  });
});
