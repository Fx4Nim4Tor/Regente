/**
 * Perfil de agente: o que o daemon precisa saber de uma CLI para ler o estado
 * dela e entregar mensagens (ADR-001, itens 3 e 4). Os adaptadores concretos
 * (Claude Code, Codex, shell…) chegam na tarefa 9; aqui fica o contrato.
 */
export interface DialogRule {
  /** Testada contra o texto da tela visível. */
  pattern: RegExp;
  /** Motivo mostrado na fila de atenção. */
  reason: string;
}

export interface AgentProfile {
  id: string;
  /** O estado vem de hooks (`regente hook <evento>`). Sem hooks: prompt + silêncio. */
  hooks: boolean;
  /**
   * Prompt ocioso, ancorado no início da linha do cursor (ex.: `/^>(?: |$)/`).
   * Serve para o estado sem hooks, para achar o rascunho do humano e para o ack pela tela.
   */
  prompt: RegExp;
  /** Telas que exigem o humano (primeiro uso, confiança de pasta, login). Nunca são aceitas sozinhas. */
  dialogs: DialogRule[];
  /** O TUI aceita quebras de linha dentro de um paste sem enviar. */
  multilinePaste: boolean;
  /** Espera entre colar e mandar Enter, para o TUI terminar de processar o paste. */
  enterDelayMs: number;
  /**
   * H48: terminal comum (PowerShell, bash): a mensagem chega só como o comando, sem o cabeçalho
   * `[regente msg=...]` (que o shell tentava executar e dava erro). A resposta de um `ask` é a
   * tela depois do comando (resposta inferida).
   */
  plainDelivery?: boolean;
}

/** H48: o terminal comum do canvas: a mensagem é o comando a rodar. */
export const SHELL_PROFILE: AgentProfile = {
  id: 'shell',
  hooks: false,
  prompt: /^(?:PS [^>]*> ?|\S*[$#%>] ?)/,
  dialogs: [],
  multilinePaste: false,
  enterDelayMs: 150,
  plainDelivery: true,
};

/** Shell ou CLI desconhecida: sem hooks, prompt genérico, linha única. */
export const GENERIC_PROFILE: AgentProfile = {
  id: 'generic',
  hooks: false,
  // PowerShell (`PS C:\x> `) ou `algo$ `, `algo# `, `algo% `, `algo> `; o resto da linha é rascunho.
  prompt: /^(?:PS [^>]*> ?|\S*[$#%>] ?)/,
  dialogs: [],
  multilinePaste: false,
  enterDelayMs: 150,
};
