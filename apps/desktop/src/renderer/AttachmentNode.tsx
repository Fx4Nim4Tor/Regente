/**
 * Anexo no canvas (C5): imagem, PDF (visualizador do Chromium), texto/código com prévia, ou só o
 * nome com "Abrir" para os outros tipos. O arquivo é uma cópia dentro do workspace, servida pelo
 * processo principal em `regente-file://`. Ligue-o a um agente para ele ler (`regente attach`).
 */
import { useEffect, useState } from 'react';
import { NodeResizer, type Node, type NodeProps } from '@xyflow/react';
import type { UiAttachment } from '@regente/protocol';
import { Icon } from './Icon.tsx';
import { ConnHandles } from './Links.tsx';
import { session } from './session.ts';
import { ask } from './Confirm.tsx';

export type AttachmentData = { attachment: UiAttachment };
export type AttachmentFlowNode = Node<AttachmentData, 'attachment'>;

/** Prévia de texto: o começo do arquivo basta para reconhecer. */
const PREVIEW_CHARS = 60_000;

export const fileUrl = (a: UiAttachment) => `regente-file://f/${a.ws}/${a.id}/${encodeURIComponent(a.name)}`;

export function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(bytes < 10 * 1024 ? 1 : 0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function AttachmentNode({ data, selected }: NodeProps<AttachmentFlowNode>) {
  const a = data.attachment;
  const [text, setText] = useState<string | null>(null);

  useEffect(() => {
    if (a.kind !== 'text') return undefined;
    let alive = true;
    fetch(fileUrl(a))
      .then((r) => (r.ok ? r.text() : Promise.reject(new Error(String(r.status)))))
      .then((t) => alive && setText(t.length > PREVIEW_CHARS ? `${t.slice(0, PREVIEW_CHARS)}\n…` : t))
      .catch(() => alive && setText('(não consegui ler o arquivo)'));
    return () => {
      alive = false;
    };
  }, [a]);

  const open = () =>
    void window.regente.openAttachment(a.ws, a.id, a.name).then((err) => {
      if (err) session.say(`não consegui abrir ${a.name}: ${err}`);
    });
  const remove = async () => {
    if (!(await ask(`Remover o anexo "${a.name}"? A cópia guardada no workspace é apagada (o arquivo original não).`))) return;
    session.request('attachment.remove', { attachment: a.id }).catch((e: Error) => session.say(`não consegui remover o anexo: ${e.message}`));
  };

  return (
    <>
      <NodeResizer isVisible={!!selected} minWidth={200} minHeight={100} handleClassName="resize-handle" lineClassName="resize-line" />
      <div className="attachment" data-attachment={a.id} data-kind={a.kind}>
        <div className="attachment-head">
          <Icon name={a.kind === 'image' ? 'image' : 'clip'} size={14} />
          <span className="attachment-name" title={a.name}>
            {a.name}
          </span>
          <span className="attachment-size">{formatSize(a.size)}</span>
          <button className="icon-btn nodrag" title="Abrir no programa padrão" aria-label={`Abrir ${a.name}`} onClick={open}>
            <Icon name="external" size={13} />
          </button>
          <button className="icon-btn nodrag" title="Remover o anexo" aria-label={`Remover o anexo ${a.name}`} onClick={remove}>
            <Icon name="close" size={13} />
          </button>
        </div>
        <div className={`attachment-body nowheel${a.kind === 'text' ? ' nodrag' : ''}`}>
          {a.kind === 'image' && <img src={fileUrl(a)} alt={a.name} draggable={false} />}
          {a.kind === 'pdf' && <iframe className="nodrag" src={fileUrl(a)} title={a.name} />}
          {a.kind === 'text' && <pre>{text ?? ''}</pre>}
          {a.kind === 'other' && (
            <button type="button" className="attachment-open nodrag" onClick={open}>
              Sem prévia para este tipo. Abrir no programa padrão
            </button>
          )}
        </div>
        <ConnHandles hint="Arraste até um agente para ele ler este arquivo" />
      </div>
    </>
  );
}
