/**
 * Markdown das páginas do cofre (H33), no modo de leitura do Obsidian: `[[links]]` viram links
 * clicáveis (abrem a página no próprio cofre), links para `.md` também; HTML cru é mostrado como
 * texto e links de fora não navegam (o endereço aparece ao passar o mouse).
 */
import { Marked, type TokenizerAndRendererExtension, type Tokens } from 'marked';

const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

interface WikiToken extends Tokens.Generic {
  type: 'wikilink';
  raw: string;
  target: string;
  label: string;
}

const wikilink: TokenizerAndRendererExtension = {
  name: 'wikilink',
  level: 'inline',
  start: (src: string) => {
    const i = src.indexOf('[[');
    return i < 0 ? undefined : i;
  },
  tokenizer(src: string) {
    const m = /^\[\[([^\]|#\n]+)(#[^\]|\n]*)?(?:\|([^\]\n]+))?\]\]/.exec(src);
    if (!m) return undefined;
    const target = m[1]!.trim();
    return { type: 'wikilink', raw: m[0], target, label: (m[3] ?? `${target}${m[2] ?? ''}`).trim() } as WikiToken;
  },
  renderer(token) {
    const t = token as WikiToken;
    return `<a class="wikilink" data-target="${escape(t.target)}">${escape(t.label)}</a>`;
  },
};

const md = new Marked({
  gfm: true,
  async: false,
  extensions: [wikilink],
  renderer: {
    html({ text }: Tokens.HTML | Tokens.Tag) {
      return escape(text);
    },
    link(this: { parser: { parseInline(t: Tokens.Generic[]): string } }, { href, tokens }: Tokens.Link) {
      const inner = this.parser.parseInline(tokens);
      if (/\.md(#.*)?$/i.test(href) && !/^[a-z]+:/i.test(href)) return `<a class="wikilink" data-target="${escape(decodeURIComponent(href.replace(/#.*$/, '')))}">${inner}</a>`;
      return `<span class="md-link" title="${escape(href)}">${inner}</span>`;
    },
    image({ text, href }: Tokens.Image) {
      return `<span class="md-image" title="${escape(href)}">[imagem: ${escape(text || href)}]</span>`;
    },
  },
});

/** Cabeçalho `chave: valor` entre `---` (as "propriedades" do Obsidian) e o corpo. */
export function splitFrontmatter(text: string): { props: Array<[string, string]>; body: string } {
  const t = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(t);
  if (!m) return { props: [], body: t };
  const props: Array<[string, string]> = [];
  for (const line of m[1]!.split(/\r?\n/)) {
    const kv = /^([A-Za-z_][\w-]*):\s*(.*)$/.exec(line);
    if (kv) props.push([kv[1]!, kv[2]!.trim().replace(/^"(.*)"$/, '$1')]);
  }
  return { props, body: t.slice(m[0].length) };
}

/** O corpo da página em HTML seguro (o cabeçalho vai à parte, como propriedades). */
export function renderVaultMarkdown(body: string): string {
  return md.parse(body) as string;
}
