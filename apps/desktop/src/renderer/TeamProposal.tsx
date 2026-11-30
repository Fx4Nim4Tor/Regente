/**
 * Proposta de equipe do Mestre (H32; H39: prévia no padrão do canvas). À esquerda, um canvas em
 * miniatura com os blocos como vão nascer: o Mestre, os agentes à direita dele, as notas e os apps
 * de criação embaixo, com as ligações e as setas de quem manda. À direita, o que dá para ajustar:
 * tirar itens, renomear agentes e ver as instruções. Nada é criado sem "Criar equipe".
 */
import { useEffect, useMemo, useState } from 'react';
import { Background, BackgroundVariant, ConnectionMode, MarkerType, ReactFlow, ReactFlowProvider, type Edge, type Node, type NodeProps } from '@xyflow/react';
import { pruneTeamSpec, type TeamProposal as Proposal, type TeamSpec } from '@regente/protocol';
import { craftIcon } from './CraftNode.tsx';
import { ConnHandles, FloatingEdge } from './Links.tsx';
import { session, useSession } from './session.ts';

const PRESET_LABEL: Record<string, string> = { 'claude-code': 'Claude Code', codex: 'Codex', shell: 'Terminal' };
const CRAFT_TITLE: Record<string, string> = { filmcraft: 'FilmCraft', photocraft: 'PhotoCraft' };

// As mesmas medidas que o daemon usa para pôr a equipe no canvas (daemon.ts, applyTeam).
const AGENT_W = 560;
const AGENT_H = 360;
const GAP = 40;
const NOTE_W = 280;
const NOTE_H = 240;
const CRAFT_W = 1282;
const CRAFT_H = 756;

type PreviewData =
  | { kind: 'agent'; name: string; preset: string; model?: string | undefined; role: string; text: string; master?: boolean }
  | { kind: 'note'; title: string; text: string }
  | { kind: 'craft'; app: string; installed: boolean };

function PreviewNode({ data }: NodeProps<Node<PreviewData>>) {
  if (data.kind === 'note') {
    return (
      <div className="note team-pv-note">
        <ConnHandles hint="" />
        <div className="note-head">
          <span className="note-title">{data.title}</span>
        </div>
        <div className="note-text team-pv-note-text">{data.text}</div>
      </div>
    );
  }
  if (data.kind === 'craft') {
    return (
      <div className="craft team-pv-craft">
        <ConnHandles hint="" />
        <div className="craft-head">
          <img className="craft-head-icon" src={craftIcon(data.app as 'filmcraft')} alt="" draggable={false} />
          <span className="craft-name">{CRAFT_TITLE[data.app] ?? data.app}</span>
        </div>
        <div className="team-pv-craft-body">
          <img src={craftIcon(data.app as 'filmcraft')} alt="" draggable={false} />
          <span>{data.installed ? 'abre aqui dentro do canvas' : 'será instalado ao aprovar'}</span>
        </div>
      </div>
    );
  }
  return (
    <div className={`panel team-pv-agent${data.master ? ' master' : ''}`} data-state={data.master ? 'idle' : 'starting'}>
      <ConnHandles hint="" sideY={17} />
      <div className="panel-head">
        <span className="dot" />
        <span className="panel-name">{data.name}</span>
        <span className="panel-preset">{data.master ? 'Mestre (já no canvas)' : `${PRESET_LABEL[data.preset] ?? data.preset}${data.model ? ` · ${data.model}` : ''}`}</span>
      </div>
      <div className="panel-body team-pv-body">
        <div className="team-pv-role">{data.role}</div>
        {data.text && <div className="team-pv-text">{data.text}</div>}
      </div>
      <div className="panel-foot">
        <span className="panel-cwd">{data.master ? 'coordena a equipe' : 'novo'}</span>
      </div>
    </div>
  );
}

const nodeTypes = { preview: PreviewNode };
const edgeTypes = { floating: FloatingEdge };

/** Os blocos e as ligações da proposta, nas posições em que o daemon vai criá-los. */
export function previewGraph(p: Proposal, spec: TeamSpec, installed: ReadonlySet<string>): { nodes: Node<PreviewData>[]; edges: Edge[] } {
  const nodes: Node<PreviewData>[] = [];
  const at = (id: string, x: number, y: number, w: number, h: number, data: PreviewData) =>
    nodes.push({ id, type: 'preview', position: { x, y }, width: w, height: h, style: { width: w, height: h }, data, draggable: false, selectable: false });
  at('self', 0, 0, AGENT_W, AGENT_H, { kind: 'agent', name: p.masterName, preset: 'claude-code', role: 'Mestre', text: '', master: true });
  const x0 = AGENT_W + GAP;
  const cols = Math.min(3, Math.max(1, spec.agents.length));
  spec.agents.forEach((a, i) =>
    at(a.ref, x0 + (i % cols) * (AGENT_W + GAP), Math.floor(i / cols) * (AGENT_H + GAP), AGENT_W, AGENT_H, {
      kind: 'agent',
      name: a.name,
      preset: a.preset,
      model: a.model,
      role: a.role,
      text: a.instructions,
    }),
  );
  const rows = Math.ceil(spec.agents.length / cols);
  const noteY = rows * (AGENT_H + GAP);
  spec.notes.forEach((n, i) => at(n.ref, x0 + i * (NOTE_W + GAP), noteY, NOTE_W, NOTE_H, { kind: 'note', title: n.title, text: n.text }));
  const craftY = noteY + (spec.notes.length ? NOTE_H + GAP : 0);
  spec.crafts.forEach((c, i) => at(c.ref, x0 + i * (CRAFT_W + GAP), craftY, CRAFT_W, CRAFT_H, { kind: 'craft', app: c.app, installed: installed.has(c.app) }));

  const edges: Edge[] = [];
  const link = (a: string, b: string, lead: string | null) => {
    const [source, target] = lead === b ? [b, a] : [a, b];
    edges.push({
      id: `${a}|${b}`,
      source,
      target,
      type: 'floating',
      sourceHandle: 'right',
      targetHandle: 'left',
      className: `link${lead ? ' lead' : ''}`,
      ...(lead && { markerEnd: { type: MarkerType.ArrowClosed, width: 18, height: 18, color: 'var(--link-lead)' } }),
    });
  };
  for (const l of spec.connections) link(l.a, l.b, l.lead);
  // Quem ninguém lidera e não está ligado ao Mestre fica sob o Mestre (como o daemon faz).
  for (const a of spec.agents) {
    const follows = spec.connections.some((l) => (l.a === a.ref || l.b === a.ref) && l.lead !== null && l.lead !== a.ref);
    const withMaster = spec.connections.some((l) => (l.a === 'self' && l.b === a.ref) || (l.b === 'self' && l.a === a.ref));
    if (!follows && !withMaster) link('self', a.ref, 'self');
  }
  for (const n of spec.notes) for (const c of n.connect) link(n.ref, c, null);
  for (const c of spec.crafts) for (const u of c.connect.length ? c.connect : ['self']) link(c.ref, u, null);
  return { nodes, edges };
}

export function TeamProposalDialog() {
  const { proposals } = useSession('proposals');
  const p = proposals[0];
  if (!p) return null;
  return <ProposalCard key={p.req} p={p} />;
}

function ProposalCard({ p }: { p: Proposal }) {
  const { craftCatalog } = useSession('craftCatalog');
  const [drop, setDrop] = useState<Set<string>>(new Set());
  const [names, setNames] = useState<Record<string, string>>({});
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const spec = p.spec;
  const toggle = (ref: string) =>
    setDrop((d) => {
      const next = new Set(d);
      if (!next.delete(ref)) next.add(ref);
      return next;
    });
  // O que vai ser criado de fato (sem o que você tirou, com os nomes novos).
  const shown = useMemo(() => {
    const out = pruneTeamSpec(spec, drop);
    out.agents = out.agents.map((a) => ({ ...a, name: names[a.ref]?.trim() || a.name }));
    return out;
  }, [spec, drop, names]);
  const installed = useMemo(() => new Set(craftCatalog.filter((c) => c.installed).map((c) => c.app as string)), [craftCatalog]);
  const graph = useMemo(() => previewGraph(p, shown, installed), [p, shown, installed]);
  const kept = shown.agents.length + shown.notes.length + shown.crafts.length;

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
      await session.request('team.decide', edited ? { req: p.req, decision: 'edited', spec: shown } : { req: p.req, decision: 'approved' });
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
        <div className="team-canvas" aria-label="Prévia da equipe no canvas">
          {/* Um canvas só desta prévia (o provedor próprio não mexe no canvas de verdade). */}
          <ReactFlowProvider>
            <ReactFlow
              nodes={graph.nodes}
              edges={graph.edges}
              nodeTypes={nodeTypes}
              edgeTypes={edgeTypes}
              fitView
              fitViewOptions={{ padding: 0.12 }}
              minZoom={0.05}
              maxZoom={1.5}
              nodesDraggable={false}
              nodesConnectable={false}
              elementsSelectable={false}
              connectionMode={ConnectionMode.Loose}
              zoomOnDoubleClick={false}
              proOptions={{ hideAttribution: true }}
            >
              <Background variant={BackgroundVariant.Dots} gap={22} size={1.6} color="var(--dot)" />
            </ReactFlow>
          </ReactFlowProvider>
          <span className="team-canvas-hint">Prévia: é assim que fica no canvas</span>
        </div>

        <aside className="team-side">
          <div className="team-head">
            <span className="team-kicker">Equipe proposta por {p.masterName}</span>
            <p className="confirm-text">{spec.summary}</p>
          </div>

          <div className="team-side-scroll">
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

            {(spec.notes.length > 0 || spec.crafts.length > 0) && (
              <section className="team-section">
                <h4>Notas e apps</h4>
                {spec.notes.map((n) => (
                  <label key={n.ref} className={`team-note${drop.has(n.ref) ? ' off' : ''}`} data-ref={n.ref}>
                    <input type="checkbox" checked={!drop.has(n.ref)} onChange={() => toggle(n.ref)} />
                    <span>Nota: {n.title}</span>
                  </label>
                ))}
                {spec.crafts.map((c) => (
                  <label key={c.ref} className={`team-note${drop.has(c.ref) ? ' off' : ''}`} data-ref={c.ref}>
                    <input type="checkbox" checked={!drop.has(c.ref)} onChange={() => toggle(c.ref)} />
                    <span>
                      {CRAFT_TITLE[c.app] ?? c.app}
                      {!installed.has(c.app) && <span className="team-hint"> (instala ao aprovar)</span>}
                    </span>
                  </label>
                ))}
              </section>
            )}

            <p className="team-hint">A seta sai de quem manda. Quem ninguém lidera fica sob {p.masterName}.</p>
            {spec.remove.length > 0 && <p className="team-hint">Sai da equipe: {spec.remove.length} agente(s) que o Mestre criou antes.</p>}
          </div>

          <div className="row end">
            <button type="button" id="team-cancel" disabled={busy} onClick={() => void decide('rejected')}>
              Cancelar
            </button>
            <button type="button" id="team-create" className="primary" disabled={busy || (kept === 0 && spec.remove.length === 0)} onClick={() => void decide('approved')}>
              {busy ? 'Criando…' : 'Criar equipe'}
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
