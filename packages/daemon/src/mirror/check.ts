import type { ScreenMirror } from './screen-mirror.ts';

/**
 * `regente check <alvo>`: tela atual em texto limpo, com segredos removidos
 * antes de sair do daemon (PLANO 6.2, "Vazamento de token").
 */

export const CHECK_DEFAULT_LINES = 60;
export const CHECK_MAX_LINES = 500;
export const REDACTED = '[redacted]';

/** Formatos conhecidos de credenciais. Só formatos com prefixo, para não apagar hashes comuns. */
const SECRET_PATTERNS: RegExp[] = [
  /\bsk-ant-[A-Za-z0-9_-]{20,}/g, // Anthropic
  /\bsk-(?:proj-)?[A-Za-z0-9_-]{20,}/g, // OpenAI e similares
  /\bgh[pousr]_[A-Za-z0-9]{30,}/g, // tokens do GitHub
  /\bgithub_pat_[A-Za-z0-9_]{40,}/g,
  /\bglpat-[A-Za-z0-9_-]{20,}/g, // GitLab
  /\bxox[abprs]-[A-Za-z0-9-]{10,}/g, // Slack
  /\bAKIA[0-9A-Z]{16}\b/g, // chave de acesso AWS
  /\bAIza[0-9A-Za-z_-]{35}\b/g, // Google API
];

/**
 * Troca segredos por `[redacted]`. `known` são valores exatos que o daemon
 * conhece (tokens dos nós), removidos mesmo que não tenham formato reconhecível.
 */
export function redactSecrets(text: string, known: readonly string[] = []): string {
  let out = text;
  for (const secret of known) {
    if (secret.length >= 8) out = out.split(secret).join(REDACTED);
  }
  for (const re of SECRET_PATTERNS) out = out.replace(re, REDACTED);
  return out;
}

export interface CheckOptions {
  lines?: number;
  /** Valores exatos a remover (ex.: tokens de todos os nós). */
  secrets?: readonly string[];
}

export function checkScreen(mirror: ScreenMirror, opts: CheckOptions = {}): string {
  const lines = Math.min(CHECK_MAX_LINES, Math.max(1, Math.trunc(opts.lines ?? CHECK_DEFAULT_LINES)));
  return redactSecrets(mirror.text({ lines, scrollback: true }), opts.secrets);
}
