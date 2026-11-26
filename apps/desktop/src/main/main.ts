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
import { BrowserWindow, app, dialog, ipcMain, session, type IpcMainInvokeEvent } from 'electron';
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
    contents.setWindowOpenHandler(() => ({ action: 'deny' }));
    contents.on('will-navigate', (e) => e.preventDefault());
    contents.on('will-attach-webview', (e) => e.preventDefault());
  });

  void app.whenReady().then(() => {
    session.defaultSession.setPermissionRequestHandler((_wc, _perm, cb) => cb(false));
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
