/**
 * `regente self-update <plano.json>` (H23, interno): o ajudante da atualização. O app baixa a
 * versão nova numa pasta à parte, copia esta CLI para lá e a roda com o plano; depois fecha. Aqui:
 *
 * 1. espera o app fechar (o Windows não deixa trocar um executável em uso);
 * 2. guarda os arquivos que vão ser trocados;
 * 3. copia os novos (tentando de novo enquanto algum ainda está preso);
 * 4. se algo falha, devolve os antigos; nos dois casos, abre o Regente de novo.
 */
import { spawn } from 'node:child_process';
import { appendFileSync, copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, resolve, sep } from 'node:path';

export interface SwapPlan {
  pid: number;
  installDir: string;
  staging: string;
  files: string[];
  backup: string;
  relaunch: string;
  log: string;
}

export interface SwapDeps {
  alive(pid: number): boolean;
  sleep(ms: number): Promise<void>;
  copy(from: string, to: string): void;
  launch(exe: string): void;
  /** Para testes: quantas vezes tenta copiar um arquivo preso. */
  attempts?: number;
}

export const realSwapDeps: SwapDeps = {
  alive: (pid) => {
    try {
      process.kill(pid, 0);
      return true;
    } catch (e) {
      return (e as NodeJS.ErrnoException).code === 'EPERM';
    }
  },
  sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
  copy: (from, to) => {
    mkdirSync(dirname(to), { recursive: true });
    copyFileSync(from, to);
  },
  launch: (exe) => {
    const env = { ...process.env };
    delete env['ELECTRON_RUN_AS_NODE'];
    spawn(exe, [], { cwd: dirname(exe), detached: true, stdio: 'ignore', env }).unref();
  },
};

function inside(root: string, rel: string): string {
  const p = resolve(root, ...rel.split('/'));
  if (!p.startsWith(resolve(root) + sep)) throw new Error(`caminho fora da pasta: ${rel}`);
  return p;
}

/** Troca os arquivos; devolve se a versão nova ficou. Sempre reabre o Regente. */
export async function swap(plan: SwapPlan, d: SwapDeps = realSwapDeps): Promise<boolean> {
  const log = (s: string) => {
    try {
      mkdirSync(dirname(plan.log), { recursive: true });
      appendFileSync(plan.log, `${new Date().toISOString()} ${s}\n`);
    } catch {
      // sem registro
    }
  };
  // 1. O app fecha em segundos; com um limite, para nunca ficar esperando para sempre.
  for (let i = 0; i < 600 && d.alive(plan.pid); i++) await d.sleep(100);
  if (d.alive(plan.pid)) {
    log(`o Regente (pid ${plan.pid}) não fechou; atualização cancelada`);
    d.launch(plan.relaunch);
    return false;
  }
  const attempts = d.attempts ?? 40;
  const copyRetry = async (from: string, to: string) => {
    for (let i = 1; ; i++) {
      try {
        d.copy(from, to);
        return;
      } catch (e) {
        // Antivírus ou o próprio Windows ainda segurando o arquivo: tenta de novo.
        if (i >= attempts) throw e;
        await d.sleep(250);
      }
    }
  };
  const saved: string[] = [];
  const done: string[] = [];
  try {
    // 2. Guarda os que existem.
    for (const rel of plan.files) {
      const cur = inside(plan.installDir, rel);
      if (existsSync(cur)) {
        await copyRetry(cur, inside(plan.backup, rel));
        saved.push(rel);
      }
    }
    // 3. Copia os novos (a lista de arquivos por último: só fica a versão nova se tudo deu certo).
    for (const rel of plan.files) {
      await copyRetry(inside(plan.staging, rel), inside(plan.installDir, rel));
      done.push(rel);
    }
    log(`atualizado: ${plan.files.length} arquivos`);
    d.launch(plan.relaunch);
    return true;
  } catch (e) {
    log(`falhou (${(e as Error).message}); voltando os arquivos antigos`);
    // 4. Devolve o que já tinha sido trocado.
    for (const rel of done) {
      try {
        if (saved.includes(rel)) await copyRetry(inside(plan.backup, rel), inside(plan.installDir, rel));
      } catch (err) {
        log(`não consegui devolver ${rel}: ${(err as Error).message}`);
      }
    }
    d.launch(plan.relaunch);
    return false;
  }
}

export async function selfUpdate(planFile: string): Promise<number> {
  const plan = JSON.parse(readFileSync(planFile, 'utf8')) as SwapPlan;
  return (await swap(plan)) ? 0 : 1;
}
