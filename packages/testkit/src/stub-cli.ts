/**
 * CLI de mentira para testes: registra cada chamada e responde como a `regente`
 * responderia, até a CLI real existir (tarefa 8).
 *
 * Ambiente:
 *   STUB_CLI_LOG    arquivo JSONL onde cada chamada é anotada ({argv, stdin, node})
 *   STUB_CLI_INBOX  JSON {id: texto} servido por `inbox read <id>`
 *   STUB_CLI_EXIT   JSON {comando: código} para simular falhas, ex.: {"reply": 6}
 */
import { appendFileSync } from 'node:fs';

async function readStdin(): Promise<string> {
  if (process.stdin.isTTY) return '';
  let data = '';
  process.stdin.setEncoding('utf8');
  for await (const chunk of process.stdin) data += chunk as string;
  return data;
}

function json<T>(name: string): T | undefined {
  const raw = process.env[name];
  return raw ? (JSON.parse(raw) as T) : undefined;
}

async function main(): Promise<void> {
  const argv = process.argv.slice(2);
  const stdin = await readStdin();
  const log = process.env['STUB_CLI_LOG'];
  if (log) appendFileSync(log, JSON.stringify({ argv, stdin, node: process.env['REGENTE_NODE_ID'] ?? null }) + '\n');

  const command = argv[0] ?? '';
  const exit = json<Record<string, number>>('STUB_CLI_EXIT')?.[command] ?? 0;
  if (exit !== 0) {
    process.stderr.write(`stub: ${command} failed\n`);
    process.exitCode = exit;
    return;
  }
  if (command === 'inbox' && argv[1] === 'read') {
    const text = json<Record<string, string>>('STUB_CLI_INBOX')?.[argv[2] ?? ''];
    if (text === undefined) {
      process.stderr.write('stub: message not found\n');
      process.exitCode = 4;
      return;
    }
    process.stdout.write(text + '\n');
    return;
  }
  if (command !== 'hook') process.stdout.write('ok\n');
}

void main();
