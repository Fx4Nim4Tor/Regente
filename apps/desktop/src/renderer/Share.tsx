/**
 * Compartilhar ao vivo (C6, docs/ADR-002-compartilhar.md), na janela:
 *
 * - `SharePanel` (no menu do workspace): gerar convite (ver ou editar), copiar, ver quem está,
 *   tirar alguém, parar de compartilhar.
 * - `JoinForm` (no "+" do trilho): colar o convite de outra pessoa e entrar.
 * - `ShareBanner`: faixa enquanto você compartilha, ou enquanto está no workspace de outra pessoa.
 * - `Cursors` e `usePresenceSender`: os cursores de quem está no mesmo canvas.
 */
import { useCallback, useEffect, useRef, useState, type CSSProperties, type FormEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { useReactFlow, useViewport } from '@xyflow/react';
import type { PresenceView, ShareRole, UiWorkspace } from '@regente/protocol';
import { Icon } from './Icon.tsx';
import { session, useSession } from './session.ts';
import { ask } from './Confirm.tsx';

const ROLE = { view: 'ver', edit: 'editar' } as const;

export function SharePanel({ ws }: { ws: UiWorkspace }) {
  const { shares } = useSession('shares');
  const status = shares[ws.id];
  const [role, setRole] = useState<ShareRole>('view');
  const [invite, setInvite] = useState<{ text: string; role: ShareRole } | null>(null);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);

  const create = () => {
    setBusy(true);
    session
      .request('share.invite', { ws: ws.id, role })
      .then((r) => {
        setInvite({ text: (r as { text: string }).text, role });
        setCopied(false);
      })
      .catch((e: Error) => session.say(`não consegui compartilhar: ${e.message}`))
      .finally(() => setBusy(false));
  };
  const copy = () => {
    if (!invite) return;
    void window.regente
      .copyText(invite.text)
      .then((ok) => (ok ? setCopied(true) : session.say('não consegui copiar o convite')))
      .catch((e: Error) => session.say(`não consegui copiar o convite: ${e.message}`));
  };
  const stop = async () => {
    if (!(await ask(`Parar de compartilhar ${ws.name}? Todos que estão nele saem, e os convites deixam de valer.`))) return;
    setInvite(null);
    session.request('share.stop', { ws: ws.id }).catch((e: Error) => session.say(`não consegui parar: ${e.message}`));
  };

  return (
    <div id="share-panel" className="ws-section share-panel">
      <span className="ws-label">Compartilhar ao vivo</span>
      <span className="row">
        <select id="share-role" value={role} onChange={(e) => setRole(e.target.value as ShareRole)} title="O que a pessoa pode fazer">
          <option value="view">Pode ver</option>
          <option value="edit">Pode editar</option>
        </select>
        <button type="button" id="share-invite" className="primary" disabled={busy} onClick={create}>
          <Icon name="share" size={14} /> Gerar convite
        </button>
      </span>
      {invite && (
        <>
          <textarea id="share-invite-text" className="share-invite" readOnly rows={3} value={invite.text} onFocus={(e) => e.currentTarget.select()} />
          <span className="row">
            <button type="button" id="share-copy" onClick={copy}>
              {copied ? 'Copiado' : 'Copiar convite'}
            </button>
            <span className="ws-label">Para {ROLE[invite.role]}; vale 8 horas. Mande só para quem você quer.</span>
          </span>
        </>
      )}
      {status && (
        <>
          <ul id="share-guests" className="share-guests">
            {status.guests.length === 0 && <li className="ws-label">Ninguém conectado ainda.</li>}
            {status.guests.map((g) => (
              <li key={g.id} data-guest={g.id}>
                <span>
                  {g.name} <span className="ws-label">({ROLE[g.role]})</span>
                </span>
                <button
                  type="button"
                  className="danger"
                  title={`Tirar ${g.name} deste workspace`}
                  onClick={() => session.request('share.kick', { ws: ws.id, guest: g.id }).catch((e: Error) => session.say(`não consegui tirar: ${e.message}`))}
                >
                  Tirar
                </button>
              </li>
            ))}
          </ul>
          <span className="ws-label">Digitar nos seus terminais: libere um por um pelo ícone de teclado no título deles.</span>
          <button type="button" id="share-stop" className="danger" onClick={stop}>
            Parar de compartilhar
          </button>
        </>
      )}
    </div>
  );
}

/** Workspace de outra pessoa: quem é, o que você pode e sair. */
export function RemotePanel({ ws, onClose }: { ws: UiWorkspace; onClose: () => void }) {
  const r = ws.remote!;
  return (
    <div id="remote-panel" className="ws-section">
      <span className="ws-label">Workspace de outra pessoa</span>
      <span>
        De <b>{r.host}</b>. Você pode {r.role === 'edit' ? 'ver e editar' : 'só ver'}.
        {r.role === 'edit' && ' Um terminal que você criar aqui roda no seu computador, com o seu Claude.'}
      </span>
      <button
        type="button"
        id="remote-leave"
        className="danger"
        onClick={() => {
          session.request('share.leave', { ws: ws.id }).catch((e: Error) => session.say(`não consegui sair: ${e.message}`));
          onClose();
        }}
      >
        <Icon name="exit" size={14} /> Sair
      </button>
    </div>
  );
}

/** Entrar no workspace de outra pessoa com o convite. */
export function JoinForm({ onClose, onCancel }: { onClose: () => void; onCancel: () => void }) {
  const { human } = useSession('human');
  const [invite, setInvite] = useState('');
  const [name, setName] = useState(human && human !== 'Você' ? human : '');
  const [busy, setBusy] = useState(false);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    session
      .request('share.join', { invite: invite.trim(), name: name.trim() })
      .then(() => {
        session.say('');
        onClose();
      })
      .catch((err: Error) => session.say(`não consegui entrar: ${err.message}`))
      .finally(() => setBusy(false));
  };
  return (
    <form id="share-join" className="share-join" autoComplete="off" onSubmit={submit}>
      <label>
        Convite (o texto que a pessoa mandou)
        <textarea id="share-join-invite" autoFocus required rows={3} placeholder="regente:…" value={invite} onChange={(e) => setInvite(e.target.value)} />
      </label>
      <label>
        Seu nome (aparece para quem compartilhou)
        <input id="share-join-name" required maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <div className="row end">
        <button type="button" onClick={onCancel}>
          Voltar
        </button>
        <button type="submit" id="share-join-submit" className="primary" disabled={busy || !invite.trim().startsWith('regente:') || !name.trim()}>
          {busy ? 'Conectando…' : 'Entrar'}
        </button>
      </div>
    </form>
  );
}

/** Faixa no topo: você compartilhando (quem está) ou você no workspace de outra pessoa. */
export function ShareBanner({ onManage }: { onManage: () => void }) {
  const { shares, workspaces, active } = useSession('shares', 'workspaces', 'active');
  const w = workspaces.find((x) => x.id === active);
  const mine = active ? shares[active] : undefined;
  if (w?.remote) {
    return (
      <div id="share-banner" className="share-banner remote no-drag" role="status">
        <Icon name="share" size={14} />
        <span>
          Workspace de <b>{w.remote.host}</b> · {w.remote.role === 'edit' ? 'você pode editar' : 'só ver'}
        </span>
        <button type="button" onClick={onManage}>
          Opções
        </button>
      </div>
    );
  }
  if (!mine) return null;
  const who = mine.guests.map((g) => `${g.name} (${ROLE[g.role]})`).join(', ');
  return (
    <div id="share-banner" className="share-banner no-drag" role="status">
      <span className="share-live" />
      <span>Compartilhando{who ? ` com ${who}` : ': esperando alguém entrar'}</span>
      <button type="button" onClick={onManage}>
        Gerenciar
      </button>
    </div>
  );
}

/** Manda o seu cursor (no máximo ~12 vezes por segundo) quando o workspace aberto é compartilhado. */
export function usePresenceSender(): (e: ReactPointerEvent) => void {
  const rf = useReactFlow();
  const { shares, workspaces, active } = useSession('shares', 'workspaces', 'active');
  const live = !!active && (!!shares[active] || !!workspaces.find((w) => w.id === active)?.remote);
  const last = useRef(0);
  return useCallback(
    (e: ReactPointerEvent) => {
      if (!live || !active) return;
      const now = performance.now();
      if (now - last.current < 80) return;
      last.current = now;
      const p = rf.screenToFlowPosition({ x: e.clientX, y: e.clientY });
      session.request('presence', { ws: active, x: Math.round(p.x), y: Math.round(p.y) }).catch(() => {});
    },
    [live, active, rf],
  );
}

/** Cursores de quem está no mesmo workspace, em coordenadas do canvas. */
export function Cursors() {
  const { presence, active } = useSession('presence', 'active');
  // H28: sem ninguém aqui, nada acompanha o canvas nem o relógio de 2 s.
  if (!Object.values(presence).some((p) => p.ws === active && p.x !== null)) return null;
  return <LiveCursors presence={presence} active={active} />;
}

function LiveCursors({ presence, active }: { presence: Record<string, PresenceView>; active: string | null }) {
  const { x, y, zoom } = useViewport();
  const [, tick] = useState(0);
  // Cursor parado some depois de um tempo (a pessoa foi para outra janela).
  const seen = useRef(new Map<string, { at: number; key: string }>());
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 2000);
    return () => clearInterval(t);
  }, []);
  const now = Date.now();
  return (
    <div className="cursors" aria-hidden>
      {Object.values(presence)
        .filter((p) => p.ws === active && p.x !== null && p.y !== null)
        .filter((p) => {
          const key = `${p.x},${p.y}`;
          const s = seen.current.get(p.id);
          if (!s || s.key !== key) seen.current.set(p.id, { at: now, key });
          return now - (seen.current.get(p.id)?.at ?? now) < 15_000;
        })
        .map((p) => (
          <div key={p.id} className="cursor" data-who={p.name} style={{ left: x + p.x! * zoom, top: y + p.y! * zoom, '--ws': `var(--ws-${p.color % 8})` } as CSSProperties}>
            <svg width="16" height="16" viewBox="0 0 16 16">
              <path d="M1 1l5.5 13 2-5.5L14 6.5z" />
            </svg>
            <span>{p.name}</span>
          </div>
        ))}
    </div>
  );
}
