import { mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { bundledClaude, bundledCodex } from './locate.ts';

let root: string | null = null;
afterEach(() => {
  if (root) rmSync(root, { recursive: true, force: true });
  root = null;
});

const touch = (file: string, age = 0) => {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, '');
  const t = Date.now() / 1000 - age;
  utimesSync(file, t, t);
  return file;
};

describe.runIf(process.platform === 'win32')('H38: Claude e Codex que vêm dentro de apps e extensões', () => {
  it('acha o claude.exe do app Claude (Store e instalador) e da extensão do VS Code, o mais novo; nunca o executável do app', () => {
    root = mkdtempSync(join(tmpdir(), 'regente-locate-'));
    const env = { USERPROFILE: join(root, 'u'), LOCALAPPDATA: join(root, 'u', 'Local'), APPDATA: join(root, 'u', 'Roaming'), PATH: join(root, 'vazio') };
    // O app em si também se chama Claude.exe: não serve.
    touch(join(env.LOCALAPPDATA, 'AnthropicClaude', 'app-1.0.0', 'claude.exe'));
    expect(bundledClaude(env)).toBeNull();
    const store = touch(join(env.LOCALAPPDATA, 'Claude-Data', 'claude_abc', 'claude-code', '2.1.300', 'f00', 'claude.exe'), 300);
    expect(bundledClaude(env)).toBe(store);
    const squirrel = touch(join(env.APPDATA, 'Claude', 'claude-code', '2.1.310', 'claude.exe'), 200);
    expect(bundledClaude(env)).toBe(squirrel);
    const vscode = touch(join(env.USERPROFILE, '.vscode', 'extensions', 'anthropic.claude-code-2.1.320-win32-x64', 'resources', 'native-binary', 'claude.exe'), 100);
    expect(bundledClaude(env)).toBe(vscode);
  });

  it('acha o codex.exe da extensão do editor (Cursor também)', () => {
    root = mkdtempSync(join(tmpdir(), 'regente-locate-'));
    const env = { USERPROFILE: join(root, 'u'), LOCALAPPDATA: join(root, 'u', 'Local'), PATH: join(root, 'vazio') };
    // O executável do app (na raiz dele) não é a CLI.
    touch(join(env.LOCALAPPDATA, 'Programs', 'Codex', 'Codex.exe'));
    const before = bundledCodex(env);
    expect(before === null || !before.startsWith(root)).toBe(true);
    const cursor = touch(join(env.USERPROFILE, '.cursor', 'extensions', 'openai.chatgpt-0.5.0-win32-x64', 'bin', 'windows-x86_64', 'codex.exe'));
    expect(bundledCodex(env)).toBe(cursor);
  });
});
