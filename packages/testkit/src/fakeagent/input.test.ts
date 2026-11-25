import { describe, expect, it } from 'vitest';
import { InputParser, type InputEvent } from './input.ts';

const parse = (...chunks: string[]): InputEvent[] => {
  const p = new InputParser();
  return chunks.flatMap((c) => p.push(c));
};

describe('InputParser', () => {
  it('separa texto, Enter, Backspace e Ctrl-C/D', () => {
    expect(parse('oi\x7f\r\x03\x04')).toEqual([
      { type: 'chars', text: 'oi' },
      { type: 'backspace' },
      { type: 'enter' },
      { type: 'ctrl-c' },
      { type: 'ctrl-d' },
    ]);
  });

  it('trata CR, LF e CRLF como um Enter cada', () => {
    expect(parse('a\r\nb\nc\r').filter((e) => e.type === 'enter')).toHaveLength(3);
    expect(parse('a\r', '\nb').filter((e) => e.type === 'enter')).toHaveLength(1);
  });

  it('junta um bracketed paste em um evento, normalizando quebras', () => {
    expect(parse('\x1b[200~linha 1\r\nlinha 2\x1b[201~\r')).toEqual([
      { type: 'paste', text: 'linha 1\nlinha 2' },
      { type: 'enter' },
    ]);
  });

  it('remonta marcadores de paste cortados entre pedaços', () => {
    expect(parse('\x1b[2', '00~ab', 'c\x1b[20', '1~')).toEqual([{ type: 'paste', text: 'abc' }]);
  });

  it('dentro do paste, Ctrl-C e Enter são texto, não comandos', () => {
    const evs = parse('\x1b[200~a\x03b\rc\x1b[201~');
    expect(evs).toEqual([{ type: 'paste', text: 'a\x03b\nc' }]);
  });

  it('reconhece teclas de seta e ignora outros controles C0', () => {
    expect(parse('\x1b[A\x1bOB\x01x')).toEqual([
      { type: 'key', seq: '\x1b[A' },
      { type: 'key', seq: '\x1bOB' },
      { type: 'chars', text: 'x' },
    ]);
  });

  it('mantém acentos e emoji', () => {
    expect(parse('ação 🎻')).toEqual([{ type: 'chars', text: 'ação 🎻' }]);
  });
});
