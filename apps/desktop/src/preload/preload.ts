/**
 * Ponte mínima entre a janela isolada e o processo principal: o endereço e o
 * token da ponte da UI, o seletor de pasta e o tema (para as cores dos botões
 * nativos da janela). Nada de Node na janela.
 */
import { contextBridge, ipcRenderer, webUtils } from 'electron';

contextBridge.exposeInMainWorld('regente', {
  platform: process.platform,
  connection: (): Promise<{ url: string; token: string }> => ipcRenderer.invoke('regente:connection'),
  pickFolder: (): Promise<string | null> => ipcRenderer.invoke('regente:pick-folder'),
  /** H39: copia um texto para a área de transferência (pelo processo principal). */
  copyText: (text: string): Promise<boolean> => ipcRenderer.invoke('regente:copy-text', text),
  /** H49: o texto da área de transferência. */
  readText: (): Promise<string> => ipcRenderer.invoke('regente:read-text'),
  setTheme: (theme: 'light' | 'dark'): void => ipcRenderer.send('regente:theme', theme),
  /** O canvas está pronto: some a tela de abertura e aparece a janela (H17). */
  ready: (): void => ipcRenderer.send('regente:ready'),
  /** Modelo de workspace (C3): salvar devolve o caminho escolhido (nulo se cancelou). */
  saveTemplate: (name: string, text: string): Promise<string | null> => ipcRenderer.invoke('regente:save-template', name, text),
  openTemplate: (): Promise<{ name: string; text: string } | null> => ipcRenderer.invoke('regente:open-template'),
  /** Portais (C4): captura de tela (PNG em base64) e modo celular, pelo id do webContents do portal. */
  capturePortal: (id: number): Promise<string> => ipcRenderer.invoke('regente:portal-capture', id),
  /** Anexos (C5): escolher arquivos, caminho de um arquivo arrastado para a janela, abrir no programa padrão. */
  pickFiles: (): Promise<string[]> => ipcRenderer.invoke('regente:pick-files'),
  /** Apps de criação dentro do bloco (H27): esconder a janela do app e capturar; tamanho; entrada. */
  craftAttach: (pid: number, width: number, height: number): Promise<{ hwnd: number; sourceId: string; width: number; height: number } | null> =>
    ipcRenderer.invoke('regente:craft-attach', pid, width, height),
  craftSize: (hwnd: number, width: number, height: number): Promise<{ width: number; height: number; alive: boolean } | null> => ipcRenderer.invoke('regente:craft-size', hwnd, width, height),
  craftEdit: (hwnd: number, rect: { x: number; y: number; width: number; height: number }): Promise<boolean> => ipcRenderer.invoke('regente:craft-edit', hwnd, rect),
  craftPark: (hwnd: number): Promise<boolean> => ipcRenderer.invoke('regente:craft-park', hwnd),
  /** H28: a próxima captura pedida pela página é esta janela (religar o vídeo pausado). */
  craftCapture: (hwnd: number): Promise<boolean> => ipcRenderer.invoke('regente:craft-capture', hwnd),
  /** H28: um app está abrindo; a janela dele nasce escondida. */
  craftArm: (): Promise<boolean> => ipcRenderer.invoke('regente:craft-arm'),
  /** O app saiu de cima do bloco (você voltou ao Regente). */
  onCraftEditEnd: (cb: (hwnd: number) => void): (() => void) => {
    const fn = (_e: unknown, hwnd: number) => cb(hwnd);
    ipcRenderer.on('regente:craft-edit-end', fn);
    return () => ipcRenderer.removeListener('regente:craft-edit-end', fn);
  },
  pathForFile: (file: File): string => webUtils.getPathForFile(file),
  openAttachment: (ws: string, id: string, name: string): Promise<string> => ipcRenderer.invoke('regente:open-attachment', ws, id, name),
  setPortalDevice: (id: number, device: string, landscape: boolean, reload = false): Promise<boolean> => ipcRenderer.invoke('regente:portal-device', id, device, landscape, reload),
  /** Pedaço da janela como imagem (data: URL), para cobrir um portal enquanto o zoom assenta (H5). */
  /** Print nítido (H14): página do navegador em 100% e pedaço da janela numa escala maior. */
  captureSharp: (x: number, y: number, width: number, height: number, scale: number): Promise<string | null> => ipcRenderer.invoke('regente:capture-sharp', x, y, width, height, scale),
  captureRegion: (x: number, y: number, width: number, height: number): Promise<string | null> => ipcRenderer.invoke('regente:capture-region', x, y, width, height),
  /** Portal (H3): layout preso no tamanho do nó, desenhado na escala do zoom do workspace. */
  setPortalView: (id: number, width: number, height: number, scale: number): Promise<boolean> => ipcRenderer.invoke('regente:portal-view', id, width, height, scale),
  /** Downloads (H8): pasta de cada navegador; listar e abrir os arquivos de uma pasta. */
  /** Print (H10): a imagem editada vai para a área de transferência. */
  copyImage: (dataUrl: string): Promise<boolean> => ipcRenderer.invoke('regente:copy-image', dataUrl),
  setPortalDownloads: (id: number, dir: string | null): Promise<boolean> => ipcRenderer.invoke('regente:portal-downloads', id, dir),
  folderList: (dir: string): Promise<Array<{ name: string; size: number; mtime: number }> | null> => ipcRenderer.invoke('regente:folder-list', dir),
  folderOpen: (dir: string, name: string | null): Promise<string> => ipcRenderer.invoke('regente:folder-open', dir, name),
  vaultOpen: (ws: string, how: 'obsidian' | 'folder'): Promise<string> => ipcRenderer.invoke('regente:vault-open', ws, how),
  /** Navegador para os agentes (F3): roteiro `regente browser` rodado pelo CDP no portal. */
  browserExec: (id: number, script: string, quiet: boolean): Promise<{ ok: boolean; output: string }> => ipcRenderer.invoke('regente:browser-exec', id, script, quiet),
  /** Portal (G1): busca na página e avisos (download bloqueado, Ctrl+F). */
  portal: {
    find: (id: number, text: string, forward: boolean, next: boolean): Promise<boolean> => ipcRenderer.invoke('regente:portal-find', id, text, forward, next),
    stopFind: (id: number): Promise<boolean> => ipcRenderer.invoke('regente:portal-find-stop', id),
    onEvent: (fn: (ev: unknown) => void): (() => void) => {
      const h = (_e: unknown, ev: unknown) => fn(ev);
      ipcRenderer.on('regente:portal-event', h);
      return () => ipcRenderer.removeListener('regente:portal-event', h);
    },
  },
  /** Simulador Android (D5). */
  android: {
    list: (): Promise<unknown> => ipcRenderer.invoke('regente:android-list'),
    /** Android 14 do Regente (G3). */
    setup: (): Promise<unknown> => ipcRenderer.invoke('regente:android-setup'),
    install: (accept: boolean): Promise<string> => ipcRenderer.invoke('regente:android-install', accept),
    warming: (avd: string): Promise<boolean> => ipcRenderer.invoke('regente:android-warming', avd),
    onProgress: (fn: (p: unknown) => void): (() => void) => {
      const h = (_e: unknown, p: unknown) => fn(p);
      ipcRenderer.on('regente:android-progress', h);
      return () => ipcRenderer.removeListener('regente:android-progress', h);
    },
    info: (avd: string): Promise<{ boot: 'running' | 'ready' | 'none' | 'changed'; poster: string | null }> => ipcRenderer.invoke('regente:android-info', avd),
    /** Desempenho (F1): sem `set` lê; com `set` grava e reinicia o aparelho se preciso. */
    perf: (avd: string, set?: { ramMb: number; cores: number; gpu: 'host' | 'auto' }): Promise<unknown> => ipcRenderer.invoke('regente:android-perf', avd, set),
    keep: (avds: string[]): Promise<boolean> => ipcRenderer.invoke('regente:android-keep', avds),
    start: (avd: string): Promise<{ width: number; height: number }> => ipcRenderer.invoke('regente:android-start', avd),
    restart: (avd: string): Promise<{ width: number; height: number }> => ipcRenderer.invoke('regente:android-restart', avd),
    stream: (view: string, avd: string, w: number, h: number): Promise<boolean> => ipcRenderer.invoke('regente:android-stream', view, avd, w, h),
    unstream: (view: string): Promise<boolean> => ipcRenderer.invoke('regente:android-unstream', view),
    input: (avd: string, ev: unknown): Promise<void> => ipcRenderer.invoke('regente:android-input', avd, ev),
    run: (avd: string, op: string, arg?: unknown): Promise<unknown> => ipcRenderer.invoke('regente:android-do', avd, op, arg),
    onFrame: (fn: (f: { view: string; width: number; height: number; data: Uint8Array }) => void): (() => void) => {
      const h = (_e: unknown, f: { view: string; width: number; height: number; data: Uint8Array }) => fn(f);
      ipcRenderer.on('regente:android-frame', h);
      return () => ipcRenderer.removeListener('regente:android-frame', h);
    },
  },
});
