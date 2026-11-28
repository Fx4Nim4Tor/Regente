/**
 * Tamanhos do bloco de um app de criação (H27), sem DOM (testável no Node). O vídeo ocupa a área do
 * bloco inteira; a janela do app tem o tamanho dessa área em 100%, em pixels de tela (CSS × escala da
 * tela), nunca menor que o mínimo.
 */

/** Tamanho da janela do app (pixels de tela) para a área do bloco em 100% (pixels CSS). */
export function appPixels(area: { w: number; h: number }, dpr: number, min: { w: number; h: number }): { w: number; h: number } {
  return { w: Math.max(min.w, Math.round(area.w * dpr)), h: Math.max(min.h, Math.round(area.h * dpr)) };
}
