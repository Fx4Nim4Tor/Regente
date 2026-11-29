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
  SavedPortal,
  SavedAttachment,
  SavedFolder,
  SavedAutomation,
  SavedCraft,
  SavedLink,
  attachmentDir,
  noteFile,
  readNoteText,
  removeNoteFile,
  writeNoteText,
  type CanvasFileInput,
  SavedNode,
  SavedRect,
  SavedViewport,
  atomicWrite,
  atomicWriteAsync,
  canvasFile,
  readCanvas,
  serializeCanvas,
  writeCanvas,
} from './canvas-file.ts';
export {
  TEMPLATE_ATTACHMENTS_TOTAL,
  TEMPLATE_ATTACHMENT_MAX,
  TEMPLATE_KIND,
  TEMPLATE_MAX_BYTES,
  TEMPLATE_VERSION,
  TemplateFile,
  parseTemplate,
} from './template-file.ts';
export { WorkspaceIndex, readWorkspaceIndex, serializeWorkspaceIndex, workspaceIndexFile, writeWorkspaceIndex } from './workspace-index.ts';
