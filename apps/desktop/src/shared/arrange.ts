/**
 * "Organizar" (L7): arruma os nós de um workspace numa grade, sem sobrepor. Agentes em
 * fileiras (na ordem em que estavam, de cima para baixo e da esquerda para a direita), com
 * colunas alinhadas; notas numa coluna à direita, perto dos agentes a que estão ligadas.
 * O canto de cima à esquerda fica onde já estava o primeiro nó.
 */

export interface ArrangeItem {
  id: string;
  kind: 'terminal' | 'note';
  x: number;
  y: number;
  w: number;
  h: number;
}

export const ARRANGE_GAP = 60;
const NOTE_GAP = 32;
const MAX_COLS = 4;

export function arrange(items: readonly ArrangeItem[], links: ReadonlyArray<readonly [string, string]> = []): Map<string, { x: number; y: number }> {
  const out = new Map<string, { x: number; y: number }>();
  if (items.length === 0) return out;
  const x0 = Math.min(...items.map((i) => i.x));
  const y0 = Math.min(...items.map((i) => i.y));
  const reading = (a: ArrangeItem, b: ArrangeItem) => a.y - b.y || a.x - b.x;
  const terms = items.filter((i) => i.kind === 'terminal').sort(reading);
  const notes = items.filter((i) => i.kind === 'note').sort(reading);

  const cols = Math.min(MAX_COLS, Math.max(1, Math.ceil(Math.sqrt(terms.length))));
  const colW = Array.from({ length: cols }, (_, c) => Math.max(0, ...terms.filter((_, i) => i % cols === c).map((t) => t.w)));
  const rows = Math.ceil(terms.length / cols);
  const rowH = Array.from({ length: rows }, (_, r) => Math.max(0, ...terms.slice(r * cols, r * cols + cols).map((t) => t.h)));
  const colX = colW.map((_, c) => x0 + colW.slice(0, c).reduce((s, w) => s + w + ARRANGE_GAP, 0));
  const rowY = rowH.map((_, r) => y0 + rowH.slice(0, r).reduce((s, h) => s + h + ARRANGE_GAP, 0));
  terms.forEach((t, i) => out.set(t.id, { x: colX[i % cols]!, y: rowY[Math.floor(i / cols)]! }));

  // Notas: as ligadas a um agente vêm na ordem dele; as soltas, depois.
  const order = new Map(terms.map((t, i) => [t.id, i]));
  const rank = (n: ArrangeItem) => {
    const linked = links.flatMap(([a, b]) => (a === n.id ? [b] : b === n.id ? [a] : [])).map((id) => order.get(id) ?? Infinity);
    return Math.min(Infinity, ...linked);
  };
  const ranked = notes.map((n) => ({ n, r: rank(n) })).sort((a, b) => a.r - b.r);
  const notesX = terms.length ? colX[cols - 1]! + colW[cols - 1]! + ARRANGE_GAP : x0;
  let y = y0;
  for (const { n } of ranked) {
    out.set(n.id, { x: notesX, y });
    y += n.h + NOTE_GAP;
  }
  return out;
}
