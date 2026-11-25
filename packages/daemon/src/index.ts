/**
 * @regente/daemon — regented: PTYs, espelho de tela, barramento e (próximas
 * tarefas) máquina de estados e permissões.
 */
export {
  DEFAULT_MAX_QUEUE,
  DEFAULT_RATE_LIMIT,
  MessageBus,
  participantKey,
  realClock,
  type BusEvent,
  type BusOptions,
  type Clock,
  type InboxQuery,
  type RateLimit,
  type ReplyInput,
  type SendInput,
  type ThreadInfo,
  type WaitResult,
} from './bus/bus.ts';
export { StaticDirectory, pairKey, type DirectoryNode, type NodeDirectory, type Resolution } from './bus/directory.ts';
export { BusError, type BusErrorReason } from './bus/errors.ts';
export { openBus, persistTo, type OpenedBus } from './bus/persist.ts';
export { CHECK_DEFAULT_LINES, CHECK_MAX_LINES, REDACTED, checkScreen, redactSecrets, type CheckOptions } from './mirror/check.ts';
export {
  ScreenMirror,
  type Cell,
  type FindPromptOptions,
  type MirrorOptions,
  type PromptMatch,
  type ScreenSnapshot,
  type TextOptions,
} from './mirror/screen-mirror.ts';
export { buildNodeEnv, type Env, type NodeIdentity } from './pty/env.ts';
export {
  PtyManager,
  nodePtySpawner,
  type PtyManagerOptions,
  type PtySpawner,
  type SpawnSpec,
  type SpawnerOptions,
} from './pty/manager.ts';
export { NodePtyProcess, spawnNodePty } from './pty/node-pty.ts';
export { PtyGoneError, PtySession, type PtyExitInfo, type PtyProcess } from './pty/session.ts';
