import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { clampPerf, defaultPerf, isSoftwareGpu, loadPerf, perfArgs, quickBoot, savePerf, type PerfLimits } from './perf.ts';

/** F1: RAM, núcleos e vídeo por aparelho. */

let dir: string | undefined;
afterEach(() => {
  if (dir) rmSync(dir, { recursive: true, force: true });
  dir = undefined;
});

const big: PerfLimits = { totalMb: 20_000, freeMb: 6000, logical: 8, maxRamMb: 10_000, maxCores: 6 };
const small: PerfLimits = { totalMb: 8000, freeMb: 2000, logical: 4, maxRamMb: 4000, maxCores: 2 };

describe('desempenho do Android', () => {
  it('limita pela máquina e vira argumentos do emulador', () => {
    expect(clampPerf({ ramMb: 8192, cores: 8, gpu: 'host' }, small)).toEqual({ ramMb: 4000, cores: 2, gpu: 'host' });
    expect(perfArgs({ ramMb: 4096, cores: 4, gpu: 'host' })).toEqual(['-memory', '4096', '-cores', '4', '-gpu', 'host']);
  });

  it('padrão: o que o emulador usou, pelo menos 4 GB numa máquina grande, vídeo pela placa', () => {
    dir = mkdtempSync(join(tmpdir(), 'regente-perf-'));
    writeFileSync(join(dir, 'config.ini'), 'hw.ramSize=2048\nhw.cpu.ncore=4\n');
    expect(defaultPerf(dir, big, undefined)).toEqual({ ramMb: 4096, cores: 4, gpu: 'host' });
    expect(defaultPerf(dir, small, undefined)).toEqual({ ramMb: 2048, cores: 2, gpu: 'host' });
    writeFileSync(join(dir, 'hardware-qemu.ini'), 'hw.ramSize = 6144\nhw.cpu.ncore = 2\n');
    expect(defaultPerf(dir, big, 'auto')).toEqual({ ramMb: 6144, cores: 2, gpu: 'auto' });
  });

  it('guarda a escolha por aparelho', () => {
    dir = mkdtempSync(join(tmpdir(), 'regente-perf-'));
    expect(loadPerf(join(dir, 'cfg'), 'Pixel_7', dir, big).saved).toBe(false);
    savePerf(join(dir, 'cfg'), 'Pixel_7', { ramMb: 6144, cores: 6, gpu: 'host' });
    expect(loadPerf(join(dir, 'cfg'), 'Pixel_7', dir, big)).toEqual({ perf: { ramMb: 6144, cores: 6, gpu: 'host' }, saved: true });
    expect(() => savePerf(join(dir!, 'cfg'), '../x', { ramMb: 1, cores: 1, gpu: 'host' })).toThrow();
  });

  it('boot rápido só com o estado salvo na mesma RAM, núcleos e vídeo', () => {
    dir = mkdtempSync(join(tmpdir(), 'regente-perf-'));
    const p = { ramMb: 4096, cores: 4, gpu: 'host' as const };
    expect(quickBoot(dir, p)).toBe('none');
    mkdirSync(join(dir, 'snapshots', 'default_boot'), { recursive: true });
    writeFileSync(join(dir, 'snapshots', 'default_boot', 'snapshot.pb'), '');
    writeFileSync(join(dir, 'hardware-qemu.ini'), 'hw.ramSize = 4096\nhw.cpu.ncore = 4\nhw.gpu.mode = host\n');
    expect(quickBoot(dir, p)).toBe('ready');
    expect(quickBoot(dir, { ...p, ramMb: 6144 })).toBe('changed');
    expect(quickBoot(dir, { ...p, cores: 2 })).toBe('changed');
    writeFileSync(join(dir, 'hardware-qemu.ini'), 'hw.ramSize = 4096\nhw.cpu.ncore = 4\nhw.gpu.mode = lavapipe\n');
    expect(quickBoot(dir, p)).toBe('changed');
    expect(quickBoot(dir, { ...p, gpu: 'auto' })).toBe('ready');
  });

  it('reconhece vídeo por software', () => {
    expect(isSoftwareGpu('lavapipe')).toBe(true);
    expect(isSoftwareGpu('swiftshader_indirect')).toBe(true);
    expect(isSoftwareGpu('host')).toBe(false);
    expect(isSoftwareGpu(null)).toBe(false);
  });
});
