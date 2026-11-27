import { mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { newId } from '@regente/protocol';
import { FolderError, FolderStore, folderName, listFolder } from './folders.ts';

const dirs: string[] = [];
const tmp = () => {
  const d = mkdtempSync(join(tmpdir(), 'regente-folder-'));
  dirs.push(d);
  return d;
};
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

describe('pastas de downloads (H8)', () => {
  it('lista só arquivos prontos, os mais novos primeiro; lê texto e dá o caminho do resto', () => {
    const dir = tmp();
    writeFileSync(join(dir, 'velho.txt'), 'oi');
    utimesSync(join(dir, 'velho.txt'), new Date(2020, 0, 1), new Date(2020, 0, 1));
    writeFileSync(join(dir, 'relatorio.pdf'), '%PDF-1.4');
    writeFileSync(join(dir, 'baixando.pdf.crdownload'), 'x');
    mkdirSync(join(dir, 'sub'));
    expect(listFolder(dir).map((f) => f.name)).toEqual(['relatorio.pdf', 'velho.txt']);
    expect(listFolder(join(dir, 'sumiu'))).toEqual([]);

    const store = new FolderStore();
    const ws = newId('workspace');
    const portal = newId('portal');
    const f = store.add({ ws, portal, path: dir });
    expect(folderName(f)).toBe(dir.split(/[\\/]/).pop());
    expect(store.read('VELHO.txt', [f]).text).toBe('oi');
    const pdf = store.read('relatorio.pdf', [f]);
    expect(pdf.text).toBeNull();
    expect(pdf.file.path).toBe(join(dir, 'relatorio.pdf'));
    // Nada fora das pastas dadas.
    expect(() => store.read('relatorio.pdf', [])).toThrow(FolderError);
    expect(() => store.read('../x', [f])).toThrow(FolderError);
  });

  it('um navegador tem uma pasta: a nova substitui a antiga; pasta inexistente ou relativa é recusada', () => {
    const store = new FolderStore();
    const events: string[] = [];
    store.onChange((e) => events.push(e.type));
    const ws = newId('workspace');
    const portal = newId('portal');
    const a = store.add({ ws, portal, path: tmp() });
    const b = store.add({ ws, portal, path: tmp() });
    expect(store.all()).toEqual([b]);
    expect(store.has(a.id)).toBe(false);
    expect(events).toEqual(['folder', 'removed', 'folder']);
    expect(() => store.add({ ws, portal, path: join(tmp(), 'nao-existe') })).toThrow(/não encontrada/);
    expect(() => store.add({ ws, portal, path: 'relativa' })).toThrow(/absoluto/);
  });
});
