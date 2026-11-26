/**
 * @regente/storage — dados locais em ~/.regente (JSON/JSONL legível).
 */
export { daemonInfoFile, regenteHome, runDir, threadFile, workspaceDir } from './paths.ts';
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
export {
  CANVAS_SCHEMA_VERSION,
  CanvasFile,
  SavedNote,
  noteFile,
  readNoteText,
  removeNoteFile,
  writeNoteText,
  type CanvasFileInput,
  SavedNode,
  SavedRect,
  SavedViewport,
  canvasFile,
  readCanvas,
  writeCanvas,
} from './canvas-file.ts';
export { WorkspaceIndex, readWorkspaceIndex, workspaceIndexFile, writeWorkspaceIndex } from './workspace-index.ts';
