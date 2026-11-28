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
import { nativeImage, screen, type WebContents } from 'electron';

export interface PortalView {
  /** Largura e altura do layout da página, em px CSS (o corpo do nó). */
  width: number;
  height: number;
  /** Zoom do workspace. */
  scale: number;
}

const views = new WeakMap<WebContents, PortalView>();

const cdp = (wc: WebContents, method: string, params: Record<string, unknown> = {}): Promise<unknown> => {
  if (!wc.debugger.isAttached()) wc.debugger.attach('1.3');
  return wc.debugger.sendCommand(method, params);
};

/** Última trava aplicada, para não mexer na página quando nada mudou. */
const applied = new WeakMap<WebContents, string>();

const apply = async (wc: WebContents, v: PortalView) => {
  const d = screen.getPrimaryDisplay().size;
  const key = `${v.width}|${v.height}|${v.scale}|${d.width}x${d.height}`;
  // O Chromium reaplica o zoom guardado por site ao trocar de página: zerar sempre que preciso.
  if (Math.abs(wc.getZoomFactor() - 1) > 1e-6) wc.setZoomFactor(1);
  else if (applied.get(wc) === key) return;
  await cdp(wc, 'Emulation.setDeviceMetricsOverride', {
    width: v.width,
    height: v.height,
    deviceScaleFactor: 0,
    mobile: false,
    scale: v.scale,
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
}

/** Volta ao layout preso do portal depois que um agente usou outro tamanho (`viewport reset`). */
export async function restorePortalView(wc: WebContents): Promise<boolean> {
  const v = views.get(wc);
  if (!v) return false;
  applied.delete(wc);
  await apply(wc, v);
  return true;
}

/**
 * Print da página em tamanho real (H14), com o workspace em qualquer zoom: o DevTools desenha a
 * área do layout numa escala que dá a resolução de 100%, sem mexer no que aparece na tela.
 * Confere o tamanho que saiu e, se a escala do zoom tiver reduzido, pede de novo na escala certa.
 */
export async function capturePortalSharp(wc: WebContents): Promise<string> {
  const v = views.get(wc);
  const size = v ?? ((await cdp(wc, 'Runtime.evaluate', { expression: '({ width: innerWidth, height: innerHeight })', returnByValue: true })) as { result: { value: { width: number; height: number } } }).result.value;
  const want = Math.round(size.width * screen.getPrimaryDisplay().scaleFactor);
  const shoot = async (scale: number) =>
    ((await cdp(wc, 'Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: size.width, height: size.height, scale } })) as { data: string }).data;
  let data = await shoot(1);
  const got = nativeImage.createFromBuffer(Buffer.from(data, 'base64')).getSize().width;
  if (got > 0 && Math.abs(got - want) > 2) data = await shoot(Math.min(8, want / got));
  return data;
}

/** O modo celular troca a emulação inteira: o portal deixa de ter layout preso até voltar. */
export function forgetPortalView(wc: WebContents): void {
  views.delete(wc);
  applied.delete(wc);
}

const watched = new WeakSet<WebContents>();

/**
 * Ao trocar de página o Chromium reaplica o zoom que guarda por site (versões anteriores do Regente
 * gravaram lá o zoom do workspace). Reaplicamos daqui mesmo, sem depender dos eventos do renderer.
 */
function watch(wc: WebContents): void {
  if (watched.has(wc)) return;
  watched.add(wc);
  const again = () => {
    const v = views.get(wc);
    if (v) void apply(wc, v).catch(() => {});
  };
  wc.on('did-navigate', again);
  wc.on('did-navigate-in-page', again);
  wc.on('did-finish-load', again);
}
