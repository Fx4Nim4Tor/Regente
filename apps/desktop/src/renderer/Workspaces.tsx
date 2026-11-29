/**
 * Workspaces e andares (L7): o trilho de ícones à esquerda, o seletor do canto superior
 * esquerdo (com nome, cor, pasta do projeto, andares e remover) e o formulário de criar.
 */
import { useEffect, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from 'react';
import { WORKSPACE_COLORS, type UiNode, type UiWorkspace } from '@regente/protocol';
import { Icon } from './Icon.tsx';
import { session, useSession } from './session.ts';
import { JoinForm, RemotePanel, SharePanel } from './Share.tsx';
import { ask } from './Confirm.tsx';

const wsColor = (w: Pick<UiWorkspace, 'color'>) => ({ '--ws': `var(--ws-${w.color})` }) as CSSProperties;

/** Iniciais para o ícone: "Backend API" → "BA", "regente" → "Re". */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) return (words[0]![0]! + words[1]![0]!).toUpperCase();
  const w = words[0] ?? '?';
  return w.slice(0, 1).toUpperCase() + w.slice(1, 2).toLowerCase();
}

/** Workspaces principais, cada um seguido dos seus andares. */
export function ordered(list: readonly UiWorkspace[]): UiWorkspace[] {
  const out: UiWorkspace[] = [];
  for (const w of list) if (!w.parent || !list.some((p) => p.id === w.parent)) out.push(w, ...list.filter((f) => f.parent === w.id));
  return out;
}

/** O que o pontinho do ícone mostra: alguém trabalhando ou alguém esperando você. */
function activity(nodes: readonly UiNode[], ws: string): 'busy' | 'waiting' | null {
  const mine = nodes.filter((n) => n.ws === ws);
  if (mine.some((n) => n.state === 'waiting_input' || n.state === 'blocked')) return 'waiting';
  if (mine.some((n) => n.state === 'busy' || n.state === 'starting')) return 'busy';
  return null;
}

export function WorkspaceRail({ onNew }: { onNew: () => void }) {
  const { workspaces, active, nodes } = useSession('workspaces', 'active', 'nodes');
  return (
    <nav id="rail" className="rail no-drag" aria-label="Workspaces">
      {ordered(workspaces).map((w) => {
        const act = activity(nodes, w.id);
        const count = nodes.filter((n) => n.ws === w.id && n.state !== 'exited').length;
        return (
          <button
            key={w.id}
            className={`rail-item${w.parent ? ' floor' : ''}${w.remote ? ' remote' : ''}${w.id === active ? ' active' : ''}`}
            style={wsColor(w)}
            data-ws={w.id}
            title={`${w.parent ? 'Andar ' : ''}${w.name}${w.branch ? ` (${w.branch})` : ''}${w.remote ? ` · de ${w.remote.host} (${w.remote.role === 'edit' ? 'editar' : 'ver'})` : ''} · ${count} ${count === 1 ? 'agente' : 'agentes'}`}
            aria-label={w.name}
            aria-current={w.id === active}
            onClick={() => session.open(w.id)}
          >
            {w.parent ? <Icon name="branch" size={13} /> : initials(w.name)}
            {act && <span className={`rail-dot ${act}`} />}
          </button>
        );
      })}
      <button id="rail-new" className="rail-item add" title="Novo workspace" aria-label="Novo workspace" onClick={onNew}>
        <Icon name="plus" size={16} />
      </button>
    </nav>
  );
}

/** Fecha com Esc e com clique fora. */
function usePopover(onClose: () => void) {
  const ref = useRef<HTMLDivElement & HTMLFormElement>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    const onDown = (e: PointerEvent) => {
      const t = e.target as Element;
      if (!ref.current?.contains(t) && !t.closest?.('.ws-switch, #rail-new')) onClose();
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onDown, true);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onDown, true);
    };
  }, [onClose]);
  return ref;
}

/** Pasta digitada ou escolhida; `onCommit` ao sair do campo ou ao escolher no diálogo. */
function FolderField({ id, value, onChange, onCommit }: { id: string; value: string; onChange: (v: string) => void; onCommit?: (v: string) => void }) {
  return (
    <span className="row">
      <input id={id} value={value} placeholder="nenhuma" onChange={(e) => onChange(e.target.value)} onBlur={(e) => onCommit?.(e.target.value)} />
      <button
        type="button"
        title="Escolher pasta"
        onClick={() =>
          void window.regente.pickFolder().then((d) => {
            if (!d) return;
            onChange(d);
            onCommit?.(d);
          })
        }
      >
        …
      </button>
    </span>
  );
}

/** Modelo lido de um arquivo (C3), com um resumo para mostrar antes de importar. */
interface PickedTemplate {
  file: string;
  template: unknown;
  agents: number;
  notes: number;
}

export function NewWorkspace({ onClose }: { onClose: () => void }) {
  const ref = usePopover(onClose);
  const [name, setName] = useState('');
  const [folder, setFolder] = useState('');
  const [busy, setBusy] = useState(false);
  const [picked, setPicked] = useState<PickedTemplate | null>(null);
  const [joining, setJoining] = useState(false);

  const pick = () =>
    void window.regente
      .openTemplate()
      .then((f) => {
        if (!f) return;
        const t = JSON.parse(f.text) as { name?: unknown; agents?: unknown; notes?: unknown };
        setPicked({ file: f.name, template: t, agents: Array.isArray(t.agents) ? t.agents.length : 0, notes: Array.isArray(t.notes) ? t.notes.length : 0 });
        if (typeof t.name === 'string') setName(t.name);
      })
      .catch((err: Error) => session.say(`não consegui ler o arquivo: ${err.message}`));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const base = { name: name.trim(), ...(folder.trim() && { folder: folder.trim() }) };
    const req = picked ? session.request('workspace.import', { ...base, template: picked.template }) : session.request('workspace.add', base);
    req
      .then((r) => {
        const warnings = (r as { warnings?: string[] }).warnings ?? [];
        session.say(warnings.length ? `importado, com avisos: ${warnings.join('; ')}` : '');
        onClose();
      })
      .catch((err: Error) => session.say(`não consegui ${picked ? 'importar' : 'criar'} o workspace: ${err.message}`))
      .finally(() => setBusy(false));
  };
  if (joining) {
    return (
      <div id="ws-new" ref={ref} className="popover ws-pop">
        <JoinForm onClose={onClose} onCancel={() => setJoining(false)} />
      </div>
    );
  }
  return (
    <form id="ws-new" ref={ref} className="popover ws-pop" autoComplete="off" onSubmit={submit}>
      {!picked && (
        <button type="button" id="ws-join" onClick={() => setJoining(true)} title="Entrar no workspace que outra pessoa compartilhou com você">
          <Icon name="share" size={14} /> Entrar com convite…
        </button>
      )}
      {picked ? (
        <div id="ws-import-summary" className="ws-import">
          <span>
            Importar <b>{picked.file}</b>: {picked.agents} {picked.agents === 1 ? 'agente' : 'agentes'}, {picked.notes} {picked.notes === 1 ? 'nota' : 'notas'}.
          </span>
          <span className="ws-label">Os agentes nascem novos, com o seu Claude Code, na pasta abaixo.</span>
        </div>
      ) : (
        <button type="button" id="ws-import" onClick={pick}>
          Importar de um arquivo…
        </button>
      )}
      <label>
        Nome do workspace
        <input id="ws-new-name" autoFocus required maxLength={60} placeholder="ex.: Backend" value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <label>
        Pasta do projeto {picked ? '(onde os agentes vão trabalhar)' : '(opcional)'}
        <FolderField id="ws-new-folder" value={folder} onChange={setFolder} />
      </label>
      <div className="row end">
        <button type="button" onClick={onClose}>
          Cancelar
        </button>
        <button type="submit" id="ws-new-submit" className="primary" disabled={busy || !name.trim()}>
          {picked ? 'Importar' : 'Criar'}
        </button>
      </div>
    </form>
  );
}

/** O seletor do canto superior esquerdo: nome do aberto e, ao clicar, as opções dele. */
export function WorkspaceSwitch({ open, onToggle }: { open: boolean; onToggle: () => void }) {
  const { workspaces, active } = useSession('workspaces', 'active');
  const w = workspaces.find((x) => x.id === active);
  const parent = w?.parent ? workspaces.find((x) => x.id === w.parent) : undefined;
  return (
    <button id="ws-switch" className={`workspace ws-switch${open ? ' open' : ''}`} title="Opções do workspace" aria-expanded={open} onClick={onToggle} disabled={!w}>
      {w && <span className="ws-chip" style={wsColor(w)} />}
      {parent && <span className="ws-parent">{parent.name} /</span>}
      <span className="ws-name">{w?.name ?? 'Regente'}</span>
      {w?.branch && (
        <span className="ws-branch" title="Branch do andar">
          <Icon name="branch" size={12} />
          {w.branch}
        </span>
      )}
      <Icon name="chevron" size={14} />
    </button>
  );
}

export function WorkspaceMenu({ onClose }: { onClose: () => void }) {
  const ref = usePopover(onClose);
  const { workspaces, active } = useSession('workspaces', 'active');
  const w = workspaces.find((x) => x.id === active);
  const [name, setName] = useState(w?.name ?? '');
  const [folder, setFolder] = useState(w?.folder ?? '');
  const [floor, setFloor] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    setName(w?.name ?? '');
    setFolder(w?.folder ?? '');
  }, [w?.id, w?.name, w?.folder]);
  if (!w) return null;
  if (w.remote) {
    return (
      <div id="ws-menu" ref={ref} className="popover ws-pop" role="dialog" aria-label="Workspace">
        <span className="ws-name-static">{w.name}</span>
        <RemotePanel ws={w} onClose={onClose} />
      </div>
    );
  }

  const update = (patch: Record<string, unknown>) =>
    session.request('workspace.update', { ws: w.id, ...patch }).catch((e: Error) => session.say(`não consegui mudar o workspace: ${e.message}`));
  const saveName = () => name.trim() && name.trim() !== w.name && void update({ name: name.trim() });
  const saveFolder = (v: string) => {
    if ((v.trim() || null) !== w.folder) void update({ folder: v.trim() || null });
  };
  const addFloor = (e: FormEvent) => {
    e.preventDefault();
    if (!floor?.trim()) return;
    setBusy(true);
    session
      .request('workspace.add', { name: floor.trim(), parent: w.id })
      .then(onClose)
      .catch((err: Error) => session.say(`não consegui criar o andar: ${err.message}`))
      .finally(() => setBusy(false));
  };
  const remove = async () => {
    const what = w.parent
      ? `Remover o andar ${w.name}? Os agentes dele serão encerrados e o worktree apagado. O branch ${w.branch} fica no repositório.`
      : `Remover o workspace ${w.name}? Os agentes dele serão encerrados. As conversas e notas ficam no disco.`;
    if (!(await ask(what))) return;
    setBusy(true);
    session
      .request('workspace.remove', { ws: w.id })
      .then((r) => {
        const warning = (r as { warning?: string }).warning;
        session.say(warning ?? '');
        onClose();
      })
      .catch((err: Error) => session.say(`não consegui remover: ${err.message}`))
      .finally(() => setBusy(false));
  };

  const section = (title: string, body: ReactNode) => (
    <div className="ws-section">
      <span className="ws-label">{title}</span>
      {body}
    </div>
  );
  return (
    <div id="ws-menu" ref={ref} className="popover ws-pop" role="dialog" aria-label="Workspace">
      <label>
        {w.parent ? 'Nome do andar' : 'Nome do workspace'}
        <input
          id="ws-name"
          maxLength={60}
          value={name}
          onChange={(e) => setName(e.target.value)}
          onBlur={saveName}
          onKeyDown={(e) => e.key === 'Enter' && (e.currentTarget as HTMLInputElement).blur()}
        />
      </label>
      {section(
        'Cor',
        <span className="ws-colors">
          {Array.from({ length: WORKSPACE_COLORS }, (_, c) => (
            <button key={c} type="button" className={`ws-color${c === w.color ? ' active' : ''}`} style={wsColor({ color: c })} aria-label={`Cor ${c + 1}`} onClick={() => void update({ color: c })} />
          ))}
        </span>,
      )}
      {w.parent ? (
        section(
          'Andar',
          <span className="ws-floor-info">
            <span>
              <Icon name="branch" size={12} /> {w.branch}
            </span>
            <span title={w.folder ?? ''}>{w.folder}</span>
          </span>,
        )
      ) : (
        <label>
          Pasta do projeto
          <FolderField id="ws-folder" value={folder} onChange={setFolder} onCommit={saveFolder} />
        </label>
      )}
      {!w.parent &&
        (floor === null ? (
          <button
            type="button"
            id="ws-floor-new"
            disabled={!w.folder}
            title={w.folder ? 'Uma cópia isolada do projeto (git worktree) num branch novo' : 'Defina a pasta do projeto (um repositório git) primeiro'}
            onClick={() => setFloor('')}
          >
            <Icon name="layers" size={14} /> Novo andar
          </button>
        ) : (
          <form className="row" onSubmit={addFloor}>
            <input id="ws-floor-name" autoFocus maxLength={60} placeholder="nome do andar" value={floor} onChange={(e) => setFloor(e.target.value)} />
            <button type="submit" id="ws-floor-submit" className="primary" disabled={busy || !floor.trim()}>
              Criar
            </button>
          </form>
        ))}
      <SharePanel ws={w} />
      <div className="row end">
        <button
          type="button"
          id="ws-export"
          title="Gera um arquivo com agentes, notas, ligações e desenhos (sem pastas, conversas nem contas) para outra pessoa importar"
          onClick={() =>
            void session
              .request('workspace.export', { ws: w.id })
              .then((t) => window.regente.saveTemplate(w.name, JSON.stringify(t, null, 2)))
              .then((file) => file && session.say(`exportado em ${file}`))
              .catch((err: Error) => session.say(`não consegui exportar: ${err.message}`))
          }
        >
          Exportar…
        </button>
        <button type="button" id="ws-remove" className="danger" disabled={busy || workspaces.filter((x) => !x.remote).length === 1} onClick={remove}>
          {w.parent ? 'Remover andar' : 'Remover workspace'}
        </button>
      </div>
    </div>
  );
}
