/**
 * `human_draft` (PLANO 2.3): o humano digitou no terminal e ainda não deu Enter.
 * A UI manda o teclado pelo daemon, que vê cada byte. Enquanto houver rascunho,
 * nada é injetado no nó.
 *
 * Teclas: texto imprimível (ou um paste) abre rascunho; Enter, Ctrl-C e Ctrl-U
 * fecham. Backspace não decide sozinho: quem fecha um rascunho apagado é a
 * conciliação com a tela (`findPrompt` sem texto depois do prompt).
 */

const PASTE_START = '\x1b[200~';
const PASTE_END = '\x1b[201~';
// CSI, SS3 e escapes de dois caracteres (setas, Home, F-keys…): não mudam o rascunho.
// eslint-disable-next-line no-control-regex
const ESCAPE = /^\x1b(?:\[[0-?]*[ -/]*[@-~]|O.|.)?/;

export function applyHumanInput(draft: boolean, data: string): boolean {
  let d = draft;
  let i = 0;
  while (i < data.length) {
    if (data.startsWith(PASTE_START, i)) {
      const end = data.indexOf(PASTE_END, i + PASTE_START.length);
      const content = data.slice(i + PASTE_START.length, end < 0 ? data.length : end);
      if (content.length > 0) d = true;
      i = end < 0 ? data.length : end + PASTE_END.length;
      continue;
    }
    const c = data[i]!;
    if (c === '\x1b') {
      i += ESCAPE.exec(data.slice(i))?.[0].length ?? 1;
      continue;
    }
    if (c === '\r' || c === '\n' || c === '\x03' || c === '\x15') d = false;
    else if (c >= ' ' && c !== '\x7f') d = true;
    i++;
  }
  return d;
}

/** A tecla contém um envio (Enter fora de paste)? */
export function submitsPrompt(data: string): boolean {
  // eslint-disable-next-line no-control-regex
  const outsidePaste = data.replace(/\x1b\[200~[\s\S]*?(?:\x1b\[201~|$)/g, '');
  return /[\r\n]/.test(outsidePaste);
}
