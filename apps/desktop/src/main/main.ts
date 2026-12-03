/**
 * Processo principal do Electron: sobe (ou acha) o daemon, abre a janela e
 * entrega à janela só o endereço e o token da ponte da UI, por IPC.
 *
 * A janela roda isolada (contextIsolation + sandbox, sem Node); não navega,
 * não abre janelas e não recebe permissões do Chromium. Os dados do Chromium
 * ficam em `<raiz>/electron`, junto com o resto do Regente.
 */
import { appendFileSync, copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync as writeFileSyncFs } from 'node:fs';
import { execFile, spawn as spawnProcess } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFile, stat, writeFile } from 'node:fs/promises';
import { basename, delimiter, dirname, isAbsolute, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { BrowserWindow, ClipboardItem, Menu, Tray, app, clipboard, desktopCapturer, dialog, ipcMain, nativeImage, nativeTheme, net, protocol, screen, session, shell, webContents, type IpcMainInvokeEvent } from 'electron';
import { AttachmentId, PORTAL_DEVICES, WorkspaceId, type PortalDevice } from '@regente/protocol';
import { TEMPLATE_MAX_BYTES, daemonInfoFile, regenteHome } from '@regente/storage';
import { UPDATE_BASE, UPDATE_PUBLIC_KEY, changedFiles, downloadFiles, fetchRelease, isNewer, readLocalManifest, watchUpdates, writeSwapPlan, type Manifest } from './update.ts';
import { DaemonSupervisor } from './daemon-process.ts';
import { fixAppShortcuts, shortcutDirs } from './shortcuts.ts';
import { CraftWindows } from './craft-window.ts';
import { AndroidManager, type AndroidInput } from './android.ts';
import { BrowserManager } from './browser/manager.ts';
import { PortalDownloads, fileIn, listDownloads } from './browser/downloads.ts';
import { forgetPortalView, setPortalView, setPortalViewLog } from './browser/portal-view.ts';

const OUT = __dirname;

const android = new AndroidManager(join(OUT, 'regente-agent.dex'), (line) => {
  // Registro do simulador em `<raiz>/run/android.log` (ajudante, boot, falhas).
  try {
    mkdirSync(join(regenteHome(), 'run'), { recursive: true });
    appendFileSync(join(regenteHome(), 'run', 'android.log'), `${new Date().toISOString()} ${line}\n`);
  } catch {
    // sem registro
  }
}, join(regenteHome(), 'android'));
setPortalViewLog((line) => {
  try {
    mkdirSync(join(regenteHome(), 'run'), { recursive: true });
    appendFileSync(join(regenteHome(), 'run', 'portal-view.log'), `${new Date().toISOString()} ${line}\n`);
  } catch {
    // sem registro
  }
});
/** Navegadores dos portais para os agentes (F3); registro em `<raiz>/run/browser.log`. */
const browsers = new BrowserManager((line) => {
  try {
    mkdirSync(join(regenteHome(), 'run'), { recursive: true });
    appendFileSync(join(regenteHome(), 'run', 'browser.log'), `${new Date().toISOString()} ${line}\n`);
  } catch {
    // sem registro
  }
});

/**
 * Downloads dos navegadores (H8): cada um na sua pasta, perguntada no primeiro download dele.
 * Testes (só em desenvolvimento): a pasta vem do ambiente em vez do diálogo nativo.
 */
const downloads = new PortalDownloads({
  pick: () => {
    const test = process.env['REGENTE_DEV'] === '1' ? process.env['REGENTE_TEST_DOWNLOAD_DIR'] : undefined;
    if (test !== undefined) return test || null;
    if (!win) return null;
    const r = dialog.showOpenDialogSync(win, {
      title: 'Onde salvar os downloads deste navegador?',
      buttonLabel: 'Usar esta pasta',
      properties: ['openDirectory', 'createDirectory'],
    });
    return r?.[0] ?? null;
  },
  event: (ev) => portalEvent(ev),
  track: (wc, entry) => browsers.download(wc, entry),
});

/** Avisos do processo principal para a janela sobre um portal (G1). */
function portalEvent(ev: Record<string, unknown>): void {
  const host = win?.webContents;
  if (host && !host.isDestroyed()) host.send('regente:portal-event', ev);
}

/** Menu do botão direito no portal (G1), como num navegador. */
function portalContextMenu(contents: Electron.WebContents, p: Electron.ContextMenuParams): void {
  const items: Electron.MenuItemConstructorOptions[] = [];
  if (p.linkURL && isWebUrl(p.linkURL)) {
    items.push({ label: 'Abrir link', click: () => void contents.loadURL(p.linkURL) }, { label: 'Copiar endereço do link', click: () => clipboard.writeText(p.linkURL) }, { type: 'separator' });
  }
  if (p.isEditable) {
    items.push(
      { label: 'Desfazer', role: 'undo', enabled: p.editFlags.canUndo },
      { label: 'Refazer', role: 'redo', enabled: p.editFlags.canRedo },
      { type: 'separator' },
      { label: 'Recortar', role: 'cut', enabled: p.editFlags.canCut },
      { label: 'Copiar', role: 'copy', enabled: p.editFlags.canCopy },
      { label: 'Colar', role: 'paste', enabled: p.editFlags.canPaste },
      { label: 'Selecionar tudo', role: 'selectAll' },
      { type: 'separator' },
    );
  } else if (p.selectionText) {
    items.push({ label: 'Copiar', role: 'copy' }, { type: 'separator' });
  }
  const nav = contents.navigationHistory;
  items.push(
    { label: 'Voltar', enabled: nav.canGoBack(), click: () => nav.goBack() },
    { label: 'Avançar', enabled: nav.canGoForward(), click: () => nav.goForward() },
    { label: 'Recarregar', click: () => contents.reload() },
    { label: 'Buscar na página', accelerator: 'CmdOrCtrl+F', click: () => portalEvent({ kind: 'find', wc: contents.id }) },
    { type: 'separator' },
    { label: 'Inspecionar', click: () => contents.inspectElement(p.x, p.y) },
  );
  Menu.buildFromTemplate(items).popup(win ? { window: win } : {});
}

/** Raiz do repositório em desenvolvimento (`apps/desktop/out` → três acima). */
const REPO = join(OUT, '..', '..', '..');
const EXE = process.platform === 'win32' ? '.exe' : '';

const root = regenteHome();
/** Janelas escondidas dos apps de criação (H27). */
const craftWindows = new CraftWindows(join(root, 'run'));
/**
 * Diálogos dos apps de criação (H27): abrir/salvar arquivo e avisos são janelas próprias do
 * Windows e nasceriam junto da janela escondida, fora das telas. Enquanto o app está aberto, os
 * que aparecem fora das telas vão para o centro da janela do Regente.
 */
const craftWatched = new Set<number>();
function watchCraftDialogs(pid: number, hwnd: number): void {
  if (craftWatched.has(hwnd)) return;
  craftWatched.add(hwnd);
  // H28: uma ida e volta por vez ao ajudante; a cada 1 s editando (diálogos de abrir/salvar
  // aparecem logo), 3 s fora disso. O botão da barra é retirado à força só a cada ~10 s.
  let n = 0;
  const step = async (): Promise<void> => {
    const c = win && !win.isDestroyed() ? (() => {
      const b = win.getBounds();
      return screen.dipToScreenPoint({ x: b.x + b.width / 2, y: b.y + b.height / 2 });
    })() : { x: 0, y: 0 };
    const r = await craftWindows.tick(hwnd, pid, c.x, c.y, n++ % 5 === 0);
    if (!r.alive) {
      craftWatched.delete(hwnd);
      return;
    }
    // O app às vezes recoloca o estilo dele (barra de tarefas, moldura): volta ao escondido.
    if (r.fixed) craftLog(`janela ${hwnd}: estilo do app voltou (barra de tarefas/moldura); escondida de novo`);
    setTimeout(() => void step().catch(() => craftWatched.delete(hwnd)), craftEditing === hwnd || r.fixed ? 1000 : 3000);
  };
  setTimeout(() => void step().catch(() => craftWatched.delete(hwnd)), 1000);
}
/** Registro dos apps de criação na janela (H27), para diagnóstico. */
function craftLog(line: string): void {
  try {
    appendFileSync(join(root, 'run', 'craft-window.log'), `${new Date().toISOString()} ${line}
`);
  } catch {
    // sem registro
  }
}
/** App sendo editado no lugar (H27): a janela dele está em cima do bloco. */
let craftEditing: number | null = null;
let craftDisplay: number | null = null;

/**
 * H40: conta ao ajudante em que monitor está o Regente; as janelas escondidas dos apps ficam
 * coladas a ele (mesma escala). Mudou de monitor: as escondidas vão junto.
 */
async function craftAnchor(): Promise<void> {
  if (process.platform !== 'win32' || !win || win.isDestroyed() || win.isMinimized()) return;
  const b = win.getBounds();
  const c = screen.dipToScreenPoint({ x: b.x + b.width / 2, y: b.y + b.height / 2 });
  const display = screen.getDisplayMatching(b).id;
  await craftWindows.anchor(c.x, c.y);
  if (display === craftDisplay) return;
  const first = craftDisplay === null;
  craftDisplay = display;
  if (first) return;
  for (const h of craftWatched) if (h !== craftEditing) await craftWindows.park(h).catch(() => {});
  craftLog(`Regente mudou de monitor (${display}): ${craftWatched.size} app(s) escondido(s) junto dele`);
}
/** Voltou ao Regente (clique fora do app, mover ou esconder a janela): o app sai de cima do bloco. */
function endCraftEdit(): void {
  const hwnd = craftEditing;
  if (!hwnd) return;
  craftEditing = null;
  void craftWindows.park(hwnd);
  if (win && !win.isDestroyed()) win.webContents.send('regente:craft-edit-end', hwnd);
}
/** A janela de app escondida que a próxima captura da página recebe (H27). */
let craftCapture: { source: Electron.DesktopCapturerSource; at: number } | null = null;
app.setPath('userData', join(root, 'electron'));
// H45: a identidade do app na barra de tarefas. Era "Regente": o Windows mostrava esse nome e
// guardava o ícone velho em cache junto com ela. Com a identidade nova, ele lê nome e ícone de novo.
const APP_ID = 'Colmeia';
app.setAppUserModelId(APP_ID);

/**
 * H45: o ícone com um nome que muda junto com a imagem (o Windows guarda o ícone da barra de
 * tarefas em cache pelo caminho do arquivo; com o mesmo nome, a troca de ícone não aparecia).
 */
let iconCopy: string | null = null;
function appIcon(): string {
  const src = join(OUT, process.platform === 'win32' ? 'icon.ico' : 'icon.png');
  if (process.platform !== 'win32') return src;
  if (iconCopy) return iconCopy;
  try {
    const data = readFileSync(src);
    const file = join(root, 'run', 'icons', `colmeia-${createHash('sha256').update(data).digest('hex').slice(0, 10)}.ico`);
    if (!existsSync(file)) {
      mkdirSync(dirname(file), { recursive: true });
      writeFileSyncFs(file, data);
    }
    iconCopy = file;
  } catch {
    iconCopy = src;
  }
  return iconCopy;
}

/**
 * H45: o Windows guarda o nome amigável do executável (o do primeiro build era "Electron") e não
 * relê. Só a entrada do próprio executável do app, no registro do usuário.
 */
function fixFriendlyName(): void {
  if (process.platform !== 'win32' || !app.isPackaged) return;
  const key = 'HKCU\\Software\\Classes\\Local Settings\\Software\\Microsoft\\Windows\\Shell\\MuiCache';
  for (const [suffix, value] of [
    ['FriendlyAppName', 'Colmeia'],
    ['ApplicationCompany', 'Colmeia'],
  ] as const) {
    execFile('reg', ['add', key, '/v', `${process.execPath}.${suffix}`, '/t', 'REG_SZ', '/d', value, '/f'], { windowsHide: true }, () => {});
  }
}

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
    log: (line) => {
      console.error(`[regented] ${line}`);
      daemonLog(line);
    },
  };
}

/**
 * H36: o que o daemon escreve de erro fica em `run/daemon.log` (com data), para entender um
 * daemon que não sobe em outro computador. Passou de 1 MB: começa de novo.
 */
function daemonLog(line: string): void {
  try {
    const file = join(regenteHome(), 'run', 'daemon.log');
    mkdirSync(dirname(file), { recursive: true });
    if (existsSync(file) && statSync(file).size > 1024 * 1024) rmSync(file, { force: true });
    appendFileSync(file, `${new Date().toISOString()} ${line}\n`);
  } catch {
    // sem registro
  }
}

/** Cores dos botões nativos da janela, iguais ao fundo do canvas de cada tema (styles.css). */
const OVERLAY = {
  light: { color: '#f5f5f2', symbolColor: '#1f2328' },
  dark: { color: '#111214', symbolColor: '#e6e7ea' },
} as const;
const TITLE_H = 40;

/**
 * Anexos (C5): `regente-file://f/<ws>/<id>/<nome>` serve só arquivos dentro de
 * `<raiz>/workspaces/<ws>/attachments/<id>/` (ids conferidos, nome sem pasta).
 */
const FILE_SCHEME = 'regente-file';
// corsEnabled: a página do app (file://) lê a prévia de texto com fetch. O esquema só é atendido na
// sessão da janela do app: as páginas dos portais (outra sessão) não chegam aos anexos.
protocol.registerSchemesAsPrivileged([{ scheme: FILE_SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, corsEnabled: true } }]);

function attachmentPath(ws: unknown, id: unknown, name: unknown): string | null {
  if (!WorkspaceId.safeParse(ws).success || !AttachmentId.safeParse(id).success || typeof name !== 'string') return null;
  if (!name || name.includes('/') || name.includes('\\') || name === '.' || name === '..') return null;
  return join(root, 'workspaces', ws as string, 'attachments', id as string, name);
}

/** Sessão (cookies, cache) dos portais, separada da janela do app. */
const PORTAL_PARTITION = 'persist:regente-portal';
const isWebUrl = (u: string) => u === 'about:blank' || /^https?:\/\//i.test(u);
/** Como um Chrome comum: sem o nome do app nem "Electron/…" (alguns sites estranham). */
const desktopUserAgent = (ua: string) => (/iPhone|iPad|Android/.test(ua) ? app.userAgentFallback : ua).replace(/\s(?:@regente\/desktop|regente|Electron)\/\S+/gi, '');

let supervisor: DaemonSupervisor | null = null;
let win: BrowserWindow | null = null;

/**
 * Tela de abertura (H17): o ícone grande enquanto o daemon e o canvas carregam. A janela principal
 * nasce escondida e aparece quando o canvas avisa `regente:ready` (ou depois de um tempo, se não
 * avisar). Vai servir também para atualizações.
 */
let splash: BrowserWindow | null = null;
const SPLASH_MAX_MS = 20_000;
/** H44: tempo da animação de abertura (sem espera em desenvolvimento e nos testes). */
const SPLASH_MIN_MS = process.env['REGENTE_DEV'] === '1' ? 0 : 3200;

function createSplash(): void {
  splash = new BrowserWindow({
    width: 420,
    height: 340,
    frame: false,
    resizable: false,
    movable: true,
    minimizable: false,
    maximizable: false,
    skipTaskbar: true,
    show: false,
    center: true,
    title: 'Colmeia',
    icon: appIcon(),
    // H44: o fundo da animação (marfim; quase-preto no tema escuro), sem piscar outra cor.
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#141413' : '#f4f3ee',
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false },
  });
  splash.once('ready-to-show', () => splash?.show());
  splash.on('closed', () => (splash = null));
  splashLoaded = splash.loadFile(join(OUT, 'renderer', 'splash.html')).catch(() => {});
  (globalThis as { regenteSplash?: { shown: number; closed: number | null } }).regenteSplash = { shown: Date.now(), closed: null };
  setTimeout(showMain, SPLASH_MAX_MS);
}

/** Tela de abertura carregada (para mostrar passos e progresso desde o começo). */
let splashLoaded: Promise<void> = Promise.resolve();

/** Fração do download na barra da tela de abertura (H23); `null`: barra que anda sozinha. */
function splashProgress(f: number | null): void {
  if (splash && !splash.isDestroyed()) void splash.webContents.executeJavaScript(`window.setProgress && window.setProgress(${JSON.stringify(f)})`).catch(() => {});
}

/** Passo atual na tela de abertura. */
function splashStatus(text: string): void {
  if (splash && !splash.isDestroyed()) void splash.webContents.executeJavaScript(`window.setStatus && window.setStatus(${JSON.stringify(text)})`).catch(() => {});
}

/** O canvas está pronto: mostra a janela principal e fecha a tela de abertura. */
function showMain(): void {
  // Atualizando (H23): a tela de abertura fica até o download acabar.
  if (updating) return;
  // H44: a animação da abertura (a abelha escrevendo o nome) termina antes de a janela trocar.
  const opened = (globalThis as { regenteSplash?: { shown: number } }).regenteSplash?.shown;
  const wait = opened && splash && !splash.isDestroyed() ? SPLASH_MIN_MS - (Date.now() - opened) : 0;
  if (wait > 0) {
    setTimeout(showMain, wait);
    return;
  }
  // Só na abertura: depois disso, janela escondida é a que foi para a bandeja (H26).
  if (win && !win.isDestroyed() && !win.isVisible() && !mainShown) win.show();
  if (win && !win.isDestroyed()) mainShown = true;
  if (splash && !splash.isDestroyed()) {
    splash.destroy();
    const s = (globalThis as { regenteSplash?: { closed: number | null } }).regenteSplash;
    if (s) s.closed = Date.now();
  }
}

/** A janela principal já apareceu uma vez. */
let mainShown = false;
/** Baixando uma atualização (H23). */
let updating = false;
/** Quanto esperar a resposta do armazenamento antes de abrir sem atualizar. */
const UPDATE_CHECK_MS = 3000;

/**
 * Atualização automática (H23), antes de abrir o canvas (o daemon ainda não subiu). Só no app
 * empacotado; em testes, `REGENTE_TEST_UPDATE_DIR` faz uma pasta qualquer de "instalação".
 * Devolve `true` quando a versão nova foi baixada e o app vai fechar para o ajudante trocar os
 * arquivos e abrir de novo. Qualquer falha: abre a versão atual.
 */
function updateConfig(): { dev: boolean; installDir: string; base: string; key: string } | null {
  const dev = process.env['REGENTE_DEV'] === '1';
  const testDir = dev ? process.env['REGENTE_TEST_UPDATE_DIR'] : undefined;
  if ((!app.isPackaged && !testDir) || process.env['REGENTE_NO_UPDATE'] === '1') return null;
  return {
    dev,
    installDir: testDir ?? dirname(process.execPath),
    base: (dev && process.env['REGENTE_UPDATE_URL']) || UPDATE_BASE,
    key: (dev && process.env['REGENTE_TEST_UPDATE_KEY']) || UPDATE_PUBLIC_KEY,
  };
}

async function updateBeforeStart(): Promise<boolean> {
  const cfg = updateConfig();
  if (!cfg) return false;
  const { dev, installDir, base, key } = cfg;
  const local = readLocalManifest(join(installDir, 'resources', 'manifest.json'));
  if (!local) return false;
  const log = (line: string) => {
    try {
      mkdirSync(join(regenteHome(), 'run'), { recursive: true });
      appendFileSync(join(regenteHome(), 'run', 'update.log'), `${new Date().toISOString()} ${line}\n`);
    } catch {
      // sem registro
    }
  };
  await splashLoaded;
  splashStatus('Procurando atualização…');
  const remote = await fetchRelease(base, UPDATE_CHECK_MS, key);
  if (!remote || !isNewer(local, remote)) return false;
  // Um daemon de antes ainda aberto (fora deste app) segura os arquivos: pergunta antes de fechar.
  try {
    const info = JSON.parse(readFileSync(daemonInfoFile(regenteHome()), 'utf8')) as { pid?: number };
    if (info.pid && info.pid !== process.pid) {
      process.kill(info.pid, 0);
      const r = dialog.showMessageBoxSync({
        type: 'question',
        buttons: ['Atualizar agora', 'Depois'],
        defaultId: 0,
        cancelId: 1,
        title: 'Colmeia',
        message: `Há uma versão nova da Colmeia (${remote.version}).`,
        detail: 'Os agentes abertos vão reiniciar (a conversa do Claude e do Codex continua de onde parou).',
      });
      if (r !== 0) return false;
      process.kill(info.pid);
    }
  } catch {
    // sem daemon vivo
  }
  updating = true;
  const staging = join(regenteHome(), 'update', String(remote.build));
  try {
    const changed = changedFiles(local, remote);
    log(`versão ${local.version} → ${remote.version}: ${changed.length} arquivos`);
    rmSync(staging, { recursive: true, force: true });
    mkdirSync(staging, { recursive: true });
    splashStatus(`Atualizando para a versão ${remote.version}…`);
    await downloadFiles(base, changed, join(staging, 'files'), (done, total) => {
      splashProgress(total ? done / total : 1);
      if (total > 2_000_000) splashStatus(`Atualizando para a versão ${remote.version}… ${Math.round(done / 1_000_000)} de ${Math.round(total / 1_000_000)} MB`);
    });
    // A lista nova entra por último: só vale se tudo foi trocado.
    mkdirSync(join(staging, 'files', 'resources'), { recursive: true });
    writeFileSyncFs(join(staging, 'files', 'resources', 'manifest.json'), JSON.stringify(remote, null, 1) + '\n');
    // O ajudante é uma cópia da CLI (o original pode estar entre os trocados).
    const cli = join(installDir, 'resources', 'cli', `regente${EXE}`);
    const helper = join(staging, `regente-update${EXE}`);
    copyFileSync(existsSync(cli) ? cli : (dev && process.env['REGENTE_CLI_PATH']) || cli, helper);
    const plan = writeSwapPlan({
      pid: process.pid,
      installDir,
      staging: join(staging, 'files'),
      files: [...changed.map((f) => f.path), 'resources/manifest.json'],
      backup: join(staging, 'backup'),
      relaunch: (dev && process.env['REGENTE_TEST_UPDATE_RELAUNCH']) || process.execPath,
      log: join(regenteHome(), 'run', 'update.log'),
    });
    spawnProcess(helper, ['self-update', plan], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
    splashStatus('Reiniciando…');
    splashProgress(1);
    log('baixado; reiniciando para trocar os arquivos');
    setTimeout(() => app.exit(0), 300);
    return true;
  } catch (e) {
    log(`não consegui atualizar: ${(e as Error).message}`);
    updating = false;
    splashProgress(null);
    splashStatus('Não deu para atualizar agora; abrindo esta versão…');
    return false;
  }
}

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
    title: 'Colmeia',
    icon: appIcon(),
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
      // Visualizador de PDF do Chromium, para os anexos (C5).
      plugins: true,
    },
  });
  // Windows: ao fixar na barra de tarefas pela janela aberta, o atalho fixado usa estes dados
  // (nome, ícone e como reabrir). Sem eles, o Windows grava "Electron" e o ícone que tiver em cache.
  if (process.platform === 'win32' && app.isPackaged) {
    win.setAppDetails({
      appId: APP_ID,
      appIconPath: appIcon(),
      appIconIndex: 0,
      relaunchCommand: `"${process.execPath}"`,
      relaunchDisplayName: 'Colmeia',
    });
  }
  // Só aparece quando o canvas avisa que está pronto (H17); até lá fica a tela de abertura.
  // H26: o X só esconde; o Regente (daemon, agentes, navegadores) segue na bandeja.
  win.on('close', (e) => {
    if (quitting || !tray) return;
    e.preventDefault();
    win?.hide();
    trayFirstNotice();
  });
  // H27: voltar ao Regente (ou mexer na janela dele) encerra a edição no lugar de um app de criação.
  for (const ev of ['focus', 'move', 'resize', 'minimize', 'hide'] as const) win.on(ev as 'focus', endCraftEdit);
  // B3: minimizada ou na bandeja, a janela não recebe a tela do Android (quadros RGBA a até 30 fps).
  win.on('minimize', () => android.setPaused(true));
  win.on('hide', () => android.setPaused(true));
  for (const ev of ['restore', 'show'] as const) win.on(ev as 'show', () => win && android.setPaused(win.isMinimized() || !win.isVisible()));
  win.on('closed', () => (win = null));
  // H40: apps de criação escondidos junto ao monitor do Regente.
  for (const ev of ['moved', 'show', 'restore', 'maximize', 'unmaximize'] as const) win.on(ev as 'show', () => void craftAnchor().catch(() => {}));
  void win.loadFile(join(OUT, 'renderer', 'index.html'));
}

/**
 * Bandeja do Windows (H26): fechar a janela deixa o Regente aberto ali, nos ícones ocultos.
 * Clique abre a janela; o menu tem Abrir e Sair (Sair encerra o daemon e os agentes).
 */
let tray: Tray | null = null;
/** Saindo de verdade (Sair, atualização ou `app.quit()`): o X fecha em vez de esconder. */
let quitting = false;
/** Versão nova achada com o Regente aberto (H26), à espera do clique para reiniciar. */
let updateReady: Manifest | null = null;

function showWindow(): void {
  if (!win || win.isDestroyed()) return;
  if (win.isMinimized()) win.restore();
  if (!win.isVisible()) win.show();
  win.focus();
}

/** Agentes trabalhando agora (no workspace aberto), para confirmar antes de sair. */
async function busyAgents(): Promise<string[]> {
  if (!win || win.isDestroyed()) return [];
  const names = (await win.webContents
    .executeJavaScript(`[...document.querySelectorAll('.term-box[data-state="busy"]')].map((e) => e.dataset.name || '')`)
    .catch(() => [])) as unknown;
  return Array.isArray(names) ? names.map(String) : [];
}

async function quitFromTray(): Promise<void> {
  const busy = await busyAgents();
  if (busy.length) {
    const r = await dialog.showMessageBox({
      type: 'warning',
      buttons: ['Sair mesmo assim', 'Cancelar'],
      defaultId: 1,
      cancelId: 1,
      title: 'Colmeia',
      message: busy.length === 1 ? `${busy[0]} ainda está trabalhando.` : `${busy.length} agentes ainda estão trabalhando: ${busy.join(', ')}.`,
      detail: 'Sair encerra todos os agentes. A conversa do Claude e do Codex continua de onde parou quando você abrir de novo.',
    });
    if (r.response !== 0) return;
  }
  quitting = true;
  app.quit();
}

function restartToUpdate(): void {
  quitting = true;
  app.relaunch();
  app.quit();
}

function trayMenu(): Electron.MenuItemConstructorOptions[] {
  const update: Electron.MenuItemConstructorOptions[] = updateReady
    ? [{ label: `Reiniciar e atualizar (versão ${updateReady.version})`, click: restartToUpdate }, { type: 'separator' }]
    : [];
  return [
    ...update,
    { label: 'Abrir a Colmeia', click: showWindow },
    { type: 'separator' },
    { label: 'Sair (encerra os agentes)', click: () => void quitFromTray() },
  ];
}

function refreshTray(): void {
  if (!tray || tray.isDestroyed()) return;
  tray.setContextMenu(Menu.buildFromTemplate(trayMenu()));
  tray.setToolTip(updateReady ? `Colmeia: versão nova (${updateReady.version})` : 'Colmeia');
}

function createTray(): void {
  tray = new Tray(appIcon());
  tray.on('click', showWindow);
  tray.on('balloon-click', () => (updateReady ? restartToUpdate() : showWindow()));
  refreshTray();
  // Testes (só em desenvolvimento): o menu da bandeja, pelo processo principal.
  if (process.env['REGENTE_DEV'] === '1') {
    (globalThis as { regenteTray?: unknown }).regenteTray = {
      labels: () => trayMenu().map((i) => i.label ?? '-'),
      click: (label: string) => {
        const item = trayMenu().find((i) => i.label === label);
        (item?.click as (() => void) | undefined)?.();
        return !!item;
      },
      notices: () => (globalThis as { regenteTrayNotices?: string[] }).regenteTrayNotices ?? [],
    };
  }
}

/** Na primeira vez que a janela vai para a bandeja, um aviso do Windows diz onde o Regente ficou. */
function trayFirstNotice(): void {
  const flag = join(root, 'tray-notice');
  if (!tray || existsSync(flag)) return;
  try {
    writeFileSyncFs(flag, new Date().toISOString() + '\n');
  } catch {
    // sem a marca: avisa de novo da próxima vez
  }
  trayNotice('A Colmeia continua aberta aqui', 'Os agentes seguem trabalhando. Para sair, clique com o botão direito no ícone e escolha Sair.');
}

function trayNotice(title: string, content: string): void {
  const g = globalThis as { regenteTrayNotices?: string[] };
  (g.regenteTrayNotices ??= []).push(title);
  if (tray && !tray.isDestroyed() && process.platform === 'win32') tray.displayBalloon({ title, content, iconType: 'info' });
}

/** H26: com o Regente sempre aberto, confere a versão a cada 6 h e só avisa (nada reinicia sozinho). */
function startUpdateWatch(): void {
  const cfg = updateConfig();
  if (!cfg) return;
  const w = watchUpdates({
    local: () => readLocalManifest(join(cfg.installDir, 'resources', 'manifest.json')),
    check: () => fetchRelease(cfg.base, 15_000, cfg.key),
    onNew: (remote) => {
      updateReady = remote;
      refreshTray();
      trayNotice(`Versão nova da Colmeia (${remote.version})`, 'Clique aqui para reiniciar e atualizar. Os agentes reiniciam e a conversa continua de onde parou.');
    },
  });
  app.on('will-quit', w.stop);
  // Testes: conferir agora, sem esperar 6 h.
  if (cfg.dev) (globalThis as { regenteCheckUpdate?: () => Promise<unknown> }).regenteCheckUpdate = w.now;
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  // Abrir de novo pelo atalho com o Regente na bandeja: só mostra a janela.
  app.on('second-instance', showWindow);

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
      // G1: menu do botão direito, Ctrl+F (busca na página) e resultado da busca.
      contents.on('context-menu', (_ev, p) => portalContextMenu(contents, p));
      contents.on('before-input-event', (ev, input) => {
        if (input.type === 'keyDown' && (input.control || input.meta) && !input.alt && !input.shift && input.key.toLowerCase() === 'f') {
          ev.preventDefault();
          portalEvent({ kind: 'find', wc: contents.id });
        }
      });
      contents.on('found-in-page', (_ev, r) => portalEvent({ kind: 'found', wc: contents.id, active: r.activeMatchOrdinal, matches: r.matches }));
      // Sem zoom de pinça/Ctrl+roda na página: o zoom é o do canvas.
      contents.on('did-finish-load', () => void contents.setVisualZoomLevelLimits(1, 1).catch(() => {}));
      // Console e rede guardados desde já, para os agentes testarem (F3: `regente browser console`).
      contents.once('dom-ready', () => browsers.watch(contents));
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
    fixFriendlyName();
    // H46: atalhos do app (fixado na barra, Menu Iniciar, Área de Trabalho) com a identidade
    // antiga: atualiza, para a janela aberta se juntar ao ícone fixado.
    if (process.platform === 'win32' && app.isPackaged) {
      setTimeout(() => {
        try {
          const changed = fixAppShortcuts({
            exe: process.execPath,
            appId: APP_ID,
            icon: appIcon(),
            description: 'Colmeia: equipes de agentes de IA',
            dirs: shortcutDirs(process.env),
            io: { read: (lnk) => shell.readShortcutLink(lnk), update: (lnk, f) => shell.writeShortcutLink(lnk, 'update', f) },
          });
          if (changed.length) execFile(join(process.env['SystemRoot'] ?? 'C:\\Windows', 'System32', 'ie4uinit.exe'), ['-show'], { windowsHide: true }, () => {});
        } catch {
          // sem os atalhos atualizados: o ícone fixado só fica separado
        }
      }, 1500);
    }
    // H31: o vigia das janelas dos apps de criação já pronto e armado antes de qualquer app abrir
    // (o ajudante leva uns segundos para subir; os editores do workspace abrem sozinhos logo).
    if (process.platform === 'win32') void craftWindows.arm(join(root, 'apps'), 120_000).catch(() => {});
    // Uma só exceção: a página do próprio app capturando a janela de um app de criação (H27,
    // só vídeo); qual janela é decidido abaixo, no setDisplayMediaRequestHandler.
    session.defaultSession.setPermissionRequestHandler((wc, perm, cb, details) => {
      const video = 'mediaTypes' in details && (details.mediaTypes ?? []).length > 0 && (details.mediaTypes ?? []).every((m) => m === 'video');
      cb(perm === 'display-capture' && video && !!win && wc === win.webContents && details.requestingUrl.startsWith('file://'));
    });
    // Apps de criação (H27): a página do app pede a captura (getDisplayMedia) logo depois de o
    // processo principal esconder a janela do app; ela recebe só essa janela, sem áudio. Nenhum
    // outro pedido de captura é atendido.
    session.defaultSession.setDisplayMediaRequestHandler((req, cb) => {
      const next = craftCapture;
      craftCapture = null;
      if (!next || !win || req.frame?.url.startsWith('file://') !== true || Date.now() - next.at > 10_000) return cb({});
      cb({ video: next.source });
    });
    // Portais: sem câmera, microfone, localização, notificações etc. Downloads vão para a pasta
    // do navegador (H8), perguntada no primeiro.
    const portalSession = session.fromPartition(PORTAL_PARTITION);
    portalSession.setPermissionRequestHandler((_wc, _perm, cb) => cb(false));
    portalSession.on('will-download', (e, item, wc) => {
      if (!wc || wc.getType() !== 'webview' || wc.hostWebContents !== win?.webContents) {
        e.preventDefault();
        return;
      }
      downloads.handle(e, item, wc);
    });

    /** O webContents de um portal desta janela (nunca outro). */
    const portalContents = (e: IpcMainInvokeEvent, id: unknown): Electron.WebContents | null => {
      if (!fromApp(e) || typeof id !== 'number') return null;
      const wc = webContents.fromId(id);
      return wc && wc.getType() === 'webview' && wc.hostWebContents === win?.webContents ? wc : null;
    };
    protocol.handle(FILE_SCHEME, async (req) => {
      const [ws, id, name] = new URL(req.url).pathname.split('/').filter(Boolean).map(decodeURIComponent);
      const file = attachmentPath(ws, id, name);
      if (!file || !existsSync(file)) return new Response('não encontrado', { status: 404 });
      const res = await net.fetch(pathToFileURL(file).toString());
      const headers = new Headers(res.headers);
      headers.set('access-control-allow-origin', '*');
      return new Response(res.body, { status: res.status, headers });
    });
    // Apps de criação dentro do bloco (H27): esconder a janela do app, capturar e repassar a entrada.
    ipcMain.handle('regente:craft-attach', async (e, pid: unknown, w: unknown, h: unknown) => {
      if (!fromApp(e) || process.platform !== 'win32' || typeof pid !== 'number' || pid <= 0) return null;
      await craftAnchor().catch(() => {});
      const r = await craftWindows.attach(pid, Number(w), Number(h));
      craftLog(`attach pid ${pid} ${w}x${h}: ${r ? `janela ${r.hwnd} ${JSON.stringify(r.info)}` : 'janela não encontrada'}`);
      if (!r) return null;
      const id = `window:${r.hwnd}:0`;
      // A próxima captura pedida pela página é esta janela (setDisplayMediaRequestHandler).
      // A lista de janelas do Windows às vezes demora a incluir a janela recém-escondida.
      let sources: Electron.DesktopCapturerSource[] = [];
      let source: Electron.DesktopCapturerSource | undefined;
      for (let i = 0; i < 10 && !source; i++) {
        if (i) await new Promise((res) => setTimeout(res, 500));
        sources = await desktopCapturer.getSources({ types: ['window'], thumbnailSize: { width: 0, height: 0 } });
        source = sources.find((s) => s.id === id);
      }
      if (!source) {
        craftLog(`janela ${r.hwnd} fora da lista de captura (${sources.length} janelas)`);
        return null;
      }
      craftCapture = { source, at: Date.now() };
      watchCraftDialogs(pid, r.hwnd);
      return { hwnd: r.hwnd, sourceId: id, width: r.info.cw, height: r.info.ch };
    });
    // H28: um app de criação está abrindo: a janela dele nasce escondida (sem aparecer maximizada
    // no Windows antes de o Regente esconder).
    ipcMain.handle('regente:craft-arm', async (e) => {
      if (!fromApp(e) || process.platform !== 'win32') return false;
      await craftWindows.arm(join(root, 'apps'), 60_000);
      return true;
    });
    // H28: religar o vídeo de uma janela já escondida (a captura para quando ninguém vê o bloco,
    // ou enquanto a janela de verdade está em cima dele).
    ipcMain.handle('regente:craft-capture', async (e, hwnd: unknown) => {
      if (!fromApp(e) || process.platform !== 'win32' || typeof hwnd !== 'number' || hwnd <= 0) return false;
      const id = `window:${Math.trunc(hwnd)}:0`;
      for (let i = 0; i < 6; i++) {
        if (i) await new Promise((res) => setTimeout(res, 300));
        const source = (await desktopCapturer.getSources({ types: ['window'], thumbnailSize: { width: 0, height: 0 } })).find((s) => s.id === id);
        if (source) {
          craftCapture = { source, at: Date.now() };
          return true;
        }
      }
      return false;
    });
    ipcMain.handle('regente:craft-size', async (e, hwnd: unknown, w: unknown, h: unknown) => {
      if (!fromApp(e) || typeof hwnd !== 'number') return null;
      const info = await craftWindows.size(hwnd, Number(w), Number(h));
      return { width: info.cw, height: info.ch, alive: info.alive };
    });
    // Editar no lugar: a janela do app vai para cima do bloco (retângulo em pixels CSS da página).
    ipcMain.handle('regente:craft-edit', async (e, hwnd: unknown, rect: unknown) => {
      if (!fromApp(e) || !win || typeof hwnd !== 'number' || !rect || typeof rect !== 'object') return false;
      const r = rect as { x: number; y: number; width: number; height: number };
      const cb = win.getContentBounds();
      const p = screen.dipToScreenRect(win, { x: Math.round(cb.x + r.x), y: Math.round(cb.y + r.y), width: Math.round(r.width), height: Math.round(r.height) });
      if (craftEditing && craftEditing !== hwnd) await craftWindows.park(craftEditing);
      craftEditing = hwnd;
      await craftWindows.edit(hwnd, p.x, p.y, p.width, p.height, Number(win.getNativeWindowHandle().readBigUInt64LE()));
      return true;
    });
    ipcMain.handle('regente:craft-park', async (e, hwnd: unknown) => {
      if (!fromApp(e) || typeof hwnd !== 'number') return false;
      if (craftEditing === hwnd) craftEditing = null;
      await craftWindows.park(hwnd);
      return true;
    });

    ipcMain.handle('regente:pick-files', async (e) => {
      if (!fromApp(e) || !win) return [];
      // Testes (só em desenvolvimento): o arquivo vem do ambiente em vez do diálogo nativo.
      const test = process.env['REGENTE_DEV'] === '1' ? process.env['REGENTE_TEST_DIALOG_FILE'] : undefined;
      if (test) return test.split(delimiter).filter(Boolean);
      const r = await dialog.showOpenDialog(win, { title: 'Anexar arquivos', properties: ['openFile', 'multiSelections'] });
      return r.canceled ? [] : r.filePaths;
    });
    // Abre o anexo no programa padrão do sistema (só arquivos de anexo; clique seu no botão "Abrir").
    ipcMain.handle('regente:open-attachment', async (e, ws: unknown, id: unknown, name: unknown) => {
      const file = fromApp(e) ? attachmentPath(ws, id, name) : null;
      if (!file || !existsSync(file)) return 'anexo não encontrado';
      return shell.openPath(file);
    });
    // Simulador Android (D5): o emulador do SDK, sem janela; a tela vem para o nó por IPC.
    ipcMain.handle('regente:android-list', (e) => {
      if (!fromApp(e)) throw new Error('origem recusada');
      return android.list();
    });
    // Android 14 do Regente (G3): situação, instalação (com o aceite da licença feito por você na
    // tela) e aquecimento do primeiro boot.
    ipcMain.handle('regente:android-setup', (e) => {
      if (!fromApp(e)) throw new Error('origem recusada');
      return android.phoneSetup();
    });
    ipcMain.handle('regente:android-install', (e, accept: unknown) => {
      if (!fromApp(e)) throw new Error('origem recusada');
      const target = e.sender;
      return android.installPhone(accept === true, (p) => {
        if (!target.isDestroyed()) target.send('regente:android-progress', p);
      });
    });
    ipcMain.handle('regente:android-warming', (e, avd: unknown) => {
      if (!fromApp(e) || typeof avd !== 'string') throw new Error('pedido inválido');
      return android.warming(avd);
    });
    ipcMain.handle('regente:android-info', (e, avd: unknown) => {
      if (!fromApp(e) || typeof avd !== 'string') throw new Error('pedido inválido');
      return android.info(avd);
    });
    ipcMain.handle('regente:android-keep', (e, avds: unknown) => {
      if (!fromApp(e) || !Array.isArray(avds) || !avds.every((a) => typeof a === 'string')) throw new Error('pedido inválido');
      android.keep(avds as string[]);
      return true;
    });
    // Desempenho do aparelho (F1): RAM, núcleos e vídeo.
    ipcMain.handle('regente:android-perf', (e, avd: unknown, set: unknown) => {
      if (!fromApp(e) || typeof avd !== 'string') throw new Error('pedido inválido');
      if (set === undefined) return android.perfInfo(avd);
      const p = set as { ramMb?: unknown; cores?: unknown; gpu?: unknown };
      if (typeof p.ramMb !== 'number' || typeof p.cores !== 'number' || (p.gpu !== 'host' && p.gpu !== 'auto')) throw new Error('pedido inválido');
      return android.setPerf(avd, { ramMb: p.ramMb, cores: p.cores, gpu: p.gpu });
    });
    ipcMain.handle('regente:android-restart', (e, avd: unknown) => {
      if (!fromApp(e) || typeof avd !== 'string') throw new Error('pedido inválido');
      return android.restart(avd);
    });
    ipcMain.handle('regente:android-start', (e, avd: unknown) => {
      if (!fromApp(e) || typeof avd !== 'string') throw new Error('pedido inválido');
      return android.start(avd);
    });
    ipcMain.handle('regente:android-stream', (e, view: unknown, avd: unknown, w: unknown, h: unknown) => {
      if (!fromApp(e) || typeof view !== 'string' || typeof avd !== 'string' || typeof w !== 'number' || typeof h !== 'number') throw new Error('pedido inválido');
      const target = e.sender;
      android.stream(view, avd, w, h, (f) => {
        if (!target.isDestroyed()) target.send('regente:android-frame', f);
      });
      return true;
    });
    ipcMain.handle('regente:android-unstream', (e, view: unknown) => {
      if (!fromApp(e) || typeof view !== 'string') throw new Error('pedido inválido');
      android.unstream(view);
      return true;
    });
    ipcMain.handle('regente:android-input', (e, avd: unknown, ev: unknown) => {
      if (!fromApp(e) || typeof avd !== 'string' || typeof ev !== 'object' || ev === null) throw new Error('pedido inválido');
      return android.input(avd, ev as AndroidInput);
    });
    ipcMain.handle('regente:android-do', async (e, avd: unknown, op: unknown, arg: unknown) => {
      if (!fromApp(e) || typeof avd !== 'string' || typeof op !== 'string') throw new Error('pedido inválido');
      switch (op) {
        case 'screenshot':
          return android.screenshot(avd, arg === 'full');
        case 'dump':
          return android.dump(avd, typeof arg === 'number' ? arg : 300);
        case 'exec': {
          const { script, quiet } = (arg ?? {}) as { script?: unknown; quiet?: unknown };
          if (typeof script !== 'string') throw new Error('pedido inválido');
          return android.exec(avd, script, quiet === true);
        }
        case 'read':
          return android.read(avd);
        case 'tap': {
          const { x, y } = arg as { x: number; y: number };
          await android.tap(avd, Number(x), Number(y));
          return true;
        }
        case 'open':
          await android.open(avd, String(arg));
          return true;
        case 'top':
          return android.top(avd);
        default:
          throw new Error(`operação desconhecida: ${op}`);
      }
    });
    // G1: busca na página.
    ipcMain.handle('regente:portal-find', (e, id: unknown, text: unknown, forward: unknown, next: unknown) => {
      const wc = portalContents(e, id);
      if (!wc || typeof text !== 'string' || !text || text.length > 1000) return false;
      wc.findInPage(text, { forward: forward !== false, findNext: next === true });
      return true;
    });
    ipcMain.handle('regente:portal-find-stop', (e, id: unknown) => {
      const wc = portalContents(e, id);
      if (!wc) return false;
      wc.stopFindInPage('clearSelection');
      return true;
    });
    // Comandos dos agentes no navegador (F3): roteiro rodado pelo CDP no portal.
    ipcMain.handle('regente:browser-exec', (e, id: unknown, script: unknown, quiet: unknown) => {
      const wc = portalContents(e, id);
      if (!wc || typeof script !== 'string' || script.length > 100_000) throw new Error('pedido inválido');
      return browsers.exec(wc, script, quiet === true);
    });
    // Pastas de downloads (H8): a janela diz a pasta de cada navegador; lista e abre os arquivos.
    ipcMain.handle('regente:portal-downloads', (e, id: unknown, dir: unknown) => {
      const wc = portalContents(e, id);
      if (!wc || (dir !== null && (typeof dir !== 'string' || !isAbsolute(dir)))) return false;
      downloads.setDir(wc.id, dir);
      return true;
    });
    ipcMain.handle('regente:folder-list', (e, dir: unknown) => {
      if (!fromApp(e) || typeof dir !== 'string' || !isAbsolute(dir)) return null;
      return existsSync(dir) ? listDownloads(dir) : null;
    });
    // H32: o cofre de um workspace no Obsidian (se instalado) ou na pasta do Windows.
    ipcMain.handle('regente:vault-open', async (e, ws: unknown, how: unknown) => {
      if (!fromApp(e) || !WorkspaceId.safeParse(ws).success) return 'pedido inválido';
      const dir = join(root, 'workspaces', ws as string, 'vault');
      if (!existsSync(dir)) return 'o cofre ainda está vazio';
      if (how === 'obsidian') {
        try {
          await shell.openExternal(`obsidian://open?path=${encodeURIComponent(dir)}`);
          return '';
        } catch {
          // Sem o Obsidian instalado: abre a pasta.
        }
      }
      return shell.openPath(dir);
    });
    ipcMain.handle('regente:folder-open', async (e, dir: unknown, name: unknown) => {
      if (!fromApp(e) || typeof dir !== 'string' || (name !== null && typeof name !== 'string')) return 'pedido inválido';
      const target = name === null ? (isAbsolute(dir) ? dir : null) : fileIn(dir, name);
      if (!target || !existsSync(target)) return 'arquivo não encontrado';
      return shell.openPath(target);
    });
    // Print editado (H10): para a área de transferência (só da janela do app; até 60 MB).
    ipcMain.handle('regente:copy-image', async (e, dataUrl: unknown) => {
      if (!fromApp(e) || typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/png;base64,') || dataUrl.length > 60 * 1024 * 1024) return false;
      if (nativeImage.createFromDataURL(dataUrl).isEmpty()) return false;
      const png = Buffer.from(dataUrl.slice('data:image/png;base64,'.length), 'base64');
      // Outro programa pode estar segurando a área de transferência: confere e tenta de novo.
      for (let attempt = 0; attempt < 3; attempt++) {
        await clipboard.write([new ClipboardItem({ 'image/png': new Blob([png], { type: 'image/png' }) })]).catch(() => {});
        if (await clipboard.has('image/png').catch(() => false)) return true;
        await new Promise((r) => setTimeout(r, 150));
      }
      return false;
    });
    ipcMain.handle('regente:portal-capture', async (e, id: unknown) => {
      const wc = portalContents(e, id);
      if (!wc) throw new Error('portal não encontrado');
      return (await wc.capturePage()).toPNG().toString('base64');
    });
    // Print nítido (H14): um pedaço da janela numa escala maior, pelo DevTools, sem mexer no que
    // aparece na tela. (A página do navegador sai inteira pelo próprio portal, H15.)
    ipcMain.handle('regente:capture-sharp', async (e, x: unknown, y: unknown, width: unknown, height: unknown, scale: unknown) => {
      if (!fromApp(e) || !win) return null;
      const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : NaN);
      const clip = { x: n(x), y: n(y), width: n(width), height: n(height), scale: Math.min(10, Math.max(1, n(scale))) };
      if (Object.values(clip).some(Number.isNaN) || clip.width < 1 || clip.height < 1 || clip.width > 10_000 || clip.height > 10_000) return null;
      const wc = win.webContents;
      if (!wc.debugger.isAttached()) wc.debugger.attach('1.3');
      const r = (await wc.debugger.sendCommand('Page.captureScreenshot', { format: 'png', clip })) as { data: string };
      return `data:image/png;base64,${r.data}`;
    });
    // Pedaço da janela do Regente como imagem (H5): cobre um portal enquanto o zoom assenta. É uma
    // cópia da janela, não da página: capturar o próprio `<webview>` faz o Chromium redimensioná-lo.
    ipcMain.handle('regente:capture-region', async (e, x: unknown, y: unknown, width: unknown, height: unknown) => {
      if (!fromApp(e) || !win) return null;
      const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : NaN);
      const rect = { x: n(x), y: n(y), width: n(width), height: n(height) };
      if (Object.values(rect).some(Number.isNaN) || rect.width < 1 || rect.height < 1 || rect.width > 10_000 || rect.height > 10_000) return null;
      return (await win.webContents.capturePage(rect)).toDataURL();
    });
    // Layout da página preso no tamanho do nó; o zoom do workspace só muda a escala (H3).
    ipcMain.handle('regente:portal-view', async (e, id: unknown, width: unknown, height: unknown, scale: unknown) => {
      const wc = portalContents(e, id);
      const ok = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n > 0;
      if (!wc || !ok(width) || !ok(height) || !ok(scale) || width > 10_000 || height > 10_000 || scale > 10) return false;
      await setPortalView(wc, { width, height, scale });
      return true;
    });
    // Aparelho do portal: user agent e tela de celular; com `reload`, recarrega aqui mesmo, depois
    // de aplicar, para a página já nascer com a largura certa (sem corrida com a janela).
    // Pelo protocolo do DevTools (como o modo dispositivo do Chrome): vale para as próximas
    // navegações também (a emulação do Electron se perdia ao recarregar) e emula toque.
    ipcMain.handle('regente:portal-device', async (e, id: unknown, device: unknown, landscape: unknown, reload: unknown) => {
      const wc = portalContents(e, id);
      if (!wc || typeof device !== 'string' || !Object.hasOwn(PORTAL_DEVICES, device)) return false;
      const d = PORTAL_DEVICES[device as PortalDevice];
      if (!wc.debugger.isAttached()) wc.debugger.attach('1.3');
      const cdp = (method: string, params: Record<string, unknown> = {}) => wc.debugger.sendCommand(method, params);
      // A emulação é trocada inteira aqui; o renderer prende o tamanho do portal de novo depois (H3).
      forgetPortalView(wc);
      if (!d.mobile) {
        await cdp('Emulation.clearDeviceMetricsOverride');
        await cdp('Emulation.setTouchEmulationEnabled', { enabled: false });
        await cdp('Emulation.setUserAgentOverride', { userAgent: desktopUserAgent(app.userAgentFallback) });
      } else {
        const [width, height] = landscape === true ? [d.height, d.width] : [d.width, d.height];
        await cdp('Emulation.setUserAgentOverride', { userAgent: d.ua });
        await cdp('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 0, mobile: true, screenWidth: width, screenHeight: height });
        await cdp('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
      }
      if (reload === true) wc.reload();
      return true;
    });
    supervisor = new DaemonSupervisor(supervisorOptions());

    ipcMain.handle('regente:connection', (e) => {
      if (!fromApp(e)) throw new Error('origem recusada');
      return supervisor!.connection();
    });
    // H39: copiar texto (convite etc.). A página não tem a permissão da área de transferência.
    ipcMain.handle('regente:copy-text', async (e, text: unknown) => {
      if (!fromApp(e) || typeof text !== 'string' || text.length > 100_000) return false;
      await clipboard.writeText(text);
      return (await clipboard.readText()) === text;
    });
    // H49: ler o texto copiado (colar com o botão direito no terminal; a página não tem permissão).
    ipcMain.handle('regente:read-text', async (e) => {
      if (!fromApp(e)) return '';
      return await clipboard.readText();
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
            filters: [{ name: 'Modelo da Colmeia', extensions: ['json'] }],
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
            filters: [{ name: 'Modelo da Colmeia', extensions: ['json'] }],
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

    // Tela de abertura (H17): a principal primeiro (escondida, já carregando), depois a de abertura.
    // Testes (só em desenvolvimento): a tela de abertura fica um pouco mais, para ser conferida.
    const holdSplash = process.env['REGENTE_DEV'] === '1' ? Number(process.env['REGENTE_TEST_SPLASH_MS'] || 0) : 0;
    ipcMain.on('regente:ready', (e) => {
      if (fromApp(e)) setTimeout(showMain, holdSplash);
    });
    void (async () => {
      createSplash();
      // H23: versão nova primeiro (antes de subir o daemon e o canvas).
      if (await updateBeforeStart()) return;
      createWindow();
      createTray();
      startUpdateWatch();
      splashStatus('Iniciando a Colmeia…');
      win?.webContents.once('did-finish-load', () => splashStatus('Abrindo os workspaces…'));
    })();
  });

  app.on('window-all-closed', () => app.quit());

  // Encerra o daemon que esta janela lançou (e os agentes dele) antes de sair.
  let stopped = false;
  // E os aparelhos Android em uso, salvando o estado (só espera o emulador aceitar o pedido).
  // Sair do Regente fecha os apps de criação (o daemon também fecha; aqui é a garantia, caso ele
  // não chegue a tempo ou nem tenha sido aberto por esta janela).
  app.on('will-quit', () => {
    craftWindows.killAll();
    craftWindows.close();
  });
  app.on('before-quit', (e) => {
    quitting = true;
    if (stopped) return;
    e.preventDefault();
    void Promise.allSettled([supervisor?.child ? supervisor.stop() : Promise.resolve(), android.shutdown()]).finally(() => {
      stopped = true;
      app.quit();
    });
  });
}
