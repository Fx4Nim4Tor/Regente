import { describe, expect, it } from 'vitest';
import { renderSkillMarkdown } from './skill-markdown.ts';

describe('Markdown do SKILL.md (G2)', () => {
  it('renderiza títulos, listas e código, sem o cabeçalho YAML', () => {
    const html = renderSkillMarkdown('---\nname: x\ndescription: y\n---\n# Título\n\n- um\n- dois\n\n```js\nlet a = 1;\n```\n');
    expect(html).toContain('<h1>Título</h1>');
    expect(html).toContain('<li>um</li>');
    expect(html).toContain('<code class="language-js">');
    expect(html).not.toContain('description: y');
  });

  it('HTML cru vira texto; links não navegam; imagens de fora não carregam', () => {
    const html = renderSkillMarkdown('<script>alert(1)</script>\n\n<img src=x onerror=alert(1)>\n\nveja [aqui](https://exemplo.com/a"b) e ![logo](https://rastreio.example/p.png)\n\ntexto <b>inline</b>');
    expect(html).not.toMatch(/<script|<img|<a |<b>|onerror=alert\(1\)>/);
    expect(html).toContain('&lt;script&gt;');
    expect(html).toContain('<span class="md-link" title="https://exemplo.com/a&quot;b">aqui</span>');
    expect(html).toContain('[imagem: logo]');
  });
});
