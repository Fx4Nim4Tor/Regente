/**
 * Processo principal do Electron: sobe (ou acha) o daemon, abre a janela e
 * entrega à janela só o endereço e o token da ponte da UI, por IPC.
 *
 * A janela roda isolada (contextIsolation + sandbox, sem Node); não navega,
 * não abre janelas e não recebe permissões do Chromium. Os dados do Chromium
 * ficam em `<raiz>/electron`, junto com o resto do Regente.
 */
import { existsSync } from 'node:fs';
import { delimiter, join } from 'node:path';
import { BrowserWindow, app, dialog, ipcMain, session, type IpcMainInvokeEvent } from 'electron';
import { regenteHome } from '@regente/storage';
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
    cliPath: process.env['REGENTE_CLI_PATH'] ?? join(REPO, 'dist', 'cli', `regente${EXE}`),
    execPath: process.execPath,
    ...(dev && node && { fakeagent: { main: join(REPO, 'packages', 'testkit', 'src', 'fakeagent', 'main.ts'), node } }),
    log: (line) => console.error(`[regented] ${line}`),
  };
}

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
    backgroundColor: '#0f1115',
    show: false,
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
