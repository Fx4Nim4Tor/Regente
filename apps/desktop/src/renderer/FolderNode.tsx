/**
 * Pasta de downloads de um navegador no canvas (H8): a pasta do computador escolhida no primeiro
 * download dele, com os arquivos (os mais novos em cima). Ligue-a a um agente para ele ler os
 * arquivos (`regente folder`). Tirar a pasta do canvas não apaga nada do disco.
 */
import { useEffect, useState } from 'react';
import { NodeResizer, type Node, type NodeProps } from '@xyflow/react';
import type { UiFolder } from '@regente/protocol';
import { formatSize } from './AttachmentNode.tsx';
import { Icon } from './Icon.tsx';
import { ConnHandles } from './Links.tsx';
import { FOLDER_CHANGED } from './portal-store.ts';
import { session } from './session.ts';
import { ask } from './Confirm.tsx';

export type FolderData = { folder: UiFolder; portalTitle: string | null };
export type FolderFlowNode = Node<FolderData, 'folder'>;

/** A lista também se atualiza sozinha (arquivos mudados fora do app). */
const REFRESH_MS = 4000;

type Entry = { name: string; size: number; mtime: number };

export const folderLabel = (path: string) => path.split(/[\\/]/).filter(Boolean).pop() ?? path;

export function FolderNode({ data, selected }: NodeProps<FolderFlowNode>) {
  const f = data.folder;
  const [files, setFiles] = useState<Entry[] | null | undefined>(undefined);

  useEffect(() => {
    let alive = true;
    const load = () =>
      void window.regente
        .folderList(f.path)
        .then((list) => alive && setFiles(list))
        .catch(() => alive && setFiles(null));
    load();
    // H28: só com a janela à vista (mudanças feitas pelo Regente avisam na hora, por FOLDER_CHANGED).
    const t = setInterval(() => document.visibilityState === 'visible' && load(), REFRESH_MS);
    const changed = (e: Event) => {
      if ((e as CustomEvent<string>).detail === f.path) load();
    };
    window.addEventListener(FOLDER_CHANGED, changed);
    return () => {
      alive = false;
      clearInterval(t);
      window.removeEventListener(FOLDER_CHANGED, changed);
    };
  }, [f.path]);

  const open = (name: string | null) =>
    void window.regente.folderOpen(f.path, name).then((err) => {
      if (err) session.say(`não consegui abrir ${name ?? f.path}: ${err}`);
    });
  const remove = async () => {
    if (!(await ask(`Tirar a pasta "${folderLabel(f.path)}" do canvas? Os arquivos continuam no computador; o próximo download deste navegador pergunta a pasta de novo.`))) return;
    session.request('folder.remove', { folder: f.id }).catch((e: Error) => session.say(`não consegui tirar a pasta: ${e.message}`));
  };

  return (
    <>
      <NodeResizer isVisible={!!selected} minWidth={220} minHeight={140} handleClassName="resize-handle" lineClassName="resize-line" />
      <div className="folder" data-folder={f.id}>
        <div className="folder-head">
          <Icon name="folder" size={14} />
          <span className="folder-name" title={f.path}>
            {folderLabel(f.path)}
          </span>
          {files && <span className="folder-count">{files.length === 1 ? '1 arquivo' : `${files.length} arquivos`}</span>}
          <button className="icon-btn nodrag" title="Abrir a pasta no Explorer" aria-label="Abrir a pasta" onClick={() => open(null)}>
            <Icon name="external" size={13} />
          </button>
          <button className="icon-btn nodrag" title="Tirar a pasta do canvas (os arquivos ficam)" aria-label="Tirar a pasta do canvas" onClick={remove}>
            <Icon name="close" size={13} />
          </button>
        </div>
        {data.portalTitle !== null && <div className="folder-sub">Downloads de {data.portalTitle || 'navegador'}</div>}
        <ul className="folder-files nowheel nodrag">
          {files === null && <li className="folder-empty">Pasta não encontrada: {f.path}</li>}
          {files?.length === 0 && <li className="folder-empty">Vazia. Os downloads deste navegador aparecem aqui.</li>}
          {files?.map((x) => (
            <li key={x.name}>
              <button type="button" className="folder-file" title={`Abrir ${x.name}`} onDoubleClick={() => open(x.name)} onClick={(e) => e.detail === 0 && open(x.name)}>
                <Icon name={/\.(png|jpe?g|gif|webp|svg|bmp)$/i.test(x.name) ? 'image' : 'clip'} size={13} />
                <span className="folder-file-name">{x.name}</span>
                <span className="folder-file-size">{formatSize(x.size)}</span>
              </button>
            </li>
          ))}
        </ul>
        <ConnHandles hint="Arraste até um agente para ele ler os arquivos desta pasta" />
      </div>
    </>
  );
}
