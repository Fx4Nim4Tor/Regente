/**
 * Desempenho de cada aparelho (F1): RAM, núcleos e vídeo, escolhidos no nó e guardados pelo Regente
 * em `<raiz>/android/<aparelho>.json` (o `config.ini` do Android Studio não é tocado: vão como
 * `-memory`, `-cores` e `-gpu` na linha de comando).
 *
 * O vídeo é o que mais pesa: sem janela, o modo `auto` do emulador escolhe o `lavapipe`, que desenha a
 * tela na CPU (visto ocupando mais de 5 núcleos). `host` usa a placa de vídeo.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { cpus, freemem, totalmem } from 'node:os';
import { join } from 'node:path';
import { parseIni } from './emulator.ts';

/** `host`: placa de vídeo. `auto`: o emulador escolhe (sem janela, quase sempre por software). */
export type GpuMode = 'host' | 'auto';

export interface AndroidPerf {
  ramMb: number;
  cores: number;
  gpu: GpuMode;
}

export interface PerfLimits {
  totalMb: number;
  freeMb: number;
  logical: number;
  /** Máximo oferecido: metade da RAM da máquina. */
  maxRamMb: number;
  /** Máximo oferecido: os núcleos lógicos menos 2 (sobra para o Regente e os agentes). */
  maxCores: number;
}

export const RAM_CHOICES = [2048, 3072, 4096, 6144, 8192] as const;
export const CORE_CHOICES = [2, 4, 6, 8] as const;

export function perfLimits(): PerfLimits {
  const totalMb = Math.round(totalmem() / 1048576);
  const logical = Math.max(1, cpus().length);
  return {
    totalMb,
    freeMb: Math.round(freemem() / 1048576),
    logical,
    maxRamMb: Math.max(2048, Math.floor(totalMb / 2)),
    maxCores: Math.max(2, logical - 2),
  };
}

export function clampPerf(p: AndroidPerf, l: PerfLimits): AndroidPerf {
  return {
    ramMb: Math.min(l.maxRamMb, Math.max(1024, Math.round(p.ramMb))),
    cores: Math.min(l.maxCores, Math.max(1, Math.round(p.cores))),
    gpu: p.gpu === 'auto' ? 'auto' : 'host',
  };
}

function ini(file: string): Record<string, string> {
  try {
    return parseIni(readFileSync(file, 'utf8'));
  } catch {
    return {};
  }
}

/**
 * O que usar quando o usuário ainda não escolheu: o que o emulador usou da última vez
 * (`hardware-qemu.ini`; ele pode subir a RAM do `config.ini` para o mínimo da imagem), pelo menos
 * 4 GB numa máquina com 12 GB ou mais, e no máximo 4 núcleos.
 */
export function defaultPerf(avdDir: string, l: PerfLimits, envGpu = process.env['REGENTE_ANDROID_GPU']): AndroidPerf {
  const used = ini(join(avdDir, 'hardware-qemu.ini'));
  const cfg = ini(join(avdDir, 'config.ini'));
  const mb = (v: string | undefined) => {
    const m = v?.match(/^(\d+)\s*([MG]?)/i);
    if (!m) return 0;
    return Number(m[1]) * (m[2]?.toUpperCase() === 'G' ? 1024 : 1);
  };
  let ramMb = mb(used['hw.ramSize']) || mb(cfg['hw.ramSize']) || 2048;
  if (l.totalMb >= 12_000) ramMb = Math.max(ramMb, 4096);
  const cores = Math.min(4, Number(used['hw.cpu.ncore'] || cfg['hw.cpu.ncore']) || 4);
  return clampPerf({ ramMb, cores, gpu: envGpu === 'auto' ? 'auto' : 'host' }, l);
}

const SAFE = /^[\w.-]{1,100}$/;

export function loadPerf(dir: string, avd: string, avdDir: string, l = perfLimits()): { perf: AndroidPerf; saved: boolean } {
  if (SAFE.test(avd)) {
    try {
      const raw = JSON.parse(readFileSync(join(dir, `${avd}.json`), 'utf8')) as Partial<AndroidPerf>;
      if (typeof raw.ramMb === 'number' && typeof raw.cores === 'number') {
        return { perf: clampPerf({ ramMb: raw.ramMb, cores: raw.cores, gpu: raw.gpu === 'auto' ? 'auto' : 'host' }, l), saved: true };
      }
    } catch {
      // ainda não escolheu
    }
  }
  return { perf: defaultPerf(avdDir, l), saved: false };
}

export function savePerf(dir: string, avd: string, p: AndroidPerf): void {
  if (!SAFE.test(avd)) throw new Error('nome de aparelho inválido');
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, `${avd}.json`), JSON.stringify(p, null, 2) + '\n');
}

export function perfArgs(p: AndroidPerf): string[] {
  return ['-memory', String(p.ramMb), '-cores', String(p.cores), '-gpu', p.gpu];
}

/**
 * Situação do boot rápido: há um estado salvo, e ele foi salvo com a mesma RAM, os mesmos núcleos e o
 * mesmo vídeo? (Mudar qualquer um invalida o estado, e o boot volta a levar 1 a 2 min.)
 */
export function quickBoot(avdDir: string, p: AndroidPerf): 'ready' | 'none' | 'changed' {
  if (!existsSync(join(avdDir, 'snapshots', 'default_boot', 'snapshot.pb'))) return 'none';
  const hw = ini(join(avdDir, 'hardware-qemu.ini'));
  const ram = Number(hw['hw.ramSize']);
  const cores = Number(hw['hw.cpu.ncore']);
  const mode = hw['hw.gpu.mode'];
  if (ram > 0 && ram !== p.ramMb) return 'changed';
  if (cores > 0 && cores !== p.cores) return 'changed';
  // `auto` vira um modo concreto no arquivo; só dá para comparar quando pedimos `host`.
  if (p.gpu === 'host' && mode && mode !== 'host') return 'changed';
  return 'ready';
}

/** Modo de vídeo que o emulador ligado está usando de fato (`lavapipe`/`swiftshader` = por software). */
export function gpuInUse(avdDir: string): string | null {
  return ini(join(avdDir, 'hardware-qemu.ini'))['hw.gpu.mode'] ?? null;
}

export function isSoftwareGpu(mode: string | null): boolean {
  return !!mode && /lavapipe|swiftshader|guest|off/i.test(mode);
}
