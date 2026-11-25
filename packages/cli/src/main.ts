import { readFileSync } from 'node:fs';
import { run } from './commands.ts';

async function readStdin(): Promise<string> {
  if (process.stdin.isTTY) return '';
  let data = '';
  process.stdin.setEncoding('utf8');
  for await (const chunk of process.stdin) data += chunk as string;
  return data;
}

// Sem top-level await: o executável único (SEA) roda um bundle CommonJS.
void run(process.argv.slice(2), {
  env: process.env,
  stdout: (s) => process.stdout.write(s),
  stderr: (s) => process.stderr.write(s),
  readStdin,
  readFile: (path) => readFileSync(path, 'utf8'),
}).then((code) => {
  process.exitCode = code;
});
