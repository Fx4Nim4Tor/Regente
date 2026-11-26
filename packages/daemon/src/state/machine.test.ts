import { HookEvent, NodeState, SelfStatus } from '@regente/protocol';
import { describe, expect, it } from 'vitest';
import { applyHumanInput, submitsPrompt } from './human-draft.ts';
import { nextState, type StateSignal } from './machine.ts';

const S = NodeState.options;
const hook = (event: HookEvent, notificationType?: string): StateSignal => ({ kind: 'hook', event, notificationType });

/** Todos os sinais possíveis, para varrer a tabela inteira. */
const SIGNALS: StateSignal[] = [
  ...HookEvent.options.map((e) => hook(e)),
  hook('Notification', 'permission_prompt'),
  hook('Notification', 'idle_prompt'),
  hook('Notification', 'auth_success'),
  ...SelfStatus.options.map((status) => ({ kind: 'self' as const, status })),
  { kind: 'submitted' },
  { kind: 'screen_idle' },
  { kind: 'screen_busy' },
  { kind: 'dialog' },
  { kind: 'human_key' },
  { kind: 'conflict' },
  { kind: 'exit' },
];

const label = (s: StateSignal) =>
  s.kind === 'hook' ? `hook:${s.event}${s.notificationType ? `(${s.notificationType})` : ''}` : s.kind === 'self' ? `self:${s.status}` : s.kind;

/**
 * Tabela de transições (PLANO 2.3). Linha: estado de origem; coluna: sinal;
 * célula: destino, ou `·` quando o sinal não muda nada. `H` = com hooks, `G` = genérico.
 */
type Row = Record<string, NodeState | '·'>;
const C: Record<'H' | 'G', Record<NodeState, Row>> = { H: {} as Record<NodeState, Row>, G: {} as Record<NodeState, Row> };

// Sinais com o mesmo efeito com e sem hooks.
function common(from: NodeState): Row {
  return {
    'hook:SessionStart': 'idle',
    'hook:UserPromptSubmit': 'busy',
    'hook:Stop': from === 'blocked' ? 'blocked' : 'idle',
    'hook:Notification': 'waiting_input',
    'hook:Notification(permission_prompt)': 'waiting_input',
    'hook:Notification(idle_prompt)': '·',
    'hook:Notification(auth_success)': '·',
    'hook:SessionEnd': '·',
    'self:idle': 'idle',
    'self:working': 'busy',
    'self:blocked': 'blocked',
    'self:review': 'idle',
    'self:done': 'idle',
    dialog: 'waiting_input',
    human_key: from === 'waiting_input' ? 'busy' : '·',
    conflict: from === 'blocked' ? '·' : 'unknown',
    exit: 'exited',
  };
}
for (const from of S) {
  C.H[from] = { ...common(from), submitted: '·', screen_idle: '·', screen_busy: '·' };
  C.G[from] = {
    ...common(from),
    submitted: from === 'blocked' ? '·' : 'busy',
    screen_idle: ['starting', 'busy', 'unknown'].includes(from) ? 'idle' : '·',
    screen_busy: ['idle', 'unknown'].includes(from) ? 'busy' : '·',
  };
}

describe('nextState: tabela completa', () => {
  for (const mode of ['H', 'G'] as const) {
    for (const from of S) {
      it(`${mode} ${from}`, () => {
        for (const sig of SIGNALS) {
          const got = nextState(from, sig, mode === 'H');
          const expected = from === 'exited' ? '·' : C[mode][from][label(sig)];
          expect(expected, `falta ${label(sig)} na tabela`).toBeDefined();
          // Destino igual à origem é "não muda nada".
          expect(got ?? '·', `${from} --${label(sig)}-->`).toBe(expected === from ? '·' : expected);
        }
      });
    }
  }

  it('exited é final e nenhum sinal leva de volta a starting', () => {
    for (const sig of SIGNALS) {
      expect(nextState('exited', sig, true)).toBeNull();
      expect(nextState('exited', sig, false)).toBeNull();
      for (const from of S) {
        expect(nextState(from, sig, true)).not.toBe('starting');
        expect(nextState(from, sig, false)).not.toBe('starting');
      }
    }
  });
});

describe('rascunho do humano', () => {
  it.each<[string, boolean, string, boolean]>([
    ['texto abre', false, 'abc', true],
    ['Enter fecha', true, 'abc\r', false],
    ['texto depois do Enter abre de novo', false, 'a\rb', true],
    ['Ctrl-C fecha', true, '\x03', false],
    ['Ctrl-U fecha', true, '\x15', false],
    ['setas não mudam', false, '\x1b[A\x1b[D\x1bOB', false],
    ['backspace não decide sozinho', true, '\x7f', true],
    ['paste abre, mesmo com quebra dentro', false, '\x1b[200~linha 1\nlinha 2\x1b[201~', true],
    ['paste vazio não abre', false, '\x1b[200~\x1b[201~', false],
  ])('%s', (_l, before, data, after) => {
    expect(applyHumanInput(before, data)).toBe(after);
  });

  it('só Enter fora de paste conta como envio', () => {
    expect(submitsPrompt('oi\r')).toBe(true);
    expect(submitsPrompt('\x1b[200~a\nb\x1b[201~')).toBe(false);
    expect(submitsPrompt('\x1b[200~a\nb\x1b[201~\r')).toBe(true);
  });
});
