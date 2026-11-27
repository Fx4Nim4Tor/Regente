/**
 * Navegadores dos portais, vistos pelos agentes (F3): um `BrowserPage` (CDP) e a última leitura por
 * `webContents`. A janela manda o roteiro (`regente browser …`) com o id do webContents do portal; o
 * processo principal confere que ele é um portal da janela do app antes de usar.
 */
import type { WebContents } from 'electron';
import type { RunResult } from '../android/commands.ts';
import { BrowserSession, runBrowserScript } from './commands.ts';
import { BrowserPage, type DownloadEntry } from './page.ts';

export class BrowserManager {
  #pages = new Map<number, { page: BrowserPage; ses: BrowserSession }>();
  readonly #log: (line: string) => void;

  constructor(log: (line: string) => void = () => {}) {
    this.#log = log;
  }

  #get(wc: WebContents): { page: BrowserPage; ses: BrowserSession } {
    let it = this.#pages.get(wc.id);
    if (!it || it.page.wc !== wc) {
      it = { page: new BrowserPage(wc), ses: new BrowserSession() };
      this.#pages.set(wc.id, it);
      wc.once('destroyed', () => {
        this.#pages.get(wc.id)?.page.dispose();
        this.#pages.delete(wc.id);
      });
      // Página nova: a leitura antiga não vale mais (os números apontariam para outra página).
      wc.on('did-navigate', () => {
        const cur = this.#pages.get(wc.id);
        if (cur) cur.ses.snap = null;
      });
    }
    return it;
  }

  /**
   * Começa a guardar console e rede já (sem esperar o primeiro comando de um agente), para o
   * `console` mostrar também o que aconteceu antes.
   */
  watch(wc: WebContents): void {
    void this.#get(wc).page.ready().catch(() => {});
  }

  /** Download deste navegador (H8): o agente vê no comando `download` e nas linhas `!`. */
  download(wc: WebContents, entry: DownloadEntry): void {
    this.#get(wc).page.trackDownload(entry);
  }

  async exec(wc: WebContents, script: string, quiet = false): Promise<RunResult> {
    const { page, ses } = this.#get(wc);
    const t0 = Date.now();
    await page.ready();
    // Diálogos da página durante o comando: respondidos sozinhos e relatados ao agente (G1).
    await page.agentBegin();
    try {
      const r = await runBrowserScript(page, ses, script, { quiet });
      this.#log(`exec ${JSON.stringify(script.length > 200 ? `${script.slice(0, 200)}…` : script)} → ${r.ok ? 'ok' : 'erro'} em ${Date.now() - t0} ms`);
      return r;
    } finally {
      await page.agentEnd();
    }
  }
}
