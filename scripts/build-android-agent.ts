/**
 * Compila o ajudante que roda dentro do Android (E3) para `apps/desktop/assets/android/regente-agent.dex`:
 *
 *   node scripts/build-android-agent.ts
 *
 * Precisa do Android SDK (o `android.jar` de uma plataforma e o `d8` das build-tools) e de um JDK
 * (o do Android Studio serve: `jbr`). O `.dex` gerado fica no repositório, então montar o app não
 * precisa de nada disso; só mexer no ajudante.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, renameSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sdkDir } from '../apps/desktop/src/main/android/emulator.ts';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = join(ROOT, 'apps', 'desktop', 'android-agent', 'src');
const OUT = join(ROOT, 'apps', 'desktop', 'assets', 'android', 'regente-agent.dex');
const WIN = process.platform === 'win32';

const sdk = sdkDir();
if (!sdk) throw new Error('Android SDK não encontrado (ANDROID_HOME)');
const newest = (dir: string) =>
  readdirSync(dir)
    .filter((d) => statSync(join(dir, d)).isDirectory())
    .sort((a, b) => b.localeCompare(a, undefined, { numeric: true }))[0];
const platform = newest(join(sdk, 'platforms'));
const tools = newest(join(sdk, 'build-tools'));
if (!platform || !tools) throw new Error('falta uma plataforma ou as build-tools no Android SDK');
const androidJar = join(sdk, 'platforms', platform, 'android.jar');

const jdks = [
  process.env['JAVA_HOME'],
  WIN ? 'C:\\Program Files\\Android\\Android Studio\\jbr' : undefined,
  process.platform === 'darwin' ? '/Applications/Android Studio.app/Contents/jbr/Contents/Home' : undefined,
  '/opt/android-studio/jbr',
].filter((d): d is string => !!d && existsSync(join(d, 'bin', WIN ? 'javac.exe' : 'javac')));
const jdk = jdks[0];
if (!jdk) throw new Error('JDK não encontrado (defina JAVA_HOME ou instale o Android Studio)');

const sources: string[] = [];
const walk = (d: string) => {
  for (const f of readdirSync(d)) {
    const p = join(d, f);
    if (statSync(p).isDirectory()) walk(p);
    else if (f.endsWith('.java')) sources.push(p);
  }
};
walk(SRC);

const work = mkdtempSync(join(tmpdir(), 'regente-agent-'));
try {
  const classes = join(work, 'classes');
  mkdirSync(classes);
  execFileSync(join(jdk, 'bin', WIN ? 'javac.exe' : 'javac'), ['-nowarn', '-source', '11', '-target', '11', '-Xlint:-options', '-encoding', 'UTF-8', '-classpath', androidJar, '-d', classes, ...sources], { stdio: 'inherit' });
  const classFiles: string[] = [];
  const walkClasses = (d: string) => {
    for (const f of readdirSync(d)) {
      const p = join(d, f);
      if (statSync(p).isDirectory()) walkClasses(p);
      else if (f.endsWith('.class')) classFiles.push(p);
    }
  };
  walkClasses(classes);
  const d8 = join(sdk, 'build-tools', tools, WIN ? 'd8.bat' : 'd8');
  execFileSync(d8, ['--release', '--min-api', '26', '--lib', androidJar, '--output', work, ...classFiles], {
    stdio: 'inherit',
    env: { ...process.env, JAVA_HOME: jdk },
    shell: WIN,
  });
  mkdirSync(dirname(OUT), { recursive: true });
  renameSync(join(work, 'classes.dex'), OUT);
  console.warn(`ok: ${OUT} (${statSync(OUT).size} bytes; ${platform}, build-tools ${tools})`);
} finally {
  rmSync(work, { recursive: true, force: true });
}
