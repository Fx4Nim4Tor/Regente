/**
 * Sobe um daemon de demonstração com dois agentes simulados (fakeagent), para
 * experimentar a CLI à mão até a janela (tarefa 10) existir:
 *
 *   node scripts/demo-daemon.ts [--root <dir>]
 *   regente list            (em outro terminal; ou dist/cli/regente.exe)
 *   regente ask Dev "rode os testes"
 *
 * Usa `dist/cli/regente(.exe)` como CLI dos agentes se existir (rode
 * `pnpm build:cli` antes); senão, o código-fonte da CLI. Ctrl-C encerra.
 */
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AgentProfile } from '@regente/adapters';
import { Daemon } from '@regente/daemon';
import { newId } from '@regente/protocol';
import { regenteHome } from '@regente/storage';
import { FAKEAGENT_MAIN } from '@regente/testkit';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const rootArg = process.argv.indexOf('--root');
const root = rootArg >= 0 ? process.argv[rootArg + 1]! : regenteHome();
const exe = join(ROOT, 'dist', 'cli', process.platform === 'win32' ? 'regente.exe' : 'regente');
const cliPath = existsSync(exe) ? exe : join(ROOT, 'packages', 'cli', 'src', 'main.ts');

const PROFILE: AgentProfile = { id: 'fakeagent', hooks: true, prompt: /^>(?: |$)/, dialogs: [], multilinePaste: true, enterDelayMs: 150 };
const ws = newId('workspace');
const daemon = new Daemon({ root, cliPath });
const warnings = await daemon.start();
for (const w of warnings) console.warn(`aviso: ${w}`);

for (const [name, scenario] of [
  ['Dev', 'echo'],
  ['Revisor', 'slow'],
] as const) {
  daemon.addNode({
    name,
    ws,
    preset: 'fakeagent',
    profile: PROFILE,
    spawn: { file: process.execPath, args: [FAKEAGENT_MAIN, '--scenario', scenario], cwd: ROOT },
  });
}

console.warn(`regented (demo) no ar: ${daemon.socketPath}`);
console.warn(`dados em ${root}; CLI dos agentes: ${cliPath}`);
console.warn('agentes: Dev (responde na hora), Revisor (demora ~8 s). Ctrl-C encerra.');

const stop = () => {
  void daemon.stop().then(() => process.exit(0));
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
