/**
 * Empacota o app para rodar fora do repositório:
 *
 *   node scripts/package-desktop.ts      (pnpm package)
 *
 * Saída: `dist/Regente-<plataforma>-<arq>/`, uma cópia do Electron já instalado com o
 * executável renomeado (`Regente.exe`) e o app em `resources/app` (bundles, ícone e o
 * `node-pty`, que é nativo e fica fora do bundle). A CLI vai em `resources/cli`, onde o
 * app a procura quando empacotado. Nada é baixado: usa o Electron e a CLI do repositório.
 *
 * No Windows, o `rcedit` (do Electron) grava no `Regente.exe` o ícone e os dados do arquivo
 * (nome do produto, descrição), e um atalho `Colmeia.lnk` fica ao lado do executável.
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const APP = join(ROOT, 'apps', 'desktop');
const WIN = process.platform === 'win32';
const EXE = WIN ? '.exe' : '';
const NAME = 'Regente';
/** H44: o nome que a pessoa vê (o arquivo e as pastas continuam NAME). */
const DISPLAY = 'Colmeia';
// `--out <pasta>`: outra pasta (o publicador monta à parte, sem mexer no Regente que você usa).
const outAt = process.argv.indexOf('--out');
const DEST = outAt > 0 && process.argv[outAt + 1] ? process.argv[outAt + 1]! : join(ROOT, 'dist', `${NAME}-${process.platform}-${process.arch}`);

// 1. Bundles do app e CLI atualizados.
execFileSync(process.execPath, [join(ROOT, 'scripts', 'build-cli.ts')], { stdio: 'inherit' });
execFileSync(process.execPath, [join(ROOT, 'scripts', 'build-desktop.ts')], { stdio: 'inherit' });

// 2. O Electron instalado, com o executável renomeado e sem o app padrão dele.
const require = createRequire(join(APP, 'package.json'));
const electronDir = dirname(require('electron') as unknown as string);
rmSync(DEST, { recursive: true, force: true });
cpSync(electronDir, DEST, { recursive: true });
if (process.platform !== 'darwin') renameSync(join(DEST, `electron${EXE}`), join(DEST, `${NAME}${EXE}`));
const resources = join(DEST, 'resources');
rmSync(join(resources, 'default_app.asar'), { force: true });

// 3. O app: bundles + package.json mínimo + node-pty (só o que roda nesta plataforma).
const appDir = join(resources, 'app');
cpSync(join(APP, 'out'), join(appDir, 'out'), { recursive: true });
const { version } = JSON.parse(readFileSync(join(APP, 'package.json'), 'utf8')) as { version: string };
writeFileSync(join(appDir, 'package.json'), JSON.stringify({ name: 'regente', productName: NAME, version, main: 'out/main.cjs' }, null, 2) + '\n');
const ptyDir = dirname(require.resolve('node-pty/package.json'));
const ptyOut = join(appDir, 'node_modules', 'node-pty');
const prebuilds = `prebuilds/${process.platform}-${process.arch}`;
for (const part of ['package.json', 'LICENSE', 'lib', 'build/Release', prebuilds]) {
  const from = join(ptyDir, part);
  if (existsSync(from)) cpSync(from, join(ptyOut, part), { recursive: true, filter: (f) => !f.endsWith('.pdb') && !f.endsWith('.map') });
}

// 4. A CLI, que os agentes usam pelo PATH.
const cli = join(ROOT, 'dist', 'cli', `regente${EXE}`);
mkdirSync(join(resources, 'cli'), { recursive: true });
cpSync(cli, join(resources, 'cli', `regente${EXE}`));

// 5. Windows: ícone e dados do arquivo dentro do .exe; atalho ao lado.
if (WIN) {
  const { rcedit } = await import('rcedit');
  await rcedit(join(DEST, NAME + EXE), {
    icon: join(APP, 'assets', 'icon.ico'),
    'file-version': version,
    'product-version': version,
    // H44: o nome que o Windows mostra é Colmeia; o arquivo continua Regente.exe (atualizações e
    // atalhos de quem já usa apontam para ele).
    'version-string': {
      ProductName: DISPLAY,
      FileDescription: DISPLAY,
      InternalFilename: NAME,
      OriginalFilename: `${NAME}${EXE}`,
      CompanyName: DISPLAY,
      LegalCopyright: '',
    },
  });
  const lnk = join(DEST, `${DISPLAY}.lnk`);
  const ps = [
    `$s = (New-Object -ComObject WScript.Shell).CreateShortcut('${lnk}')`,
    `$s.TargetPath = '${join(DEST, NAME + EXE)}'`,
    `$s.WorkingDirectory = '${DEST}'`,
    `$s.IconLocation = '${join(appDir, 'out', 'icon.ico')},0'`,
    `$s.Description = 'Colmeia: equipes de agentes de IA'`,
    '$s.Save()',
  ].join('; ');
  execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', ps], { stdio: 'inherit' });
}

// 6. Lista dos arquivos com o SHA-256 de cada um (H23): o atualizador compara com a versão
// publicada e baixa só o que mudou. A versão é o número de commits do repositório (sempre
// cresce no main); ela fica só aqui, fora dos executáveis, para um arquivo que não mudou sair
// idêntico de um build para o outro. O atalho aponta para a pasta desta máquina: fica de fora.
const build = Number(execFileSync('git', ['rev-list', '--count', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim());
const commit = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim();
const dirty = execFileSync('git', ['status', '--porcelain'], { cwd: ROOT, encoding: 'utf8' }).trim() !== '';
const files: Array<{ path: string; sha256: string; size: number }> = [];
const walk = (dir: string, rel: string) => {
  for (const e of readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const r = rel ? `${rel}/${e.name}` : e.name;
    if (e.isDirectory()) walk(join(dir, e.name), r);
    else if (r !== `${NAME}.lnk` && r !== `${DISPLAY}.lnk` && r !== 'resources/manifest.json') {
      const data = readFileSync(join(dir, e.name));
      files.push({ path: r, sha256: createHash('sha256').update(data).digest('hex'), size: data.length });
    }
  }
};
walk(DEST, '');
const manifest = { app: 'regente', platform: `${process.platform}-${process.arch}`, build, version: `1.0.${build}`, commit, dirty, builtAt: new Date().toISOString(), files };
writeFileSync(join(resources, 'manifest.json'), JSON.stringify(manifest, null, 1) + '\n');
console.warn(`versão ${manifest.version} (${commit}${dirty ? ', com mudanças não gravadas' : ''}), ${files.length} arquivos`);

const size = (dir: string): number => readdirSync(dir, { withFileTypes: true }).reduce((s, e) => s + (e.isDirectory() ? size(join(dir, e.name)) : statSync(join(dir, e.name)).size), 0);
console.warn(`ok: ${join(DEST, NAME + EXE)} (${Math.round(size(DEST) / 1024 / 1024)} MB)`);
