import { afterEach, describe, expect, it } from 'vitest';
import { checkScreen, redactSecrets } from './check.ts';
import { ScreenMirror } from './screen-mirror.ts';

const mirrors: ScreenMirror[] = [];
afterEach(() => {
  for (const m of mirrors.splice(0)) m.dispose();
});

async function screen(data: string, cols = 40, rows = 6): Promise<ScreenMirror> {
  const m = new ScreenMirror({ cols, rows });
  mirrors.push(m);
  m.write(data);
  await m.flush();
  return m;
}

describe('ScreenMirror.serializeNow', () => {
  it('serializa até o ponto do pedido, sem o que foi escrito depois', async () => {
    const m = new ScreenMirror({ cols: 40, rows: 6 });
    mirrors.push(m);
    m.write('primeiro\r\n');
    const pending = m.serializeNow();
    m.write('depois');
    const snap = await pending;
    expect(snap).toContain('primeiro');
    expect(snap).not.toContain('depois');
    // Reproduzir o snapshot e os bytes seguintes num terminal novo dá a mesma tela.
    const copy = await screen(snap + 'depois');
    expect(copy.snapshot().lines).toEqual(m.snapshot().lines);
  });
});

describe('ScreenMirror: golden de tela', () => {
  it('interpreta cores, CR e limpeza de linha como um terminal', async () => {
    const m = await screen('\x1b[31mvermelho\x1b[0m\r\n⠋ thinking\r⠙ thinking\r\x1b[2K● pronto\r\n> ');
    expect(m.snapshot().lines.slice(0, 3)).toEqual(['vermelho', '● pronto', '>']);
    expect(m.snapshot().cursor).toEqual({ x: 2, y: 2 });
  });

  it('posiciona por CUP e trata caracteres largos', async () => {
    const m = await screen('\x1b[3;5H漢字ok\x1b[1;1Htopo');
    const s = m.snapshot();
    expect(s.lines[0]).toBe('topo');
    expect(s.lines[2]).toBe('    漢字ok');
    expect(m.cells(2).find((c) => c.chars === '字')).toMatchObject({ x: 6, width: 2 });
  });

  it('acompanha tela alternativa, título OSC e bracketed paste', async () => {
    const m = await screen('normal\x1b[?2004h\x1b]0;meu título\x07\x1b[?1049h\x1b[2J\x1b[Halt');
    expect(m.snapshot()).toMatchObject({ altScreen: true, bracketedPaste: true, title: 'meu título' });
    expect(m.snapshot().lines[0]).toBe('alt');
    m.write('\x1b[?1049l\x1b[?2004l');
    await m.flush();
    expect(m.snapshot()).toMatchObject({ altScreen: false, bracketedPaste: false });
    expect(m.snapshot().lines[0]).toBe('normal');
  });

  it('text() junta linhas quebradas pela largura e corta linhas vazias do fim', async () => {
    const m = await screen('a'.repeat(15) + '\r\nfim\r\n\r\n', 10, 6);
    expect(m.text()).toBe(`${'a'.repeat(15)}\nfim`);
  });

  it('text() alcança o histórico e limita às últimas N linhas', async () => {
    const m = await screen(Array.from({ length: 20 }, (_, i) => `linha ${i}`).join('\r\n'), 20, 5);
    expect(m.text().split('\n')).toHaveLength(5);
    expect(m.text({ scrollback: true }).split('\n')).toHaveLength(20);
    expect(m.text({ scrollback: true, lines: 3 })).toBe('linha 17\nlinha 18\nlinha 19');
  });

  it('serialize() reidrata outra tela com o mesmo conteúdo', async () => {
    const a = await screen('\x1b[1;32mverde\x1b[0m\r\n漢字 \x1b[7minvertido\x1b[0m\r\n> rascunho');
    const b = await screen(a.serialize());
    expect(b.snapshot().lines).toEqual(a.snapshot().lines);
    expect(b.snapshot().cursor).toEqual(a.snapshot().cursor);
  });
});

describe('ScreenMirror.findPrompt', () => {
  it('lê o rascunho depois do prompt na linha do cursor', async () => {
    const m = await screen('saída\r\n> meu rascunho');
    expect(m.findPrompt(/^> /)).toMatchObject({ row: 1, inputX: 2, draft: 'meu rascunho' });
  });

  it('prompt vazio dá rascunho vazio (o ConPTY corta o espaço do fim)', async () => {
    const m = await screen('saída\r\n>');
    expect(m.findPrompt(/^>/)?.draft).toBe('');
  });

  it('ignora placeholder esmaecido', async () => {
    const m = await screen('> \x1b[2mTry "fix the tests"\x1b[0m\r\x1b[2C');
    expect(m.findPrompt(/^> /)?.draft).toBe('');
    const typed = await screen('> ab\x1b[2m placeholder\x1b[0m');
    expect(typed.findPrompt(/^> /)?.draft).toBe('ab');
  });

  it('acha o prompt acima do cursor em rascunho multilinha', async () => {
    const m = await screen('> linha 1\r\n  linha 2');
    expect(m.findPrompt(/^> /)).toMatchObject({ row: 0, draft: 'linha 1\n  linha 2' });
  });

  it('mapeia colunas certas depois de caracteres largos no prompt', async () => {
    const m = await screen('🎻> texto');
    expect(m.findPrompt(/^🎻> /)).toMatchObject({ inputX: 4, draft: 'texto' });
  });

  it('sem prompt visível devolve null', async () => {
    const m = await screen('⠋ thinking… (1.2s)');
    expect(m.findPrompt(/^> /)).toBeNull();
  });
});

describe('check e remoção de segredos', () => {
  it('remove formatos conhecidos e valores exatos', () => {
    const token = 'f'.repeat(64);
    const text = [
      'key sk-ant-api03-abcdefghijklmnopqrstuvwxyz0123',
      'gh ghp_abcdefghijklmnopqrstuvwxyz0123456789',
      'aws AKIAABCDEFGHIJKLMNOP',
      `REGENTE_TOKEN=${token}`,
      'commit 3f2a9c1d0b8e7f6a5b4c3d2e1f0a9b8c7d6e5f4a',
    ].join('\n');
    const out = redactSecrets(text, [token]);
    expect(out).not.toContain('sk-ant-api03');
    expect(out).not.toContain('ghp_');
    expect(out).not.toContain('AKIA');
    expect(out).not.toContain(token);
    expect(out).toContain('commit 3f2a9c1d0b8e7f6a5b4c3d2e1f0a9b8c7d6e5f4a');
  });

  it('checkScreen limita linhas e remove segredos da tela', async () => {
    const m = await screen('a\r\nb\r\nexport OPENAI_API_KEY=sk-proj-abcdefghijklmnopqrstuvwxyz\r\nc', 80, 10);
    const out = checkScreen(m, { lines: 2 });
    expect(out).toBe('export OPENAI_API_KEY=[redacted]\nc');
    expect(checkScreen(m, { lines: 0 }).split('\n')).toHaveLength(1);
  });
});

describe('ScreenMirror: versão e leituras guardadas', () => {
  it('a versão muda a cada escrita e redimensionamento; settled só com tudo interpretado', async () => {
    const m = await screen('a');
    const v = m.version;
    expect(m.settled).toBe(true);
    m.write('b');
    expect(m.version).toBe(v + 1);
    expect(m.settled).toBe(false);
    await m.flush();
    expect(m.settled).toBe(true);
    m.resize(30, 6);
    expect(m.version).toBe(v + 2);
  });

  it('mesma versão devolve a mesma leitura; escrita nova relê', async () => {
    const m = await screen('linha 1\r\n> rascunho');
    const text = m.text();
    const prompt = m.findPrompt(/^> /);
    expect(m.text()).toBe(text);
    expect(m.findPrompt(/^> /)).toBe(prompt); // o mesmo objeto: não releu a tela
    expect(m.bodyText()).toBe(m.bodyText());
    m.write('!');
    await m.flush();
    expect(m.text()).toBe('linha 1\n> rascunho!');
    expect(m.findPrompt(/^> /)!.draft).toBe('rascunho!');
    expect(m.findPrompt(/^> /)).not.toBe(prompt);
  });

  it('não guarda leitura feita no meio da interpretação', async () => {
    const m = await screen('a');
    m.write('bc');
    // Ainda não interpretado: a leitura não fica guardada para a versão nova.
    m.text();
    await m.flush();
    expect(m.text()).toBe('abc');
  });

  it('findLastRow com limite olha só as últimas linhas do buffer', async () => {
    const m = await screen(`ALVO\r\n${Array.from({ length: 30 }, (_, i) => `l${i}`).join('\r\n')}`, 40, 6);
    expect(m.findLastRow('ALVO')).toBe(0);
    expect(m.findLastRow('ALVO', 10)).toBeNull();
    expect(m.findLastRow('l29', 10)).not.toBeNull();
  });
});
