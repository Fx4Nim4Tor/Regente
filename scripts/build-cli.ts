/**
 * Gera o executável único da CLI (Node SEA): `dist/cli/regente.exe` no Windows,
 * `dist/cli/regente` nos demais.
 *
 *   node scripts/build-cli.ts
 *
 * Passos: esbuild junta a CLI num arquivo CommonJS (o SEA do Node 24 só roda
 * CommonJS) → `node --experimental-sea-config` gera o blob → cópia do `node`
 * atual → postject injeta o blob. No macOS a assinatura é refeita ad hoc.
 * O executável herda a assinatura quebrada do node.exe no Windows; assinar de
 * verdade fica para o empacotamento (tarefa 10 / M5).
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { inject } from 'postject';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'dist', 'cli');
const BUNDLE = join(OUT, 'regente.cjs');
const BLOB = join(OUT, 'sea-prep.blob');
const EXE = join(OUT, process.platform === 'win32' ? 'regente.exe' : 'regente');
const FUSE = 'NODE_SEA_FUSE_fce680ab2cc467b6e072b8b5df1996b2';

// O executável de antes (H23): o cache de código do SEA muda a cada geração, então, com o mesmo
// código, o executável anterior é reaproveitado e a atualização automática não baixa 90 MB à toa.
const STAMP = join(OUT, 'bundle.sha256');
const KEEP = join(dirname(OUT), 'regente-cli-anterior');
const had = existsSync(EXE) && existsSync(STAMP);
rmSync(KEEP, { recursive: true, force: true });
if (had) {
  mkdirSync(KEEP, { recursive: true });
  renameSync(EXE, join(KEEP, 'exe'));
  renameSync(STAMP, join(KEEP, 'sha'));
}
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

await build({
  entryPoints: [join(ROOT, 'packages', 'cli', 'src', 'main.ts')],
  outfile: BUNDLE,
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'node24',
  minify: true,
  legalComments: 'none',
  logLevel: 'warning',
});

const bundleSha = createHash('sha256').update(readFileSync(BUNDLE)).update(process.version).digest('hex');
const reuse = had && readFileSync(join(KEEP, 'sha'), 'utf8') === bundleSha;
if (reuse) {
  renameSync(join(KEEP, 'exe'), EXE);
  writeFileSync(STAMP, bundleSha);
  rmSync(KEEP, { recursive: true, force: true });
  console.warn(`ok: ${EXE} (o mesmo de antes: o código da CLI não mudou)`);
  process.exit(0);
}
rmSync(KEEP, { recursive: true, force: true });

const seaConfig = join(OUT, 'sea-config.json');
writeFileSync(
  seaConfig,
  JSON.stringify({ main: BUNDLE, output: BLOB, disableExperimentalSEAWarning: true, useSnapshot: false, useCodeCache: true }),
);
execFileSync(process.execPath, ['--experimental-sea-config', seaConfig], { stdio: 'inherit' });

copyFileSync(process.execPath, EXE);
if (process.platform === 'darwin') execFileSync('codesign', ['--remove-signature', EXE]);
await inject(EXE, 'NODE_SEA_BLOB', readFileSync(BLOB), {
  sentinelFuse: FUSE,
  ...(process.platform === 'darwin' && { machoSegmentName: 'NODE_SEA' }),
});
if (process.platform === 'darwin') execFileSync('codesign', ['--sign', '-', EXE]);

writeFileSync(STAMP, bundleSha);
const version = execFileSync(EXE, ['--version'], { encoding: 'utf8' }).trim();
const mb = (statSync(EXE).size / 1024 / 1024).toFixed(1);
console.warn(`ok: ${EXE} (${mb} MB) → ${version}`);
