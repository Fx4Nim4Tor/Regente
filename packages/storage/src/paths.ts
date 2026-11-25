import { homedir } from 'node:os';
import { join } from 'node:path';

/**
 * Raiz dos dados locais (PLANO 4.1). `REGENTE_HOME` troca a raiz (testes, perfis);
 * o daemon remove `REGENTE_*` do ambiente dos agentes, então eles não a herdam.
 */
export function regenteHome(env: Record<string, string | undefined> = process.env): string {
  return env['REGENTE_HOME'] ?? join(homedir(), '.regente');
}

/** Arquivos efêmeros do daemon em execução (pipe, pid, token do humano). */
export function runDir(root: string): string {
  return join(root, 'run');
}

/** `run/daemon.json`: como a CLI do humano acha e se autentica no daemon. */
export function daemonInfoFile(root: string): string {
  return join(runDir(root), 'daemon.json');
}

export function workspaceDir(root: string, ws: string): string {
  return join(root, 'workspaces', safeSegment(ws));
}

export function threadFile(root: string, ws: string, thread: string): string {
  return join(workspaceDir(root, ws), 'threads', `${safeSegment(thread)}.jsonl`);
}

/** Ids viram nomes de arquivo; recusa qualquer coisa que saia do diretório. */
function safeSegment(id: string): string {
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(id)) throw new Error(`id inválido para caminho: ${JSON.stringify(id)}`);
  return id;
}
