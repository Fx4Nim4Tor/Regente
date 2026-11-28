import { describe, expect, it } from 'vitest';
import { appPixels } from './craft-input.ts';

describe('tamanho da janela do app de criação (H27)', () => {
  it('a área do bloco em 100% vira pixels de tela, nunca abaixo do mínimo', () => {
    expect(appPixels({ w: 1280, h: 720 }, 1.25, { w: 1600, h: 900 })).toEqual({ w: 1600, h: 900 });
    expect(appPixels({ w: 1500, h: 900 }, 1.25, { w: 1600, h: 900 })).toEqual({ w: 1875, h: 1125 });
    expect(appPixels({ w: 1000, h: 500 }, 1, { w: 1280, h: 720 })).toEqual({ w: 1280, h: 720 });
  });
});
