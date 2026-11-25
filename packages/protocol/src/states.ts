import { z } from 'zod';

/** Estado de um nó, mantido pela máquina de estados do daemon (PLANO 2.3). */
export const NodeState = z.enum([
  'starting',
  'idle',
  'busy',
  'waiting_input',
  'blocked',
  'exited',
  'unknown',
]);
export type NodeState = z.infer<typeof NodeState>;

/** Estados declarados pelo próprio agente com `regente status <estado>`. */
export const SelfStatus = z.enum(['idle', 'working', 'blocked', 'review', 'done']);
export type SelfStatus = z.infer<typeof SelfStatus>;

/** Eventos de hook aceitos por `regente hook <evento>` (Claude Code e equivalentes). */
export const HookEvent = z.enum([
  'SessionStart',
  'UserPromptSubmit',
  'Stop',
  'Notification',
  'SessionEnd',
]);
export type HookEvent = z.infer<typeof HookEvent>;
