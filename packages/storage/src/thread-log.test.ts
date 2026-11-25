import { appendFileSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createEnvelope, newId } from '@regente/protocol';
import { afterEach, describe, expect, it } from 'vitest';
import { regenteHome, threadFile } from './paths.ts';
import { ThreadLog } from './thread-log.ts';

const WS = newId('workspace');
const A = { kind: 'node' as const, node: newId('node'), name: 'Líder', ws: WS };
const B = { kind: 'node' as const, node: newId('node'), name: 'Dev', ws: WS };

let root: string | undefined;
afterEach(() => {
  if (root) rmSync(root, { recursive: true, force: true });
  root = undefined;
});

function fresh(): ThreadLog {
  root = mkdtempSync(join(tmpdir(), 'regente-store-'));
  return new ThreadLog(root);
}

describe('ThreadLog', () => {
  it('grava cabeçalho e eventos legíveis e lê de volta na mesma ordem', () => {
    const log = fresh();
    const thread = newId('thread');
    const at = new Date().toISOString();
    log.createThread({ id: thread, ws: WS, participants: [A.node, B.node], created_at: at });
    const m = createEnvelope({ kind: 'ask', thread, from: A, to: B, text: 'olá, ação 🎻' });
    log.append(thread, { t: 'msg', seq: 0, m });
    log.append(thread, { t: 'status', id: m.id, s: 'delivering', at });
    log.append(thread, { t: 'read', id: m.id, node: B.node, at });

    const text = readFileSync(threadFile(root!, WS, thread), 'utf8');
    expect(text.split('\n').filter(Boolean)).toHaveLength(4);
    expect(text).toContain('olá, ação 🎻');

    const { threads, warnings } = new ThreadLog(root!).loadAll();
    expect(warnings).toEqual([]);
    expect(threads).toHaveLength(1);
    expect(threads[0]!.header).toMatchObject({ id: thread, ws: WS, participants: [A.node, B.node] });
    expect(threads[0]!.events.map((e) => e.t)).toEqual(['msg', 'status', 'read']);
    expect(threads[0]!.events[0]).toEqual({ t: 'msg', seq: 0, m });
  });

  it('pula linha cortada no fim e linhas inválidas, com aviso', () => {
    const log = fresh();
    const thread = newId('thread');
    log.createThread({ id: thread, ws: WS, participants: [A.node], created_at: new Date().toISOString() });
    const m = createEnvelope({ kind: 'say', thread, from: A, to: B, text: 'x' });
    log.append(thread, { t: 'msg', seq: 0, m });
    const file = threadFile(root!, WS, thread);
    appendFileSync(file, '{"t":"status","id":"m_bad","s":"delivered","at":"2026-01-01T00:00:00Z"}\n');
    appendFileSync(file, '{"t":"status","id":"' + m.id + '","s":"deliv');

    const { threads, warnings } = new ThreadLog(root!).loadAll();
    expect(threads[0]!.events).toHaveLength(1);
    expect(warnings).toHaveLength(2);
  });

  it('não sobrescreve thread existente e não escreve em thread desconhecida', () => {
    const log = fresh();
    const thread = newId('thread');
    const header = { id: thread, ws: WS, participants: [], created_at: new Date().toISOString() };
    log.createThread(header);
    expect(() => log.createThread(header)).toThrow(/já existe/);
    expect(() => log.append(newId('thread'), { t: 'read', id: newId('message'), node: 'user', at: header.created_at })).toThrow(
      /desconhecida/,
    );
  });

  it('recusa ids que sairiam do diretório', () => {
    expect(() => threadFile('/r', '../x', 't_1')).toThrow(/id inválido/);
    expect(() => threadFile('/r', WS, '..\\evil')).toThrow(/id inválido/);
  });

  it('REGENTE_HOME troca a raiz', () => {
    expect(regenteHome({ REGENTE_HOME: '/tmp/rg' })).toBe('/tmp/rg');
    expect(regenteHome({})).toMatch(/\.regente$/);
  });
});
