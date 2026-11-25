import { describe, expect, it } from 'vitest';
import { NdjsonDecoder, encodeFrame } from './framing.ts';

const enc = new TextEncoder();
const values = (frames: ReturnType<NdjsonDecoder['push']>) => frames.map((f) => (f.ok ? f.value : f.error));

describe('NDJSON', () => {
  it('codifica um frame por linha, escapando quebras dentro de strings', () => {
    const frame = encodeFrame({ text: 'a\nb\r\nc' });
    expect(frame.endsWith('\n')).toBe(true);
    expect(frame.slice(0, -1)).not.toMatch(/[\r\n]/);
  });

  it('decodifica vários frames num pedaço e um frame em vários pedaços', () => {
    const d = new NdjsonDecoder();
    expect(values(d.push(encodeFrame(1) + encodeFrame({ a: 2 }) + '{"b"'))).toEqual([1, { a: 2 }]);
    expect(values(d.push(':3'))).toEqual([]);
    expect(values(d.push('}\n'))).toEqual([{ b: 3 }]);
  });

  it('remonta UTF-8 cortado no meio de um caractere', () => {
    const bytes = enc.encode(encodeFrame({ nome: 'Líder 🎻' }));
    const d = new NdjsonDecoder();
    const out = [];
    for (const b of bytes) out.push(...d.push(new Uint8Array([b])));
    expect(values(out)).toEqual([{ nome: 'Líder 🎻' }]);
  });

  it('aceita CRLF e ignora linhas vazias', () => {
    const d = new NdjsonDecoder();
    expect(values(d.push('{"x":1}\r\n\n\n{"y":2}\n'))).toEqual([{ x: 1 }, { y: 2 }]);
  });

  it('reporta JSON inválido sem perder os frames seguintes', () => {
    const d = new NdjsonDecoder();
    expect(values(d.push('nope\n{"ok":true}\n'))).toEqual(['invalid_json', { ok: true }]);
  });

  it('descarta linha longa demais e se recupera na próxima', () => {
    const d = new NdjsonDecoder(16);
    const first = d.push('{"a":"' + 'x'.repeat(40));
    expect(values(first)).toEqual(['too_long']);
    expect(values(d.push('yyyy"}\n{"b":1}\n'))).toEqual([{ b: 1 }]);
  });

  it('entrega o resto no end()', () => {
    const d = new NdjsonDecoder();
    d.push('{"fim":true}');
    expect(values(d.end())).toEqual([{ fim: true }]);
  });
});
