import { execFile } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import { dirname, join, relative } from 'node:path';

/**
 * Andares (L7): cópias isoladas de um projeto para um grupo de agentes trabalhar sem pisar
 * nos outros. Cada andar é um `git worktree` num branch novo `regente/<nome>`. Remover o
 * andar remove o worktree, mas o branch fica: o trabalho feito nele não se perde.
 */

export class FloorError extends Error {}

/** `git -C cwd …` sem bloquear o daemon (cada chamada leva dezenas de ms no Windows). */
function git(cwd: string, args: string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile('git', ['-C', cwd, ...args], { encoding: 'utf8', windowsHide: true }, (e, stdout, stderr) => {
      if (!e) return resolve(stdout.trim());
      if ((e as { code?: unknown }).code === 'ENOENT') return reject(new FloorError('git não encontrado neste computador'));
      reject(new FloorError((stderr || e.message).trim().split('\n')[0] ?? 'git falhou'));
    });
  });
}

/** "Correção do Login" → "correcao-do-login" (nome de branch seguro). */
export function slugify(name: string): string {
  const s = name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/, '');
  return s || 'andar';
}

/**
 * Cria o worktree de um andar em `path`, num branch novo a partir do commit atual de `folder`.
 * Devolve o branch e a pasta equivalente a `folder` dentro do worktree (a pasta pode ser uma
 * subpasta do repositório).
 */
export async function createFloor(folder: string, path: string, name: string): Promise<{ branch: string; folder: string }> {
  let top: string;
  try {
    top = await git(folder, ['rev-parse', '--show-toplevel']);
  } catch (e) {
    if (e instanceof FloorError && /not a git repository|não é um repositório/i.test(e.message)) {
      throw new FloorError(`a pasta do projeto não é um repositório git: ${folder}`);
    }
    throw e;
  }
  try {
    await git(top, ['rev-parse', '--verify', '--quiet', 'HEAD']);
  } catch {
    throw new FloorError('o repositório ainda não tem nenhum commit; faça o primeiro antes de criar um andar');
  }
  const base = `regente/${slugify(name)}`;
  let branch = base;
  for (let i = 2; await branchExists(top, branch); i++) branch = `${base}-${i}`;
  await mkdir(dirname(path), { recursive: true });
  await git(top, ['worktree', 'add', '-b', branch, path]);
  return { branch, folder: join(path, relative(top, folder)) };
}

async function branchExists(top: string, branch: string): Promise<boolean> {
  try {
    await git(top, ['rev-parse', '--verify', '--quiet', `refs/heads/${branch}`]);
    return true;
  } catch {
    return false;
  }
}

/** Repositório principal de um worktree (`fallback` se o worktree sumiu). */
export async function floorRepo(path: string, fallback: string | null): Promise<string | null> {
  try {
    return dirname(await git(path, ['rev-parse', '--path-format=absolute', '--git-common-dir']));
  } catch {
    return fallback;
  }
}

/** Mudanças não salvas no git (inclusive arquivos novos)? Worktree que sumiu: nada a perder. */
export async function floorDirty(path: string): Promise<boolean> {
  try {
    return (await git(path, ['status', '--porcelain'])) !== '';
  } catch {
    return false;
  }
}

/**
 * Remove o worktree (sem `--force`: mudanças não salvas fazem falhar). No Windows a pasta
 * pode ficar presa alguns instantes depois de os agentes saírem; tenta de novo.
 */
export async function removeFloor(repo: string, path: string, tries = 10): Promise<void> {
  const run = (args: string[]) =>
    new Promise<string | null>((resolve) =>
      execFile('git', ['-C', repo, ...args], { windowsHide: true }, (e, _out, stderr) => resolve(e ? (stderr || e.message).trim() : null)),
    );
  for (let i = 1; ; i++) {
    const err = await run(['worktree', 'remove', path]);
    if (err === null) return;
    // Pasta apagada à mão: só esquece o registro.
    if (/is not a working tree|does not exist|no such file/i.test(err)) {
      await run(['worktree', 'prune']);
      return;
    }
    if (i >= tries) throw new FloorError(err.split('\n')[0] ?? 'git worktree remove falhou');
    await new Promise((r) => setTimeout(r, 300));
  }
}
