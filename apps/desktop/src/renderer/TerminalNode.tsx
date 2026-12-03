/**
 * Terminal no canvas, em duas peças (resultado da L0, docs/PLANO-LAYOUT-CANVAS.md):
 *
 * - `TerminalNode`: só a moldura (título, miolo vazio, rodapé), um nó do xyflow que sofre o zoom.
 * - `TerminalLayer`/`TermView`: o xterm de verdade, numa camada FORA do transform do xyflow,
 *   em pixels de tela. O xterm erra a seleção do mouse quando está dentro de um elemento
 *   escalado; assim o zoom só muda a fonte e cols × rows ficam fixos (o PTY não é redimensionado).
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { NodeResizer, useConnection, useNodes, useViewport, type Node, type NodeProps } from '@xyflow/react';
import { ConnHandles } from './Links.tsx';
import { FitAddon } from '@xterm/addon-fit';
import { Unicode11Addon } from '@xterm/addon-unicode11';
import { Terminal } from '@xterm/xterm';
import type { NodeUsage, UiNode } from '@regente/protocol';
import { imageFiles, isImageName, pathOfImage, quotePath } from './images.ts';
import { STATE_LOOK, describeNode } from '../shared/model.ts';
import { FOOT_H, HEAD_H, MIN_H, MIN_W, NODE_H, NODE_W, occlusion, onStage, type Stacking } from './canvas-layout.ts';
import { openComposer } from './composer-store.ts';
import { Icon } from './Icon.tsx';
import { session, useSession } from './session.ts';
import { useTheme, xtermTheme } from './theme.ts';
import { ask } from './Confirm.tsx';
import { SkillIcon } from './SkillsSidebar.tsx';
import { PORTAL_BODY_INSET, type PortalFlowNode } from './PortalNode.tsx';
import { PortalView } from './PortalLayer.tsx';

/** Portal de navegador (o Android desenha a tela no próprio nó). */
const isWebPortal = (n: Node): n is PortalFlowNode => n.type === 'portal' && (n as PortalFlowNode).data.portal.device !== 'android';
import { toggleMdPanel } from './md-store.ts';
import { AgentModelButton, choosesModel } from './AgentModel.tsx';
import { SKILL_MIME, acceptsSkills, installSkill, loadCatalog, removeSkill, showSkill, skillById, useSkills } from './skills-store.ts';

export type TermData = {
  node: UiNode;
  /** Terminal de outra pessoa (C6): mostra a tela dela, no tamanho dela. */
  remote?: boolean;
  /** Você pode digitar (num terminal remoto, só com liberação de quem compartilhou). */
  canType?: boolean;
  /** Workspace seu compartilhado: digitação liberada para os editores? */
  granted?: boolean;
};
export type TermFlowNode = Node<TermData, 'terminal'>;

const FONT = 13;

/** Arrastando um cartão da biblioteca de skills (F2) por cima de um agente. */
const draggingSkill = (e: DragEvent) => !!e.dataTransfer?.types.includes(SKILL_MIME);

/** Soltou uma skill num agente: instala só nele (com confirmação). */
function dropSkill(e: DragEvent, node: UiNode): void {
  const id = e.dataTransfer?.getData(SKILL_MIME);
  e.preventDefault();
  e.stopPropagation();
  const skill = id ? skillById(id) : undefined;
  if (skill) void installSkill(node, skill);
}

export function TerminalNode({ data, selected }: NodeProps<TermFlowNode>) {
  const { presets } = useSession('presets');
  const { catalog } = useSkills();
  const [skillOver, setSkillOver] = useState(false);
  const n = data.node;
  const look = STATE_LOOK[n.state];
  const preset = presets.find((p) => p.id === n.preset)?.label ?? n.preset;
  const skills = (n.skills ?? []).map((id) => catalog?.find((s) => s.id === id) ?? { id, name: id.split('/').pop() ?? id, title: id, category: 'dev' as const, verified: true });
  useEffect(() => {
    if (n.skills?.length) void loadCatalog();
  }, [n.skills?.length]);

  const grant = () =>
    session.request('share.grant', { node: n.id, enabled: !data.granted }).catch((e: Error) => session.say(`não consegui mudar a liberação: ${e.message}`));

  const remove = async () => {
    const alive = n.state !== 'exited';
    if (!(await ask(alive ? `Remover ${n.name}? O processo do agente será encerrado.` : `Remover ${n.name} do canvas?`))) return;
    session.request('node.remove', { node: n.id }).catch((e: Error) => session.say(`não consegui remover ${n.name}: ${e.message}`));
  };

  return (
    <>
      {/* Fora do .panel, que corta o que passa da borda (cantos arredondados). */}
      <NodeResizer isVisible={!!selected} minWidth={MIN_W} minHeight={MIN_H} handleClassName="resize-handle" lineClassName="resize-line" />
      <div
        className={`panel${skillOver ? ' skill-drop' : ''}`}
        data-state={n.state}
        data-sleeping={n.hibernated ? '1' : undefined}
        data-node={n.id}
        style={{ '--state': look.color } as CSSProperties}
        onDragOver={(e) => {
          if (!draggingSkill(e.nativeEvent) || !acceptsSkills(n)) return;
          e.preventDefault();
          e.stopPropagation();
          e.dataTransfer.dropEffect = 'copy';
          setSkillOver(true);
        }}
        onDragLeave={() => setSkillOver(false)}
        onDrop={(e) => {
          setSkillOver(false);
          if (draggingSkill(e.nativeEvent)) dropSkill(e.nativeEvent, n);
        }}
      >
        <div className="panel-head">
          <span className="dot" />
          <span className="panel-name">{n.name}</span>
          <span className="panel-preset">{n.owner ? `de ${n.owner}` : preset}</span>
          {/* H34: modelo e esforço, à mão no cabeçalho. */}
          {choosesModel(n) && !data.remote && <AgentModelButton node={n} />}
          {skills.length > 0 && (
            <span className="panel-skills nodrag" aria-label={`Skills de ${n.name}`}>
              {skills.slice(0, 6).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  className="panel-skill"
                  data-skill={s.id}
                  title={`Skill: ${s.title} (clique para ver; botão direito para tirar)`}
                  onClick={() => showSkill(s.id)}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    void removeSkill(n, s);
                  }}
                >
                  <SkillIcon skill={s} size={12} />
                </button>
              ))}
              {skills.length > 6 && <span className="panel-skill-more">+{skills.length - 6}</span>}
            </span>
          )}
          {data.granted !== undefined && (
            <button
              className={`icon-btn panel-grant nodrag${data.granted ? ' on' : ''}`}
              title={data.granted ? 'Digitação liberada para quem edita. Clique para bloquear.' : 'Liberar quem edita para digitar neste terminal (roda comandos no seu computador)'}
              aria-label={data.granted ? `Bloquear digitação em ${n.name}` : `Liberar digitação em ${n.name}`}
              aria-pressed={data.granted}
              onClick={grant}
            >
              <Icon name="keyboard" size={14} />
            </button>
          )}
          {data.remote && (
            <span className={`panel-lock${data.canType ? ' on' : ''}`} title={data.canType ? 'Você pode digitar aqui (liberado por quem compartilhou)' : 'Só ver: quem compartilhou não liberou a digitação'}>
              <Icon name="keyboard" size={13} />
            </span>
          )}
          {n.terminal && data.canType !== false && (
            <button
              className="icon-btn panel-image nodrag"
              title="Anexar imagem ao prompt (ou arraste/cole a imagem no terminal)"
              aria-label={`Imagem para ${n.name}`}
              disabled={n.state === 'exited'}
              onClick={() =>
                void window.regente.pickFiles().then((paths) => {
                  const imgs = paths.filter(isImageName);
                  if (imgs.length) pasteInto(n.id, imgs);
                })
              }
            >
              <Icon name="image" size={14} />
            </button>
          )}
          <button
            className="icon-btn panel-compose nodrag"
            title="Escrever um prompt (Ctrl+K no terminal)"
            aria-label={`Prompt para ${n.name}`}
            disabled={n.state === 'exited' || !n.terminal || data.canType === false}
            onClick={() => openComposer(n.id)}
          >
            <Icon name="compose" size={14} />
          </button>
          {(n.preset === 'claude-code' || n.preset === 'mestre') && n.terminal && !data.remote && (
            <button className="icon-btn panel-md nodrag" title="MDs e contexto deste agente" aria-label={`MDs de ${n.name}`} onClick={() => toggleMdPanel(n.id)}>
              <Icon name="doc" size={14} />
            </button>
          )}
          <button className="icon-btn panel-stop nodrag" title="Remover este agente do canvas" aria-label={`Remover ${n.name}`} onClick={remove} disabled={data.remote}>
            <Icon name="close" size={14} />
          </button>
        </div>
        <div className="panel-body" />
        <div className="panel-foot">
          <Icon name="folder" size={13} />
          <span className="panel-cwd" title={n.cwd ?? ''}>
            {n.cwd ?? ''}
          </span>
          {n.usage && <UsageChip node={n.id} usage={n.usage} compactedAt={n.compactedAt} />}
          <span className="panel-state" title={describeNode(n)}>
            {describeNode(n)}
          </span>
          {(n.state === 'unknown' || (n.state === 'starting' && n.terminal)) && !data.remote && (
            <button
              type="button"
              className="panel-unstick nodrag"
              title="O agente está parado esperando? Marca como ocioso para as mensagens da fila entrarem."
              onClick={() => session.request('node.unstick', { node: n.id }).catch((e: Error) => session.say(`não consegui destravar ${n.name}: ${e.message}`))}
            >
              Destravar
            </button>
          )}
        </div>
        <ConnHandles hint="Arraste até outro agente ou nota para ligá-los" sideY={HEAD_H / 2} />
      </div>
    </>
  );
}

export function TerminalLayer({ onFocus }: { onFocus: (id: string, additive: boolean) => void }) {
  const nodes = useNodes();
  const { x, y, zoom } = useViewport();
  // Arrastando uma ligação: o mouse atravessa os terminais até o nó por baixo (alvo = o nó todo).
  const linking = useConnection((c) => c.inProgress);
  // Notas também tampam terminais que ficam atrás delas. Nós de outros workspaces não contam.
  // Navegadores (G1) também moram aqui: a página fica abaixo do cabeçalho do portal.
  // H28: arrastar o canvas muda só x/y; a sobreposição (O(n²)) é refeita só com nós ou zoom novos.
  const stack = useMemo(
    () =>
      occlusion(
        nodes.filter(onStage).map((n) => (isWebPortal(n) ? { ...n, inset: PORTAL_BODY_INSET } : n)),
        zoom,
      ),
    [nodes, zoom],
  );
  const terms = useMemo(() => nodes.filter((n): n is TermFlowNode => n.type === 'terminal'), [nodes]);
  const portals = useMemo(() => nodes.filter(isWebPortal), [nodes]);
  // Ordem do DOM fixa (mover um xterm ou um webview no DOM tira o foco ou recarrega a página); a
  // pilha é por z-index. Os de outros workspaces continuam montados (seguem vivos), só invisíveis.
  return (
    <div className={`term-layer${linking ? ' linking' : ''}`}>
      {terms.map((n) => (
        <TermView key={n.id} flow={n} x={x} y={y} zoom={zoom} onFocus={onFocus} stack={stack.get(n.id)} />
      ))}
      {portals.map((n) => (
        <PortalView key={n.id} flow={n} x={x} y={y} zoom={zoom} onFocus={onFocus} stack={stack.get(n.id)} />
      ))}
    </div>
  );
}

interface Live {
  term: Terminal;
  /** Mede cols × rows em escala 1 (independe do zoom) e manda ao PTY sem pressa. */
  measure(): void;
}

/** Espera o arrasto parar antes de redimensionar o PTY (o xterm já se ajusta na hora). */
const RESIZE_DEBOUNCE_MS = 120;
/**
 * Trocar a fonte de muitos xterm a cada quadro de um zoom animado trava (12 terminais: p95 de
 * 100 ms por quadro). Durante o gesto o terminal só é escalado por CSS; quando o zoom para,
 * a fonte é trocada uma vez e a escala volta a 1 (e com ela a seleção exata do mouse).
 */
/** Último ponto do mouse (antes do xterm tratar o evento): a âncora do retângulo da tela dele. */
const pointer = { x: 0, y: 0 };
if (typeof window !== 'undefined') {
  const track = (e: MouseEvent) => {
    pointer.x = e.clientX;
    pointer.y = e.clientY;
  };
  for (const type of ['mousedown', 'mousemove', 'mouseup', 'click', 'dblclick', 'contextmenu', 'wheel', 'pointerdown', 'pointermove', 'pointerup']) window.addEventListener(type, track as EventListener, true);
}

interface TermViewProps {
  flow: TermFlowNode;
  x: number;
  y: number;
  zoom: number;
  onFocus: (id: string, additive: boolean) => void;
  stack: Stacking | undefined;
}

function TermView({ flow, x, y, zoom, onFocus, stack }: TermViewProps) {
  const host = useRef<HTMLDivElement>(null);
  const live = useRef<Live | null>(null);
  const [over, setOver] = useState(false);
  const [theme] = useTheme();
  const node = flow.data.node;
  const id = node.id;
  const remote = !!flow.data.remote;
  const canType = flow.data.canType !== false && node.terminal;
  const w = flow.width ?? NODE_W;
  const bodyH = (flow.height ?? NODE_H) - HEAD_H - FOOT_H;
  // Valores atuais para o código imperativo do xterm, que vive mais que um render.
  const hidden = !!flow.hidden;
  const now = useRef({ zoom, theme, w, bodyH, exited: node.state === 'exited', remote, canType, hidden });
  now.current = { zoom, theme, w, bodyH, exited: node.state === 'exited', remote, canType, hidden };
  /** H28: saída de um terminal escondido (outro workspace), escrita de uma vez quando ele aparece. */
  const pending = useRef<{ parts: string[]; size: number }>({ parts: [], size: 0 });
  /** Tamanho do terminal de origem, num terminal remoto (a tela dele não cabe em outro tamanho). */
  const dims = useRef<{ cols: number; rows: number } | null>(null);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const term = new Terminal({
      fontFamily: "'Cascadia Mono', Consolas, 'DejaVu Sans Mono', monospace",
      fontSize: FONT,
      // H28: pisca só o terminal com o foco (cada um piscando tinha o próprio relógio).
      cursorBlink: false,
      scrollback: 5000,
      allowProposedApi: true,
      theme: xtermTheme(now.current.theme),
    });
    const fit = new FitAddon();
    term.loadAddon(fit);
    term.loadAddon(new Unicode11Addon());
    term.unicode.activeVersion = '11';

    // Mesmos valores que o render escreve (ver `hostStyle`), para o React não ficar fora de sincronia.
    const place = (scale: number) => {
      el.style.width = `${now.current.w}px`;
      el.style.height = `${now.current.bodyH}px`;
      el.style.transform = scale === 1 ? '' : `scale(${scale})`;
    };
    const sendSize = () => {
      if (!now.current.exited && !now.current.remote) session.resize(id, term.cols, term.rows);
    };
    let timer: ReturnType<typeof setTimeout> | null = null;
    // Mede em escala 1 e volta ao zoom atual, tudo antes da próxima pintura; assim cols × rows
    // dependem só do tamanho do nó, nunca do zoom.
    const fitAtScale1 = () => {
      place(1);
      if (dims.current) term.resize(dims.current.cols, dims.current.rows);
      else fit.fit();
      place(now.current.zoom);
    };
    term.open(el);
    // O terminal desenha sempre em 100% e encolhe inteiro com o zoom, como uma imagem (H15): a fonte
    // nunca muda, então a proporção do texto na caixa é sempre a mesma. (Fonte na escala do zoom
    // arredondava cada letra e o texto ficava mais largo ou estreito que a caixa.)
    // O xterm acha a letra sob o mouse por (clientX - retângulo.left) ÷ largura da letra, sem saber da
    // escala; o retângulo da tela dele passa a vir na escala 1, ancorado no ponto do mouse.
    const screenEl = el.querySelector('.xterm-screen') as HTMLElement | null;
    if (screenEl) {
      const real = Element.prototype.getBoundingClientRect;
      screenEl.getBoundingClientRect = function (this: HTMLElement) {
        const r = real.call(this);
        const s = now.current.zoom;
        if (Math.abs(s - 1) < 1e-6) return r;
        const { x: px, y: py } = pointer;
        return new DOMRect(px - (px - r.left) / s, py - (py - r.top) / s, r.width / s, r.height / s);
      };
    }
    fitAtScale1();
    sendSize();
    live.current = {
      term,
      measure: () => {
        const before = `${term.cols}x${term.rows}`;
        fitAtScale1();
        if (`${term.cols}x${term.rows}` === before) return;
        if (timer) clearTimeout(timer);
        timer = setTimeout(sendSize, RESIZE_DEBOUNCE_MS);
      },
    };

    // Teclado do humano vai para o daemon, que controla o rascunho e o PTY.
    term.onData((d) => now.current.canType && session.input(id, d));
    term.onBinary((d) => now.current.canType && session.input(id, d));
    term.options.disableStdin = !now.current.canType;
    if (!node.terminal && node.owner) {
      term.write(`\x1b[2mAgente de ${node.owner}, rodando no computador dessa pessoa.\r\nA tela fica lá; as mensagens dele aparecem nas conversas.\x1b[0m`);
    }
    // Ctrl+K abre o compositor deste terminal em vez de ir para o agente.
    term.attachCustomKeyEventHandler((e) => {
      if (e.type === 'keydown' && e.ctrlKey && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'k') {
        openComposer(id);
        return false;
      }
      // H49: Ctrl+C com texto selecionado copia (como no Terminal do Windows); sem seleção, interrompe.
      // Ctrl+Shift+C sempre copia a seleção.
      if (e.type === 'keydown' && e.ctrlKey && !e.altKey && e.key.toLowerCase() === 'c' && term.hasSelection()) {
        void window.regente.copyText(term.getSelection());
        term.clearSelection();
        return false;
      }
      return true;
    });
    // H49: botão direito, como no Terminal do Windows: com seleção copia; sem seleção cola.
    el.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (term.hasSelection()) {
        void window.regente.copyText(term.getSelection());
        term.clearSelection();
        return;
      }
      if (!now.current.canType) return;
      void window.regente
        .readText()
        .then((text) => text && term.paste(text))
        .catch((err: Error) => session.say(`não consegui colar: ${err.message}`));
    }, true);
    const blinkOn = () => (term.options.cursorBlink = true);
    const blinkOff = () => (term.options.cursorBlink = false);
    el.addEventListener('focusin', blinkOn);
    el.addEventListener('focusout', blinkOff);
    terminals.set(id, term);
    const detach = session.attach(id, {
      snapshot: (data, cols, rows) => {
        pending.current = { parts: [], size: 0 };
        term.reset();
        if (now.current.remote && cols && rows) {
          dims.current = { cols, rows };
          fitAtScale1();
        }
        term.write(data);
        sendSize();
      },
      data: (data) => {
        // Escondido: guarda (até 2 MB) e escreve tudo quando aparecer; não gasta desenhando o invisível.
        const p = pending.current;
        if (now.current.hidden && p.size + data.length < 2_000_000) {
          p.parts.push(data);
          p.size += data.length;
          return;
        }
        if (p.parts.length) {
          term.write(p.parts.join(''));
          pending.current = { parts: [], size: 0 };
        }
        term.write(data);
      },
    });
    return () => {
      el.removeEventListener('focusin', blinkOn);
      el.removeEventListener('focusout', blinkOff);
      if (timer) clearTimeout(timer);
      detach();
      if (terminals.get(id) === term) terminals.delete(id);
      live.current = null;
      term.dispose();
    };
    // Só nasce de novo para outro nó; tamanho e zoom são tratados abaixo.
  }, [id]);

  // Nó redimensionado: novo cols × rows (antes de pintar, para não piscar).
  useLayoutEffect(() => {
    live.current?.measure();
  }, [w, bodyH]);


  useEffect(() => {
    if (live.current) live.current.term.options.theme = xtermTheme(theme);
  }, [theme]);

  // Apareceu: escreve o que chegou enquanto estava escondido.
  useEffect(() => {
    const p = pending.current;
    if (hidden || !live.current || !p.parts.length) return;
    live.current.term.write(p.parts.join(''));
    pending.current = { parts: [], size: 0 };
  }, [hidden]);

  useEffect(() => {
    if (live.current) live.current.term.options.disableStdin = !canType;
  }, [canType]);

  const boxStyle: CSSProperties = {
    left: x + flow.position.x * zoom,
    top: y + (flow.position.y + HEAD_H) * zoom,
    width: w * zoom,
    height: bodyH * zoom,
    zIndex: stack?.z,
    clipPath: stack?.clip,
    // `visibility` e não `display: none`: o xterm continua medindo a fonte certo enquanto escondido.
    ...(flow.hidden && { visibility: 'hidden' }),
  };
  const hostStyle: CSSProperties & Record<'--z', number> = {
    '--z': 1,
    width: w,
    height: bodyH,
    transform: zoom === 1 ? '' : `scale(${zoom})`,
  };
  return (
    <div
      className={`term-box${over ? ' drop' : ''}`}
      data-node={id}
      data-name={node.name}
      data-state={node.state}
      style={boxStyle}
      onPointerDown={(e) => onFocus(id, e.ctrlKey || e.metaKey || e.shiftKey)}
      // Imagem arrastada ou colada no terminal (D4): o caminho vai para o prompt. Skill da biblioteca
      // (F2): instala neste agente.
      onDragOver={(e) => {
        const skill = draggingSkill(e.nativeEvent) && acceptsSkills(node);
        if (!skill && (!canType || ![...e.dataTransfer.items].some((i) => i.kind === 'file'))) return;
        e.preventDefault();
        e.stopPropagation();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        setOver(false);
        if (draggingSkill(e.nativeEvent)) return dropSkill(e.nativeEvent, node);
        const files = imageFiles(e.dataTransfer);
        if (!canType || !files.length) return;
        e.preventDefault();
        e.stopPropagation();
        void Promise.all(files.map(pathOfImage))
          .then((paths) => pasteInto(id, paths))
          .catch((err: Error) => session.say(`não consegui pôr a imagem: ${err.message}`));
      }}
      onPasteCapture={(e) => {
        const files = imageFiles(e.clipboardData);
        if (!canType || !files.length) return;
        e.preventDefault();
        e.stopPropagation();
        void Promise.all(files.map(pathOfImage))
          .then((paths) => pasteInto(id, paths))
          .catch((err: Error) => session.say(`não consegui colar a imagem: ${err.message}`));
      }}
    >
      <div ref={host} className="term-host" style={hostStyle} />
      {/* H47: dormindo para poupar memória; um clique acorda (mesma conversa). */}
      {node.hibernated && (
        <button
          type="button"
          className="term-sleep nodrag"
          onClick={(e) => {
            e.stopPropagation();
            session.request('node.restart', { node: id }).catch((err: Error) => session.say(`não consegui acordar ${node.name}: ${err.message}`));
          }}
        >
          <Icon name="moon" size={22} />
          <strong>{node.name} está dormindo</strong>
          <span>Parado há um tempo, o processo foi encerrado para poupar memória. Acorda sozinho quando receber uma mensagem, com a mesma conversa.</span>
          <span className="term-sleep-cta">Clique para acordar agora</span>
        </button>
      )}
    </div>
  );
}


/** Terminais montados, para o compositor escrever neles. */
const terminals = new Map<string, Terminal>();

/**
 * Manda um prompt ao agente como se você o colasse e desse Enter: `paste` respeita o
 * bracketed paste do TUI (linhas não viram Enter no meio). O Enter vai depois de uma
 * pausa, como no adaptador do Claude Code (ele ignora um Enter colado junto do texto).
 */
export function typeInto(node: string, text: string): boolean {
  const term = terminals.get(node);
  if (!term) return false;
  term.paste(text);
  setTimeout(() => session.input(node, '\r'), ENTER_AFTER_PASTE_MS);
  term.focus();
  return true;
}

const ENTER_AFTER_PASTE_MS = 400;

/** Cola caminhos de imagem no prompt, sem Enter (você completa o pedido e envia). */
function pasteInto(node: string, paths: string[]): void {
  const term = terminals.get(node);
  if (!term || !paths.length) return;
  term.paste(`${paths.map(quotePath).join(' ')} `);
  term.focus();
}

/** 74312 → "74 mil"; 1234567 → "1,2 mi". */
export function fmtTokens(n: number): string {
  if (n < 1000) return String(n);
  if (n < 1_000_000) return `${Math.round(n / 1000)} mil`;
  return `${(n / 1_000_000).toFixed(1).replace('.', ',')} mi`;
}

const USAGE_KEY = 'regente.usage.';
function readOpen(node: string): boolean {
  try {
    return localStorage.getItem(USAGE_KEY + node) !== '0';
  } catch {
    return true;
  }
}

/** Contexto e tokens do agente (D3): clique abre ou fecha os detalhes; a escolha fica guardada por terminal. */
function UsageChip({ node, usage, compactedAt }: { node: string; usage: NodeUsage; compactedAt?: number | undefined }) {
  const [open, setOpen] = useState(() => readOpen(node));
  const pct = Math.min(100, Math.round((usage.context / usage.limit) * 100));
  const level = pct >= 85 ? 'high' : pct >= 60 ? 'mid' : 'low';
  const toggle = () =>
    setOpen((v) => {
      try {
        localStorage.setItem(USAGE_KEY + node, v ? '0' : '1');
      } catch {
        // sem armazenamento: só nesta sessão
      }
      return !v;
    });
  const detail = [
    `Contexto agora: ${usage.context.toLocaleString('pt-BR')} de ${usage.limit.toLocaleString('pt-BR')} tokens (${pct}%)`,
    `Total desde o início: ${usage.total.toLocaleString('pt-BR')} tokens em ${usage.calls} chamadas`,
    `  entrada ${usage.input.toLocaleString('pt-BR')} · cache lido ${usage.cacheRead.toLocaleString('pt-BR')} · cache criado ${usage.cacheWrite.toLocaleString('pt-BR')} · saída ${usage.output.toLocaleString('pt-BR')}`,
    usage.model ? `Modelo: ${usage.model}` : '',
    compactedAt ? `Compactado sozinho às ${new Date(compactedAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })} (limiar nos MDs do agente)` : '',
    open ? 'Clique para esconder' : 'Clique para mostrar',
  ]
    .filter(Boolean)
    .join('\n');
  return (
    <button className="panel-usage nodrag" data-open={open} data-compacted={compactedAt ? 'true' : undefined} title={detail} aria-label={`Contexto ${pct}%, total ${fmtTokens(usage.total)} tokens`} aria-expanded={open} onClick={toggle}>
      <Icon name="gauge" size={13} />
      {open ? (
        <>
          <span className="usage-bar" data-level={level}>
            <i style={{ width: `${pct}%` }} />
          </span>
          <span className="usage-ctx">
            {pct}% · {fmtTokens(usage.context)}
          </span>
          <span className="usage-total">total {fmtTokens(usage.total)}</span>
        </>
      ) : (
        <span>{pct}%</span>
      )}
    </button>
  );
}
