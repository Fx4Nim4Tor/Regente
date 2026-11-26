/**
 * Nota adesiva no canvas (L6). É um nó comum do xyflow (texto em textarea escala bem com o
 * zoom; só o xterm precisou de camada própria). O texto vai ao daemon 400 ms depois de você
 * parar de digitar; o que um agente escreve pela CLI aparece aqui, se você não estiver editando.
 */
import { useEffect, useRef, useState } from 'react';
import { NodeResizer, type Node, type NodeProps } from '@xyflow/react';
import type { UiNote } from '@regente/protocol';
import { Icon } from './Icon.tsx';
import { ConnHandles } from './Links.tsx';
import { session } from './session.ts';
import { ask } from './Confirm.tsx';
import { addToNote, imageFiles, isImageName } from './images.ts';

export type NoteData = { note: UiNote };
export type NoteFlowNode = Node<NoteData, 'note'>;

const SAVE_MS = 400;

export function NoteNode({ data, selected }: NodeProps<NoteFlowNode>) {
  const n = data.note;
  const [text, setText] = useState(n.text);
  const [title, setTitle] = useState(n.title);
  const [renaming, setRenaming] = useState(false);
  const editing = useRef({ text: false, title: false });
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Mudança de fora (agente pela CLI): entra se você não está no meio da edição.
  useEffect(() => {
    if (!editing.current.text) setText(n.text);
  }, [n.text]);
  useEffect(() => {
    if (!editing.current.title) setTitle(n.title);
  }, [n.title]);
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);

  const saveText = (value: string) => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      session.request('note.update', { note: n.id, text: value }).catch((e: Error) => session.say(`não consegui salvar a nota: ${e.message}`));
    }, SAVE_MS);
  };

  const saveTitle = () => {
    editing.current.title = false;
    const t = title.trim();
    if (!t || t === n.title) return setTitle(n.title);
    session.request('note.update', { note: n.id, title: t }).catch((e: Error) => {
      setTitle(n.title);
      session.say(`não consegui renomear a nota: ${e.message}`);
    });
  };

  const [over, setOver] = useState(false);
  const addFiles = (files: File[]) => void addToNote(n.id, files);
  const pick = () =>
    void window.regente.pickFiles().then((paths) => {
      for (const path of paths.filter(isImageName)) {
        session.request('note.image.add', { note: n.id, path }).catch((e: Error) => session.say(`não consegui pôr a imagem na nota: ${e.message}`));
      }
    });
  const removeImage = async (image: string, name: string) => {
    if (!(await ask(`Tirar a imagem "${name}" da nota?`))) return;
    session.request('note.image.remove', { note: n.id, image }).catch((e: Error) => session.say(`não consegui tirar a imagem: ${e.message}`));
  };

  const remove = async () => {
    if (!(await ask(`Apagar a nota "${n.title}"? Os agentes ligados a ela deixam de vê-la.`))) return;
    session.request('note.remove', { note: n.id }).catch((e: Error) => session.say(`não consegui apagar a nota: ${e.message}`));
  };

  return (
    <>
      <NodeResizer isVisible={!!selected} minWidth={180} minHeight={120} handleClassName="resize-handle" lineClassName="resize-line" />
      <div
        className={`note${over ? ' drop' : ''}`}
        data-note={n.id}
        // Imagens arrastadas para a nota ficam nela (e não viram anexo solto no canvas).
        onDragOver={(e) => {
          if ([...e.dataTransfer.items].some((i) => i.kind === 'file')) {
            e.preventDefault();
            e.stopPropagation();
            setOver(true);
          }
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          setOver(false);
          const files = imageFiles(e.dataTransfer);
          if (!files.length) return;
          e.preventDefault();
          e.stopPropagation();
          addFiles(files);
        }}
      >
        {/* O cabeçalho arrasta a nota; duplo clique no título o edita. */}
        <div className="note-head">
          {renaming ? (
            <input
              className="note-title nodrag"
              aria-label="Título da nota"
              autoFocus
              value={title}
              maxLength={60}
              onFocus={(e) => {
                editing.current.title = true;
                e.currentTarget.select();
              }}
              onChange={(e) => setTitle(e.target.value)}
              onBlur={() => {
                setRenaming(false);
                saveTitle();
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') e.currentTarget.blur();
                if (e.key === 'Escape') {
                  setTitle(n.title);
                  e.currentTarget.blur();
                }
              }}
            />
          ) : (
            <span className="note-title" title="Duplo clique para renomear" onDoubleClick={() => setRenaming(true)}>
              {title}
            </span>
          )}
          <button className="icon-btn note-remove nodrag" title="Pôr uma imagem na nota (ou arraste/cole)" aria-label={`Imagem na nota ${n.title}`} onClick={pick}>
            <Icon name="image" size={13} />
          </button>
          <button className="icon-btn note-remove nodrag" title="Apagar a nota" aria-label={`Apagar a nota ${n.title}`} onClick={remove}>
            <Icon name="close" size={13} />
          </button>
        </div>
        <textarea
          className="note-text nodrag nowheel"
          aria-label={`Texto da nota ${n.title}`}
          spellCheck={false}
          value={text}
          placeholder="Escreva aqui. Ligue a nota a um agente para ele ler e escrever."
          onFocus={() => (editing.current.text = true)}
          onBlur={() => (editing.current.text = false)}
          onChange={(e) => {
            setText(e.target.value);
            saveText(e.target.value);
          }}
          onPaste={(e) => {
            const files = imageFiles(e.clipboardData);
            if (!files.length) return;
            e.preventDefault();
            addFiles(files);
          }}
        />
        {n.images.length > 0 && (
          <div className="note-images nodrag nowheel">
            {n.images.map((img) => (
              <span key={img.id} className="note-image" data-image={img.id}>
                <img
                  src={`regente-file://f/${n.ws}/${img.id}/${encodeURIComponent(img.name)}`}
                  alt={img.name}
                  title={`${img.name} (clique para abrir)`}
                  draggable={false}
                  onClick={() => void window.regente.openAttachment(n.ws, img.id, img.name)}
                />
                <button className="note-image-x" title="Tirar da nota" aria-label={`Tirar ${img.name}`} onClick={() => void removeImage(img.id, img.name)}>
                  <Icon name="close" size={11} />
                </button>
              </span>
            ))}
          </div>
        )}
        {n.updatedBy && <div className="note-foot">editada por {n.updatedBy}</div>}
        <ConnHandles hint="Arraste até um agente para ligá-los" />
      </div>
    </>
  );
}
