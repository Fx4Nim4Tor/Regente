/**
 * Layout preso da página de um portal de navegador (H3).
 *
 * O zoom do workspace não pode mudar as proporções da página: ela se comporta como uma imagem do
 * workspace, com o mesmo layout em qualquer zoom. Tudo vai numa mensagem só do protocolo do DevTools
 * (`Emulation.setDeviceMetricsOverride`):
 *
 * - `width × height`: o layout da página, em px CSS = o corpo do nó. O zoom do Chromium fica em 1,
 *   então px CSS = px de tela e o tamanho real do `<webview>` não mexe no layout;
 * - `scale`: o zoom do workspace, só no desenho da página;
 * - `screenWidth × screenHeight`: a tela de verdade. Sem isso a "tela" emulada teria o tamanho do
 *   portal, e o sistema empurrava a lista do `<select>` para dentro dela (abria longe do campo).
 *
 * Tentativas anteriores e por que não ficaram:
 * - G1/H1: zoom do Chromium = zoom do workspace e layout = tamanho do webview ÷ zoom. Os dois chegam à
 *   página em quadros diferentes, e ao assentar ela refazia o layout numa largura errada;
 * - H2: largura da página mudava com o zoom, de propósito;
 * - zoom do Chromium + esta trava: o zoom e a trava ainda chegam separados (~2% das trocas tinham um
 *   quadro com layout errado), e abaixo de 25% o Chromium não aceita o zoom.
 *
 * Com a escala do DevTools, a lista do `<select>` abre no tamanho normal do sistema (não acompanha o
 * zoom), como no modo dispositivo do Chrome.
 */
import { BrowserWindow, screen, type WebContents } from 'electron';

export interface PortalView {
  /** Largura e altura do layout da página, em px CSS (o corpo do nó). */
  width: number;
  height: number;
  /** Zoom do workspace. */
  scale: number;
}

const views = new WeakMap<WebContents, PortalView>();

/** Registro de diagnóstico (`<raiz>/run/portal-view.log`): trava aplicada e o que a página vê. */
let log: (line: string) => void = () => {};
export function setPortalViewLog(fn: (line: string) => void): void {
  log = fn;
}

const cdp = (wc: WebContents, method: string, params: Record<string, unknown> = {}): Promise<unknown> => {
  if (!wc.debugger.isAttached()) wc.debugger.attach('1.3');
  return wc.debugger.sendCommand(method, params);
};

/** Última trava aplicada, para não mexer na página quando nada mudou. */
const applied = new WeakMap<WebContents, string>();
/** Se o último pedido foi com a escala ligeiramente mudada (para forçar). */
const nudge = new WeakMap<WebContents, boolean>();

/**
 * `force`: a página perdeu a trava, mas o Chromium ainda guarda o último pedido e ignora um igual;
 * a escala vai um tiquinho diferente (invisível) para ele aplicar de novo.
 */
const apply = async (wc: WebContents, v: PortalView, force = false) => {
  const d = screen.getPrimaryDisplay().size;
  const key = `${v.width}|${v.height}|${v.scale}|${d.width}x${d.height}`;
  // O Chromium reaplica o zoom guardado por site ao trocar de página: zerar sempre que preciso.
  const factor = wc.getZoomFactor();
  if (Math.abs(factor - 1) > 1e-6) {
    log(`wc${wc.id} zoom do Chromium era ${factor}: volta a 1`);
    wc.setZoomFactor(1);
  } else if (applied.get(wc) === key) return;
  log(`wc${wc.id} aplica ${v.width}x${v.height} escala ${v.scale.toFixed(3)}${force ? ' (forçado)' : ''}`);
  nudge.set(wc, force ? !nudge.get(wc) : false);
  agentSized.delete(wc); // o tamanho que um agente tinha posto deixa de valer
  await cdp(wc, 'Emulation.setDeviceMetricsOverride', {
    width: v.width,
    height: v.height,
    deviceScaleFactor: 0,
    mobile: false,
    scale: nudge.get(wc) ? v.scale * (1 + 1e-6) : v.scale,
    screenWidth: d.width,
    screenHeight: d.height,
  });
  applied.set(wc, key);
  await painted(wc);
};

/**
 * Espera a página desenhar já com a trava nova (dois quadros dela), para quem cobriu a troca com uma
 * imagem saber quando pode descobrir. Com limite: uma página escondida pode não desenhar.
 */
const painted = (wc: WebContents) =>
  Promise.race([
    cdp(wc, 'Runtime.evaluate', { expression: 'new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(1))))', awaitPromise: true }).catch(() => {}),
    new Promise((r) => setTimeout(r, 600)),
  ]);

/** Prende o layout da página no tamanho do nó e desenha no zoom do workspace; `null` solta. */
export async function setPortalView(wc: WebContents, v: PortalView | null): Promise<void> {
  if (!v) {
    views.delete(wc);
    applied.delete(wc);
    await cdp(wc, 'Emulation.clearDeviceMetricsOverride');
    return;
  }
  const clean = { width: Math.max(1, Math.round(v.width)), height: Math.max(1, Math.round(v.height)), scale: v.scale };
  views.set(wc, clean);
  watch(wc);
  await apply(wc, clean);
  // A trava às vezes se perde logo depois de o webview mudar de tamanho: confere cedo.
  schedule(wc);
}

/** Volta ao layout preso do portal depois que um agente usou outro tamanho (`viewport reset`). */
export async function restorePortalView(wc: WebContents): Promise<boolean> {
  agentSized.delete(wc);
  const v = views.get(wc);
  if (!v) return false;
  applied.delete(wc);
  await apply(wc, v);
  schedule(wc);
  return true;
}

/** Um agente pôs a página noutro tamanho (`regente browser viewport`): a conferência não desfaz. */
export function agentSizedPortalView(wc: WebContents): void {
  agentSized.add(wc);
  applied.delete(wc);
}
const agentSized = new WeakSet<WebContents>();

/** O modo celular troca a emulação inteira: o portal deixa de ter layout preso até voltar. */
export function forgetPortalView(wc: WebContents): void {
  views.delete(wc);
  applied.delete(wc);
}

/**
 * Quando a trava é conferida na própria página, contando de cada mudança (tamanho, navegação, janela
 * que volta a aparecer). Depois do último, nada roda até a próxima mudança: cada conferência é um
 * `Runtime.evaluate` pelo DevTools, e conferir sempre pesava em máquina fraca (B3).
 */
const CHECK_AT_MS = [150, 500, 1000, 2000, 5000];
const timers = new WeakMap<WebContents, ReturnType<typeof setTimeout>[]>();
/** Portais vivos (para conferir de novo quando a janela deles volta a aparecer). */
const live = new Set<WebContents>();
const windows = new WeakSet<BrowserWindow>();

const hostWindow = (wc: WebContents): BrowserWindow | null => {
  const host = wc.hostWebContents;
  return host && !host.isDestroyed() ? BrowserWindow.fromWebContents(host) : null;
};

/** Janela minimizada ou escondida na bandeja: a página não aparece e não há o que conferir. */
const hidden = (wc: WebContents): boolean => {
  const w = hostWindow(wc);
  return !!w && (w.isDestroyed() || !w.isVisible() || w.isMinimized());
};

/** (Re)começa a série de conferências do portal; com a janela escondida, nenhuma. */
function schedule(wc: WebContents): void {
  for (const t of timers.get(wc) ?? []) clearTimeout(t);
  timers.delete(wc);
  if (wc.isDestroyed() || !views.has(wc) || hidden(wc)) return;
  timers.set(
    wc,
    CHECK_AT_MS.map((ms) => setTimeout(() => !wc.isDestroyed() && !hidden(wc) && void check(wc).catch(() => {}), ms)),
  );
}

/**
 * Confere na página se a trava ainda vale (largura e altura do layout = as do nó) e reaplica se não.
 * A emulação do DevTools às vezes se perde sem aviso; sem ela a página caía no tamanho real do
 * webview (minúsculo com o zoom afastado: layout de celular e tudo grande, com barras de rolagem) e
 * só voltava no próximo zoom, porque a trava "aplicada" ficava guardada.
 */
async function check(wc: WebContents): Promise<void> {
  // Uma conferência por vez (duas forçando juntas desfariam a escala mudada uma da outra).
  if (checking.has(wc)) return;
  checking.add(wc);
  try {
    await checkNow(wc);
  } finally {
    checking.delete(wc);
  }
}
const checking = new WeakSet<WebContents>();

async function checkNow(wc: WebContents): Promise<void> {
  const v = views.get(wc);
  if (!v || agentSized.has(wc) || wc.isDestroyed() || !applied.has(wc)) return;
  const r = (await Promise.race([
    cdp(wc, 'Runtime.evaluate', {
      expression: '[innerWidth, innerHeight, Math.round(visualViewport.width), Math.round(visualViewport.height), visualViewport.scale, devicePixelRatio, outerWidth, outerHeight].join(" ")',
      returnByValue: true,
    }).catch((e: Error) => ({ error: e.message })),
    new Promise((res) => setTimeout(res, 500, { error: 'sem resposta em 500 ms' })),
  ])) as { result?: { value?: unknown }; error?: string };
  const seen = typeof r.result?.value === 'string' ? r.result.value : `erro: ${r.error ?? '?'}`;
  const want = `${v.width}x${v.height} escala ${v.scale.toFixed(3)}`;
  if (lastSeen.get(wc) !== `${seen}|${want}`) {
    lastSeen.set(wc, `${seen}|${want}`);
    // O lado da janela: zoom, zoom assentado, tamanho do webview e se há cópia cobrindo.
    const host = wc.hostWebContents;
    const ui = host
      ? await host
          .executeJavaScript(
            `[...document.querySelectorAll('.portal-box')].map((b) => { const w = b.querySelector('webview'); const r = w ? w.getBoundingClientRect() : null; return (w && w.getWebContentsId && w.getWebContentsId() === ${wc.id} ? '*' : '') + 'zoom=' + (+b.dataset.zoom).toFixed(3) + ' assentado=' + (+b.dataset.settledZoom).toFixed(3) + ' webview=' + (r ? Math.round(r.width) + 'x' + Math.round(r.height) : '-') + ' capa=' + !!b.querySelector('.portal-cover') + ' host=' + (b.firstElementChild ? b.firstElementChild.getAttribute('style') : ''); }).join(' | ')`,
          )
          .catch((e: Error) => `erro: ${e.message}`)
      : '-';
    log(`wc${wc.id} janela: ${ui}`);
    log(`wc${wc.id} página vê [inner WxH, visual WxH, escala visual, dpr, outer WxH] = ${seen}; trava ${want}; zoom do Chromium ${wc.getZoomFactor()}`);
  }
  if (seen.startsWith('erro') || views.get(wc) !== v) return;
  // Com a tela a 125% o tamanho da página arredonda (1961 vira 1962): tolera 2 px.
  const [iw = 0, ih = 0] = seen.split(' ').map(Number);
  if (Math.abs(iw - v.width) <= 2 && Math.abs(ih - v.height) <= 2) return;
  log(`wc${wc.id} trava perdida (página ${iw}x${ih}): reaplica`);
  applied.delete(wc);
  await apply(wc, v, true);
}

const lastSeen = new WeakMap<WebContents, string>();
const watched = new WeakSet<WebContents>();

/**
 * Ao trocar de página o Chromium reaplica o zoom que guarda por site (versões anteriores do Regente
 * gravaram lá o zoom do workspace). Reaplicamos daqui mesmo, sem depender dos eventos do renderer.
 * Depois de cada navegação, e quando a janela volta a aparecer, a trava é conferida na página
 * algumas vezes (`schedule`).
 */
function watch(wc: WebContents): void {
  if (watched.has(wc)) return;
  watched.add(wc);
  const again = () => {
    const v = views.get(wc);
    if (!v || agentSized.has(wc)) return;
    applied.delete(wc);
    void apply(wc, v).catch(() => {});
    schedule(wc);
  };
  wc.on('did-navigate', again);
  wc.on('did-navigate-in-page', again);
  wc.on('did-finish-load', again);
  live.add(wc);
  wc.once('destroyed', () => {
    live.delete(wc);
    for (const t of timers.get(wc) ?? []) clearTimeout(t);
    timers.delete(wc);
  });
  const win = hostWindow(wc);
  if (win && !windows.has(win)) {
    windows.add(win);
    const shown = () => {
      for (const p of live) if (!p.isDestroyed() && hostWindow(p) === win) schedule(p);
    };
    win.on('show', shown);
    win.on('restore', shown);
  }
  wc.debugger.on('detach', (_e, reason) => log(`wc${wc.id} debugger desligado: ${reason}`));
}
