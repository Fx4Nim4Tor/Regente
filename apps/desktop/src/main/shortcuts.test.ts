import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { fixAppShortcuts, shortcutDirs, type ShortcutInfo } from './shortcuts.ts';

let root: string | null = null;
afterEach(() => {
  if (root) rmSync(root, { recursive: true, force: true });
  root = null;
});

describe('H46: atalhos do app com a identidade antiga', () => {
  it('atualiza só os que abrem este app e ainda não têm a identidade nova (barra, implícitos, Menu, Área de Trabalho)', () => {
    root = mkdtempSync(join(tmpdir(), 'regente-lnk-'));
    const env = { APPDATA: join(root, 'Roaming'), USERPROFILE: join(root, 'u') };
    const dirs = shortcutDirs(env);
    const exe = 'C:\\App\\Regente.exe';
    const fake = new Map<string, ShortcutInfo>();
    const put = (path: string, info: ShortcutInfo) => {
      mkdirSync(join(path, '..'), { recursive: true });
      writeFileSync(path, '');
      fake.set(path, info);
    };
    const implicit = join(dirs[1]!, '166b1a39ec27f3dc', 'Regente.lnk');
    put(implicit, { target: exe, appUserModelId: 'Regente' });
    put(join(dirs[3]!, 'Colmeia.lnk'), { target: 'c:\\app\\regente.exe' });
    put(join(dirs[0]!, 'Chrome.lnk'), { target: 'C:\\Chrome\\chrome.exe' });
    put(join(dirs[2]!, 'Colmeia.lnk'), { target: exe, appUserModelId: 'Colmeia' });
    const updates: Array<[string, string]> = [];
    const changed = fixAppShortcuts({
      exe,
      appId: 'Colmeia',
      icon: 'C:\\icons\\colmeia.ico',
      description: 'Colmeia',
      dirs,
      io: {
        read: (p) => fake.get(p)!,
        update: (p, f) => {
          updates.push([p, f.appUserModelId]);
          return true;
        },
      },
    });
    expect(changed.sort()).toEqual([implicit, join(dirs[3]!, 'Colmeia.lnk')].sort());
    expect(updates.every(([, id]) => id === 'Colmeia')).toBe(true);
  });
});
