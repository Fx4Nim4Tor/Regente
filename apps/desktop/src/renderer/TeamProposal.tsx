/**
 * Proposta de equipe do Mestre (H32): o modal no visual do app que mostra os agentes (papel,
 * modelo, instruções), quem manda em quem e as notas. Você tira o que não quer, renomeia e cria;
 * ou cancela. Nada é criado sem "Criar equipe".
 */
import { useEffect, useMemo, useState } from 'react';
import { pruneTeamSpec, type TeamProposal as Proposal, type TeamSpec } from '@regente/protocol';
import { session, useSession } from './session.ts';

const PRESET_LABEL: Record<string, string> = { 'claude-code': 'Claude Code', codex: 'Codex', shell: 'Terminal' };

export function TeamProposalDialog() {
  const { proposals } = useSession('proposals');
  const p = proposals[0];
  if (!p) return null;
  return <ProposalCard key={p.req} p={p} />;
}

function ProposalCard({ p }: { p: Proposal }) {
  const [drop, setDrop] = useState<Set<string>>(new Set());
  const [names, setNames] = useState<Record<string, string>>({});
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const spec = p.spec;
  const nameOf = (ref: string) => (ref === 'self' ? p.masterName : (names[ref] ?? spec.agents.find((a) => a.ref === ref)?.name ?? spec.notes.find((n) => n.ref === ref)?.title ?? ref));
  const toggle = (ref: string) =>
    setDrop((d) => {
      const next = new Set(d);
      if (!next.delete(ref)) next.add(ref);
      return next;
    });
  const links = useMemo(() => spec.connections.filter((l) => !drop.has(l.a) && !drop.has(l.b)), [spec, drop]);
  const kept = spec.agents.filter((a) => !drop.has(a.ref)).length + spec.notes.filter((n) => !drop.has(n.ref)).length;

  const decide = async (decision: 'approved' | 'rejected') => {
    if (busy) return;
    setBusy(true);
    try {
      if (decision === 'rejected') {
        await session.request('team.decide', { req: p.req, decision });
        return;
      }
      const renamed = Object.entries(names).some(([ref, n]) => n.trim() && n.trim() !== spec.agents.find((a) => a.ref === ref)?.name);
      const edited = drop.size > 0 || renamed;
      const out: TeamSpec = pruneTeamSpec(spec, drop);
      out.agents = out.agents.map((a) => ({ ...a, name: names[a.ref]?.trim() || a.name }));
      await session.request('team.decide', edited ? { req: p.req, decision: 'edited', spec: out } : { req: p.req, decision: 'approved' });
    } catch (e) {
      session.say(`não consegui responder ao Mestre: ${(e as Error).message}`);
      setBusy(false);
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      void decide('rejected');
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  });

  return (
    <div className="confirm-backdrop no-drag">
      <div id="team-proposal" className="confirm team-proposal" role="dialog" aria-modal="true" aria-label={`Equipe proposta por ${p.masterName}`}>
        <div className="team-head">
          <span className="team-kicker">Equipe proposta por {p.masterName}</span>
          <p className="confirm-text">{spec.summary}</p>
        </div>

        {spec.agents.length > 0 && (
          <section className="team-section">
            <h4>Agentes</h4>
            {spec.agents.map((a) => {
              const off = drop.has(a.ref);
              return (
                <div key={a.ref} className={`team-agent${off ? ' off' : ''}`} data-ref={a.ref}>
                  <label className="team-check" title={off ? 'Incluir' : 'Tirar da equipe'}>
                    <input type="checkbox" checked={!off} onChange={() => toggle(a.ref)} />
                  </label>
                  <div className="team-agent-body">
                    <div className="team-agent-line">
                      <input className="team-name" value={names[a.ref] ?? a.name} disabled={off} aria-label={`Nome de ${a.name}`} onChange={(e) => setNames((n) => ({ ...n, [a.ref]: e.target.value }))} />
                      <span className="team-tag">{PRESET_LABEL[a.preset] ?? a.preset}</span>
                      {a.model && <span className="team-tag">{a.model}</span>}
                    </div>
                    <div className="team-role">{a.role}</div>
                    <button type="button" className="team-more" onClick={() => setOpen(open === a.ref ? null : a.ref)}>
                      {open === a.ref ? 'Esconder instruções' : 'Ver instruções'}
                    </button>
                    {open === a.ref && <pre className="team-instructions">{a.instructions}</pre>}
                  </div>
                </div>
              );
            })}
          </section>
        )}

        {links.length > 0 && (
          <section className="team-section">
            <h4>Quem conversa com quem</h4>
            <ul className="team-links">
              {links.map((l, i) => (
                <li key={i}>
                  {l.lead === null ? (
                    <>
                      {nameOf(l.a)} ↔ {nameOf(l.b)} <span className="team-hint">conversa livre</span>
                    </>
                  ) : (
                    <>
                      {nameOf(l.lead)} → {nameOf(l.lead === l.a ? l.b : l.a)} <span className="team-hint">manda</span>
                    </>
                  )}
                </li>
              ))}
            </ul>
            <p className="team-hint">Quem ninguém lidera fica sob {p.masterName}.</p>
          </section>
        )}

        {spec.notes.length > 0 && (
          <section className="team-section">
            <h4>Notas</h4>
            {spec.notes.map((n) => (
              <label key={n.ref} className={`team-note${drop.has(n.ref) ? ' off' : ''}`}>
                <input type="checkbox" checked={!drop.has(n.ref)} onChange={() => toggle(n.ref)} />
                <span>{n.title}</span>
              </label>
            ))}
          </section>
        )}

        {spec.remove.length > 0 && <p className="team-hint">Sai da equipe: {spec.remove.length} agente(s) que o Mestre criou antes.</p>}

        <div className="row end">
          <button type="button" id="team-cancel" disabled={busy} onClick={() => void decide('rejected')}>
            Cancelar
          </button>
          <button type="button" id="team-create" className="primary" disabled={busy || (kept === 0 && spec.remove.length === 0)} onClick={() => void decide('approved')}>
            {busy ? 'Criando…' : 'Criar equipe'}
          </button>
        </div>
      </div>
    </div>
  );
}
