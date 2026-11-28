/**
 * Um portal de navegador visto pelos comandos dos agentes (F3): fala com o `webContents` do
 * `<webview>` pelo protocolo do DevTools (CDP, `wc.debugger`). Assim:
 *
 * - clique, teclas e texto são entrada de verdade (`Input.dispatch*`), não `el.click()` sintético;
 * - depois de uma ação, espera a página assentar: navegação terminada, rede quieta e o DOM parado;
 * - erros do console, exceções e respostas HTTP com erro ficam guardados para `console`/`network`
 *   e aparecem como aviso na resposta da ação que os causou;
 * - `alert`/`confirm` abertos durante um comando de agente são aceitos e relatados (senão a página
 *   travaria esperando um clique); fora disso aparecem para você responder (G1).
 */
import type { WebContents } from 'electron';
import { normalizeWebUrl as normalizeUrl } from '@regente/protocol';
import type { Browser } from './commands.ts';
import { agentSizedPortalView, restorePortalView } from './portal-view.ts';
import { snapshotInPage, type PageSnapshot } from './snapshot.ts';

export interface ConsoleEntry {
  level: 'error' | 'warning';
  text: string;
  at: number;
}

export interface NetEntry {
  method: string;
  url: string;
  status: number;
  /** "failed: net::ERR_..." quando nem chegou resposta. */
  error?: string;
  ms: number;
  at: number;
}

/** Um download do navegador (H8). */
export interface DownloadEntry {
  name: string;
  /** Onde fica (ou ficaria) o arquivo. */
  path: string;
  state: 'progressing' | 'completed' | 'cancelled' | 'interrupted';
  bytes: number;
  error?: string;
}

const MAX_LOG = 200;
/** Requisições abertas há mais que isto não seguram a espera (WebSocket, long polling, SSE). */
const LONG_REQUEST_MS = 2500;

type Msg = (event: Electron.Event, method: string, params: Record<string, unknown>) => void;

/** Marca no `console.debug` com que a página relata um diálogo respondido durante um comando. */
const DIALOG_MARK = '__regente_dialog__';

/** Troca `alert/confirm/prompt` (nesta página e nos frames do mesmo site) por respostas imediatas. */
const DIALOG_PATCH = `(() => {
  const patch = (w) => {
    try {
      if (!w.__regenteDlg) {
        const tell = (type, m) => { try { w.console.debug(${JSON.stringify(DIALOG_MARK)} + JSON.stringify([type, String(m == null ? '' : m).slice(0, 200)])); } catch (e) {} };
        w.__regenteDlg = { alert: w.alert, confirm: w.confirm, prompt: w.prompt };
        w.alert = function (m) { tell('alert', m); };
        w.confirm = function (m) { tell('confirm', m); return true; };
        w.prompt = function (m, d) { tell('prompt', m); return d === undefined ? '' : String(d); };
      }
      for (let i = 0; i < w.frames.length; i++) patch(w.frames[i]);
    } catch (e) {}
  };
  patch(window);
})()`;

const DIALOG_UNPATCH = `(() => {
  const un = (w) => {
    try {
      const o = w.__regenteDlg;
      if (o) { w.alert = o.alert; w.confirm = o.confirm; w.prompt = o.prompt; delete w.__regenteDlg; }
      for (let i = 0; i < w.frames.length; i++) un(w.frames[i]);
    } catch (e) {}
  };
  un(window);
})()`;

export class BrowserPage implements Browser {
  readonly wc: WebContents;
  readonly console: ConsoleEntry[] = [];
  readonly network: NetEntry[] = [];
  /** Até onde o agente já viu (os avisos novos aparecem uma vez só). */
  seenConsole = 0;
  seenNetwork = 0;
  readonly downloads: DownloadEntry[] = [];
  seenDownloads = 0;
  #downloadWaiters = new Set<() => void>();
  dialogs: string[] = [];
  /** Comandos de agente em curso (diálogos só são aceitos sozinhos durante eles). */
  agentActive = 0;
  #patchScript: string | null = null;
  #ready: Promise<void> | null = null;
  #inflight = new Map<string, { method: string; url: string; t: number; type: string }>();
  #loading = false;
  #lastActivity = Date.now();
  #onMsg: Msg | null = null;

  constructor(wc: WebContents) {
    this.wc = wc;
  }

  get pendingRequests(): number {
    const now = Date.now();
    let n = 0;
    for (const r of this.#inflight.values()) if (now - r.t < LONG_REQUEST_MS && r.type !== 'WebSocket' && r.type !== 'EventSource') n++;
    return n;
  }

  /** Liga o debugger (ou aproveita o já ligado pelo modo celular) e os eventos usados. */
  ready(): Promise<void> {
    if (this.#ready) return this.#ready;
    this.#ready = (async () => {
      const dbg = this.wc.debugger;
      if (!dbg.isAttached()) dbg.attach('1.3');
      this.#onMsg = (_e, method, p) => this.#event(method, p);
      dbg.on('message', this.#onMsg);
      dbg.once('detach', () => {
        this.#ready = null;
      });
      await Promise.all([this.send('Page.enable'), this.send('Runtime.enable'), this.send('Network.enable'), this.send('Log.enable')]);
    })();
    this.#ready.catch(() => (this.#ready = null));
    return this.#ready;
  }

  /** O processo principal avisa cada download deste navegador (e cada mudança dele). */
  trackDownload(entry: DownloadEntry): void {
    if (!this.downloads.includes(entry)) {
      this.downloads.push(entry);
      if (this.downloads.length > MAX_LOG) {
        this.downloads.shift();
        this.seenDownloads = Math.max(0, this.seenDownloads - 1);
      }
    }
    for (const w of this.#downloadWaiters) w();
  }

  downloadUrl(url: string): void {
    this.wc.downloadURL(url);
  }

  async waitDownload(index: number, startMs: number, doneMs: number): Promise<DownloadEntry | null> {
    const t0 = Date.now();
    for (;;) {
      const d = this.downloads[index];
      if (d && d.state !== 'progressing') return d;
      const limit = d ? doneMs : startMs;
      const left = t0 + limit - Date.now();
      if (left <= 0) return d ?? null;
      await new Promise<void>((resolve) => {
        const done = () => {
          clearTimeout(t);
          this.#downloadWaiters.delete(done);
          resolve();
        };
        const t = setTimeout(done, Math.min(left, 1000));
        this.#downloadWaiters.add(done);
      });
    }
  }

  dispose(): void {
    if (this.#onMsg && !this.wc.isDestroyed()) this.wc.debugger.removeListener('message', this.#onMsg);
    this.#onMsg = null;
    this.#ready = null;
  }

  /**
   * Começo de um comando de agente (G1): `alert`/`confirm`/`prompt` passam a responder sozinhos
   * dentro da página (aceitos e relatados). Responder pelo CDP não basta: o Electron já abriu a
   * caixa do sistema e ela ficaria órfã na tela. Vale também para páginas que abrirem durante o
   * comando.
   */
  async agentBegin(): Promise<void> {
    this.agentActive++;
    if (this.agentActive > 1) return;
    try {
      const r = await this.send<{ identifier: string }>('Page.addScriptToEvaluateOnNewDocument', { source: DIALOG_PATCH });
      this.#patchScript = r.identifier;
    } catch {
      // sem o script para páginas novas: o CDP ainda aceita (com a caixa órfã)
    }
    await this.eval(DIALOG_PATCH).catch(() => {});
  }

  async agentEnd(): Promise<void> {
    this.agentActive = Math.max(0, this.agentActive - 1);
    if (this.agentActive > 0) return;
    const id = this.#patchScript;
    this.#patchScript = null;
    if (id) await this.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: id }).catch(() => {});
    await this.eval(DIALOG_UNPATCH).catch(() => {});
  }

  send<T = unknown>(method: string, params: Record<string, unknown> = {}): Promise<T> {
    return this.wc.debugger.sendCommand(method, params) as Promise<T>;
  }

  #push<T>(list: T[], item: T): void {
    list.push(item);
    if (list.length > MAX_LOG) {
      const drop = list.length - MAX_LOG;
      list.splice(0, drop);
      if (list === (this.console as unknown)) this.seenConsole = Math.max(0, this.seenConsole - drop);
      else this.seenNetwork = Math.max(0, this.seenNetwork - drop);
    }
  }

  #event(method: string, p: Record<string, unknown>): void {
    this.#lastActivity = Date.now();
    switch (method) {
      case 'Runtime.consoleAPICalled': {
        const type = String(p['type']);
        const first = (p['args'] as Array<{ value?: unknown }> | undefined)?.[0]?.value;
        if (type === 'debug' && typeof first === 'string' && first.startsWith(DIALOG_MARK)) {
          try {
            const [kind, message] = JSON.parse(first.slice(DIALOG_MARK.length)) as [string, string];
            this.dialogs.push(`${kind} "${message}" (accepted)`);
          } catch {
            // marca malformada: ignora
          }
          return;
        }
        if (type !== 'error' && type !== 'warning' && type !== 'assert') return;
        const args = (p['args'] as Array<{ value?: unknown; description?: string }> | undefined) ?? [];
        const text = args.map((a) => (a.value !== undefined ? (typeof a.value === 'string' ? a.value : JSON.stringify(a.value)) : (a.description ?? ''))).join(' ');
        this.#push(this.console, { level: type === 'warning' ? 'warning' : 'error', text: text.slice(0, 500), at: Date.now() });
        return;
      }
      case 'Runtime.exceptionThrown': {
        const d = p['exceptionDetails'] as { text?: string; exception?: { description?: string }; url?: string; lineNumber?: number } | undefined;
        const text = (d?.exception?.description ?? d?.text ?? 'exception').split('\n').slice(0, 2).join(' ');
        this.#push(this.console, { level: 'error', text: `uncaught: ${text}`.slice(0, 500), at: Date.now() });
        return;
      }
      case 'Log.entryAdded': {
        const e = p['entry'] as { level?: string; text?: string; url?: string; source?: string } | undefined;
        // Falhas de rede já aparecem em `network` (com método e status); aqui seriam repetidas.
        if (e?.level !== 'error' || e.source === 'network') return;
        this.#push(this.console, { level: 'error', text: `${e.text ?? ''}${e.url ? ` (${e.url})` : ''}`.slice(0, 500), at: Date.now() });
        return;
      }
      case 'Network.requestWillBeSent': {
        const r = p['request'] as { method: string; url: string };
        this.#inflight.set(String(p['requestId']), { method: r.method, url: r.url, t: Date.now(), type: String(p['type'] ?? '') });
        return;
      }
      case 'Network.responseReceived': {
        const req = this.#inflight.get(String(p['requestId']));
        const res = p['response'] as { status: number; url: string };
        if (res.status >= 400 && req) this.#push(this.network, { method: req.method, url: res.url, status: res.status, ms: Date.now() - req.t, at: Date.now() });
        return;
      }
      case 'Network.loadingFinished':
        this.#inflight.delete(String(p['requestId']));
        return;
      case 'Network.loadingFailed': {
        const id = String(p['requestId']);
        const req = this.#inflight.get(id);
        this.#inflight.delete(id);
        if (req && !p['canceled']) this.#push(this.network, { method: req.method, url: req.url, status: 0, error: String(p['errorText'] ?? 'failed'), ms: Date.now() - req.t, at: Date.now() });
        return;
      }
      case 'Page.frameStartedLoading':
        this.#loading = true;
        return;
      case 'Page.loadEventFired':
      case 'Page.frameStoppedLoading':
        this.#loading = false;
        return;
      case 'Page.javascriptDialogOpening': {
        // Fora de um comando de agente quem abriu foi você: a caixa do sistema aparece e você
        // responde (G1; antes era aceita sozinha, e um "Apagar?" passava sem você ver).
        if (this.agentActive === 0) return;
        // Durante um comando, os diálogos já são respondidos dentro da página (`DIALOG_PATCH`);
        // este é o caso que escapou (ex.: `beforeunload`): aceito e relatado, senão a página travaria.
        const type = String(p['type']);
        const message = String(p['message'] ?? '');
        this.dialogs.push(`${type} "${message.slice(0, 200)}" (accepted)`);
        void this.send('Page.handleJavaScriptDialog', { accept: true, ...(type === 'prompt' && { promptText: String(p['defaultPrompt'] ?? '') }) }).catch(() => {});
        return;
      }
    }
  }

  /**
   * Espera a página assentar depois de uma ação: até `maxMs`, sai quando não está carregando, não há
   * requisição curta aberta e nada mudou (rede, DOM, console) por `quietMs`.
   */
  async settle(maxMs = 8000, quietMs = 250): Promise<void> {
    const t0 = Date.now();
    // O DOM mexendo também conta como atividade (observado dentro da página).
    await this.eval(`(() => { const w = window; if (w.__regenteMo) return; w.__regenteLast = Date.now(); w.__regenteMo = new MutationObserver(() => (w.__regenteLast = Date.now())); w.__regenteMo.observe(document, { subtree: true, childList: true, attributes: true, characterData: true }); })()`).catch(() => {});
    for (;;) {
      await new Promise((r) => setTimeout(r, 60));
      if (Date.now() - t0 > maxMs) return;
      if (this.#loading || this.wc.isLoading() || this.pendingRequests > 0) continue;
      const domLast = Number(await this.eval('window.__regenteLast || 0').catch(() => 0));
      const last = Math.max(this.#lastActivity, domLast);
      if (Date.now() - last >= quietMs) return;
    }
  }

  async eval<T = unknown>(expression: string): Promise<T> {
    const r = await this.send<{ result: { value?: T; description?: string }; exceptionDetails?: { exception?: { description?: string }; text?: string } }>('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise: true,
      userGesture: true,
    });
    if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception?.description ?? r.exceptionDetails.text ?? 'error').split('\n')[0]);
    return r.result.value as T;
  }

  async snapshot(all = false, max = 150): Promise<PageSnapshot> {
    return this.eval<PageSnapshot>(`(${snapshotInPage.toString()})(${JSON.stringify({ all, max })})`);
  }

  /** Centro do elemento `ref` da última leitura, já rolado para a tela (px da página visível). */
  async locate(ref: number): Promise<{ x: number; y: number; tag: string; type: string } | null> {
    return this.eval(
      `(() => { const el = (window.__regente && window.__regente.refs || [])[${ref - 1}]; if (!el || !el.isConnected) return null; el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' }); const r = el.getBoundingClientRect(); return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2), tag: el.tagName.toLowerCase(), type: el.type || '' }; })()`,
    );
  }

  async locateCss(selector: string): Promise<{ x: number; y: number; tag: string; type: string } | null> {
    return this.eval(
      `(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el) return null; el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' }); const r = el.getBoundingClientRect(); return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2), tag: el.tagName.toLowerCase(), type: el.type || '' }; })()`,
    );
  }

  async navigate(to: { url: string } | 'back' | 'forward' | 'reload'): Promise<void> {
    const wc = this.wc;
    if (to === 'back') {
      if (!wc.navigationHistory.canGoBack()) throw new Error('there is no previous page');
      wc.navigationHistory.goBack();
    } else if (to === 'forward') {
      if (!wc.navigationHistory.canGoForward()) throw new Error('there is no next page');
      wc.navigationHistory.goForward();
    } else if (to === 'reload') wc.reload();
    else {
      const url = normalizeUrl(to.url);
      if (!url) throw new Error('only http:// and https:// addresses');
      // Redirecionamento ou navegação interrompida rejeita; o endereço final é o que vale.
      await wc.loadURL(url).catch(() => {});
      return;
    }
    // Espera a navegação começar (a espera por assentar vem depois).
    await new Promise((r) => setTimeout(r, 150));
  }

  url(): { url: string; title: string } {
    return { url: this.wc.getURL(), title: this.wc.getTitle() };
  }

  /**
   * Captura reduzida (largura de até 800 px, JPEG), já que uma imagem custa tokens pelo tamanho;
   * `full`: a página inteira, em PNG, pelo CDP.
   */
  async screenshot(full: boolean): Promise<string> {
    if (full) {
      const r = await this.send<{ data: string }>('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true });
      return r.data;
    }
    const img = await this.wc.capturePage();
    const { width } = img.getSize();
    return (width > 800 ? img.resize({ width: 800, quality: 'good' }) : img).toJPEG(75).toString('base64');
  }

  async setFiles(ref: number, files: string[]): Promise<void> {
    const r = await this.send<{ result: { objectId?: string; subtype?: string } }>('Runtime.evaluate', {
      expression: `(() => { const el = (window.__regente && window.__regente.refs || [])[${ref - 1}]; if (!el) return null; return el.tagName === 'INPUT' && el.type === 'file' ? el : el.querySelector('input[type=file]') || (el.htmlFor && document.getElementById(el.htmlFor)) || null; })()`,
    });
    if (!r.result.objectId || r.result.subtype === 'null') throw new Error('that item is not a file input');
    await this.send('DOM.setFileInputFiles', { files, objectId: r.result.objectId });
  }

  async viewport(size: { width: number; height: number } | null): Promise<void> {
    // `reset`: volta ao tamanho preso do portal (H3), se houver; senão solta a emulação.
    if (!size) {
      if (!(await restorePortalView(this.wc))) await this.send('Emulation.clearDeviceMetricsOverride');
    } else {
      agentSizedPortalView(this.wc);
      await this.send('Emulation.setDeviceMetricsOverride', { width: size.width, height: size.height, deviceScaleFactor: 0, mobile: size.width < 700 });
    }
  }

  async click(x: number, y: number, count = 1, button: 'left' | 'right' = 'left'): Promise<void> {
    await this.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
    for (let i = 1; i <= count; i++) {
      await this.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button, clickCount: i });
      await this.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button, clickCount: i });
    }
  }

  async hover(x: number, y: number): Promise<void> {
    await this.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
  }

  async wheel(x: number, y: number, dy: number): Promise<void> {
    await this.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x, y, deltaX: 0, deltaY: dy });
  }

  async insertText(text: string): Promise<void> {
    await this.send('Input.insertText', { text });
  }

  /** Tecla com modificadores (`Enter`, `ctrl+a`, `shift+Tab`). */
  async key(combo: string): Promise<void> {
    const parts = combo.split('+');
    const name = parts.pop()!;
    const mods = parts.map((m) => m.toLowerCase());
    const modifiers = (mods.includes('alt') ? 1 : 0) | (mods.includes('ctrl') || mods.includes('control') ? 2 : 0) | (mods.includes('meta') || mods.includes('cmd') ? 4 : 0) | (mods.includes('shift') ? 8 : 0);
    const k = keyInfo(name);
    const base = { modifiers, key: k.key, code: k.code, windowsVirtualKeyCode: k.vk, nativeVirtualKeyCode: k.vk };
    await this.send('Input.dispatchKeyEvent', { type: k.text && !(modifiers & 6) ? 'keyDown' : 'rawKeyDown', ...base, ...(k.text && !(modifiers & 6) && { text: k.text, unmodifiedText: k.text }) });
    await this.send('Input.dispatchKeyEvent', { type: 'keyUp', ...base });
  }
}

const NAMED: Record<string, { key: string; code: string; vk: number; text?: string }> = {
  enter: { key: 'Enter', code: 'Enter', vk: 13, text: '\r' },
  tab: { key: 'Tab', code: 'Tab', vk: 9 },
  escape: { key: 'Escape', code: 'Escape', vk: 27 },
  esc: { key: 'Escape', code: 'Escape', vk: 27 },
  backspace: { key: 'Backspace', code: 'Backspace', vk: 8 },
  delete: { key: 'Delete', code: 'Delete', vk: 46 },
  space: { key: ' ', code: 'Space', vk: 32, text: ' ' },
  up: { key: 'ArrowUp', code: 'ArrowUp', vk: 38 },
  down: { key: 'ArrowDown', code: 'ArrowDown', vk: 40 },
  left: { key: 'ArrowLeft', code: 'ArrowLeft', vk: 37 },
  right: { key: 'ArrowRight', code: 'ArrowRight', vk: 39 },
  arrowup: { key: 'ArrowUp', code: 'ArrowUp', vk: 38 },
  arrowdown: { key: 'ArrowDown', code: 'ArrowDown', vk: 40 },
  arrowleft: { key: 'ArrowLeft', code: 'ArrowLeft', vk: 37 },
  arrowright: { key: 'ArrowRight', code: 'ArrowRight', vk: 39 },
  home: { key: 'Home', code: 'Home', vk: 36 },
  end: { key: 'End', code: 'End', vk: 35 },
  pageup: { key: 'PageUp', code: 'PageUp', vk: 33 },
  pagedown: { key: 'PageDown', code: 'PageDown', vk: 34 },
};

export function keyInfo(name: string): { key: string; code: string; vk: number; text?: string } {
  const named = NAMED[name.toLowerCase()];
  if (named) return named;
  if (/^f([1-9]|1[0-2])$/i.test(name)) {
    const n = Number(name.slice(1));
    return { key: `F${n}`, code: `F${n}`, vk: 111 + n };
  }
  if (name.length === 1) {
    const up = name.toUpperCase();
    const code = /[a-z]/i.test(name) ? `Key${up}` : /\d/.test(name) ? `Digit${name}` : '';
    return { key: name, code, vk: up.charCodeAt(0), text: name };
  }
  throw new Error(`unknown key "${name}" (try enter, tab, escape, backspace, up, down, ctrl+a...)`);
}
