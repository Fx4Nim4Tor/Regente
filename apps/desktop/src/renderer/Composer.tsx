/**
 * Compositor de prompt flutuante sobre o terminal (L5). Escreve o prompt fora do TUI, com
 * `@` para mencionar outros agentes (viram "chips"), e envia como se você tivesse colado e
 * dado Enter no terminal. Mencionar um agente que não está ligado liga os dois ao enviar:
 * sem ligação, o agente não conseguiria falar com ele (L3).
 *
 * Fica na camada de tela (fora do zoom), como os terminais. Um rascunho por terminal.
 */
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { useNodes, useViewport } from '@xyflow/react';
import { mentionCandidates, mentionQuery, type MentionCandidate } from '../shared/mention.ts';
import { FOOT_H, NODE_H, NODE_W } from './canvas-layout.ts';
import { closeComposer, useComposer } from './composer-store.ts';
import { Icon } from './Icon.tsx';
import { session, useSession } from './session.ts';
import { typeInto, type TermFlowNode } from './TerminalNode.tsx';

const drafts = new Map<string, DocumentFragment>();
/** Espaço depois do chip: um espaço comum no fim de um contenteditable some. */
const NBSP = String.fromCharCode(0xa0);

export function Composer() {
  const target = useComposer();
  // H28: sem compositor aberto, nada acompanha os nós nem o canvas.
  return target ? <OpenComposer target={target} /> : null;
}

function OpenComposer({ target }: { target: string }) {
  const nodes = useNodes<TermFlowNode>();
  const { x, y, zoom } = useViewport();
  const flow = nodes.find((n) => n.id === target);
  // Terminal de outro workspace (escondido): o rascunho fica guardado até voltar a ele.
  if (!flow || flow.hidden) return null;
  const w = (flow.width ?? NODE_W) * zoom;
  const left = x + flow.position.x * zoom;
  const bottom = y + (flow.position.y + (flow.height ?? NODE_H) - FOOT_H) * zoom;
  const width = Math.max(300, Math.min(680, w - 24));
  return (
    <div className="composer-anchor" style={{ left: left + (w - width) / 2, top: bottom - 10, width }}>
      <ComposerCard key={target} node={flow.data.node.id} name={flow.data.node.name} />
    </div>
  );
}

function ComposerCard({ node, name }: { node: string; name: string }) {
  const { nodes, connections } = useSession('nodes', 'connections');
  const editor = useRef<HTMLDivElement>(null);
  const [empty, setEmpty] = useState(true);
  const [menu, setMenu] = useState<{ items: MentionCandidate[]; index: number } | null>(null);
  const [busy, setBusy] = useState(false);

  // Rascunho deste terminal volta ao abrir; o que ficou escrito é guardado ao fechar.
  useLayoutEffect(() => {
    const el = editor.current;
    if (!el) return;
    const saved = drafts.get(node);
    if (saved) el.replaceChildren(saved.cloneNode(true));
    setEmpty(serialize(el).trim() === '');
    el.focus();
    placeCaretAtEnd(el);
    return () => {
      const frag = document.createDocumentFragment();
      for (const c of el.childNodes) frag.append(c.cloneNode(true));
      if (serialize(el).trim()) drafts.set(node, frag);
      else drafts.delete(node);
    };
  }, [node]);

  const refreshMenu = () => {
    const el = editor.current;
    const q = el && queryAtCaret(el);
    if (!q) return setMenu(null);
    // Só agentes do mesmo workspace: ligações entre workspaces não existem.
    const ws = nodes.find((n) => n.id === node)?.ws;
    const items = mentionCandidates(node, q.query, nodes.filter((n) => n.ws === ws), connections);
    setMenu(items.length ? { items, index: 0 } : null);
  };

  const pick = (c: MentionCandidate) => {
    const el = editor.current;
    const q = el && queryAtCaret(el);
    if (!el || !q) return;
    const range = document.createRange();
    range.setStart(q.textNode, q.start);
    range.setEnd(q.textNode, q.end);
    range.deleteContents();
    const chip = document.createElement('span');
    chip.className = c.connected ? 'chip' : 'chip to-link';
    chip.contentEditable = 'false';
    chip.dataset['node'] = c.id;
    chip.dataset['name'] = c.name;
    chip.title = c.connected ? `${c.name} (ligado)` : `${c.name}: será ligado a ${name} ao enviar`;
    chip.textContent = `@${c.name}`;
    const space = document.createTextNode(NBSP);
    range.insertNode(space);
    range.insertNode(chip);
    const sel = getSelection();
    sel?.removeAllRanges();
    const after = document.createRange();
    after.setStartAfter(space);
    sel?.addRange(after);
    setMenu(null);
    setEmpty(false);
  };

  const send = async () => {
    const el = editor.current;
    if (!el || busy) return;
    const text = serialize(el).trim();
    if (!text) return;
    setBusy(true);
    try {
      const linked = new Set(connections.flatMap((c) => (c.a === node ? [c.b] : c.b === node ? [c.a] : [])));
      for (const chip of el.querySelectorAll<HTMLElement>('.chip')) {
        const other = chip.dataset['node'];
        if (other && !linked.has(other)) {
          await session.request('connection.add', { a: node, b: other });
          linked.add(other);
        }
      }
      if (!typeInto(node, text)) throw new Error('terminal indisponível');
      el.replaceChildren();
      drafts.delete(node);
      closeComposer();
    } catch (e) {
      session.say(`não consegui enviar a ${name}: ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (menu) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const d = e.key === 'ArrowDown' ? 1 : -1;
        setMenu({ ...menu, index: (menu.index + d + menu.items.length) % menu.items.length });
        return;
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        const c = menu.items[menu.index];
        if (c) pick(c);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setMenu(null);
        return;
      }
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      closeComposer();
    } else if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void send();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      document.execCommand('insertLineBreak');
    }
  };

  useEffect(() => {
    // Clicar fora do compositor (no canvas, em outro lugar) fecha; o rascunho fica.
    const onDown = (e: PointerEvent) => {
      if (!(e.target as Element).closest?.('.composer-anchor, .panel-compose')) closeComposer();
    };
    window.addEventListener('pointerdown', onDown, true);
    return () => window.removeEventListener('pointerdown', onDown, true);
  }, []);

  return (
    <div className="composer" role="dialog" aria-label={`Prompt para ${name}`}>
      {menu && (
        <ul className="mention-menu" role="listbox">
          {menu.items.map((c, i) => (
            <li
              key={c.id}
              role="option"
              aria-selected={i === menu.index}
              className={i === menu.index ? 'on' : ''}
              onPointerDown={(e) => {
                e.preventDefault();
                pick(c);
              }}
            >
              <span className="mention-name">@{c.name}</span>
              <span className="mention-note">{c.connected ? 'ligado' : 'liga ao enviar'}</span>
            </li>
          ))}
        </ul>
      )}
      <div className="composer-row">
        <div
          ref={editor}
          id="composer-input"
          className="composer-input"
          contentEditable
          role="textbox"
          aria-multiline="true"
          data-empty={empty}
          data-placeholder={`Prompt para ${name} — @ menciona outro agente`}
          onInput={() => {
            setEmpty(serialize(editor.current!).trim() === '');
            refreshMenu();
          }}
          onKeyUp={(e) => {
            if (e.key.startsWith('Arrow') && !menu) refreshMenu();
          }}
          onKeyDown={onKeyDown}
          onPaste={(e) => {
            // Só texto: nada de HTML colado dentro do prompt.
            e.preventDefault();
            document.execCommand('insertText', false, e.clipboardData.getData('text/plain'));
          }}
        />
        <button id="composer-send" className="send" title="Enviar (Enter)" aria-label="Enviar" disabled={empty || busy} onClick={() => void send()}>
          <Icon name="send" size={16} />
        </button>
      </div>
      <div className="composer-hint">Enter envia · Shift+Enter quebra a linha · Esc fecha</div>
    </div>
  );
}

/** Texto do prompt: chips viram `@Nome`, quebras viram `\n`. */
export function serialize(root: Node): string {
  let out = '';
  for (const n of root.childNodes) {
    if (n.nodeType === Node.TEXT_NODE) out += (n.textContent ?? '').replaceAll(NBSP, ' ');
    else if (n instanceof HTMLElement && n.classList.contains('chip')) out += `@${n.dataset['name'] ?? ''}`;
    else if (n.nodeName === 'BR') out += '\n';
    else if (n.nodeName === 'DIV' || n.nodeName === 'P') out += `\n${serialize(n)}`;
    else out += serialize(n);
  }
  return out;
}

function queryAtCaret(root: HTMLElement): { textNode: Text; start: number; end: number; query: string } | null {
  const sel = getSelection();
  if (!sel?.rangeCount || !sel.isCollapsed) return null;
  const { startContainer, startOffset } = sel.getRangeAt(0);
  if (startContainer.nodeType !== Node.TEXT_NODE || !root.contains(startContainer)) return null;
  const text = startContainer.textContent ?? '';
  const q = mentionQuery(text.slice(0, startOffset).replaceAll(NBSP, ' '));
  return q ? { textNode: startContainer as Text, start: q.start, end: startOffset, query: q.query } : null;
}

function placeCaretAtEnd(el: HTMLElement): void {
  const r = document.createRange();
  r.selectNodeContents(el);
  r.collapse(false);
  const sel = getSelection();
  sel?.removeAllRanges();
  sel?.addRange(r);
}
