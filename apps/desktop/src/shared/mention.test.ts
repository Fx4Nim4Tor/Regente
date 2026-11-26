import { describe, expect, it } from 'vitest';
import { mentionCandidates, mentionQuery } from './mention.ts';

describe('@ no compositor', () => {
  it('acha o @nome incompleto antes do cursor, só no começo ou depois de espaço', () => {
    expect(mentionQuery('@')).toEqual({ query: '', start: 0 });
    expect(mentionQuery('peça ao @De')).toEqual({ query: 'De', start: 8 });
    expect(mentionQuery('e-mail a@b')).toBeNull();
    expect(mentionQuery('@Dev feito ')).toBeNull();
  });

  const nodes = [
    { id: 'n_l', name: 'Líder', state: 'idle' },
    { id: 'n_d', name: 'Dev', state: 'busy' },
    { id: 'n_r', name: 'Revisor', state: 'idle' },
    { id: 'n_x', name: 'Desligado', state: 'exited' },
  ];

  it('oferece os outros agentes vivos, ligados primeiro, filtrando sem acento', () => {
    const all = mentionCandidates('n_l', '', nodes, [{ a: 'n_r', b: 'n_l' }]);
    expect(all).toEqual([
      { id: 'n_r', name: 'Revisor', connected: true },
      { id: 'n_d', name: 'Dev', connected: false },
    ]);
    expect(mentionCandidates('n_d', 'li', nodes, []).map((c) => c.name)).toEqual(['Líder']);
    expect(mentionCandidates('n_d', 'LÍ', nodes, []).map((c) => c.name)).toEqual(['Líder']);
  });
});
