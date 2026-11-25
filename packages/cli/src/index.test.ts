import { describe, expect, it } from 'vitest';
import { versionText } from './index.ts';

describe('@regente/cli', () => {
  // Também prova que um pacote resolve outro do workspace (@regente/protocol).
  it('monta o texto de versão a partir do protocolo', () => {
    expect(versionText()).toBe('regente 0.0.0 (protocolo v1)');
  });
});
