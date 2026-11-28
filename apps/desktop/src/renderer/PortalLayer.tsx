/**
 * Navegadores do canvas em pixels de tela (G1), como os terminais (`TerminalLayer`).
 *
 * Antes o `<webview>` ficava dentro do nó do xyflow, escalado por CSS (`transform: scale` do zoom do
 * canvas). O Chromium não sabe desse `scale` e desenha as janelinhas nativas da página (lista do
 * `<select>`, calendário, cor, menu, tooltips) onde a página estaria sem ele: fora do portal. Aqui o
 * webview fica no tamanho real em que aparece, e o Chromium sabe onde ela está.
 *
 * O zoom do workspace nunca muda as proporções da página (H3): ela se comporta como uma imagem do
 * workspace. O processo principal (`setPortalView`, em `main/browser/portal-view.ts`) prende o layout
 * no tamanho do nó e desenha a página na escala do zoom, tudo numa mensagem só do DevTools; o tamanho
 * real do webview, que muda aqui, não mexe no layout. (Antes, ao assentar o zoom, a página refazia o
 * layout por um instante numa largura errada, às vezes a de celular.)
 *
 * Durante um gesto de zoom vale um `scale` provisório por CSS; quando o zoom para, escala da página e
 * tamanho real do webview são trocados uma vez (redesenhar a página a cada quadro pesaria).
 *
 * Portais de outro workspace continuam montados (a página segue viva para os agentes), invisíveis.
 */
import { createElement, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type RefObject } from 'react';
import { PORTAL_DEVICES, normalizeWebUrl as normalizeUrl, type PortalCommand, type PortalDevice } from '@regente/protocol';
import type { Stacking } from './canvas-layout.ts';
import { PORTAL_BODY_INSET, PORTAL_H, PORTAL_W, type PortalFlowNode } from './PortalNode.tsx';
import { registerSharpShot, registerView, setPortalUi, usePortalUi, wirePortalEvents, type WebviewEl } from './portal-store.ts';
import { session } from './session.ts';

const PARTITION = 'persist:regente-portal';
/** Mesmo tempo dos terminais: escala e tamanho real do webview são trocados quando o gesto para. */
const ZOOM_SETTLE_MS = 150;

/** Como um Chrome comum: sem o nome do app nem "Electron/…" (alguns sites estranham). */
const DESKTOP_UA = navigator.userAgent.replace(/\s(?:@regente\/desktop|regente|Electron)\/\S+/gi, '');

interface Props {
  flow: PortalFlowNode;
  x: number;
  y: number;
  zoom: number;
  stack: Stacking | undefined;
  onFocus: (id: string, additive: boolean) => void;
}

export function PortalView({ flow, x, y, zoom, stack, onFocus }: Props) {
  const p = flow.data.portal;
  const id = p.id;
  const view = useRef<WebviewEl | null>(null);
  const ready = useRef(false);
  const [settled, setRz] = useState(zoom); // zoom assentado do workspace: a escala com que a página é desenhada
  // Print (H15): por um instante a página desenha em 100% (webview no tamanho do layout, encolhido por CSS).
  const [hold, setHold] = useState(false);
  const rz = hold ? 1 : settled;
  const held = useRef<(() => void) | null>(null);
  const boxEl = useRef<HTMLDivElement>(null);
  // Cópia da tela por cima do portal enquanto a escala nova assenta (H5).
  const [cover, setCover] = useState<string | null>(null);
  // O endereço inicial é lido uma vez: depois quem navega é o próprio webview.
  const [initialSrc] = useState(p.url);
  const ui = usePortalUi(id);

  const dev = PORTAL_DEVICES[p.device];
  const mobile = dev.mobile;
  const [dw, dh] = p.landscape ? [dev.height, dev.width] : [dev.width, dev.height];
  const w = (flow.width ?? PORTAL_W) - PORTAL_BODY_INSET.x * 2;
  const h = (flow.height ?? PORTAL_H) - PORTAL_BODY_INSET.top - PORTAL_BODY_INSET.bottom;
  const fit = mobile ? Math.min(1, (w - 24) / (dw + 16), (h - 24) / (dh + 16)) : 1;

  useEffect(wirePortalEvents, []);

  // Valores atuais para os eventos do webview, que vivem mais que um render.
  const now = useRef({ w, h, rz, mobile });
  now.current = { w, h, rz, mobile };

  /**
   * Prende o layout da página no tamanho do nó (`w × h` px CSS) e desenha na escala `scale` (H3). O
   * processo principal também reaplica a cada navegação. No modo celular quem manda é a emulação do
   * aparelho (tela de tamanho fixo, escalada por CSS) e o zoom da página fica em 1.
   */
  const applyView = async (scale = now.current.rz) => {
    const v = view.current;
    if (!v || !ready.current) return;
    try {
      if (now.current.mobile) {
        if (Math.abs(v.getZoomFactor() - 1) > 0.001) v.setZoomFactor(1);
      } else await window.regente.setPortalView(v.getWebContentsId(), now.current.w, now.current.h, scale);
    } catch {
      // webview ainda sem página
    }
  };

  // Eventos do webview: endereço e título vão ao daemon (guardar, mostrar aos agentes).
  useEffect(() => {
    const v = view.current;
    if (!v) return undefined;
    registerView(id, v);
    const sync = () => {
      try {
        setPortalUi(id, { back: v.canGoBack(), forward: v.canGoForward() });
      } catch {
        // ainda sem página
      }
    };
    const onNav = (e: Event) => {
      const url = (e as Event & { url: string }).url;
      if ((e as { isMainFrame?: boolean }).isMainFrame === false) return;
      sync();
      // O zoom do Chromium é por site: uma página de outro endereço nasce no zoom guardado dele.
      void applyView();
      // A página em branco "navega" de novo ao trocar o user agent; isso não pode apagar o
      // endereço que você está digitando.
      if (url === 'about:blank') return;
      setPortalUi(id, { url });
      if (/^https?:\/\//i.test(url)) session.request('portal.update', { portal: id, url }).catch(() => {});
    };
    const onTitle = (e: Event) => {
      const title = String((e as Event & { title: string }).title ?? '').slice(0, 200);
      if (title) session.request('portal.update', { portal: id, title }).catch(() => {});
    };
    const onReady = () => {
      if (!ready.current) {
        ready.current = true;
        setLive(true);
        // O user agent já veio no atributo; aqui só a tela de celular, sem recarregar (recarregar a
        // página em branco roubava o foco de quem estava digitando o endereço).
        if (PORTAL_DEVICES[p.device].mobile) void window.regente.setPortalDevice(v.getWebContentsId(), p.device, p.landscape).catch(() => false);
      }
      void applyView();
      sync();
    };
    const start = () => setPortalUi(id, { loading: true });
    const stop = () => {
      setPortalUi(id, { loading: false });
      sync();
    };
    const focus = () => onFocus(id, false);
    // Tela cheia de um vídeo: fica no tamanho do portal (a janela do app não vira tela cheia).
    const fullscreen = () => {
      if (document.fullscreenElement === v) void document.exitFullscreen().catch(() => {});
    };
    v.addEventListener('did-navigate', onNav);
    v.addEventListener('did-navigate-in-page', onNav);
    v.addEventListener('page-title-updated', onTitle);
    v.addEventListener('dom-ready', onReady);
    v.addEventListener('did-start-loading', start);
    v.addEventListener('did-stop-loading', stop);
    v.addEventListener('focus', focus);
    v.addEventListener('enter-html-full-screen', fullscreen);
    document.addEventListener('fullscreenchange', fullscreen);
    if (p.url !== 'about:blank') setPortalUi(id, { url: p.url });
    return () => {
      v.removeEventListener('did-navigate', onNav);
      v.removeEventListener('did-navigate-in-page', onNav);
      v.removeEventListener('page-title-updated', onTitle);
      v.removeEventListener('dom-ready', onReady);
      v.removeEventListener('did-start-loading', start);
      v.removeEventListener('did-stop-loading', stop);
      v.removeEventListener('focus', focus);
      v.removeEventListener('enter-html-full-screen', fullscreen);
      document.removeEventListener('fullscreenchange', fullscreen);
      registerView(id, null);
    };
    // Registrado uma vez por portal; aparelho e giro são tratados abaixo.
  }, [id]);

  // Pasta de downloads deste navegador (H8): o processo principal salva nela sem perguntar.
  const downloads = flow.data.downloads ?? null;
  const [live, setLive] = useState(false);
  useEffect(() => {
    const v = view.current;
    if (!v || !live) return;
    try {
      void window.regente.setPortalDownloads(v.getWebContentsId(), downloads).catch(() => false);
    } catch {
      // ainda sem página
    }
  }, [downloads, live]);

  // Trocou o aparelho ou girou: user agent, tela de celular e recarrega.
  const applied = useRef(`${p.device}|${p.landscape}`);
  useEffect(() => {
    const key = `${p.device}|${p.landscape}`;
    const v = view.current;
    if (!v || !ready.current || applied.current === key) return;
    applied.current = key;
    void applyDevice(v, p.device, p.landscape).then(() => applyView());
  }, [p.device, p.landscape]);

  // Zoom parou: assenta uma vez (redesenhar a página a cada quadro do gesto pesaria).
  // Sem piscar (H5): o tamanho do webview muda aqui na hora, mas a página só se redesenha na escala
  // nova uns 150-200 ms depois, no processo dela; nesse meio ela aparecia maior e cortada. Então,
  // antes de trocar, a imagem que já está na tela (certa) é copiada da janela e fica por cima até a
  // página confirmar que desenhou na escala nova.
  useEffect(() => {
    if (zoom === settled || hold) return undefined;
    let gone = false;
    const t = setTimeout(async () => {
      const box = boxEl.current;
      if (box && ready.current && !mobile && !flow.hidden) {
        const r = box.getBoundingClientRect();
        const img = await window.regente.captureRegion(r.left, r.top, r.width, r.height).catch(() => null);
        if (gone) return;
        if (img) {
          // A cópia tem de estar na tela antes da troca: decodifica, mostra e espera um quadro.
          const pic = new Image();
          pic.src = img;
          await pic.decode().catch(() => {});
          if (gone) return;
          setCover(img);
          await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
          if (gone) return setCover(null);
        }
      }
      if (!gone) setRz(zoom);
    }, ZOOM_SETTLE_MS);
    return () => {
      gone = true;
      clearTimeout(t);
    };
  }, [zoom, settled, hold, mobile, flow.hidden]);
  // Zoom assentado ou nó redimensionado: escala e layout preso, antes da pintura. O layout só muda
  // quando o nó muda de tamanho (como uma janela); o zoom, nunca. Quando a página confirma que já
  // desenhou na escala nova, a cópia sai (dois quadros depois, para a tela já ter a página nova).
  useLayoutEffect(() => {
    let alive = true;
    void applyView(rz).finally(() => {
      if (alive) requestAnimationFrame(() => requestAnimationFrame(() => alive && setCover(null)));
      // O print esperava a página desenhar em 100%.
      if (alive && held.current) {
        const go = held.current;
        held.current = null;
        requestAnimationFrame(() => requestAnimationFrame(go));
      }
    });
    return () => {
      alive = false;
    };
  }, [rz, w, h, mobile]);
  // Garantia: a cópia nunca fica presa por cima da página.
  useEffect(() => {
    if (!cover) return undefined;
    const t = setTimeout(() => setCover(null), 1500);
    return () => clearTimeout(t);
  }, [cover]);

  // Print em tamanho real (H15): segura em 100%, tira o print do webview e solta.
  useEffect(() => {
    registerSharpShot(id, async () => {
      const v = view.current;
      if (!v || !ready.current || now.current.mobile) throw new Error('sem página');
      // Já em 100%: o webview já tem o tamanho do layout.
      if (now.current.rz === 1) return window.regente.capturePortal(v.getWebContentsId());
      await new Promise<void>((resolve) => {
        held.current = resolve;
        setHold(true);
      });
      try {
        return await window.regente.capturePortal(v.getWebContentsId());
      } finally {
        setHold(false);
      }
    });
    return () => registerSharpShot(id, null);
  }, [id]);

  // Comandos dos agentes (regente browser … e regente portal …). A camada fica sempre montada,
  // mesmo com o workspace do portal fechado, então valem sempre.
  useEffect(
    () =>
      session.onPortalCommand(id, async (c: PortalCommand) => {
        const v = view.current;
        if (!v) return { ok: false, output: 'the browser is not open' };
        let script = toScript(c);
        if (!ready.current) {
          // Ainda sem página (o webview nem ligou): só abrir faz sentido, pelo atributo src
          // (loadURL ainda lançaria). O resto do roteiro roda depois.
          const first = parseOpen(script);
          if (!first) return { ok: false, output: 'the browser has no page yet; start with: open <url>' };
          const url = normalizeUrl(first.url);
          if (!url) return { ok: false, output: 'only http:// and https:// addresses' };
          v.src = url;
          const loaded = await new Promise<boolean>((resolve) => {
            const t = setTimeout(() => resolve(false), 20_000);
            v.addEventListener('dom-ready', () => (clearTimeout(t), resolve(true)), { once: true });
          });
          if (!loaded) return { ok: false, output: 'the page did not load in 20 s' };
          script = first.rest || 'read';
        }
        // Captura do comando antigo `regente portal X screenshot`: o daemon espera só o base64.
        if (c.cmd === 'screenshot') return { ok: true, output: await window.regente.capturePortal(v.getWebContentsId()) };
        return window.regente.browserExec(v.getWebContentsId(), script, c.cmd === 'browser' && !!c.quiet);
      }),
    [id],
  );

  const boxStyle: CSSProperties = {
    left: x + (flow.position.x + PORTAL_BODY_INSET.x) * zoom,
    top: y + (flow.position.y + PORTAL_BODY_INSET.top) * zoom,
    width: w * zoom,
    height: h * zoom,
    zIndex: stack?.z,
    clipPath: stack?.clip,
  };
  // Navegador comum: o webview no tamanho real do zoom assentado (rz), com o layout preso em `w × h`;
  // escalado por CSS só durante o gesto. Celular antigo: moldura de tamanho fixo, escalada por CSS.
  const hostStyle: CSSProperties = mobile
    ? { width: dw + 16, height: dh + 16, transform: `scale(${fit * zoom}) translate(-50%, -50%)` }
    : // Print (H16): em tamanho real e sem escala do CSS (embaixo da imagem que cobre o portal, cortado
      // pela caixa): com escala, o Chromium desenhava a página na resolução encolhida e o print borrava.
      hold
      ? { width: w, height: h }
      : { width: w * rz, height: h * rz, transform: zoom === rz ? '' : `scale(${zoom / rz})` };

  const webview = createElement('webview', {
    ref: view,
    src: initialSrc,
    partition: PARTITION,
    className: 'portal-view',
    useragent: mobile ? dev.ua : DESKTOP_UA,
    style: mobile ? { width: dw, height: dh } : { width: '100%', height: '100%' },
  });

  return (
    <div ref={boxEl} className={`term-box portal-box${mobile ? ' device' : ''}${flow.hidden ? ' offstage' : ''}`} data-portal-view={id} data-settled-zoom={rz} data-zoom={zoom} style={boxStyle}>
      {/* Mesma estrutura nos dois modos: trocar o pai do <webview> o recriaria (e a página se perderia). */}
      <div className={mobile ? 'portal-host portal-frame phone' : 'portal-host'} style={hostStyle}>
        {webview}
      </div>
      {cover && <img className="portal-cover" src={cover} alt="" aria-hidden="true" />}
      {ui.find.open && <FindBar id={id} view={view} matches={ui.find} />}
      {ui.notice && (
        <div className="portal-notice" role="status">
          {ui.notice}
        </div>
      )}
    </div>
  );
}

/** Busca na página (Ctrl+F), como num navegador. */
function FindBar({ id, view, matches }: { id: string; view: RefObject<WebviewEl | null>; matches: { active: number; matches: number } }) {
  const [text, setText] = useState('');
  const last = useRef('');
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => input.current?.focus(), []);
  const wc = () => view.current?.getWebContentsId();
  const find = (forward: boolean) => {
    const c = wc();
    if (c === undefined || !text) return;
    void window.regente.portal.find(c, text, forward, last.current === text);
    last.current = text;
  };
  const close = () => {
    const c = wc();
    if (c !== undefined) void window.regente.portal.stopFind(c);
    setPortalUi(id, { find: { open: false, active: 0, matches: 0 } });
    view.current?.focus();
  };
  return (
    <div className="portal-find" role="search">
      <input
        ref={input}
        aria-label="Buscar na página"
        placeholder="Buscar na página"
        value={text}
        spellCheck={false}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === 'Enter') {
            e.preventDefault();
            find(!e.shiftKey);
          } else if (e.key === 'Escape') {
            e.preventDefault();
            close();
          }
        }}
      />
      <span className="portal-find-count">{text && last.current === text ? `${matches.active}/${matches.matches}` : ''}</span>
      <button type="button" className="icon-btn" title="Anterior (Shift+Enter)" aria-label="Anterior" onClick={() => find(false)}>
        ↑
      </button>
      <button type="button" className="icon-btn" title="Próximo (Enter)" aria-label="Próximo" onClick={() => find(true)}>
        ↓
      </button>
      <button type="button" className="icon-btn" title="Fechar (Esc)" aria-label="Fechar a busca" onClick={close}>
        ×
      </button>
    </div>
  );
}

/**
 * Trocou o aparelho: o processo principal troca o user agent, liga/desliga a tela de celular e
 * recarrega, nessa ordem (a página já nasce com a largura e o user agent certos).
 */
async function applyDevice(v: WebviewEl, device: PortalDevice, landscape: boolean): Promise<void> {
  await window.regente.setPortalDevice(v.getWebContentsId(), device, landscape, true).catch(() => false);
}

/** Aspas para o roteiro (o mesmo formato de `quoteArgs` no processo principal). */
const q = (s: string) => `"${s.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n')}"`;

/**
 * Tudo vira um roteiro rodado no processo principal pelo CDP (F3); os comandos antigos de
 * `regente portal` também (seletor CSS vira o alvo `css:`).
 */
function toScript(c: PortalCommand): string {
  switch (c.cmd) {
    case 'browser':
    case 'android':
      return c.script;
    case 'open':
      return `open ${q(c.url)}`;
    case 'read':
      return 'read --all';
    case 'url':
    case 'back':
    case 'screenshot':
      return c.cmd;
    case 'click':
      return `click ${q(`css:${c.selector}`)}`;
    case 'type':
      return `type ${q(`css:${c.selector}`)} ${q(c.text)}`;
  }
}

/** `open <url>` no começo do roteiro (e o resto). */
function parseOpen(script: string): { url: string; rest: string } | null {
  const m = script.trim().match(/^(?:open|goto)\s+(?:"([^"]+)"|'([^']+)'|([^\s;]+))\s*(?:[;\n]\s*([\s\S]*))?$/i);
  if (!m) return null;
  return { url: (m[1] ?? m[2] ?? m[3] ?? '').trim(), rest: (m[4] ?? '').trim() };
}
