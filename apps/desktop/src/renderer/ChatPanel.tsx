import { useEffect, useRef, useState, type FormEvent } from 'react';
import { between } from '../shared/model.ts';
import { Icon } from './Icon.tsx';
import { session, useSession } from './session.ts';

/** Par de nós (ids) cujas mensagens o painel mostra; vem do clique numa ligação do canvas. */
export interface PairFilter {
  a: string;
  b: string;
}

interface ChatPanelProps {
  open: boolean;
  filter: PairFilter | null;
  onFilter: (f: PairFilter | null) => void;
}

/** Conversas entre agentes e as suas. Painel que desliza sobre o canvas (a L5 troca o campo por um compositor com menções). */
export function ChatPanel({ open, filter, onFilter }: ChatPanelProps) {
  const { messages: all, nodes, notice, connections, notes, portals, attachments, automations, active } = useSession('messages', 'nodes', 'notice', 'connections', 'notes', 'portals', 'attachments', 'automations', 'active');
  // Ligação com nota: o nome é o título (não há mensagens entre agente e nota; o painel serve para desligar).
  const nameOf = (id: string) => nodes.find((n) => n.id === id)?.name ?? notes.find((n) => n.id === id)?.title ?? portals.find((p) => p.id === id)?.title ?? attachments.find((a) => a.id === id)?.name ?? automations.find((a) => a.id === id)?.name;
  const pair = filter && nameOf(filter.a) && nameOf(filter.b) ? ([nameOf(filter.a)!, nameOf(filter.b)!] as const) : null;
  const link = filter ? connections.find((c) => (c.a === filter.a && c.b === filter.b) || (c.a === filter.b && c.b === filter.a)) : undefined;
  const linked = !!link;
  // H20: o modo só existe entre dois agentes.
  const agents = !!filter && nodes.some((n) => n.id === filter.a) && nodes.some((n) => n.id === filter.b);
  const setMode = (lead: string | null) => {
    if (!filter) return;
    session.request('connection.mode', { a: filter.a, b: filter.b, lead }).catch((e: Error) => session.say(`não consegui mudar o modo: ${e.message}`));
  };
  const messages = pair ? between(all, pair[0], pair[1]) : all;

  const unlink = () => {
    if (!filter) return;
    session
      .request('connection.remove', { a: filter.a, b: filter.b })
      .catch((e: Error) => session.say(`não consegui desligar: ${e.message}`));
  };
  const [to, setTo] = useState('');
  const [text, setText] = useState('');
  const list = useRef<HTMLOListElement>(null);
  const stick = useRef(true);

  // Destinatários: os agentes do workspace aberto, pelo id (o mesmo nome pode existir em outro workspace).
  const targets = nodes.filter((n) => n.state !== 'exited' && n.ws === active);
  const target = targets.some((n) => n.id === to) ? to : (targets[0]?.id ?? '');

  useEffect(() => {
    const el = list.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [messages, open]);

  const send = (kind: 'ask' | 'say') => {
    const body = text.trim();
    if (!target || !body) return;
    session
      .request(kind, { to: target, text: body })
      .then(() => {
        setText('');
        session.say('');
      })
      .catch((err: Error) => session.say(`não consegui enviar: ${err.message}`));
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    send('ask');
  };

  return (
    <aside className={`chat no-drag${open ? ' open' : ''}`} aria-hidden={!open} inert={!open}>
      <h2>Conversas</h2>
      {pair && (
        <div id="pair-filter" className="pair">
          <span className="pair-names">
            {link?.lead ? (link.lead === filter!.a ? `${pair[0]} → ${pair[1]}` : `${pair[1]} → ${pair[0]}`) : `${pair[0]} ↔ ${pair[1]}`}
          </span>
          {linked ? (
            <button type="button" id="unlink" title="Desligar: eles deixam de poder conversar" onClick={unlink}>
              Desligar
            </button>
          ) : (
            <span className="pair-off">desligados</span>
          )}
          {linked && agents && filter && (
            <select
              id="link-mode"
              className="link-mode"
              aria-label="Modo da ligação"
              title="Conversa livre: os dois conversam. Um manda: o outro obedece, responde e só pergunta para tirar dúvida."
              value={link?.lead ?? ''}
              onChange={(e) => setMode(e.target.value || null)}
            >
              <option value="">Conversa livre</option>
              <option value={filter.a}>
                {nameOf(filter.a)} manda em {nameOf(filter.b)}
              </option>
              <option value={filter.b}>
                {nameOf(filter.b)} manda em {nameOf(filter.a)}
              </option>
            </select>
          )}
          <button type="button" className="icon-btn" title="Mostrar todas as conversas" aria-label="Mostrar todas" onClick={() => onFilter(null)}>
            <Icon name="close" size={14} />
          </button>
        </div>
      )}
      <ol
        id="messages"
        className="messages"
        ref={list}
        onScroll={(e) => {
          const el = e.currentTarget;
          stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
        }}
      >
        {messages.map((m) => (
          <li key={m.id} className="msg" data-kind={m.kind} data-failed={String(m.failed)} data-status={m.status}>
            <div className="msg-head">{m.header}</div>
            {m.answers !== null && <div className="msg-answers">responde a: {m.answers}</div>}
            <div className="msg-text">{m.text}</div>
          </li>
        ))}
      </ol>
      <form id="compose" className="compose" autoComplete="off" onSubmit={submit}>
        <select id="compose-to" aria-label="Destinatário" value={target} onChange={(e) => setTo(e.target.value)}>
          {targets.map((n) => (
            <option key={n.id} value={n.id}>
              {n.name}
            </option>
          ))}
        </select>
        <textarea
          id="compose-text"
          rows={3}
          placeholder="Mensagem (Ctrl+Enter pergunta)"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
              e.preventDefault();
              send('ask');
            }
          }}
        />
        <div className="compose-actions">
          <button type="submit" id="compose-ask" className="primary">
            Perguntar
          </button>
          <button type="button" id="compose-say" onClick={() => send('say')}>
            Avisar
          </button>
        </div>
      </form>
      <p id="notice" className="notice" role="status">
        {notice}
      </p>
    </aside>
  );
}
