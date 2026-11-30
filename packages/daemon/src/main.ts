/**
 * `regented`: o daemon como processo próprio, com a ponte da UI ligada.
 *
 *   node packages/daemon/src/main.ts [--root <dir>] [--cli <regente.exe>]
 *       [--parent-stdin] [--fakeagent <main.ts> --node <node>]
 *
 * O app Electron o lança com o próprio binário (`ELECTRON_RUN_AS_NODE=1`) a
 * partir do bundle `apps/desktop/out/regented.cjs`, com `--parent-stdin`: quando
 * o app fecha o stdin (ou morre), o daemon encerra os agentes e sai.
 * Ao ficar pronto, escreve uma linha JSON `{"event":"ready",...}` no stdout; o
 * token da UI fica só no `run/daemon.json`.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { parseArgs } from 'node:util';
import { GENERIC_PROFILE, type AgentProfile } from '@regente/adapters';
import { MAESTRO_CAPABILITIES, WorkspaceId, newId } from '@regente/protocol';
import { daemonInfoFile, regenteHome } from '@regente/storage';
import { Daemon, type ExtraPreset } from './daemon.ts';

/** Perfil do agente simulado (testkit): hooks, prompt `> `, Enter logo depois do paste. */
const FAKEAGENT_PROFILE: AgentProfile = { id: 'fakeagent', hooks: true, prompt: /^>(?: |$)/, dialogs: [], multilinePaste: true, enterDelayMs: 150 };

function isAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return (e as NodeJS.ErrnoException).code === 'EPERM';
  }
}

/** Outro daemon vivo nesta raiz? (Dois escrevendo os mesmos logs corromperiam as threads.) */
function runningDaemon(root: string): number | null {
  try {
    const info = JSON.parse(readFileSync(daemonInfoFile(root), 'utf8')) as { pid?: unknown };
    return typeof info.pid === 'number' && info.pid !== process.pid && isAlive(info.pid) ? info.pid : null;
  } catch {
    return null;
  }
}

/** Workspace padrão da UI, estável entre execuções (as threads ficam nele). */
function defaultWorkspace(root: string): string {
  const file = join(root, 'workspace.json');
  try {
    const id = (JSON.parse(readFileSync(file, 'utf8')) as { id?: unknown }).id;
    if (WorkspaceId.safeParse(id).success) return id as string;
  } catch {
    // primeiro uso
  }
  const id = newId('workspace');
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify({ v: 1, id }, null, 2) + '\n');
  return id;
}

async function main(): Promise<number> {
  // Herdado de quem nos lançou (Electron); não pode vazar para os agentes.
  delete process.env['ELECTRON_RUN_AS_NODE'];

  const { values } = parseArgs({
    options: {
      root: { type: 'string' },
      cli: { type: 'string' },
      'parent-stdin': { type: 'boolean', default: false },
      fakeagent: { type: 'string' },
      node: { type: 'string' },
    },
    strict: true,
  });
  const root = values.root ?? regenteHome();
  const other = runningDaemon(root);
  if (other) {
    console.error(`regented: já há um daemon rodando nesta raiz (pid ${other}): ${root}`);
    return 3;
  }

  const cliPath = values.cli ?? process.env['REGENTE_CLI_PATH'];
  if (!cliPath || !existsSync(cliPath)) {
    console.error(`regented: CLI do Regente não encontrada (${cliPath ?? 'passe --cli'}); rode pnpm build:cli`);
    return 1;
  }

  const extraPresets: ExtraPreset[] = [];
  if (values.fakeagent) {
    const main = values.fakeagent;
    const node = values.node ?? 'node';
    extraPresets.push({
      preset: { id: 'fakeagent', label: 'Agente simulado (eco)', needsCwd: false },
      create: ({ cwd }) => ({ profile: FAKEAGENT_PROFILE, spawn: { file: node, args: [main, '--scenario', 'echo'], cwd } }),
    });
    // H32 (testes): um terminal com o poder do Mestre, para propor equipes pela CLI de verdade.
    extraPresets.push({
      preset: { id: 'shellmestre', label: 'Terminal com poder de Mestre (teste)', needsCwd: false },
      create: ({ cwd }) => ({
        profile: GENERIC_PROFILE,
        capabilities: MAESTRO_CAPABILITIES,
        role: 'Mestre',
        spawn: process.platform === 'win32' ? { file: 'powershell.exe', args: ['-NoLogo'], cwd } : { file: process.env['SHELL'] || '/bin/sh', args: [], cwd },
      }),
    });
  }

  // No app, a ligação desenhada no canvas é a permissão para dois agentes conversarem,
  // e o canvas (nós, ligações, layout) volta igual ao reabrir.
  // Testes de ponta a ponta: um GitHub falso local no lugar do de verdade (biblioteca de skills, F2).
  const gh = values.fakeagent ? process.env['REGENTE_SKILLS_GITHUB'] : undefined;
  const skillSource = gh ? { github: { api: `${gh}/api`, raw: `${gh}/raw`, web: `${gh}/web` } } : undefined;
  // Testes de ponta a ponta: um `claude` falso (não gasta tokens) para os agentes Claude (H18).
  const testClaude = values.fakeagent ? process.env['REGENTE_TEST_CLAUDE_PATH'] : undefined;
  // Testes de ponta a ponta (H25): um GitHub falso e um app de criação falso em Node.
  const craftGithub = values.fakeagent ? process.env['REGENTE_TEST_CRAFT_GITHUB'] : undefined;
  const craftFake = values.fakeagent ? process.env['REGENTE_TEST_CRAFT_FAKE'] : undefined;
  // H27: o app falso com janela de verdade (PowerShell), para a captura dentro do bloco.
  const craftWindow = values.fakeagent ? process.env['REGENTE_TEST_CRAFT_WINDOW'] : undefined;
  const craftCommand = (exe: string) =>
    craftWindow && !/-cli(\.exe)?$/i.test(exe)
      ? { command: 'powershell.exe', args: ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', craftWindow, basename(exe)] }
      : { command: values.node ?? 'node', args: [craftFake!, basename(exe)] };
  const craft = craftGithub || craftFake ? { ...(craftGithub && { github: craftGithub }), ...(craftFake && { command: craftCommand }) } : undefined;
  const daemon = new Daemon({
    root,
    cliPath,
    ui: true,
    workspace: defaultWorkspace(root),
    extraPresets,
    requireConnections: true,
    persistCanvas: true,
    trustClaudeFolders: true,
    ...(skillSource && { skillSource }),
    ...(testClaude && { claudePath: testClaude }),
    // Testes de ponta a ponta: o Claude/Codex são falsos; não pergunta a eles sobre login.
    ...(values.fakeagent && { checkLogin: false }),
    ...(craft && { craft }),
  });
  const warnings = await daemon.start();
  for (const w of warnings) console.error(`regented: aviso: ${w}`);

  let stopping: Promise<void> | null = null;
  const stop = () => (stopping ??= daemon.stop().catch((e: unknown) => console.error('regented: erro ao encerrar:', e)));
  const exit = (code: number) => void stop().then(() => process.exit(code));
  process.on('SIGINT', () => exit(0));
  process.on('SIGTERM', () => exit(0));
  if (values['parent-stdin']) {
    process.stdin.on('end', () => exit(0));
    process.stdin.on('close', () => exit(0));
    process.stdin.resume();
  }

  process.stdout.write(JSON.stringify({ event: 'ready', pid: process.pid, ui: daemon.uiUrl, root }) + '\n');
  return -1;
}

main().then(
  (code) => {
    if (code >= 0) process.exit(code);
  },
  (e: unknown) => {
    console.error('regented: falhou ao subir:', e);
    process.exit(9);
  },
);
