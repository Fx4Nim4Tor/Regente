/**
 * Layout preso da página de um portal de navegador (H3).
 *
 * O zoom do workspace não pode mudar as proporções da página: ela se comporta como uma imagem do
 * workspace, com o mesmo layout em qualquer zoom. Para isso, duas coisas vão juntas, na mesma tarefa
 * do processo principal:
 *
 * - o zoom nativo da página (`setZoomFactor`) = zoom do workspace. É ele que mantém os menus nativos
 *   (lista do select, calendário) no lugar e no tamanho certos (G1); a escala do DevTools não faz isso;
 * - o tamanho do layout preso pelo protocolo do DevTools (`Emulation.setDeviceMetricsOverride`). A trava
 *   é em px de tela, então vai como `largura × zoom`: o layout em CSS fica `largura` px, e o tamanho
 *   real do `<webview>` (que muda em outro quadro, no renderer) deixa de mexer nele.
 *
 * Antes (G1/H1) o layout dependia do tamanho do webview ÷ zoom, e os dois chegavam à página em quadros
 * diferentes: ao assentar o zoom ela refazia o layout numa largura errada (podia virar a versão de
 * celular). O H2 mudava a largura de propósito. Agora o layout só muda se o nó for redimensionado.
 */
import type { WebContents } from 'electron';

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

const apply = (wc: WebContents, v: PortalView) => {
  // A trava é em px inteiros de tela. O zoom é ajustado (menos de 0,1%) para `largura × zoom` dar um
  // inteiro exato: assim a largura em CSS é sempre `largura`, sem variar 1 px de um zoom para outro.
  const screenW = Math.max(1, Math.round(v.width * v.scale));
  const zoom = screenW / v.width;
  wc.setZoomFactor(zoom);
  return cdp(wc, 'Emulation.setDeviceMetricsOverride', {
    width: screenW,
    height: Math.max(1, Math.round(v.height * zoom)),
    deviceScaleFactor: 0,
    mobile: false,
  });
};

/** Prende o layout da página no tamanho do nó, no zoom do workspace; `null` solta. */
export async function setPortalView(wc: WebContents, v: PortalView | null): Promise<void> {
  if (!v) {
    views.delete(wc);
    await cdp(wc, 'Emulation.clearDeviceMetricsOverride');
    return;
  }
  const clean = { width: Math.max(1, Math.round(v.width)), height: Math.max(1, Math.round(v.height)), scale: v.scale };
  views.set(wc, clean);
  await apply(wc, clean);
}

/** Volta ao layout preso do portal depois que um agente usou outro tamanho (`viewport reset`). */
export async function restorePortalView(wc: WebContents): Promise<boolean> {
  const v = views.get(wc);
  if (!v) return false;
  await apply(wc, v);
  return true;
}

/** O modo celular troca a emulação inteira: o portal deixa de ter layout preso até voltar. */
export function forgetPortalView(wc: WebContents): void {
  views.delete(wc);
}
