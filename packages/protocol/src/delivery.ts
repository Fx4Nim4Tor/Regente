import type { Envelope } from './envelope.ts';

/**
 * Texto que o daemon cola no terminal do agente (ADR-001, item 2).
 * O daemon envolve o resultado em bracketed paste e manda Enter depois;
 * este módulo só decide o conteúdo e garante que ele é inerte para o TUI.
 */

/** Corpos maiores que isto vão como ponteiro para `regente inbox read`. */
export const INLINE_BODY_MAX_CHARS = 1500;

/** Nome reservado usado no cabeçalho quando quem escreve é o humano (pelo painel). */
export const USER_SENDER_LABEL = 'user';

// C0 exceto \t e \n, DEL, e C1 (0x80–0x9F, onde 0x9B é CSI de 8 bits).
// eslint-disable-next-line no-control-regex
const CONTROL = /[\x00-\x08\x0B-\x1F\x7F-\x9F]/g;
// Controles de direção bidi: permitem mostrar ao humano um texto diferente do que o agente lê.
const BIDI = /[؜‎‏‪-‮⁦-⁩]/g;

export interface SanitizeOptions {
  /** O TUI aceita quebras de linha dentro do paste sem enviar o prompt. */
  multiline: boolean;
}

/**
 * Remove tudo que um terminal poderia interpretar como comando: ESC (e com ele
 * `ESC[201~`, que fecharia o bracketed paste), outros C0/C1, DEL e bidi.
 * `\r` vira quebra de linha; tab vira dois espaços (evita autocompletar).
 * Sem `multiline`, quebras de linha viram espaço.
 */
export function sanitizeForPty(text: string, options: SanitizeOptions): string {
  let s = text.replace(/\r\n?/g, '\n').replace(/\t/g, '  ').replace(CONTROL, '').replace(BIDI, '');
  if (!options.multiline) s = s.replace(/\n+/g, ' ');
  return s;
}

function senderLabel(m: Envelope): string {
  if (m.from.kind === 'human') return m.from.via ? `${AUTOMATION_SENDER_PREFIX}${m.from.via}` : USER_SENDER_LABEL;
  return m.from.name;
}

/** H21: no cabeçalho, `from=automation:<nome>` é uma automação que o humano montou. */
export const AUTOMATION_SENDER_PREFIX = 'automation:';

/** Cabeçalho da mensagem, sem corpo. Nomes já são validados (sem `]`, `=`, controles). */
export function renderHeader(m: Envelope): string {
  const from = senderLabel(m);
  switch (m.kind) {
    case 'reply':
      return `[regente reply to=${m.corr} from=${from} status=${m.reply_status ?? 'ok'}${m.inferred ? ' inferred' : ''}]`;
    case 'system':
      return `[regente system msg=${m.id}]`;
    default:
      return `[regente msg=${m.id} from=${from}]`;
  }
}

export interface RenderOptions extends SanitizeOptions {
  inlineMaxChars?: number;
}

export interface RenderedDelivery {
  mode: 'inline' | 'pointer';
  text: string;
}

/**
 * H48: para um terminal comum, o texto é o comando: sem cabeçalho e numa linha só (as linhas viram
 * comandos separados por `;`, que o PowerShell e o bash entendem).
 */
export function renderCommand(m: Envelope, options: SanitizeOptions): string {
  const lines = m.body.text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  return sanitizeForPty(lines.join('; '), { ...options, multiline: false });
}

/** Monta o texto completo a colar no terminal do destinatário. */
export function renderDelivery(m: Envelope, options: RenderOptions): RenderedDelivery {
  const max = options.inlineMaxChars ?? INLINE_BODY_MAX_CHARS;
  const body = m.body.text;
  const needsPointer =
    body.length > max || m.body.attachments.length > 0 || (!options.multiline && /[\r\n]/.test(body));

  const header = renderHeader(m);
  const sep = options.multiline ? '\n' : ' ';
  const answerHint = m.kind === 'ask' ? `${sep}(answer with: regente reply ${m.id} "<result>")` : '';

  if (needsPointer) {
    const extra = m.body.attachments.length > 0 ? `, ${m.body.attachments.length} attachment(s)` : '';
    const text = `${header} Long message (${body.length} chars${extra}). Read it with: regente inbox read ${m.id}${answerHint}`;
    return { mode: 'pointer', text: sanitizeForPty(text, options) };
  }
  return { mode: 'inline', text: header + ' ' + sanitizeForPty(body, options) + answerHint };
}

export type ParsedHeader =
  | { kind: 'msg'; id: string; from: string }
  | { kind: 'reply'; to: string; from: string; status: string; inferred: boolean }
  | { kind: 'system'; id: string };

const MSG_RE = /^\[regente msg=(m_[0-9A-Z]{26}) from=([^\]]+)\]/;
const REPLY_RE = /^\[regente reply to=(m_[0-9A-Z]{26}) from=([^\]]+?) status=(ok|error|partial)( inferred)?\]/;
const SYSTEM_RE = /^\[regente system msg=(m_[0-9A-Z]{26})\]/;

/** Lê o cabeçalho no início de um texto entregue (usado por testes e pelo fakeagent). */
export function parseHeader(text: string): ParsedHeader | null {
  let r = MSG_RE.exec(text);
  if (r) return { kind: 'msg', id: r[1]!, from: r[2]! };
  r = REPLY_RE.exec(text);
  if (r) return { kind: 'reply', to: r[1]!, from: r[2]!, status: r[3]!, inferred: r[4] !== undefined };
  r = SYSTEM_RE.exec(text);
  if (r) return { kind: 'system', id: r[1]! };
  return null;
}
