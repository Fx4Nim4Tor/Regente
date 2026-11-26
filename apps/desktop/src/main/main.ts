/**
 * Processo principal do Electron: sobe (ou acha) o daemon, abre a janela e
 * entrega à janela só o endereço e o token da ponte da UI, por IPC.
 *
 * A janela roda isolada (contextIsolation + sandbox, sem Node); não navega,
 * não abre janelas e não recebe permissões do Chromium. Os dados do Chromium
 * ficam em `<raiz>/electron`, junto com o resto do Regente.
 */
import { existsSync } from 'node:fs';
import { readFile, stat, writeFile } from 'node:fs/promises';
import { basename, delimiter, join } from 'node:path';
import { BrowserWindow, app, dialog, ipcMain, session, webContents, type IpcMainInvokeEvent } from 'electron';
import { PORTAL_DEVICES, type PortalDevice } from '@regente/protocol';
import { TEMPLATE_MAX_BYTES, regenteHome } from '@regente/storage';
import { DaemonSupervisor } from './daemon-process.ts';

const OUT = __dirname;
/** Raiz do repositório em desenvolvimento (`apps/desktop/out` → três acima). */
const REPO = join(OUT, '..', '..', '..');
const EXE = process.platform === 'win32' ? '.exe' : '';

const root = regenteHome();
app.setPath('userData', join(root, 'electron'));
app.setAppUserModelId('Regente');

function findOnPath(name: string): string | null {
  for (const dir of (process.env['PATH'] ?? '').split(delimiter).filter(Boolean)) {
    const file = join(dir, name + EXE);
    if (existsSync(file)) return file;
  }
  return null;
}

function supervisorOptions(): ConstructorParameters<typeof DaemonSupervisor>[0] {
  const dev = process.env['REGENTE_DEV'] === '1';
  const node = dev ? findOnPath('node') : null;
  return {
    root,
    script: join(OUT, 'regented.cjs'),
    // Empacotado (scripts/package-desktop.ts): a CLI vai em `resources/cli`; em desenvolvimento, em `dist/cli`.
    cliPath: process.env['REGENTE_CLI_PATH'] ?? (app.isPackaged ? join(process.resourcesPath, 'cli', `regente${EXE}`) : join(REPO, 'dist', 'cli', `regente${EXE}`)),
    execPath: process.execPath,
    ...(dev && node && { fakeagent: { main: join(REPO, 'packages', 'testkit', 'src', 'fakeagent', 'main.ts'), node } }),
    log: (line) => console.error(`[regented] ${line}`),
  };
}

/** Cores dos botões nativos da janela, iguais ao fundo do canvas de cada tema (styles.css). */
const OVERLAY = {
  light: { color: '#f5f5f2', symbolColor: '#1f2328' },
  dark: { color: '#111214', symbolColor: '#e6e7ea' },
} as const;
const TITLE_H = 40;

/** Sessão (cookies, cache) dos portais, separada da janela do app. */
const PORTAL_PARTITION = 'persist:regente-portal';
const isWebUrl = (u: string) => u === 'about:blank' || /^https?:\/\//i.test(u);
/** Como um Chrome comum: sem o nome do app nem "Electron/…" (alguns sites estranham). */
const desktopUserAgent = (ua: string) => (/iPhone|iPad|Android/.test(ua) ? app.userAgentFallback : ua).replace(/\s(?:@regente\/desktop|regente|Electron)\/\S+/gi, '');

let supervisor: DaemonSupervisor | null = null;
let win: BrowserWindow | null = null;

/** Só a página do próprio app (file://) fala com o processo principal. */
function fromApp(e: IpcMainInvokeEvent): boolean {
  return e.senderFrame?.url.startsWith('file://') ?? false;
}

function createWindow(): void {
  win = new BrowserWindow({
    width: 1500,
    height: 920,
    minWidth: 900,
    minHeight: 600,
    title: 'Regente',
    icon: join(OUT, process.platform === 'win32' ? 'icon.ico' : 'icon.png'),
    backgroundColor: OVERLAY.light.color,
    show: false,
    // Sem moldura do sistema: o canvas vai até o topo. No Windows/Linux os botões
    // nativos ficam por cima (overlay); no macOS, os semáforos.
    titleBarStyle: 'hidden',
    ...(process.platform !== 'darwin' && { titleBarOverlay: { ...OVERLAY.light, height: TITLE_H } }),
    webPreferences: {
      preload: join(OUT, 'preload.cjs'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      spellcheck: false,
      // Portais (C4): navegador no canvas. Cada <webview> é conferido em will-attach-webview.
      webviewTag: true,
    },
  });
  win.once('ready-to-show', () => win?.show());
  win.on('closed', () => (win = null));
  void win.loadFile(join(OUT, 'renderer', 'index.html'));
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (win?.isMinimized()) win.restore();
    win?.focus();
  });

  app.on('web-contents-created', (_e, contents) => {
    if (contents.getType() === 'webview') {
      // Portal: navega pela web; pop-ups ("abrir em nova aba") abrem no próprio portal.
      contents.setWindowOpenHandler(({ url }) => {
        if (isWebUrl(url)) void contents.loadURL(url);
        return { action: 'deny' };
      });
      const onlyWeb = (e: Electron.Event, url: string) => {
        if (!isWebUrl(url)) e.preventDefault();
      };
      contents.on('will-navigate', onlyWeb);
      contents.on('will-redirect', onlyWeb);
      return;
    }
    contents.setWindowOpenHandler(() => ({ action: 'deny' }));
    contents.on('will-navigate', (e) => e.preventDefault());
    // Só a janela do app cria <webview>, só na sessão dos portais, só para a web, e sempre
    // isolado: sem preload, sem Node, com sandbox.
    contents.on('will-attach-webview', (e, prefs, params) => {
      if (contents !== win?.webContents || params.partition !== PORTAL_PARTITION || !isWebUrl(params['src'] ?? '')) {
        e.preventDefault();
        return;
      }
      delete prefs.preload;
      prefs.nodeIntegration = false;
      prefs.nodeIntegrationInSubFrames = false;
      prefs.contextIsolation = true;
      prefs.sandbox = true;
      prefs.webSecurity = true;
      prefs.allowRunningInsecureContent = false;
    });
  });

  void app.whenReady().then(() => {
    session.defaultSession.setPermissionRequestHandler((_wc, _perm, cb) => cb(false));
    // Portais: sem câmera, microfone, localização, notificações etc.; sem downloads.
    const portalSession = session.fromPartition(PORTAL_PARTITION);
    portalSession.setPermissionRequestHandler((_wc, _perm, cb) => cb(false));
    portalSession.on('will-download', (e) => e.preventDefault());

    /** O webContents de um portal desta janela (nunca outro). */
    const portalContents = (e: IpcMainInvokeEvent, id: unknown): Electron.WebContents | null => {
      if (!fromApp(e) || typeof id !== 'number') return null;
      const wc = webContents.fromId(id);
      return wc && wc.getType() === 'webview' && wc.hostWebContents === win?.webContents ? wc : null;
    };
    ipcMain.handle('regente:portal-capture', async (e, id: unknown) => {
      const wc = portalContents(e, id);
      if (!wc) throw new Error('portal não encontrado');
      return (await wc.capturePage()).toPNG().toString('base64');
    });
    // Aparelho do portal: user agent e tela de celular; com `reload`, recarrega aqui mesmo, depois
    // de aplicar, para a página já nascer com a largura certa (sem corrida com a janela).
    ipcMain.handle('regente:portal-device', (e, id: unknown, device: unknown, landscape: unknown, reload: unknown) => {
      const wc = portalContents(e, id);
      if (!wc || typeof device !== 'string' || !Object.hasOwn(PORTAL_DEVICES, device)) return false;
      const d = PORTAL_DEVICES[device as PortalDevice];
      if (!d.mobile) {
        wc.disableDeviceEmulation();
        wc.setUserAgent(desktopUserAgent(wc.getUserAgent()));
      } else {
        const [width, height] = landscape === true ? [d.height, d.width] : [d.width, d.height];
        wc.setUserAgent(d.ua);
        wc.enableDeviceEmulation({
          screenPosition: 'mobile',
          screenSize: { width, height },
          viewPosition: { x: 0, y: 0 },
          deviceScaleFactor: 0,
          viewSize: { width, height },
          scale: 1,
        });
      }
      if (reload === true) wc.reload();
      return true;
    });
    supervisor = new DaemonSupervisor(supervisorOptions());

    ipcMain.handle('regente:connection', (e) => {
      if (!fromApp(e)) throw new Error('origem recusada');
      return supervisor!.connection();
    });
    ipcMain.handle('regente:pick-folder', async (e) => {
      if (!fromApp(e) || !win) return null;
      const r = await dialog.showOpenDialog(win, { properties: ['openDirectory'], title: 'Pasta de trabalho do agente' });
      return r.canceled ? null : (r.filePaths[0] ?? null);
    });

    // Modelo de workspace (C3): a janela não toca no disco; o processo principal pergunta onde
    // salvar/de onde abrir e grava/lê só o arquivo escolhido.
    // Testes (só em desenvolvimento): o caminho vem do ambiente em vez do diálogo nativo.
    const testFile = process.env['REGENTE_DEV'] === '1' ? process.env['REGENTE_TEST_DIALOG_FILE'] : undefined;
    ipcMain.handle('regente:save-template', async (e, name: unknown, text: unknown) => {
      if (!fromApp(e) || !win || typeof name !== 'string' || typeof text !== 'string' || text.length > TEMPLATE_MAX_BYTES) return null;
      // Nome de arquivo seguro: tira os caracteres proibidos no Windows e os de controle.
      const safe = [...name].filter((c) => c >= ' ' && !'<>:"/\\|?*'.includes(c)).join('').trim() || 'workspace';
      const file =
        testFile ??
        (
          await dialog.showSaveDialog(win, {
            title: 'Exportar workspace',
            defaultPath: `${safe}.regente.json`,
            filters: [{ name: 'Modelo do Regente', extensions: ['json'] }],
          })
        ).filePath;
      if (!file) return null;
      await writeFile(file, text, 'utf8');
      return file;
    });
    ipcMain.handle('regente:open-template', async (e) => {
      if (!fromApp(e) || !win) return null;
      const file =
        testFile ??
        (
          await dialog.showOpenDialog(win, {
            title: 'Importar workspace',
            properties: ['openFile'],
            filters: [{ name: 'Modelo do Regente', extensions: ['json'] }],
          })
        ).filePaths[0];
      if (!file) return null;
      if ((await stat(file)).size > TEMPLATE_MAX_BYTES) throw new Error('arquivo grande demais para um modelo');
      return { name: basename(file), text: await readFile(file, 'utf8') };
    });

    ipcMain.on('regente:theme', (e, theme: unknown) => {
      if (!fromApp(e) || !win || (theme !== 'light' && theme !== 'dark')) return;
      win.setBackgroundColor(OVERLAY[theme].color);
      if (process.platform !== 'darwin') win.setTitleBarOverlay({ ...OVERLAY[theme], height: TITLE_H });
    });

    createWindow();
  });

  app.on('window-all-closed', () => app.quit());

  // Encerra o daemon que esta janela lançou (e os agentes dele) antes de sair.
  let stopped = false;
  app.on('before-quit', (e) => {
    if (stopped || !supervisor?.child) return;
    e.preventDefault();
    void supervisor.stop().finally(() => {
      stopped = true;
      app.quit();
    });
  });
}
