import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { swap, type SwapDeps, type SwapPlan } from './self-update.ts';

const dirs: string[] = [];
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

function setup() {
  const root = mkdtempSync(join(tmpdir(), 'regente-swap-'));
  dirs.push(root);
  const put = (p: string, s: string) => {
    mkdirSync(dirname(p), { recursive: true });
    writeFileSync(p, s);
  };
  const install = join(root, 'install');
  const staging = join(root, 'staging');
  put(join(install, 'Regente.exe'), 'exe velho');
  put(join(install, 'resources', 'app', 'main.cjs'), 'main velho');
  put(join(install, 'resources', 'manifest.json'), 'lista velha');
  put(join(staging, 'resources', 'app', 'main.cjs'), 'main novo');
  put(join(staging, 'resources', 'app', 'novo.js'), 'arquivo novo');
  put(join(staging, 'resources', 'manifest.json'), 'lista nova');
  const plan: SwapPlan = {
    pid: 4242,
    installDir: install,
    staging,
    files: ['resources/app/main.cjs', 'resources/app/novo.js', 'resources/manifest.json'],
    backup: join(root, 'backup'),
    relaunch: join(install, 'Regente.exe'),
    log: join(root, 'update.log'),
  };
  const read = (rel: string) => readFileSync(join(install, ...rel.split('/')), 'utf8');
  return { plan, read, root };
}

const deps = (over: Partial<SwapDeps> = {}): SwapDeps & { launched: string[] } => {
  const launched: string[] = [];
  return {
    alive: () => false,
    sleep: async () => {},
    copy: (from, to) => {
      mkdirSync(dirname(to), { recursive: true });
      copyFileSync(from, to);
    },
    launch: (exe) => void launched.push(exe),
    attempts: 3,
    launched,
    ...over,
  };
};

describe('ajudante da atualização (H23)', () => {
  it('espera o app fechar, troca os arquivos (a lista por último) e abre de novo', async () => {
    const { plan, read } = setup();
    let checks = 0;
    const d = deps({ alive: () => ++checks < 4 });
    expect(await swap(plan, d)).toBe(true);
    expect(checks).toBeGreaterThanOrEqual(4);
    expect(read('resources/app/main.cjs')).toBe('main novo');
    expect(read('resources/app/novo.js')).toBe('arquivo novo');
    expect(read('resources/manifest.json')).toBe('lista nova');
    expect(read('Regente.exe')).toBe('exe velho');
    expect(d.launched).toEqual([plan.relaunch]);
    expect(readFileSync(plan.log, 'utf8')).toMatch(/atualizado: 3 arquivos/);
  });

  it('arquivo preso que não solta: devolve os antigos e abre a versão de antes', async () => {
    const { plan, read } = setup();
    const d = deps({
      copy: (from, to) => {
        if (to.endsWith('novo.js')) throw Object.assign(new Error('EBUSY'), { code: 'EBUSY' });
        mkdirSync(dirname(to), { recursive: true });
        copyFileSync(from, to);
      },
    });
    expect(await swap(plan, d)).toBe(false);
    expect(read('resources/app/main.cjs')).toBe('main velho');
    expect(read('resources/manifest.json')).toBe('lista velha');
    expect(d.launched).toEqual([plan.relaunch]);
    expect(readFileSync(plan.log, 'utf8')).toMatch(/voltando os arquivos antigos/);
  });

  it('o app não fecha: não mexe em nada', async () => {
    const { plan, read } = setup();
    const d = deps({ alive: () => true });
    expect(await swap(plan, d)).toBe(false);
    expect(read('resources/app/main.cjs')).toBe('main velho');
  });
});
