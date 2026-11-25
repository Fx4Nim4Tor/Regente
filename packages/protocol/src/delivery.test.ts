import { describe, expect, it } from 'vitest';
import { INLINE_BODY_MAX_CHARS, parseHeader, renderDelivery, renderHeader, sanitizeForPty } from './delivery.ts';
import { createEnvelope } from './envelope.ts';
import { DEV, LIDER, THREAD, ask } from './fixtures.ts';

const single = { multiline: false };
const multi = { multiline: true };

/** Sequências que tentam escapar do bracketed paste ou enganar o terminal/humano. */
const HOSTILE: Array<[string, string]> = [
  ['fim de bracketed paste', 'a\x1b[201~b'],
  ['CSI de 8 bits', 'a\x9b201~b'],
  ['OSC título', 'a\x1b]0;pwned\x07b'],
  ['Ctrl-C e Ctrl-D', 'a\x03\x04b'],
  ['backspace e DEL', 'a\x08\x7fb'],
  ['bidi override', 'a\u202Eb\u2066c'],
  ['NUL', 'a\x00b'],
];

describe('sanitizeForPty', () => {
  it.each(HOSTILE)('neutraliza %s', (_label, input) => {
    const out = sanitizeForPty(input, single);
    // eslint-disable-next-line no-control-regex
    expect(out).not.toMatch(/[\x00-\x1F\x7F-\x9F\u202A-\u202E\u2066-\u2069]/);
  });

  it('não deixa Enter escondido executar algo no modo de linha única', () => {
    const out = sanitizeForPty('ok\x1b[201~\rrm -rf /\r\n', single);
    expect(out).toBe('ok[201~ rm -rf / ');
    expect(out).not.toMatch(/[\r\n]/);
  });

  it('preserva quebras no modo multilinha, normalizando CRLF e CR', () => {
    expect(sanitizeForPty('a\r\nb\rc\nd', multi)).toBe('a\nb\nc\nd');
  });

  it('troca tab por espaços e preserva acentos e emoji', () => {
    expect(sanitizeForPty('\tLíder 🎻 ação', single)).toBe('  Líder 🎻 ação');
  });
});

describe('renderDelivery', () => {
  it('entrega curta vai inline com cabeçalho e dica de resposta', () => {
    const m = ask('rode os testes');
    const r = renderDelivery(m, single);
    expect(r.mode).toBe('inline');
    expect(r.text).toBe(`[regente msg=${m.id} from=Líder] rode os testes (answer with: regente reply ${m.id} "<result>")`);
  });

  it('corpo longo, com anexo ou multilinha em TUI de linha única vai como ponteiro', () => {
    const long = ask('x'.repeat(INLINE_BODY_MAX_CHARS + 1));
    const multiline = ask('linha 1\nlinha 2');
    const attached = ask('veja', { attachments: [{ path: 'C:/spec.md', sha256: 'a'.repeat(64) }] });
    for (const m of [long, multiline, attached]) {
      const r = renderDelivery(m, single);
      expect(r.mode).toBe('pointer');
      expect(r.text).toContain(`regente inbox read ${m.id}`);
      expect(r.text).not.toContain('x'.repeat(100));
    }
    expect(renderDelivery(multiline, multi).mode).toBe('inline');
  });

  it('corpo hostil inline chega inerte', () => {
    const r = renderDelivery(ask('evil\x1b[201~\rrm -rf /'), single);
    // eslint-disable-next-line no-control-regex
    expect(r.text).not.toMatch(/[\x00-\x1F\x7F-\x9F]/);
  });

  it('say não pede resposta', () => {
    const m = createEnvelope({ kind: 'say', thread: THREAD, from: LIDER, to: DEV, text: 'fyi' });
    expect(renderDelivery(m, single).text).not.toContain('answer with');
  });

  it('mensagem do humano aparece como from=user', () => {
    const m = createEnvelope({ kind: 'say', thread: THREAD, from: { kind: 'human', name: 'Matheus' }, to: DEV, text: 'oi' });
    expect(renderHeader(m)).toBe(`[regente msg=${m.id} from=user]`);
  });
});

describe('parseHeader', () => {
  it('lê de volta o cabeçalho de um ask', () => {
    const m = ask('oi');
    expect(parseHeader(renderDelivery(m, single).text)).toEqual({ kind: 'msg', id: m.id, from: 'Líder' });
  });

  it('lê de volta o cabeçalho de um reply inferido', () => {
    const q = ask('oi');
    const r = createEnvelope({
      kind: 'reply',
      thread: THREAD,
      from: DEV,
      to: LIDER,
      text: 'feito',
      corr: q.id,
      replyStatus: 'partial',
      inferred: true,
    });
    expect(parseHeader(renderDelivery(r, single).text)).toEqual({
      kind: 'reply',
      to: q.id,
      from: 'Dev',
      status: 'partial',
      inferred: true,
    });
  });

  it('ignora texto que não começa com cabeçalho', () => {
    expect(parseHeader('olá [regente msg=m_x from=A]')).toBeNull();
  });
});
