import { describe, expect, it } from 'vitest';
import { resolveVaultLink, vaultLinkTargets } from './vault-links.ts';

describe('links do cofre (H33)', () => {
  it('acha [[links]] (com seção e apelido) e links .md, sem repetir e sem links de fora', () => {
    const t = 'Veja [[Projeto]], [[decisoes/banco|o banco]], [[Projeto#Meta]] e [api](conhecimento/api.md#x). Fora: [site](https://a.com/x.md)';
    expect(vaultLinkTargets(t)).toEqual(['Projeto', 'decisoes/banco', 'conhecimento/api.md']);
  });

  it('resolve pelo caminho (relativo ou da raiz) e, se não, pelo nome do arquivo em qualquer pasta', () => {
    const paths = ['projeto.md', 'decisoes/banco.md', 'conhecimento/api.md', 'memoria/dev.md', 'velho/banco.md'];
    expect(resolveVaultLink('Projeto', paths)).toBe('projeto.md');
    expect(resolveVaultLink('decisoes/banco', paths)).toBe('decisoes/banco.md');
    expect(resolveVaultLink('api', paths)).toBe('conhecimento/api.md');
    expect(resolveVaultLink('../memoria/dev.md', paths, 'decisoes/banco.md')).toBe('memoria/dev.md');
    expect(resolveVaultLink('banco', paths, 'velho/x.md')).toBe('velho/banco.md');
    expect(resolveVaultLink('nao-existe', paths)).toBeNull();
  });
});
