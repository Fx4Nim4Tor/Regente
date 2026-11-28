/**
 * Monta o app Electron em `apps/desktop/out/`:
 *
 *   node scripts/build-desktop.ts            só monta
 *   node scripts/build-desktop.ts --run      monta e abre a janela
 *   node scripts/build-desktop.ts --run --dev  idem, com o agente simulado como preset
 *
 * Saída: `main.cjs` (processo principal), `preload.cjs`, `regented.cjs` (o
 * daemon, que o app roda com o próprio binário do Electron) e `renderer/`
 * (página, estilos e `app.js`). `node-pty` fica de fora do bundle (binário nativo).
 * A CLI (`dist/cli/regente.exe`) é montada antes se ainda não existir: os
 * agentes precisam dela no PATH.
 */
import { execFileSync, spawn } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const APP = join(ROOT, 'apps', 'desktop');
const OUT = join(APP, 'out');
const CLI = join(ROOT, 'dist', 'cli', process.platform === 'win32' ? 'regente.exe' : 'regente');
const args = new Set(process.argv.slice(2));

if (!existsSync(CLI)) {
  console.warn('montando a CLI antes (pnpm build:cli)…');
  execFileSync(process.execPath, [join(ROOT, 'scripts', 'build-cli.ts')], { stdio: 'inherit' });
}

rmSync(OUT, { recursive: true, force: true });
mkdirSync(join(OUT, 'renderer'), { recursive: true });

const node = { bundle: true, platform: 'node', format: 'cjs', target: 'node24', logLevel: 'warning', legalComments: 'none' } as const;
const NATIVE = ['electron', 'node-pty', 'bufferutil', 'utf-8-validate'];

await Promise.all([
  build({ ...node, entryPoints: [join(ROOT, 'packages', 'daemon', 'src', 'main.ts')], outfile: join(OUT, 'regented.cjs'), external: NATIVE }),
  build({ ...node, entryPoints: [join(APP, 'src', 'main', 'main.ts')], outfile: join(OUT, 'main.cjs'), external: NATIVE }),
  build({ ...node, entryPoints: [join(APP, 'src', 'preload', 'preload.ts')], outfile: join(OUT, 'preload.cjs'), external: ['electron'] }),
  // A janela (React + xyflow + xterm). Os CSS importados saem juntos em `app.css`.
  build({
    entryPoints: [join(APP, 'src', 'renderer', 'main.tsx')],
    outfile: join(OUT, 'renderer', 'app.js'),
    bundle: true,
    platform: 'browser',
    format: 'iife',
    target: 'chrome140',
    jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"production"' },
    minify: true,
    logLevel: 'warning',
    legalComments: 'none',
  }),
]);

const require = createRequire(join(APP, 'package.json'));
copyFileSync(join(APP, 'src', 'renderer', 'index.html'), join(OUT, 'renderer', 'index.html'));
// Ícones dos apps de criação (H27; dos repositórios oficiais, MIT/Apache).
mkdirSync(join(OUT, 'renderer', 'craft'), { recursive: true });
for (const f of ['filmcraft.png', 'photocraft.png']) copyFileSync(join(APP, 'assets', 'craft', f), join(OUT, 'renderer', 'craft', f));
// Tela de abertura (H17).
copyFileSync(join(APP, 'src', 'renderer', 'splash.html'), join(OUT, 'renderer', 'splash.html'));
// Ícone da janela e da barra de tarefas (gerado do SVG por scripts/render-icon.mjs).
for (const f of ['icon.ico', 'icon.png']) copyFileSync(join(APP, 'assets', f), join(OUT, f));
// Ajudante que roda dentro do Android (E3), compilado por scripts/build-android-agent.ts.
copyFileSync(join(APP, 'assets', 'android', 'regente-agent.dex'), join(OUT, 'regente-agent.dex'));
console.warn(`ok: ${OUT}`);

if (args.has('--run')) {
  const electron = require('electron') as unknown as string;
  const child = spawn(electron, [APP], {
    stdio: 'inherit',
    env: { ...process.env, ...(args.has('--dev') && { REGENTE_DEV: '1' }) },
  });
  child.on('exit', (code) => process.exit(code ?? 0));
}
