/**
 * @regente/storage — dados locais em ~/.regente (JSON/JSONL legível).
 */
export { regenteHome, threadFile, workspaceDir } from './paths.ts';
export {
  MessageLine,
  ReadLine,
  StatusLine,
  THREAD_SCHEMA_VERSION,
  ThreadHeader,
  ThreadLine,
  ThreadLog,
  type LoadResult,
  type LoadedThread,
  type ThreadEvent,
} from './thread-log.ts';
