import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { fileIn, freePath, safeName } from './downloads.ts';

const dirs: string[] = [];
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

describe('downloads dos navegadores (H8)', () => {
  it('nome seguro no Windows, sem pasta', () => {
    expect(safeName('relatório:final?.pdf')).toBe('relatóriofinal.pdf');
    expect(safeName('..\\..\\evil.exe')).toBe('evil.exe');
    expect(safeName('')).toBe('download');
    expect(safeName('nome. ')).toBe('nome');
  });

  it('não sobrescreve: nome (1), nome (2)…, contando os que estão baixando', () => {
    const dir = mkdtempSync(join(tmpdir(), 'regente-dl-'));
    dirs.push(dir);
    writeFileSync(join(dir, 'a.pdf'), 'x');
    expect(freePath(dir, 'b.pdf', new Set())).toBe(join(dir, 'b.pdf'));
    expect(freePath(dir, 'a.pdf', new Set())).toBe(join(dir, 'a (1).pdf'));
    expect(freePath(dir, 'a.pdf', new Set([join(dir, 'a (1).pdf').toLowerCase()]))).toBe(join(dir, 'a (2).pdf'));
  });

  it('abrir só arquivos de dentro da pasta', () => {
    const dir = join(tmpdir(), 'pasta');
    expect(fileIn(dir, 'a.pdf')).toBe(join(dir, 'a.pdf'));
    expect(fileIn(dir, '..\\..\\Windows\\x.exe')).toBe(join(dir, 'x.exe'));
    expect(fileIn('relativa', 'a.pdf')).toBeNull();
    expect(fileIn(dir, '')).toBeNull();
  });
});
