import { describe, expect, it } from 'vitest';
import { BrowserSession, runBrowserScript, type Browser } from './commands.ts';
import { findItem, formatSnapshot, type PageItem, type PageSnapshot } from './snapshot.ts';
import type { ConsoleEntry, DownloadEntry, NetEntry } from './page.ts';

/** F3: comandos do navegador contra uma página falsa (a de verdade é testada no e2e). */

const snap = (items: Array<Omit<PageItem, 'ref'>>, over: Partial<PageSnapshot> = {}): PageSnapshot => ({
  title: 'Login',
  url: 'http://localhost:3000/login',
  width: 1280,
  height: 800,
  scrollY: 0,
  scrollHeight: 800,
  items: items.map((it, i) => ({ ...it, ref: i + 1 })),
  more: 0,
  modal: false,
  ...over,
});

const LOGIN = snap([
  { kind: 'heading', label: 'Entrar', tags: [] },
  { kind: 'field', label: 'Email', tags: ['email', 'required'] },
  { kind: 'field', label: 'Senha', tags: ['password'] },
  { kind: 'button', label: 'Entrar', tags: [] },
  { kind: 'link', label: 'Esqueci a senha', tags: ['→ /reset'] },
]);
const HOME = snap([{ kind: 'heading', label: 'Bem-vindo', tags: [] }], { title: 'Home', url: 'http://localhost:3000/home' });

class FakeBrowser implements Browser {
  page = LOGIN;
  calls: string[] = [];
  console: ConsoleEntry[] = [];
  network: NetEntry[] = [];
  seenConsole = 0;
  seenNetwork = 0;
  downloads: DownloadEntry[] = [];
  seenDownloads = 0;
  downloadUrl = (url: string) => void this.downloads.push({ name: url.split('/').pop()!, path: `C:/dl/${url.split('/').pop()}`, state: 'completed', bytes: 2048 });
  /** Clicar neste x baixa um PDF. */
  downloadAt: number | null = null;
  waitDownload = async (i: number) => this.downloads[i] ?? null;
  dialogs: string[] = [];
  focused = true;
  snapshot = async () => this.page;
  locate = async (ref: number) => (this.page.items[ref - 1] ? { x: 10 * ref, y: 20 * ref, tag: 'x', type: '' } : null);
  locateCss = async (s: string) => (s === '#ok' ? { x: 5, y: 5, tag: 'button', type: '' } : null);
  click = async (x: number, y: number) => {
    this.calls.push(`click ${x},${y}`);
    // O botão "Entrar" (4) faz login: página nova e um erro no console.
    if (x === this.downloadAt) this.downloads.push({ name: 'senha.pdf', path: 'C:/dl/senha.pdf', state: 'completed', bytes: 3 * 1024 * 1024 });
    if (x === 40 && this.page === LOGIN) {
      this.page = HOME;
      this.console.push({ level: 'error', text: 'TypeError: x is undefined', at: 1 });
      this.network.push({ method: 'GET', url: 'http://localhost:3000/api/me', status: 500, ms: 12, at: 1 });
    }
  };
  hover = async () => {};
  wheel = async (_x: number, _y: number, dy: number) => void this.calls.push(`wheel ${dy}`);
  insertText = async (t: string) => void this.calls.push(`text ${t}`);
  key = async (k: string) => void this.calls.push(`key ${k}`);
  eval = async <T,>(expr: string): Promise<T> => {
    if (expr.includes('activeElement')) return this.focused as T;
    if (expr.includes('innerText')) return (this.page === HOME) as T;
    return 42 as T;
  };
  settle = async () => {};
  navigate = async (to: { url: string } | string) => void this.calls.push(`nav ${typeof to === 'string' ? to : to.url}`);
  url = () => ({ url: this.page.url, title: this.page.title });
  screenshot = async () => 'SHOT';
  setFiles = async (ref: number, files: string[]) => void this.calls.push(`files ${ref} ${files.join(',')}`);
  viewport = async () => {};
}

describe('leitura numerada', () => {
  it('formata como o Android e acha itens por número ou texto (botão antes de texto)', () => {
    expect(formatSnapshot(LOGIN)).toBe(
      'Login · http://localhost:3000/login · 1280x800\n[1] # "Entrar"\n[2] "Email" field {email, required}\n[3] "Senha" field {password}\n[4] "Entrar" button\n[5] "Esqueci a senha" link {→ /reset}',
    );
    expect(findItem(LOGIN, '3')?.label).toBe('Senha');
    expect(findItem(LOGIN, '[4]')?.ref).toBe(4);
    expect(findItem(LOGIN, 'entrar')?.ref).toBe(4);
    expect(findItem(LOGIN, 'esqueci')?.ref).toBe(5);
    expect(findItem(LOGIN, 'nada')).toBeNull();
    expect(formatSnapshot(snap([], { more: 12, scrollHeight: 3000 }))).toContain('(more below: 12 items; scroll down, or read --all)');
  });
});

describe('roteiro do navegador', () => {
  it('download: clica e espera o arquivo, ou baixa pelo endereço; sem download, erro claro', async () => {
    const b = new FakeBrowser();
    b.downloadAt = 50;
    const ses = new BrowserSession();
    await runBrowserScript(b, ses, 'read');
    expect(await runBrowserScript(b, ses, 'download 5')).toEqual({ ok: true, output: 'downloaded "senha.pdf" (3.0 MB) → C:/dl/senha.pdf' });
    expect((await runBrowserScript(b, ses, 'download https://x.com/a/rel.csv')).output).toBe('downloaded "rel.csv" (2 KB) → C:/dl/rel.csv');
    const none = await runBrowserScript(b, ses, 'download 2');
    expect(none.ok).toBe(false);
    expect(none.output).toContain('no download started');
    // Um download vindo de um clique comum aparece como linha "!", uma vez.
    b.page = LOGIN;
    await runBrowserScript(b, ses, 'read');
    const r = await runBrowserScript(b, ses, 'click 5');
    expect(r.output).toContain('! downloaded "senha.pdf" (3.0 MB) → C:/dl/senha.pdf');
    expect((await runBrowserScript(b, ses, 'read')).output).not.toContain('downloaded');
  });

  it('ação devolve a página nova e os problemas que causou, uma vez só', async () => {
    const b = new FakeBrowser();
    const ses = new BrowserSession();
    const r = await runBrowserScript(b, ses, 'do \'type 2 "a@b.com"; type Senha "x"; click "Entrar"\'');
    expect(r.ok).toBe(true);
    expect(b.calls).toEqual(['click 20,40', 'text a@b.com', 'click 30,60', 'text x', 'click 40,80']);
    expect(r.output).toBe(
      [
        'typed into [2] Email',
        'typed into [3] Senha',
        'clicked [4] Entrar',
        'Home · http://localhost:3000/home · 1280x800\n[1] # "Bem-vindo"',
        '! console error: TypeError: x is undefined',
        '! GET http://localhost:3000/api/me → 500 (12 ms)',
      ].join('\n'),
    );
    // Os mesmos problemas não aparecem de novo; `console --all` mostra o histórico.
    expect((await runBrowserScript(b, ses, 'read')).output).not.toContain('!');
    expect((await runBrowserScript(b, ses, 'console')).output).toBe('(no new console errors or warnings)');
    expect((await runBrowserScript(b, ses, 'console --all')).output).toBe('error: TypeError: x is undefined');
    expect((await runBrowserScript(b, ses, 'network --all')).output).toContain('→ 500');
  });

  it('para no primeiro erro e mostra a página; "(page unchanged)" quando nada mudou', async () => {
    const b = new FakeBrowser();
    const ses = new BrowserSession();
    await runBrowserScript(b, ses, 'read');
    const r = await runBrowserScript(b, ses, 'click 5; click "Não existe"; click 4');
    expect(r.ok).toBe(false);
    expect(r.output).toMatch(/^clicked \[5\] Esqueci a senha\nerror: step 2 \(click Não existe\): nothing on the page matches "Não existe"/);
    expect(r.output).toContain('[4] "Entrar" button');
    expect(b.calls).toEqual(['click 50,100']);
    expect((await runBrowserScript(b, ses, 'key escape')).output).toBe('pressed escape\n(page unchanged)');
  });

  it('alvos x,y e css:, --enter, --quiet, wait, eval e captura', async () => {
    const b = new FakeBrowser();
    const ses = new BrowserSession();
    expect((await runBrowserScript(b, ses, 'click 300,200 --quiet')).output).toBe('clicked 300,200');
    expect((await runBrowserScript(b, ses, 'click css:#ok --quiet')).output).toBe('clicked css:#ok');
    expect((await runBrowserScript(b, ses, 'click css:#nada')).output).toContain('nothing matches the selector #nada');
    await runBrowserScript(b, ses, 'type - "oi" --enter --quiet');
    expect(b.calls.slice(-2)).toEqual(['text oi', 'key Enter']);
    b.focused = false;
    expect((await runBrowserScript(b, ses, 'type 2 "oi"')).output).toContain('is not a text field');
    b.page = HOME;
    expect((await runBrowserScript(b, ses, 'wait "Bem-vindo" 1')).output).toContain('[1] # "Bem-vindo"');
    expect((await runBrowserScript(b, ses, 'wait --url /home 1')).ok).toBe(true);
    expect((await runBrowserScript(b, ses, 'wait --url /nunca 0.3')).output).toContain('timed out waiting for the URL to contain "/nunca"');
    expect((await runBrowserScript(b, ses, 'eval "1 + 41"')).output).toBe('42');
    expect((await runBrowserScript(b, ses, 'screenshot')).output).toBe('[[regente-image:SHOT]]');
    expect((await runBrowserScript(b, ses, 'voar')).output).toMatch(/^error: unknown command "voar"/);
    expect((await runBrowserScript(b, ses, 'open localhost:3000 --quiet')).output).toBe('opened http://localhost:3000/home');
    expect(b.calls.at(-1)).toBe('nav localhost:3000');
  });

  it('diálogos aceitos aparecem na resposta', async () => {
    const b = new FakeBrowser();
    b.dialogs.push('confirm "Apagar?" (accepted)');
    const r = await runBrowserScript(b, new BrowserSession(), 'click 5 --quiet');
    expect(r.output).toBe('clicked [5] Esqueci a senha\n! dialog: confirm "Apagar?" (accepted)');
  });
});
