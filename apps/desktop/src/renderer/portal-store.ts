/**
 * Estado dos navegadores (G1). O `<webview>` mora na camada de tela (`PortalLayer`), fora do nó do
 * xyflow; o cabeçalho (endereço, voltar, recarregar) fica no nó. Os dois se falam por aqui.
 */
import { useSyncExternalStore } from 'react';
import type { PortalEvent } from './session.ts';

/** O que o app usa do `<webview>` do Electron. */
export interface WebviewEl extends HTMLElement {
  src: string;
  loadURL(url: string): Promise<void>;
  getURL(): string;
  getTitle(): string;
  canGoBack(): boolean;
  canGoForward(): boolean;
  goBack(): void;
  goForward(): void;
  reload(): void;
  stop(): void;
  setZoomFactor(factor: number): void;
  getZoomFactor(): number;
  executeJavaScript(code: string): Promise<unknown>;
  insertText(text: string): Promise<void>;
  getWebContentsId(): number;
}

export interface PortalUi {
  /** Endereço atual (vazio na página em branco). */
  url: string;
  loading: boolean;
  back: boolean;
  forward: boolean;
  /** Barra de busca aberta, e o resultado. */
  find: { open: boolean; active: number; matches: number };
  /** Aviso curto (download bloqueado…), some sozinho. */
  notice: string | null;
}

const EMPTY: PortalUi = { url: '', loading: false, back: false, forward: false, find: { open: false, active: 0, matches: 0 }, notice: null };

const views = new Map<string, WebviewEl>();
const ui = new Map<string, PortalUi>();
const listeners = new Set<() => void>();
const noticeTimers = new Map<string, ReturnType<typeof setTimeout>>();

const emit = () => {
  for (const l of listeners) l();
};

export function registerView(id: string, el: WebviewEl | null): void {
  if (el) views.set(id, el);
  else views.delete(id);
}

/**
 * Print da página em tamanho real (H15): cada navegador registra como tirar; o print chama pelo id.
 * Por um instante a página desenha em 100% (o webview no tamanho do layout, encolhido por CSS),
 * como durante um gesto de zoom, e o print sai inteiro e nítido.
 */
const sharpShots = new Map<string, () => Promise<string>>();
export function registerSharpShot(id: string, fn: (() => Promise<string>) | null): void {
  if (fn) sharpShots.set(id, fn);
  else sharpShots.delete(id);
}
export function sharpShot(id: string): Promise<string> | null {
  return sharpShots.get(id)?.() ?? null;
}

export function viewOf(id: string): WebviewEl | undefined {
  return views.get(id);
}

export function portalUi(id: string): PortalUi {
  return ui.get(id) ?? EMPTY;
}

export function setPortalUi(id: string, patch: Partial<PortalUi>): void {
  ui.set(id, { ...portalUi(id), ...patch });
  emit();
}

export function usePortalUi(id: string): PortalUi {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => portalUi(id),
  );
}

export function showNotice(id: string, text: string): void {
  setPortalUi(id, { notice: text });
  clearTimeout(noticeTimers.get(id));
  noticeTimers.set(
    id,
    setTimeout(() => setPortalUi(id, { notice: null }), 6000),
  );
}

/** Portal (id do canvas) de um webContents. */
function portalOfContents(wc: number): string | null {
  for (const [id, v] of views) {
    try {
      if (v.getWebContentsId() === wc) return id;
    } catch {
      // ainda sem página
    }
  }
  return null;
}

/** Pasta de downloads escolhida para um navegador (H8): quem escuta põe a pasta no canvas. */
const folderPicked = new Set<(portal: string, dir: string) => void>();
export function onDownloadFolder(fn: (portal: string, dir: string) => void): () => void {
  folderPicked.add(fn);
  return () => folderPicked.delete(fn);
}

/** Algo mudou numa pasta de downloads: os nós dela recarregam a lista. */
export const FOLDER_CHANGED = 'regente:folder-changed';

let wired = false;
/** Eventos do processo principal (Ctrl+F, resultado da busca, downloads). Uma vez só. */
export function wirePortalEvents(): void {
  if (wired || !window.regente?.portal) return;
  wired = true;
  window.regente.portal.onEvent((ev: PortalEvent) => {
    const id = portalOfContents(ev.wc);
    if (!id) return;
    switch (ev.kind) {
      case 'find':
        setPortalUi(id, { find: { ...portalUi(id).find, open: true } });
        return;
      case 'found':
        setPortalUi(id, { find: { open: true, active: ev.active, matches: ev.matches } });
        return;
      case 'notice':
        showNotice(id, ev.text);
        return;
      case 'download-folder':
        for (const fn of folderPicked) fn(id, ev.dir);
        return;
      case 'download':
        showNotice(id, ev.state === 'progressing' ? `Baixando ${ev.name}…` : ev.state === 'completed' ? `Baixado: ${ev.name}` : `Download não concluído: ${ev.name}`);
        if (ev.state !== 'progressing') window.dispatchEvent(new CustomEvent(FOLDER_CHANGED, { detail: ev.dir }));
        return;
    }
  });
}
