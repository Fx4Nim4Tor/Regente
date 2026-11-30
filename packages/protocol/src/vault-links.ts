/**
 * Links entre páginas do cofre (H33), do jeito do Obsidian: `[[pagina]]`, `[[pasta/pagina|texto]]`,
 * `[[pagina#seção]]` e links Markdown para `.md` (`[texto](outra.md)`). O mesmo código serve o
 * daemon (grafo, "mencionado em") e a janela (clicar no link abre a página).
 */

/** Alvos citados num texto (sem repetir), como foram escritos. */
export function vaultLinkTargets(text: string): string[] {
  const out = new Set<string>();
  for (const m of text.matchAll(/\[\[([^\]|#\n]+)(?:#[^\]|\n]*)?(?:\|[^\]\n]*)?\]\]/g)) out.add(m[1]!.trim());
  for (const m of text.matchAll(/\]\(([^)\s]+\.md)(?:#[^)]*)?\)/gi)) {
    const t = m[1]!;
    if (!/^[a-z]+:/i.test(t)) out.add(decodeURIComponent(t));
  }
  return [...out].filter(Boolean);
}

const norm = (p: string) =>
  p
    .replace(/\\/g, '/')
    .replace(/^\.?\//, '')
    .replace(/\.md$/i, '')
    .toLowerCase();

/**
 * A página que um link aponta, entre `paths` (caminhos relativos ao cofre, com `.md`): primeiro o
 * caminho exato (relativo à pasta de quem cita ou à raiz), depois o nome do arquivo em qualquer
 * pasta (como o Obsidian). `null`: a página ainda não existe.
 */
export function resolveVaultLink(target: string, paths: readonly string[], from?: string): string | null {
  const t = norm(target);
  if (!t) return null;
  const byNorm = new Map(paths.map((p) => [norm(p), p]));
  if (from && from.includes('/')) {
    const dir = from.slice(0, from.lastIndexOf('/'));
    const parts = `${dir}/${t}`.split('/');
    const stack: string[] = [];
    for (const s of parts) {
      if (s === '..') stack.pop();
      else if (s && s !== '.') stack.push(s);
    }
    const rel = byNorm.get(stack.join('/'));
    if (rel) return rel;
  }
  const exact = byNorm.get(t);
  if (exact) return exact;
  const base = t.split('/').pop()!;
  const same = paths.filter((p) => norm(p).split('/').pop() === base);
  return same.length ? same.sort((a, b) => a.length - b.length)[0]! : null;
}

export interface VaultGraph {
  pages: Array<{ path: string; title: string }>;
  /** Ligações entre páginas que existem (de quem cita para quem é citado). */
  links: Array<{ from: string; to: string }>;
  /** Links para páginas que ainda não existem (o Obsidian mostra apagados). */
  missing: Array<{ from: string; target: string }>;
}
