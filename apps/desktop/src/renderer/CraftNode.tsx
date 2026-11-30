/**
 * Apps de criação (H25, H27): o bloco no canvas (FilmCraft ou PhotoCraft), o catálogo "Criação" e a
 * página de cada app.
 *
 * O app roda numa janela escondida (fora das telas, sem barra de tarefas). O bloco mostra o vídeo
 * dela ao vivo e repassa mouse e teclado; a janela tem o tamanho da área do bloco em 100% (em pixels
 * de tela), nunca menor que 1280×720. Aumentar o bloco aumenta a janela; o zoom do canvas só muda o
 * tamanho do vídeo na tela. Os agentes ligados usam o app pelas ferramentas MCP do Regente.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { NodeResizer, useOnViewportChange, useReactFlow, type Node, type NodeProps } from '@xyflow/react';
import type { CraftApp, UiCraft, UiCraftCatalogEntry } from '@regente/protocol';
import { appPixels } from '../shared/craft-input.ts';
import { Icon } from './Icon.tsx';
import { ConnHandles } from './Links.tsx';
import { renderSkillMarkdown } from './skill-markdown.ts';
import { openCraft, session, useSession } from './session.ts';
import { setCraftToPlace } from './placement-store.ts';
import { setTool } from './tool-store.ts';
import { ask } from './Confirm.tsx';

export type CraftData = { craft: UiCraft; agents: Array<{ id: string; name: string }>; version: string | null };
export type CraftFlowNode = Node<CraftData, 'craft'>;

export const CRAFT_TITLES: Record<CraftApp, string> = { filmcraft: 'FilmCraft', photocraft: 'PhotoCraft' };
const CRAFT_ABOUT: Record<CraftApp, string> = {
  filmcraft: 'Edição de vídeo: cortes, cor, áudio, legendas e exportação.',
  photocraft: 'Edição de imagem: camadas, pincéis, ajustes, texto e exportação.',
};
export const craftIcon = (app: CraftApp): string => `craft/${app}.png`;

/** Altura do cabeçalho do bloco; o resto é a tela do app. */
export const CRAFT_HEAD = 34;
/**
 * Menor tela do app, em pontos (1280×720 numa tela a 100%; numa a 125%, 1600×900 pixels): os dois
 * apps aparecem inteiros, sem a barra de cima se sobrepor. A partir daí, só aumenta.
 */
export const CRAFT_MIN = { w: 1280, h: 720 };
/** Menor bloco em 100% (a tela do app, o cabeçalho e a borda). */
export function craftMinSize(): { w: number; h: number } {
  return { w: CRAFT_MIN.w + 2, h: CRAFT_MIN.h + CRAFT_HEAD + 2 };
}
// Compatível com o posicionamento (Placement.tsx) e o canvas (App.tsx).
export const CRAFT_W = CRAFT_MIN.w + 2;
export const CRAFT_H = CRAFT_MIN.h + CRAFT_HEAD + 2;

const fail = (what: string) => (e: Error) => session.say(`${what}: ${e.message}`);

type Attached = { hwnd: number; w: number; h: number };

/**
 * Vídeo do app (H28): até 30 quadros por segundo (o app escondido só manda quadro quando muda; 60
 * dobrava o trabalho de captura num notebook sem ganho visível no bloco).
 */
const CAPTURE: DisplayMediaStreamOptions = { video: { frameRate: { max: 30 } }, audio: false };

/** Uma ligação de tela por vez: a captura pedida vai para a última janela que o processo principal escondeu. */
let attachQueue: Promise<unknown> = Promise.resolve();
function attachScreen(pid: number, w: number, h: number): Promise<{ r: { hwnd: number; width: number; height: number }; stream: MediaStream } | string> {
  const run = attachQueue.then(async () => {
    const r = await window.regente.craftAttach(pid, w, h);
    if (!r) return 'not-found';
    try {
      return { r, stream: await navigator.mediaDevices.getDisplayMedia(CAPTURE) };
    } catch (e) {
      return (e as Error).message;
    }
  });
  attachQueue = run.catch(() => {});
  return run;
}

/** Religa o vídeo de uma janela já escondida (depois de pausar); `null` se não deu. */
function recapture(hwnd: number): Promise<MediaStream | null> {
  const run = attachQueue.then(async () => {
    if (!(await window.regente.craftCapture(hwnd))) return null;
    try {
      return await navigator.mediaDevices.getDisplayMedia(CAPTURE);
    } catch {
      return null;
    }
  });
  attachQueue = run.catch(() => {});
  return run;
}

const stopStream = (s: MediaStream | null) => s?.getTracks().forEach((t) => t.stop());
const isLive = (s: MediaStream | null) => !!s && s.getVideoTracks().some((t) => t.readyState === 'live');

/** Processos de app já reabertos por tela em branco (uma vez por processo). */
const blankAsked = new Set<number>();
let probe: CanvasRenderingContext2D | null = null;

/** O quadro do vídeo tem no máximo 3 cores (em 16 tons por canal): nada desenhado. */
function isBlank(v: HTMLVideoElement): boolean {
  if (!probe) {
    const cv = document.createElement('canvas');
    cv.width = 48;
    cv.height = 27;
    probe = cv.getContext('2d', { willReadFrequently: true });
    if (!probe) return false;
  }
  probe.drawImage(v, 0, 0, 48, 27);
  const d = probe.getImageData(0, 0, 48, 27).data;
  const seen = new Set<number>();
  for (let i = 0; i < d.length; i += 4) {
    seen.add(((d[i]! >> 4) << 8) | ((d[i + 1]! >> 4) << 4) | (d[i + 2]! >> 4));
    if (seen.size > 3) return false;
  }
  return true;
}

/** A página está à vista (janela do Regente não minimizada nem escondida). */
function usePageVisible(): boolean {
  const [v, setV] = useState(() => document.visibilityState === 'visible');
  useEffect(() => {
    const on = () => setV(document.visibilityState === 'visible');
    document.addEventListener('visibilitychange', on);
    return () => document.removeEventListener('visibilitychange', on);
  }, []);
  return v;
}

/** O elemento aparece na janela (o bloco pode estar fora da área visível do canvas). */
function useOnScreen(ref: React.RefObject<HTMLElement | null>, enabled: boolean): boolean {
  const [on, setOn] = useState(true);
  useEffect(() => {
    const el = ref.current;
    if (!enabled || !el) return;
    const io = new IntersectionObserver((es) => setOn(es.some((e) => e.isIntersecting)));
    io.observe(el);
    return () => io.disconnect();
  }, [enabled]);
  return on;
}

export function CraftNode({ data, selected, width, height, positionAbsoluteX, positionAbsoluteY }: NodeProps<CraftFlowNode>) {
  const c = data.craft;
  const title = CRAFT_TITLES[c.app];
  const min = craftMinSize();
  const video = useRef<HTMLVideoElement>(null);
  const screen = useRef<HTMLDivElement>(null);
  const [attached, setAttached] = useState<Attached | null>(null);
  const [problem, setProblem] = useState('');
  const app = useRef<Attached | null>(null);
  app.current = attached;
  const stream = useRef<MediaStream | null>(null);
  // Área da tela do app em 100% (pixels CSS) → pixels de tela da janela escondida.
  const area = { w: Math.max(1, (width ?? CRAFT_W) - 2), h: Math.max(1, (height ?? CRAFT_H) - CRAFT_HEAD - 2) };

  // Aberto: acha a janela do app, esconde no tamanho do bloco e liga o vídeo.
  useEffect(() => {
    if (!c.running || !c.pid) {
      setAttached(null);
      setProblem('');
      return;
    }
    let stop = false;
    const px = appPixels(area, window.devicePixelRatio || 1, { w: CRAFT_MIN.w * (window.devicePixelRatio || 1), h: CRAFT_MIN.h * (window.devicePixelRatio || 1) });
    void (async () => {
      const got = await attachScreen(c.pid!, px.w, px.h);
      if (typeof got === 'string') {
        if (!stop) setProblem(got === 'not-found' ? `Não achei a janela do ${title}.` : `Não consegui mostrar o ${title}: ${got}`);
        return;
      }
      const r = got.r;
      if (stop) {
        stopStream(got.stream);
        return;
      }
      stream.current = got.stream;
      if (video.current) video.current.srcObject = got.stream;
      setAttached({ hwnd: r.hwnd, w: r.width, h: r.height });
      setProblem('');
    })();
    return () => {
      stop = true;
      stopStream(stream.current);
      stream.current = null;
      if (video.current) video.current.srcObject = null;
    };
    // O tamanho muda pelo efeito de baixo, sem religar o vídeo.
  }, [c.running, c.pid, title]);

  // Bloco redimensionado: a janela do app acompanha (um pouco depois de parar de arrastar).
  const hwnd = attached?.hwnd;
  useEffect(() => {
    if (!hwnd) return;
    const px = appPixels(area, window.devicePixelRatio || 1, { w: CRAFT_MIN.w * (window.devicePixelRatio || 1), h: CRAFT_MIN.h * (window.devicePixelRatio || 1) });
    const cur = app.current;
    if (cur && Math.abs(cur.w - px.w) < 2 && Math.abs(cur.h - px.h) < 2) return;
    const t = setTimeout(() => {
      void window.regente.craftSize(hwnd, px.w, px.h).then((r) => r && setAttached((a) => (a && a.hwnd === hwnd ? { ...a, w: r.width, h: r.height } : a)));
    }, 200);
    return () => clearTimeout(t);
  }, [hwnd, area.w, area.h]);

  // Editar no lugar: o canvas vai para 100% no bloco e a janela do app fica em cima dele, com mouse,
  // caneta e teclado de verdade. Voltar ao Regente (clique fora, mover a janela) devolve o vídeo.
  const rf = useReactFlow();
  const [editing, setEditing] = useState(false);
  const editingRef = useRef(false);
  editingRef.current = editing;
  useEffect(() => window.regente.onCraftEditEnd((h) => h === app.current?.hwnd && setEditing(false)), []);
  useEffect(() => {
    if (!c.running) setEditing(false);
  }, [c.running]);
  // Mexeu no canvas (zoom, arrastar) com o app em cima: ele sai, senão ficaria fora do lugar.
  useOnViewportChange({
    onStart: () => {
      if (editingRef.current && app.current) void window.regente.craftPark(app.current.hwnd);
      setEditing(false);
    },
  });
  // Vídeo só quando alguém vê (H28): pausa com a janela de verdade em cima do bloco (editando),
  // com o bloco fora da área visível e com o Regente minimizado; o bloco fica com o último quadro.
  const pageVisible = usePageVisible();
  const onScreen = useOnScreen(screen, !!hwnd);
  const wantLive = !!hwnd && !editing && pageVisible && onScreen;
  useEffect(() => {
    if (!hwnd) return;
    if (!wantLive) {
      stopStream(stream.current);
      return;
    }
    if (isLive(stream.current)) return;
    let stop = false;
    void recapture(hwnd).then((s) => {
      if (!s) return;
      if (stop || app.current?.hwnd !== hwnd) return stopStream(s);
      stream.current = s;
      if (video.current) video.current.srcObject = s;
    });
    return () => {
      stop = true;
    };
  }, [hwnd, wantLive]);

  // Tela em branco (H29): o driver aceitou o modo de desenho e não desenha nada (o OpenGL da Intel
  // UHD fez isso). Vídeo de uma cor só por 12 s seguidos: o daemon reabre num modo mais simples.
  const pid = c.pid;
  useEffect(() => {
    if (!hwnd || !wantLive || !pid || blankAsked.has(pid)) return;
    let since = 0;
    const t = setInterval(() => {
      const v = video.current;
      if (!v || v.readyState < 2 || !isLive(stream.current)) return;
      if (!isBlank(v)) {
        since = -1;
        return;
      }
      if (since < 0) return;
      since ||= Date.now();
      if (Date.now() - since < 12_000) return;
      clearInterval(t);
      blankAsked.add(pid);
      session.request('craft.blank', { craft: c.id }).catch(() => {});
    }, 2000);
    return () => clearInterval(t);
  }, [hwnd, wantLive, pid, c.id]);

  const edit = async () => {
    if (!app.current || editing) return;
    const w = width ?? CRAFT_W;
    const h = height ?? CRAFT_H;
    await rf.setCenter(positionAbsoluteX + w / 2, positionAbsoluteY + h / 2, { zoom: 1, duration: 0 });
    // Dois quadros: o canvas já desenhado na posição nova.
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const r = screen.current!.getBoundingClientRect();
    if (await window.regente.craftEdit(app.current.hwnd, { x: r.left, y: r.top, width: r.width, height: r.height })) setEditing(true);
  };
  const done = () => {
    if (app.current) void window.regente.craftPark(app.current.hwnd);
    setEditing(false);
  };
  // Clique no Regente fora da tela do app também encerra (o Windows pode não ter passado o foco
  // ao app; aí a janela do Regente nem perde o foco).
  useEffect(() => {
    if (!editing) return;
    const down = (e: PointerEvent) => {
      if (!screen.current?.contains(e.target as globalThis.Node)) done();
    };
    window.addEventListener('pointerdown', down, true);
    return () => window.removeEventListener('pointerdown', down, true);
  }, [editing]);

  const open = () => openCraft(c.id).catch(fail(`não consegui abrir o ${title}`));
  const close = () => session.request('craft.close', { craft: c.id }).catch(fail(`não consegui fechar o ${title}`));
  const remove = async () => {
    if (!(await ask(`Tirar o ${title} do canvas?${c.running ? ' O app aberto vai fechar.' : ''}`))) return;
    session.request('craft.remove', { craft: c.id }).catch(fail('não consegui apagar'));
  };

  const status = c.starting ? 'Abrindo…' : c.running ? (editing ? 'Editando: clique fora do app para voltar' : attached ? 'Aberto · clique na tela para mexer' : 'Ligando a tela…') : c.error ? c.error : 'Fechado';
  return (
    <>
      <NodeResizer isVisible={!!selected} minWidth={min.w} minHeight={min.h} handleClassName="resize-handle" lineClassName="resize-line" />
      <div className={`craft${c.running ? ' on' : ''}${c.error && !c.running ? ' failed' : ''}`} data-craft={c.id} data-app={c.app} data-running={c.running ? '1' : '0'} data-attached={attached ? '1' : '0'} data-pid={c.pid ?? ''} data-hwnd={attached?.hwnd ?? ''}>
        <div className="craft-head">
          <img className="craft-head-icon" src={craftIcon(c.app)} alt="" draggable={false} />
          <span className="craft-name">{title}</span>
          {data.version && <span className="craft-version">v{data.version}</span>}
          <span className="craft-status" role="status" title={status}>
            {status}
          </span>
          {editing && (
            <button className="craft-btn primary nodrag" onClick={done}>
              Concluir
            </button>
          )}
          {c.running ? (
            <button className="craft-btn nodrag" onClick={() => void close()}>
              Fechar
            </button>
          ) : (
            <button className="craft-btn primary nodrag" disabled={c.starting} onClick={() => void open()}>
              {c.error ? 'Reabrir' : 'Abrir'}
            </button>
          )}
          <button className="icon-btn nodrag" title="Tirar do canvas" aria-label={`Tirar o ${title} do canvas`} onClick={() => void remove()}>
            <Icon name="close" size={13} />
          </button>
        </div>
        <div
          ref={screen}
          className={`craft-screen${attached ? ' live nodrag' : ''}${editing ? ' editing' : ''}`}
          aria-label={`Tela do ${title}`}
          title={attached && !editing ? 'Clique para mexer no app' : undefined}
          onClick={() => attached && void edit()}
        >
          <video ref={video} autoPlay muted playsInline hidden={!attached} />
          {!attached && (
            <div className="craft-idle">
              <img src={craftIcon(c.app)} alt="" draggable={false} />
              <p>
                {problem ||
                  (c.running || c.starting
                    ? `Abrindo o ${title}…`
                    : data.agents.length
                      ? `Ligado a ${data.agents.map((a) => a.name).join(', ')}. Abre aqui na primeira vez que um deles usar, ou em Abrir.`
                      : `Clique em Abrir para usar o ${title} aqui. Ligue a um agente (arraste da bolinha até ele) para ele usar também.`)}
              </p>
            </div>
          )}
        </div>
        <ConnHandles hint="Arraste até um agente para ele usar o app" />
      </div>
    </>
  );
}

const mb = (n: number) => `${Math.round(n / 1_000_000)} MB`;

/** Catálogo "Criação": os ícones dos apps com o botão; o ícone abre a página do app. */
export function CraftPanel({ onClose }: { onClose: () => void }) {
  const { craftCatalog } = useSession('craftCatalog');
  const [page, setPage] = useState<CraftApp | null>(null);
  // Confere as versões no GitHub uma vez, ao abrir o catálogo.
  useEffect(() => {
    void session.request('craft.catalog', { refresh: true }).catch(() => {});
  }, []);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && (page ? setPage(null) : closeRef.current());
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [page]);

  const current = craftCatalog.find((e) => e.app === page);
  return (
    <>
      <div className="craft-panel" role="dialog" aria-label="Criação">
        {craftCatalog.map((e) => (
          <div key={e.app} className="craft-tile" data-app={e.app}>
            <button type="button" className="craft-tile-icon" title={`${e.title}: ver detalhes`} aria-label={`${e.title}: ver detalhes`} onClick={() => setPage(e.app)}>
              <img src={craftIcon(e.app)} alt="" draggable={false} />
            </button>
            <span className="craft-tile-name">{e.title}</span>
            <CraftAction e={e} onPlace={onClose} />
          </div>
        ))}
      </div>
      {current && createPortal(<CraftPage e={current} onClose={() => setPage(null)} onPlace={onClose} />, document.body)}
    </>
  );
}

/** Instalar / Usar / Atualizar, com o progresso do download. */
function CraftAction({ e, onPlace }: { e: UiCraftCatalogEntry; onPlace: () => void }) {
  const busy = !!e.progress;
  const pct = e.progress && e.progress.total ? Math.round((e.progress.done / e.progress.total) * 100) : null;
  const install = () => session.request('craft.install', { app: e.app }).catch(fail('não consegui instalar'));
  const place = () => {
    setCraftToPlace(e.app);
    setTool('place-craft');
    onPlace();
  };
  if (busy) {
    return (
      <div className="craft-progress" role="progressbar" aria-valuenow={pct ?? undefined} aria-label={`Baixando o ${e.title}`}>
        <span style={{ width: `${pct ?? 5}%` }} />
        <em>{e.progress!.total ? `${mb(e.progress!.done)} de ${mb(e.progress!.total)}` : 'Baixando…'}</em>
      </div>
    );
  }
  const update = e.installed && e.latest && e.latest !== e.installed;
  return (
    <div className="craft-actions">
      {!e.installed ? (
        <button className="craft-btn primary" onClick={() => void install()}>
          Instalar
        </button>
      ) : update ? (
        <button className="craft-btn primary" onClick={() => void install()}>
          Atualizar
        </button>
      ) : (
        <button className="craft-btn primary" onClick={place}>
          Usar
        </button>
      )}
      {e.error && (
        <span className="craft-error" title={e.error}>
          {e.error}
        </span>
      )}
    </div>
  );
}

type PageTab = 'details' | 'versions' | 'agents';

/** Página do app, no formato da página de uma skill: cabeçalho e abas. */
function CraftPage({ e, onClose, onPlace }: { e: UiCraftCatalogEntry; onClose: () => void; onPlace: () => void }) {
  const { crafts, nodes, connections, workspaces } = useSession('crafts', 'nodes', 'connections', 'workspaces');
  const [tab, setTab] = useState<PageTab>('details');
  const [detail, setDetail] = useState<{ version: string; readme: string; notes: string } | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let alive = true;
    setDetail(null);
    setError('');
    session
      .request('craft.details', { app: e.app })
      .then((d) => alive && setDetail(d as { version: string; readme: string; notes: string }))
      .catch((err: Error) => alive && setError(err.message));
    return () => {
      alive = false;
    };
  }, [e.app, e.installed]);
  const readme = useMemo(() => (detail ? renderSkillMarkdown(detail.readme) : ''), [detail]);
  const notes = useMemo(() => (detail?.notes ? renderSkillMarkdown(detail.notes) : ''), [detail]);
  const blocks = crafts.filter((c) => c.app === e.app);
  const uninstall = async () => {
    if (!(await ask(`Desinstalar o ${e.title}? Os blocos dele ficam no canvas e voltam a funcionar se você instalar de novo.`))) return;
    session.request('craft.uninstall', { app: e.app }).catch(fail('não consegui desinstalar'));
  };

  return (
    <div className="skill-page craft-page no-drag" role="dialog" aria-label={`App ${e.title}`} data-app={e.app}>
      <div className="skill-page-head">
        <img className="craft-page-icon" src={craftIcon(e.app)} alt="" draggable={false} />
        <div className="skill-page-title">
          <h1>
            {e.title}
            <span className="badge warn">alpha</span>
          </h1>
          <div className="skill-page-pub">
            <strong>storytold (ArtCraft)</strong>
            <span>MIT ou Apache-2.0</span>
            <span>{e.installed ? `v${e.installed} instalada` : 'não instalado'}</span>
            {e.latest && e.latest !== e.installed && <span>v{e.latest} no GitHub</span>}
          </div>
          <p className="skill-page-summary">{CRAFT_ABOUT[e.app]}</p>
          <div className="skill-page-actions">
            <CraftAction e={e} onPlace={onPlace} />
            {e.installed && !e.progress && (
              <button className="craft-btn" onClick={() => void uninstall()}>
                Desinstalar
              </button>
            )}
            <span className="skill-page-src">github.com/{e.repo}</span>
          </div>
        </div>
        <button type="button" className="icon-btn skill-page-close" title="Fechar (Esc)" aria-label={`Fechar a página do ${e.title}`} onClick={onClose}>
          <Icon name="close" size={16} />
        </button>
      </div>
      <div className="skill-tabs" role="tablist">
        {(
          [
            ['details', 'Detalhes'],
            ['versions', 'Versões'],
            ['agents', `Agentes${blocks.length ? ` (${blocks.length})` : ''}`],
          ] as Array<[PageTab, string]>
        ).map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>
            {label}
          </button>
        ))}
      </div>
      <div className="skill-page-body">
        {error && tab !== 'agents' && <p className="android-msg error">{error}</p>}
        {!detail && !error && tab !== 'agents' && <p className="skills-empty">Baixando do GitHub…</p>}
        {/* Markdown já sem HTML cru: o renderizador escapa tudo que veio como HTML. */}
        {tab === 'details' && detail && <article className="skill-md-render" dangerouslySetInnerHTML={{ __html: readme }} />}
        {tab === 'versions' && detail && (
          <>
            <h2 className="craft-page-version">Versão {detail.version}</h2>
            {notes ? <article className="skill-md-render" dangerouslySetInnerHTML={{ __html: notes }} /> : <p className="skills-empty">Sem notas nesta versão.</p>}
          </>
        )}
        {tab === 'agents' &&
          (blocks.length === 0 ? (
            <p className="skills-empty">Nenhum {e.title} no canvas. Use o botão Usar para pôr um.</p>
          ) : (
            <ul className="craft-page-blocks">
              {blocks.map((b) => {
                const linked = connections.flatMap((k) => (k.a === b.id ? [k.b] : k.b === b.id ? [k.a] : []));
                const names = nodes.filter((n) => linked.includes(n.id)).map((n) => n.name);
                return (
                  <li key={b.id}>
                    <strong>{workspaces.find((w) => w.id === b.ws)?.name ?? 'workspace'}</strong> · {b.running ? 'aberto' : 'fechado'} ·{' '}
                    {names.length ? `ligado a ${names.join(', ')}` : 'sem agente ligado'}
                  </li>
                );
              })}
            </ul>
          ))}
      </div>
    </div>
  );
}
