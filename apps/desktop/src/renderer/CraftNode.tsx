/**
 * Apps de criação (H25): o bloco no canvas (FilmCraft ou PhotoCraft) e o catálogo "Criação".
 *
 * O app abre na janela dele, ao vivo; aqui fica o nome, o projeto, Abrir/Fechar, "Trazer para
 * frente" e uma miniatura da tela do app que se atualiza a cada poucos segundos enquanto ele está
 * aberto. Os agentes ligados ao bloco usam o app pelas ferramentas MCP do Regente.
 */
import { useEffect, useState } from 'react';
import { NodeResizer, type Node, type NodeProps } from '@xyflow/react';
import type { CraftApp, UiCraft, UiCraftCatalogEntry } from '@regente/protocol';
import { Icon } from './Icon.tsx';
import { ConnHandles } from './Links.tsx';
import { session, useSession } from './session.ts';
import { setCraftToPlace } from './placement-store.ts';
import { setTool } from './tool-store.ts';
import { ask } from './Confirm.tsx';

export type CraftData = { craft: UiCraft; agents: Array<{ id: string; name: string }>; version: string | null };
export type CraftFlowNode = Node<CraftData, 'craft'>;

export const CRAFT_W = 360;
export const CRAFT_H = 280;
export const CRAFT_TITLES: Record<CraftApp, string> = { filmcraft: 'FilmCraft', photocraft: 'PhotoCraft' };
const PROJECT_HINT: Record<CraftApp, string> = { filmcraft: 'Projeto .fcproj (opcional)', photocraft: 'Imagem ou .pcraft (opcional)' };
const SHOT_MS = 3000;

const fail = (what: string) => (e: Error) => session.say(`${what}: ${e.message}`);

export function CraftNode({ data, selected }: NodeProps<CraftFlowNode>) {
  const c = data.craft;
  const title = CRAFT_TITLES[c.app];
  const [project, setProject] = useState(c.project ?? '');
  const [shot, setShot] = useState<string | null>(null);
  useEffect(() => setProject(c.project ?? ''), [c.project]);

  // Miniatura ao vivo enquanto o app está aberto (e a janela do Regente visível).
  useEffect(() => {
    if (!c.running) {
      setShot(null);
      return;
    }
    let stop = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tick = async () => {
      if (stop) return;
      if (!document.hidden) {
        try {
          const r = (await session.request('craft.shot', { craft: c.id })) as { png: string | null };
          if (!stop && r.png) setShot(`data:image/png;base64,${r.png}`);
        } catch {
          // sem miniatura agora
        }
      }
      if (!stop) timer = setTimeout(() => void tick(), SHOT_MS);
    };
    void tick();
    return () => {
      stop = true;
      if (timer) clearTimeout(timer);
    };
  }, [c.id, c.running]);

  const open = () => session.request('craft.open', { craft: c.id }).catch(fail(`não consegui abrir o ${title}`));
  const close = () => session.request('craft.close', { craft: c.id }).catch(fail(`não consegui fechar o ${title}`));
  const front = () => session.request('craft.front', { craft: c.id }).catch(() => {});
  const saveProject = () => {
    if ((c.project ?? '') !== project.trim()) void session.request('craft.update', { craft: c.id, patch: { project: project.trim() || null } }).catch(fail('não consegui salvar o projeto'));
  };
  const remove = async () => {
    if (!(await ask(`Tirar o ${title} do canvas?${c.running ? ' O app aberto vai fechar.' : ''}`))) return;
    session.request('craft.remove', { craft: c.id }).catch(fail('não consegui apagar'));
  };

  const status = c.starting ? 'Abrindo…' : c.running ? 'Aberto' : c.error ? c.error : 'Fechado';
  return (
    <>
      <NodeResizer isVisible={!!selected} minWidth={260} minHeight={180} handleClassName="resize-handle" lineClassName="resize-line" />
      <div className={`craft${c.running ? ' on' : ''}${c.error && !c.running ? ' failed' : ''}`} data-craft={c.id} data-app={c.app} data-running={c.running ? '1' : '0'}>
        <div className="craft-head">
          <Icon name="film" size={14} />
          <span className="craft-name">{title}</span>
          {data.version && <span className="craft-version">v{data.version}</span>}
          <span className="craft-status" role="status" title={status}>
            {status}
          </span>
          {c.running ? (
            <>
              <button className="icon-btn nodrag" title="Trazer a janela para frente" aria-label={`Trazer o ${title} para frente`} onClick={() => void front()}>
                <Icon name="select" size={13} />
              </button>
              <button className="craft-btn nodrag" onClick={() => void close()}>
                Fechar
              </button>
            </>
          ) : (
            <button className="craft-btn primary nodrag" disabled={c.starting} onClick={() => void open()}>
              {c.error ? 'Reabrir' : 'Abrir'}
            </button>
          )}
          <button className="icon-btn nodrag" title="Tirar do canvas" aria-label={`Tirar o ${title} do canvas`} onClick={() => void remove()}>
            <Icon name="close" size={13} />
          </button>
        </div>
        <input
          className="craft-project nodrag"
          aria-label={`Arquivo do ${title}`}
          placeholder={PROJECT_HINT[c.app]}
          value={project}
          onChange={(e) => setProject(e.target.value)}
          onBlur={saveProject}
          onKeyDown={(e) => e.key === 'Enter' && (e.currentTarget as HTMLInputElement).blur()}
        />
        <div className="craft-screen nodrag" onDoubleClick={() => (c.running ? void front() : void open())} title={c.running ? 'Duplo clique: trazer a janela para frente' : 'Duplo clique: abrir'}>
          {shot ? (
            <img src={shot} alt={`Tela do ${title}`} draggable={false} />
          ) : (
            <p>
              {c.running || c.starting
                ? `O ${title} está abrindo na janela dele…`
                : data.agents.length
                  ? `Ligado a ${data.agents.map((a) => a.name).join(', ')}. O app abre na primeira vez que um deles usar, ou em Abrir.`
                  : 'Ligue este bloco a um agente (arraste da bolinha até ele) para o agente usar o app.'}
            </p>
          )}
        </div>
        <ConnHandles hint="Arraste até um agente para ele usar o app" />
      </div>
    </>
  );
}

const mb = (n: number) => `${Math.round(n / 1_000_000)} MB`;

/** Catálogo "Criação" (H25): instalar do GitHub oficial e pôr no canvas. */
export function CraftPanel({ onClose }: { onClose: () => void }) {
  const { craftCatalog } = useSession();
  // Confere as versões no GitHub uma vez, ao abrir o catálogo.
  useEffect(() => {
    void session.request('craft.catalog', { refresh: true }).catch(() => {});
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const install = (app: CraftApp) => session.request('craft.install', { app }).catch(fail('não consegui instalar'));
  const place = (app: CraftApp) => {
    setCraftToPlace(app);
    setTool('place-craft');
    onClose();
  };
  return (
    <div className="craft-panel" role="dialog" aria-label="Criação: apps de vídeo e imagem">
      <div className="craft-panel-head">
        <strong>Criação</strong>
        <span>apps de código aberto do ArtCraft, baixados do GitHub oficial</span>
        <button className="icon-btn" aria-label="Fechar" onClick={onClose}>
          <Icon name="close" size={13} />
        </button>
      </div>
      {craftCatalog.map((e) => (
        <CatalogRow key={e.app} e={e} onInstall={() => void install(e.app)} onPlace={() => place(e.app)} />
      ))}
      <p className="craft-panel-foot">Em alpha: podem travar ou mudar. O app abre na janela dele; os agentes ligados ao bloco usam as ferramentas dele.</p>
    </div>
  );
}

function CatalogRow({ e, onInstall, onPlace }: { e: UiCraftCatalogEntry; onInstall: () => void; onPlace: () => void }) {
  const busy = !!e.progress;
  const update = e.installed && e.latest && e.latest !== e.installed;
  const pct = e.progress && e.progress.total ? Math.round((e.progress.done / e.progress.total) * 100) : null;
  return (
    <div className="craft-row" data-app={e.app}>
      <div className="craft-row-text">
        <div>
          <strong>{e.title}</strong> <span className="craft-alpha">alpha</span> {e.installed && <span className="craft-version">v{e.installed} instalada</span>}
        </div>
        <p>{e.about}</p>
        {busy && (
          <div className="craft-progress" role="progressbar" aria-valuenow={pct ?? undefined} aria-label={`Baixando o ${e.title}`}>
            <span style={{ width: `${pct ?? 5}%` }} />
            <em>{e.progress!.total ? `${mb(e.progress!.done)} de ${mb(e.progress!.total)}` : 'Baixando…'}</em>
          </div>
        )}
        {e.error && <p className="craft-error">{e.error}</p>}
      </div>
      <div className="craft-row-actions">
        {!e.installed && (
          <button className="craft-btn primary" disabled={busy} onClick={onInstall}>
            {busy ? 'Instalando…' : `Instalar${e.latest ? ` v${e.latest}` : ''}`}
          </button>
        )}
        {update && (
          <button className="craft-btn" disabled={busy} onClick={onInstall}>
            {busy ? 'Atualizando…' : `Atualizar para v${e.latest}`}
          </button>
        )}
        {e.installed && (
          <button className="craft-btn primary" onClick={onPlace}>
            Pôr no canvas
          </button>
        )}
      </div>
    </div>
  );
}
