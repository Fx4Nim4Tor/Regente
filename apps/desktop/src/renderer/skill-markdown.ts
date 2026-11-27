/**
 * Markdown do `SKILL.md` na página da skill (G2). Texto de terceiros: HTML cru nunca vira HTML (é
 * mostrado como texto), links não navegam (o endereço aparece ao passar o mouse) e imagens de fora
 * não são carregadas (aparece o texto alternativo).
 */
import { Marked, type Tokens } from 'marked';

const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

const md = new Marked({
  gfm: true,
  async: false,
  renderer: {
    html({ text }: Tokens.HTML | Tokens.Tag) {
      return escape(text);
    },
    link(this: { parser: { parseInline(t: Tokens.Generic[]): string } }, { href, tokens }: Tokens.Link) {
      return `<span class="md-link" title="${escape(href)}">${this.parser.parseInline(tokens)}</span>`;
    },
    image({ text, href }: Tokens.Image) {
      return `<span class="md-image" title="${escape(href)}">[imagem: ${escape(text || href)}]</span>`;
    },
  },
});

/** O SKILL.md sem o cabeçalho YAML (ele aparece no topo da página), em HTML seguro. */
export function renderSkillMarkdown(text: string): string {
  const body = text.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, '');
  return md.parse(body) as string;
}
