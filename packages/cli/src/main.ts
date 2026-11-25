import { versionText } from './index.ts';

const args = process.argv.slice(2);

if (args.includes('--version') || args.includes('-v')) {
  console.log(versionText());
} else {
  console.error('regente: comandos ainda não implementados (tarefa 8). Use --version.');
  process.exitCode = 1;
}
