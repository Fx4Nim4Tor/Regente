import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { newId } from '@regente/protocol';
import { afterEach, describe, expect, it } from 'vitest';
import { CANVAS_SCHEMA_VERSION, canvasFile, readCanvas, writeCanvas, type CanvasFile } from './canvas-file.ts';

let root: string | undefined;
afterEach(() => {
  if (root) rmSync(root, { recursive: true, force: true });
  root = undefined;
});

const ws = newId('workspace');
const a = newId('node');
const b = newId('node');
const sample = (): CanvasFile => ({
  schemaVersion: CANVAS_SCHEMA_VERSION,
  id: ws,
  nodes: [
    { id: a, name: 'Líder', preset: 'claude-code', cwd: 'C:\\proj', model: 'haiku', sessionId: 's-1', layout: { x: 10, y: -20, w: 560, h: 360 } },
    { id: b, name: 'Dev', preset: 'shell', cwd: null },
  ],
  connections: [[a, b]],
  viewport: { x: 5, y: 6, zoom: 0.75 },
  notes: [],
  drawings: [],
  portals: [],
  attachments: [],
  folders: [],
  automations: [],
  crafts: [],
});

describe('canvas salvo do workspace', () => {
  it('grava e lê de volta igual, em workspaces/<ws>/workspace.json', () => {
    root = mkdtempSync(join(tmpdir(), 'regente-canvas-'));
    writeCanvas(root, ws, sample());
    expect(canvasFile(root, ws)).toBe(join(root, 'workspaces', ws, 'workspace.json'));
    expect(readCanvas(root, ws)).toEqual({ canvas: sample() });
    expect(readFileSync(canvasFile(root, ws), 'utf8')).not.toMatch(/token/i);
  });

  it('sem arquivo: null sem aviso; arquivo estragado ou de outra versão: null com aviso', () => {
    root = mkdtempSync(join(tmpdir(), 'regente-canvas-'));
    expect(readCanvas(root, ws)).toEqual({ canvas: null });
    const file = canvasFile(root, ws);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, '{ quebrado');
    expect(readCanvas(root, ws).warning).toMatch(/JSON inválido/);
    writeFileSync(file, JSON.stringify({ ...sample(), schemaVersion: 99 }));
    expect(readCanvas(root, ws)).toMatchObject({ canvas: null, warning: expect.stringMatching(/ignorado/) });
  });

  it('recusa gravar valores que não são números finitos', () => {
    root = mkdtempSync(join(tmpdir(), 'regente-canvas-'));
    const bad = sample();
    bad.viewport = { x: Number.NaN, y: 0, zoom: 1 };
    expect(() => writeCanvas(root!, ws, bad)).toThrow();
  });
});
