/**
 * Roteiros do fakeagent: um agente de terminal simulado que se comporta como
 * um TUI de IA (raw mode, bracketed paste, spinner, hooks, `regente reply`),
 * para testar daemon, barramento e adaptadores sem gastar tokens.
 */

/** O que o agente faz quando recebe um `ask` do Regente. */
export type AskAction =
  /** Responde com `regente reply <id> <texto>`. */
  | 'reply'
  /** Responde com `--status error`. */
  | 'error'
  /** Não chama `reply`; só escreve a resposta (o Stop hook leva `last_assistant_message`). */
  | 'forget'
  /** Pede permissão ao humano (y/n) antes de responder e dispara o hook Notification. */
  | 'permission'
  /** Morre no meio do trabalho, sem Stop hook. */
  | 'crash';

export interface Scenario {
  name: string;
  /** Tempo até o primeiro prompt (estado `starting`). */
  startupMs: number;
  /** Duração do "pensando" com spinner, por prompt. */
  thinkMs: number;
  /** Intervalo entre quadros do spinner. */
  spinnerMs: number;
  onAsk: AskAction;
  /** Texto da resposta. `{body}` é o corpo recebido; `{len}` o tamanho dele. */
  replyTemplate: string;
  /**
   * `keep`: quebras de linha dentro do paste ficam no rascunho (TUI multilinha).
   * `submit`: cada quebra dentro do paste envia o prompt (TUI de linha única).
   */
  pasteNewlines: 'keep' | 'submit';
  /** Liga bracketed paste (`ESC[?2004h`), como os TUIs reais. */
  bracketedPaste: boolean;
  /** Dispara hooks via `$REGENTE_CLI hook <Evento>` (como o adaptador do Claude Code). */
  hooks: boolean;
  /** `heavy`: tela alternativa, título OSC, cores 256/truecolor, caixas, emoji/CJK, rajadas de saída. */
  ansi: 'plain' | 'heavy';
  /** Código de saída no roteiro `crash`. */
  crashExitCode: number;
}

export const DEFAULT_SCENARIO: Scenario = {
  name: 'echo',
  startupMs: 0,
  thinkMs: 300,
  spinnerMs: 80,
  onAsk: 'reply',
  replyTemplate: 'echo({len}): {body}',
  pasteNewlines: 'keep',
  bracketedPaste: true,
  hooks: true,
  ansi: 'plain',
  crashExitCode: 1,
};

export const SCENARIOS = {
  echo: DEFAULT_SCENARIO,
  /** Demora para responder: testa espera, timeout e fila atrás de um alvo ocupado. */
  slow: { ...DEFAULT_SCENARIO, name: 'slow', startupMs: 1500, thinkMs: 8000 },
  /** Morre ao receber um ask: testa `exited`, TARGET_GONE e falha das mensagens em voo. */
  crash: { ...DEFAULT_SCENARIO, name: 'crash', onAsk: 'crash', crashExitCode: 3 },
  /** Esquece o `reply`: testa a resposta inferida pelo Stop hook. */
  forget: { ...DEFAULT_SCENARIO, name: 'forget', onAsk: 'forget' },
  /** Pede permissão: testa `waiting_input` e que nada é injetado enquanto o humano decide. */
  permission: { ...DEFAULT_SCENARIO, name: 'permission', onAsk: 'permission' },
  /** Responde com erro: testa `reply_status=error`. */
  error: { ...DEFAULT_SCENARIO, name: 'error', onAsk: 'error' },
  /** Saída ANSI pesada: testa o espelho headless e a detecção de prompt/rascunho. */
  ansi: { ...DEFAULT_SCENARIO, name: 'ansi', ansi: 'heavy', thinkMs: 1200 },
  /** TUI sem bracketed paste em que Enter colado envia: testa a entrega em modo ponteiro. */
  'single-line': { ...DEFAULT_SCENARIO, name: 'single-line', pasteNewlines: 'submit', bracketedPaste: false },
  /** CLI genérica sem hooks: o estado só pode vir de prompt + silêncio. */
  generic: { ...DEFAULT_SCENARIO, name: 'generic', hooks: false },
} satisfies Record<string, Scenario>;

export type ScenarioName = keyof typeof SCENARIOS;

export function isScenarioName(name: string): name is ScenarioName {
  return Object.hasOwn(SCENARIOS, name);
}

/**
 * Resolve o roteiro a partir de um nome e de ajustes em JSON
 * (vindos de `--scenario` e `FAKEAGENT_CONFIG`).
 */
export function resolveScenario(name: string | undefined, overridesJson?: string): Scenario {
  const key = name ?? 'echo';
  if (!isScenarioName(key)) {
    throw new Error(`roteiro desconhecido: ${key} (use ${Object.keys(SCENARIOS).join(', ')})`);
  }
  const base: Scenario = SCENARIOS[key];
  if (!overridesJson) return { ...base };
  const overrides = JSON.parse(overridesJson) as Partial<Scenario>;
  for (const k of Object.keys(overrides)) {
    if (!Object.hasOwn(base, k)) throw new Error(`campo desconhecido em FAKEAGENT_CONFIG: ${k}`);
  }
  return { ...base, ...overrides };
}
