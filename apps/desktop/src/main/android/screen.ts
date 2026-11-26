/**
 * A tela do Android em poucas linhas para um agente (E4): só o que dá para ler ou usar, numerado,
 * para o agente agir por número (`tap 3`) sem coordenadas e sem captura de tela.
 *
 *   com.android.settings · keyboard hidden
 *   [1] Search settings {field}
 *   [2] Network & internet · Mobile, Wi‑Fi, hotspot
 *   [3] Wi‑Fi {on}
 *   [4] {scroll}
 *   [5] Battery {text}
 *
 * - Um item clicável sem texto próprio leva o texto dos filhos (o caso comum: um grupo clicável com
 *   título e subtítulo); esses filhos não aparecem de novo.
 * - Marcas: {field} campo, {on}/{off} marcável, {scroll} rolável, {focused}, {disabled},
 *   {selected}; {text} = só texto (dá para tocar, mas não é um botão).
 * - Textos longos são cortados; itens repetidos no mesmo lugar, juntados.
 */
import type { UiDump, UiNode } from './agent.ts';

export interface ScreenItem {
  ref: number;
  label: string;
  tags: string[];
  /** Centro, em px do aparelho. */
  x: number;
  y: number;
  bounds: [number, number, number, number];
  editable: boolean;
  scrollable: boolean;
}

export interface Screen {
  pkg: string | null;
  keyboard: boolean;
  settled: boolean;
  width: number;
  height: number;
  items: ScreenItem[];
}

const MAX_LABEL = 80;
/** Mais que isso numa tela (listas enormes): corta e avisa. */
const MAX_ITEMS = 120;

const clip = (s: string, n = MAX_LABEL) => {
  const one = s.replace(/\s+/g, ' ').trim();
  return one.length > n ? `${one.slice(0, n - 1)}…` : one;
};

function ownText(n: UiNode): string {
  return n.t || n.d || '';
}

export function buildScreen(d: Pick<UiDump, 'pkg' | 'ime' | 'settled' | 'w' | 'h' | 'nodes'>): Screen {
  const nodes = d.nodes;
  const W = d.w || 1080;
  const H = d.h || 2400;
  const absorbed = new Set<number>();
  const items: Omit<ScreenItem, 'ref'>[] = [];
  const seen = new Set<string>();

  for (let i = 0; i < nodes.length; i++) {
    if (absorbed.has(i)) continue;
    const n = nodes[i]!;
    const [l, t, r, b] = n.b;
    // Fora da tela ou sem tamanho.
    if (r <= l || b <= t || r <= 0 || b <= 0 || l >= W || t >= H) continue;
    const interactive = !!(n.k || n.e || n.x !== undefined);
    let label = ownText(n);
    if (n.e) label = n.t || n.h || n.d || '';
    // Clicável sem texto próprio: junta o texto dos descendentes (até o próximo clicável).
    if (interactive && !n.e && !label) {
      const parts: string[] = [];
      for (let j = i + 1; j < nodes.length && nodes[j]!.p > n.p; j++) {
        const c = nodes[j]!;
        if (c.k || c.e || c.x !== undefined || c.s) break;
        const txt = ownText(c);
        if (txt && !parts.includes(txt)) parts.push(txt);
        absorbed.add(j);
        if (parts.length >= 3) break;
      }
      label = parts.join(' · ');
    }
    const tags: string[] = [];
    if (n.e) tags.push('field');
    if (n.x !== undefined) tags.push(n.x ? 'on' : 'off');
    if (n.s) tags.push('scroll');
    if (n.f) tags.push('focused');
    if (n.off) tags.push('disabled');
    if (n.sel) tags.push('selected');
    if (!interactive && !n.s) {
      if (!label) continue;
      tags.push('text');
    }
    // Clicável sem nenhum texto nem marca (ícone sem descrição): ainda serve, com o id da view.
    if (!label && n.id) label = n.id.replace(/^.*:id\//, '').replace(/_/g, ' ');
    if (!label && tags.length === 0) continue;
    const x = Math.round((l + r) / 2);
    const y = Math.round((t + b) / 2);
    const key = `${label}|${Math.round(x / 10)}|${Math.round(y / 10)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    items.push({ label: clip(label), tags, x, y, bounds: n.b, editable: !!n.e, scrollable: !!n.s });
  }
  return {
    pkg: d.pkg,
    keyboard: d.ime,
    settled: d.settled,
    width: W,
    height: H,
    items: items.slice(0, MAX_ITEMS).map((it, i) => ({ ...it, ref: i + 1 })),
  };
}

/** O texto que o agente lê. `xy` acrescenta o centro de cada item (para `swipe`). */
export function formatScreen(s: Screen, opts: { xy?: boolean; total?: number } = {}): string {
  const head = [s.pkg ?? 'unknown app', `keyboard ${s.keyboard ? 'open' : 'hidden'}`];
  if (!s.settled) head.push('still animating');
  if (opts.xy) head.push(`${s.width}x${s.height}`);
  const lines = [head.join(' · ')];
  for (const it of s.items) {
    const tags = it.tags.length ? ` {${it.tags.join(',')}}` : '';
    lines.push(`[${it.ref}] ${it.label}${tags}${opts.xy ? ` @${it.x},${it.y}` : ''}`);
  }
  if (s.items.length === 0) lines.push('(nothing readable on screen; try `screenshot`)');
  if (opts.total && opts.total > s.items.length) lines.push(`(+${opts.total - s.items.length} more items not shown)`);
  return lines.join('\n');
}

/**
 * Acha o alvo de uma ação: número da última leitura (`3`), ponto (`540,1200`) ou texto (igual, sem
 * diferenciar maiúsculas; senão o primeiro que contém o texto).
 */
export function resolveTarget(s: Screen | null, sel: string): { x: number; y: number; item?: ScreenItem } | null {
  const v = sel.trim();
  const xy = v.match(/^(\d+)\s*,\s*(\d+)$/);
  if (xy) return { x: Number(xy[1]), y: Number(xy[2]) };
  if (!s) return null;
  const ref = v.match(/^\[?(\d+)\]?$/);
  if (ref) {
    const it = s.items.find((i) => i.ref === Number(ref[1]));
    return it ? { x: it.x, y: it.y, item: it } : null;
  }
  const low = v.toLowerCase();
  const it = s.items.find((i) => i.label.toLowerCase() === low) ?? s.items.find((i) => i.label.toLowerCase().split(' · ')[0] === low) ?? s.items.find((i) => i.label.toLowerCase().includes(low));
  return it ? { x: it.x, y: it.y, item: it } : null;
}
