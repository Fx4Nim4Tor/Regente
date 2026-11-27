import type { HookEvent, NodeState, SelfStatus } from '@regente/protocol';

/**
 * Máquina de estados de um nó (PLANO 2.3, "Estados do nó"). Função pura: o
 * `NodeRuntime` traduz hooks, tela, silêncio e teclado em sinais e aplica
 * `nextState`. A tabela inteira é testada em `machine.test.ts`.
 */
export type StateSignal =
  | { kind: 'hook'; event: HookEvent; notificationType?: string | undefined }
  /** `regente status <s>` declarado pelo próprio agente. */
  | { kind: 'self'; status: SelfStatus }
  /** Um prompt foi enviado (Enter do daemon ou do humano). Só conta sem hooks. */
  | { kind: 'submitted' }
  /** Prompt visível + silêncio (sem hooks). */
  | { kind: 'screen_idle' }
  /** Saída com o prompt fora da tela (sem hooks). */
  | { kind: 'screen_busy' }
  /**
   * Prompt vazio e tela estável (sem contar o rodapé). Vale também com hooks, mas só tira o nó de
   * `unknown`/`starting` (G0): sem isso um hook perdido deixava o nó "incerto" para sempre.
   */
  | { kind: 'screen_settled' }
  /** Diálogo que exige o humano apareceu na tela. */
  | { kind: 'dialog' }
  /** O humano apertou uma tecla no terminal. */
  | { kind: 'human_key' }
  /** Sinais contraditórios por tempo demais. */
  | { kind: 'conflict' }
  | { kind: 'exit' };

/** Tipos de `Notification` do Claude Code que não pedem nada ao humano. */
const PASSIVE_NOTIFICATIONS = new Set(['idle_prompt', 'auth_success']);

const SELF_TO_STATE: Record<SelfStatus, NodeState> = {
  idle: 'idle',
  working: 'busy',
  blocked: 'blocked',
  review: 'idle',
  done: 'idle',
};

/**
 * Próximo estado, ou `null` se o sinal não muda nada.
 * `hooks`: o perfil do agente tem hooks (sinais de tela só valem sem hooks).
 */
export function nextState(state: NodeState, s: StateSignal, hooks: boolean): NodeState | null {
  if (state === 'exited') return null;
  const to = target(state, s, hooks);
  return to === state ? null : to;
}

function target(state: NodeState, s: StateSignal, hooks: boolean): NodeState | null {
  switch (s.kind) {
    case 'exit':
      return 'exited';
    case 'dialog':
      return 'waiting_input';
    case 'conflict':
      // `blocked` é declaração do agente; só ele (ou o humano) desfaz.
      return state === 'blocked' ? null : 'unknown';
    case 'self':
      return SELF_TO_STATE[s.status];
    case 'hook':
      switch (s.event) {
        case 'SessionStart':
          return 'idle';
        case 'UserPromptSubmit':
          return 'busy';
        case 'Stop':
          return state === 'blocked' ? null : 'idle';
        case 'Notification':
          return s.notificationType !== undefined && PASSIVE_NOTIFICATIONS.has(s.notificationType) ? null : 'waiting_input';
        case 'SessionEnd':
          return null;
      }
      return null;
    case 'human_key':
      // O humano respondeu ao pedido de permissão/pergunta: o agente segue.
      return state === 'waiting_input' ? 'busy' : null;
    case 'submitted':
      if (hooks) return null;
      return state === 'blocked' ? null : 'busy';
    case 'screen_idle':
      if (hooks) return null;
      return state === 'starting' || state === 'busy' || state === 'unknown' ? 'idle' : null;
    case 'screen_settled':
      return state === 'unknown' || state === 'starting' ? 'idle' : null;
    case 'screen_busy':
      if (hooks) return null;
      return state === 'idle' || state === 'unknown' ? 'busy' : null;
  }
}
