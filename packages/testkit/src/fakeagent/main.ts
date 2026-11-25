/**
 * Executável do fakeagent. Rode dentro de um PTY:
 *   node packages/testkit/src/fakeagent/main.ts --scenario slow
 *
 * Ambiente:
 *   REGENTE_CLI        caminho da CLI usada para `reply`, `inbox read` e `hook`
 *                      (.ts/.js rodam com o Node atual; o resto é executado direto)
 *   FAKEAGENT_SCENARIO roteiro, se não vier `--scenario` (padrão: echo)
 *   FAKEAGENT_CONFIG   JSON com ajustes do roteiro, ex.: {"thinkMs":50}
 *   FAKEAGENT_LOG      arquivo JSONL com o que o agente recebeu e fez
 */
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { appendFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { FakeAgent, type CliResult } from './agent.ts';
import { resolveScenario } from './scenarios.ts';

function argValue(flag: string): string | undefined {
  const i = process.argv.indexOf(flag);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

/** Comando para rodar uma CLI: scripts JS/TS vão pelo Node atual. */
export function commandFor(cli: string): { file: string; prefix: string[] } {
  return /\.[cm]?[jt]s$/i.test(cli) ? { file: process.execPath, prefix: [cli] } : { file: cli, prefix: [] };
}

function runCli(args: string[], stdin?: string): Promise<CliResult> {
  const cli = process.env['REGENTE_CLI'];
  if (!cli) return Promise.resolve({ code: 127, stdout: '', stderr: 'REGENTE_CLI not set' });
  const { file, prefix } = commandFor(cli);
  return new Promise((resolve) => {
    const child = spawn(file, [...prefix, ...args], { stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });
    let stdout = '';
    let stderr = '';
    child.stdout.setEncoding('utf8').on('data', (d: string) => (stdout += d));
    child.stderr.setEncoding('utf8').on('data', (d: string) => (stderr += d));
    child.on('error', (e) => resolve({ code: 127, stdout, stderr: e.message }));
    child.on('close', (code) => resolve({ code: code ?? 1, stdout, stderr }));
    child.stdin.on('error', () => {});
    child.stdin.end(stdin ?? '');
  });
}

function main(): void {
  const scenario = resolveScenario(argValue('--scenario') ?? process.env['FAKEAGENT_SCENARIO'], process.env['FAKEAGENT_CONFIG']);
  const logFile = process.env['FAKEAGENT_LOG'];

  const agent = new FakeAgent(
    scenario,
    {
      write: (s) => process.stdout.write(s),
      exit: (code) => {
        if (process.stdin.isTTY) process.stdin.setRawMode(false);
        process.stdin.pause();
        process.stdout.write('', () => process.exit(code));
      },
      runCli,
      sleep: (ms) => sleep(ms),
      ...(logFile && {
        log: (event: Record<string, unknown>) =>
          appendFileSync(logFile, JSON.stringify({ t: Date.now(), ...event }) + '\n'),
      }),
    },
    { sessionId: process.env['FAKEAGENT_SESSION_ID'] ?? randomUUID(), cwd: process.cwd() },
  );

  if (process.stdin.isTTY) process.stdin.setRawMode(true);
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (chunk: string) => agent.feed(chunk));
  process.stdin.on('end', () => process.exit(0));
  void agent.start();
}

if (import.meta.main) main();
