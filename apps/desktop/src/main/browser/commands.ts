/**
 * Comandos dos agentes no navegador (F3), no mesmo molde do Android (E4): poucas chamadas e
 * poucos tokens.
 *
 * - `read` devolve a página compacta e numerada; toda ação devolve a página nova (ou "(page
 *   unchanged)"), então cada passo é UMA chamada;
 * - alvos: o número da última leitura (`click 3`), um texto (`click "Entrar"`), `x,y` ou
 *   `css:<seletor>`;
 * - `do 'type 1 "a@b.com"; type 2 "x"; click 3'` roda vários passos e devolve só a página final;
 * - erros novos do console e respostas HTTP com erro aparecem como `!` na resposta da ação que os
 *   causou (é para testar); `console` e `network` mostram o histórico.
 *
 * O texto que o agente vê é em inglês, como a skill.
 */
import { IMAGE_MARK, parseScript, type RunResult } from '../android/commands.ts';
import { findItem, formatSnapshot, type PageSnapshot } from './snapshot.ts';
import type { ConsoleEntry, DownloadEntry, NetEntry } from './page.ts';

/** O navegador, do ponto de vista dos comandos (o BrowserPage implementa; os testes usam um falso). */
export interface Browser {
  snapshot(all: boolean): Promise<PageSnapshot>;
  /** Centro do item `ref` da última leitura, já rolado para a tela. Nulo se sumiu. */
  locate(ref: number): Promise<{ x: number; y: number; tag: string; type: string } | null>;
  /** Idem, por seletor CSS. */
  locateCss(selector: string): Promise<{ x: number; y: number; tag: string; type: string } | null>;
  click(x: number, y: number, count?: number, button?: 'left' | 'right'): Promise<void>;
  hover(x: number, y: number): Promise<void>;
  wheel(x: number, y: number, dy: number): Promise<void>;
  insertText(text: string): Promise<void>;
  key(combo: string): Promise<void>;
  /** Roda JS na página e devolve o valor (serializável). */
  eval<T = unknown>(expression: string): Promise<T>;
  settle(maxMs?: number): Promise<void>;
  navigate(to: { url: string } | 'back' | 'forward' | 'reload'): Promise<void>;
  url(): { url: string; title: string };
  screenshot(full: boolean): Promise<string>;
  setFiles(ref: number, files: string[]): Promise<void>;
  viewport(size: { width: number; height: number } | null): Promise<void>;
  readonly console: ConsoleEntry[];
  readonly network: NetEntry[];
  /** Downloads deste navegador (H8), na ordem em que começaram. */
  readonly downloads: DownloadEntry[];
  seenConsole: number;
  seenNetwork: number;
  seenDownloads: number;
  /** Baixa um endereço (como "salvar link como"), na pasta de downloads do navegador. */
  downloadUrl(url: string): void;
  /** Espera o download nº `index` começar (até `startMs`) e terminar (até `doneMs`); nulo se nem começou. */
  waitDownload(index: number, startMs: number, doneMs: number): Promise<DownloadEntry | null>;
  dialogs: string[];
}

/** Estado entre chamadas, por portal: a última leitura (para `click 3` e "unchanged"). */
export class BrowserSession {
  snap: PageSnapshot | null = null;
  lastText: string | null = null;
}

const USAGE = `commands (targets: a number from the last read, "text", x,y or css:<selector>):
  read [--all]                 the page, numbered (--all: the whole page, not just what is on screen)
  click <target> [--right]     dblclick <target>    hover <target>
  type <target|-> <text> [--enter]   replaces the field's text (- = the focused field)
  clear <target>               key <enter|tab|escape|backspace|up|down|ctrl+a|...>
  select <target> <option>     check <target>       uncheck <target>
  upload <target> <file> [...] scroll <down|up|top|bottom> [target]
  download <target|url>        clicks the link/button (or fetches the url) and waits for the file
  open <url>   back   forward   reload   url
  wait <text> [s]   wait --url <part> [s]   wait --gone <text> [s]
  console [--all]   network [--all]   eval <js>   viewport <WxH|reset>
  screenshot [--full]          do '<cmd>; <cmd>; ...'  (several steps, one call)
  add --quiet to skip the page read after an action.`;

/** Comandos que não mexem na página. */
const PASSIVE = new Set(['read', 'url', 'help', 'guide', 'screenshot', 'wait', 'sleep', 'console', 'network', 'eval', 'download']);

export async function runBrowserScript(b: Browser, ses: BrowserSession, script: string, opts: { quiet?: boolean } = {}): Promise<RunResult> {
  let cmds: string[][];
  try {
    cmds = parseScript(script);
    if (cmds.length === 1 && cmds[0]![0] === 'do') cmds = parseScript(cmds[0]!.slice(1).join(' ; '));
  } catch (e) {
    return { ok: false, output: (e as Error).message };
  }
  if (cmds.length === 0) return { ok: false, output: USAGE };
  let quiet = !!opts.quiet;
  const log: string[] = [];
  let acted = false;
  let showed = false;
  for (const [i, raw] of cmds.entries()) {
    const words = raw.filter((w) => {
      if (w === '--quiet' || w === '-q') {
        quiet = true;
        return false;
      }
      return true;
    });
    const [name = '', ...args] = words;
    const cmd = name.toLowerCase();
    try {
      const r = await runOne(b, ses, cmd, args);
      if (r.line) log.push(r.line);
      if (!PASSIVE.has(cmd)) {
        acted = true;
        showed = false;
      }
      if (r.showed) showed = true;
    } catch (e) {
      const where = cmds.length > 1 ? `step ${i + 1} (${raw.join(' ')}): ` : '';
      log.push(`error: ${where}${(e as Error).message}`);
      log.push(...problems(b));
      if (acted && !quiet) log.push(await readPage(b, ses, false, false));
      return { ok: false, output: log.join('\n') };
    }
  }
  if (acted && !quiet && !showed) log.push(await readPage(b, ses, false, true));
  // Erros da página causados por estes passos (uma vez só; `console`/`network` mostram tudo).
  log.push(...problems(b));
  return { ok: true, output: log.join('\n') };
}

/** Linhas `!` com o que deu errado na página desde a última vez que o agente viu. */
function problems(b: Browser): string[] {
  const out: string[] = [];
  for (const d of b.dialogs.splice(0)) out.push(`! dialog: ${d}`);
  const c = b.console.slice(b.seenConsole).filter((e) => e.level === 'error');
  b.seenConsole = b.console.length;
  for (const e of c.slice(0, 5)) out.push(`! console error: ${e.text}`);
  if (c.length > 5) out.push(`! …and ${c.length - 5} more console errors (run: console)`);
  // Downloads que terminaram desde a última vez (os do comando `download` já foram relatados).
  while (b.seenDownloads < b.downloads.length && b.downloads[b.seenDownloads]!.state !== 'progressing') out.push(`! ${downloadLine(b.downloads[b.seenDownloads++]!)}`);
  const n = b.network.slice(b.seenNetwork);
  b.seenNetwork = b.network.length;
  for (const e of n.slice(0, 5)) out.push(`! ${netLine(e)}`);
  if (n.length > 5) out.push(`! …and ${n.length - 5} more failed requests (run: network)`);
  return out;
}

const size = (n: number) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
function downloadLine(d: DownloadEntry): string {
  if (d.state === 'completed') return `downloaded "${d.name}" (${size(d.bytes)}) → ${d.path}`;
  return `download ${d.state === 'cancelled' ? 'canceled' : 'failed'}: "${d.name}"${d.error ? ` (${d.error})` : ''}`;
}

const short = (url: string) => (url.length > 120 ? `${url.slice(0, 119)}…` : url);
const netLine = (e: NetEntry) => `${e.method} ${short(e.url)} → ${e.error ? e.error : e.status} (${e.ms} ms)`;

async function readPage(b: Browser, ses: BrowserSession, all: boolean, afterAction: boolean): Promise<string> {
  const snap = await b.snapshot(all);
  const text = formatSnapshot(snap);
  ses.snap = snap;
  const same = afterAction && ses.lastText === text;
  ses.lastText = text;
  return same ? '(page unchanged)' : text;
}

type Point = { x: number; y: number; tag: string; type: string; label: string; ref: number | null };

async function target(b: Browser, ses: BrowserSession, sel: string | undefined): Promise<Point> {
  if (!sel) throw new Error('missing target (a number from `read`, "text", x,y or css:<selector>)');
  const xy = sel.trim().match(/^(\d+)\s*,\s*(\d+)$/);
  if (xy) return { x: Number(xy[1]), y: Number(xy[2]), tag: '', type: '', label: `${xy[1]},${xy[2]}`, ref: null };
  if (sel.startsWith('css:')) {
    const at = await b.locateCss(sel.slice(4));
    if (!at) throw new Error(`nothing matches the selector ${sel.slice(4)}`);
    return { ...at, label: sel, ref: null };
  }
  if (!ses.snap) await readPage(b, ses, false, false);
  let item = findItem(ses.snap, sel);
  // Texto que não estava na última leitura: a página pode ter mudado; lê de novo uma vez.
  if (!item && !/^\[?\d+\]?$/.test(sel.trim())) {
    await readPage(b, ses, true, false);
    item = findItem(ses.snap, sel);
  }
  if (!item) throw new Error(`nothing on the page matches "${sel}" (run \`read\` to see the numbered items)`);
  let at = await b.locate(item.ref);
  if (!at) {
    // O elemento saiu da página (ela foi redesenhada): lê de novo e procura pelo mesmo texto.
    const label = item.label;
    await readPage(b, ses, true, false);
    const again = findItem(ses.snap, label);
    at = again ? await b.locate(again.ref) : null;
    if (!at || !again) throw new Error(`[${item.ref}] "${label}" is no longer on the page (run \`read\`)`);
    item = again;
  }
  return { ...at, label: `[${item.ref}] ${item.label}`, ref: item.ref };
}

const num = (s: string | undefined, def: number) => {
  const n = Number(s);
  return Number.isFinite(n) && n > 0 ? n : def;
};

interface StepResult {
  line?: string;
  showed?: boolean;
}

async function runOne(b: Browser, ses: BrowserSession, name: string, args: string[]): Promise<StepResult> {
  const flag = (f: string) => {
    const i = args.indexOf(f);
    if (i < 0) return false;
    args.splice(i, 1);
    return true;
  };
  switch (name) {
    case 'help':
    case 'guide':
      return { line: USAGE };
    case 'read':
    case 'snapshot':
      return { line: await readPage(b, ses, flag('--all'), false), showed: true };
    case 'url': {
      const u = b.url();
      return { line: `${u.url}\n${u.title}` };
    }
    case 'click':
    case 'tap':
    case 'dblclick': {
      const right = flag('--right');
      const t = await target(b, ses, args[0]);
      await b.click(t.x, t.y, name === 'dblclick' ? 2 : 1, right ? 'right' : 'left');
      await b.settle();
      return { line: `${name === 'dblclick' ? 'double-clicked' : 'clicked'} ${t.label}` };
    }
    case 'download': {
      const what = args.join(' ').trim();
      if (!what) throw new Error('usage: download <target|url>');
      const index = b.downloads.length;
      let label: string;
      if (/^https?:\/\//i.test(what)) {
        b.downloadUrl(what);
        label = what;
      } else {
        const t = await target(b, ses, args[0]);
        await b.click(t.x, t.y, 1, 'left');
        label = t.label;
      }
      const d = await b.waitDownload(index, 15_000, 100_000);
      if (!d) throw new Error(`no download started after clicking ${label} (if it opened a page with the file, use: download <url of the file>)`);
      if (d.state === 'progressing') throw new Error(`"${d.name}" is still downloading after 100 s; it will appear in the folder when done`);
      b.seenDownloads = Math.max(b.seenDownloads, index + 1);
      if (d.state !== 'completed') throw new Error(downloadLine(d));
      return { line: downloadLine(d) };
    }
    case 'hover': {
      const t = await target(b, ses, args[0]);
      await b.hover(t.x, t.y);
      await b.settle(2000);
      return { line: `hovering ${t.label}` };
    }
    case 'type':
    case 'fill':
    case 'clear': {
      const enter = flag('--enter');
      const sel = args[0];
      const text = name === 'clear' ? '' : args.slice(1).join(' ');
      if (name !== 'clear' && args.length < 2) throw new Error('usage: type <target|-> <text> [--enter]');
      let label = 'the focused field';
      if (sel !== '-') {
        const t = await target(b, ses, sel);
        await b.click(t.x, t.y);
        label = t.label;
      }
      // Seleciona o que já está no campo para o texto novo o substituir.
      const selected = await b.eval<boolean>(
        `(() => { const el = document.activeElement; if (!el) return false; if (typeof el.select === 'function' && /^(INPUT|TEXTAREA)$/.test(el.tagName)) { el.select(); return true; } if (el.isContentEditable) { const r = document.createRange(); r.selectNodeContents(el); const s = getSelection(); s.removeAllRanges(); s.addRange(r); return true; } return false; })()`,
      );
      if (!selected) throw new Error(`${label} is not a text field`);
      if (text) await b.insertText(text);
      else await b.key('Delete');
      if (enter) await b.key('Enter');
      await b.settle(enter ? 8000 : 1500);
      return { line: name === 'clear' ? `cleared ${label}` : `typed into ${label}${enter ? ' and pressed Enter' : ''}` };
    }
    case 'key':
    case 'press': {
      if (!args[0]) throw new Error('usage: key <enter|tab|escape|ctrl+a|...>');
      for (const k of args) await b.key(k);
      await b.settle();
      return { line: `pressed ${args.join(' ')}` };
    }
    case 'select': {
      if (args.length < 2) throw new Error('usage: select <target> <option text or value>');
      const t = await target(b, ses, args[0]);
      const want = args.slice(1).join(' ');
      const ok = await b.eval<string | null>(
        `(() => { const el = document.elementFromPoint(${t.x}, ${t.y}); const s = el && (el.closest('select') || el.querySelector?.('select')); if (!s) return null; const w = ${JSON.stringify(want.toLowerCase())}; const o = [...s.options].find((o) => o.text.trim().toLowerCase() === w || o.value.toLowerCase() === w) || [...s.options].find((o) => o.text.toLowerCase().includes(w)); if (!o) return ''; s.value = o.value; s.dispatchEvent(new Event('input', { bubbles: true })); s.dispatchEvent(new Event('change', { bubbles: true })); return o.text.trim(); })()`,
      );
      if (ok === null) throw new Error(`${t.label} is not a <select> (for custom dropdowns: click it, then click the option)`);
      if (ok === '') throw new Error(`no option "${want}" in ${t.label}`);
      await b.settle();
      return { line: `selected "${ok}" in ${t.label}` };
    }
    case 'check':
    case 'uncheck': {
      const t = await target(b, ses, args[0]);
      const on = await b.eval<boolean | null>(
        `(() => { const el = document.elementFromPoint(${t.x}, ${t.y}); const c = el && (el.closest('input[type=checkbox],input[type=radio],[role=checkbox],[role=switch],[role=radio]') || el.querySelector?.('input[type=checkbox],input[type=radio]')); if (!c) return null; return c.tagName === 'INPUT' ? c.checked : c.getAttribute('aria-checked') === 'true'; })()`,
      );
      const want = name === 'check';
      if (on !== want) await b.click(t.x, t.y);
      await b.settle();
      return { line: on === want ? `${t.label} was already ${want ? 'on' : 'off'}` : `${want ? 'checked' : 'unchecked'} ${t.label}` };
    }
    case 'upload': {
      if (args.length < 2) throw new Error('usage: upload <target> <file> [file...]');
      const t = await target(b, ses, args[0]);
      if (t.ref === null) throw new Error('upload needs a number or text from `read`');
      await b.setFiles(t.ref, args.slice(1));
      await b.settle();
      return { line: `attached ${args.length - 1} file(s) to ${t.label}` };
    }
    case 'scroll': {
      const dir = (args[0] ?? 'down').toLowerCase();
      if (dir === 'top' || dir === 'bottom') {
        await b.eval(`window.scrollTo({ top: ${dir === 'top' ? 0 : 'document.documentElement.scrollHeight'}, behavior: 'instant' })`);
      } else {
        if (dir !== 'down' && dir !== 'up') throw new Error('usage: scroll <down|up|top|bottom> [target]');
        const vp = (ses.snap ?? (await b.snapshot(false))) as PageSnapshot;
        const t = args[1] ? await target(b, ses, args[1]) : { x: Math.round(vp.width / 2), y: Math.round(vp.height / 2) };
        await b.wheel(t.x, t.y, (dir === 'down' ? 1 : -1) * Math.round(vp.height * 0.8));
      }
      await b.settle(2000);
      return { line: `scrolled ${dir}` };
    }
    case 'open':
    case 'goto': {
      const url = args[0];
      if (!url) throw new Error('usage: open <url>');
      await b.navigate({ url });
      await b.settle(15_000);
      return { line: `opened ${b.url().url}` };
    }
    case 'back':
    case 'forward':
    case 'reload':
      await b.navigate(name);
      await b.settle(15_000);
      return { line: `${name === 'reload' ? 'reloaded' : `went ${name}`}: ${b.url().url}` };
    case 'wait': {
      const gone = flag('--gone');
      const byUrl = flag('--url');
      const what = args[0];
      if (!what) throw new Error('usage: wait <text> [seconds] | wait --url <part> | wait --gone <text>');
      const until = Date.now() + num(args[1], 10) * 1000;
      for (;;) {
        let hit: boolean;
        if (byUrl) hit = b.url().url.includes(what);
        else {
          const has = await b.eval<boolean>(`(document.body ? document.body.innerText : '').toLowerCase().includes(${JSON.stringify(what.toLowerCase())})`).catch(() => false);
          hit = gone ? !has : has;
        }
        if (hit) break;
        if (Date.now() > until) throw new Error(`timed out waiting for ${byUrl ? `the URL to contain "${what}"` : gone ? `"${what}" to disappear` : `"${what}"`}`);
        await new Promise((r) => setTimeout(r, 200));
      }
      await b.settle(3000);
      return { line: await readPage(b, ses, false, false), showed: true };
    }
    case 'sleep':
      await new Promise((r) => setTimeout(r, Math.min(30, num(args[0], 1)) * 1000));
      return {};
    case 'console': {
      const all = flag('--all');
      const list = all ? b.console : b.console.slice(b.seenConsole);
      b.seenConsole = b.console.length;
      if (list.length === 0) return { line: all ? '(console is empty)' : '(no new console errors or warnings)' };
      return { line: list.slice(-50).map((e) => `${e.level}: ${e.text}`).join('\n') };
    }
    case 'network': {
      const all = flag('--all');
      const list = all ? b.network : b.network.slice(b.seenNetwork);
      b.seenNetwork = b.network.length;
      if (list.length === 0) return { line: all ? '(no failed requests)' : '(no new failed requests)' };
      return { line: list.slice(-50).map(netLine).join('\n') };
    }
    case 'eval':
    case 'js': {
      const code = args.join(' ');
      if (!code) throw new Error('usage: eval <javascript expression>');
      const v = await b.eval(code);
      const s = v === undefined ? 'undefined' : typeof v === 'string' ? v : JSON.stringify(v);
      return { line: s.length > 4000 ? `${s.slice(0, 4000)}…(cut)` : s };
    }
    case 'viewport': {
      const v = args[0]?.toLowerCase();
      if (!v) throw new Error('usage: viewport <width>x<height> | reset');
      if (v === 'reset' || v === 'desktop') await b.viewport(null);
      else {
        const m = v.match(/^(\d{2,4})x(\d{2,4})$/);
        if (!m) throw new Error('usage: viewport <width>x<height> | reset');
        await b.viewport({ width: Number(m[1]), height: Number(m[2]) });
      }
      await b.settle(3000);
      return { line: `viewport ${v}` };
    }
    case 'screenshot':
      return { line: IMAGE_MARK(await b.screenshot(flag('--full'))) };
    default:
      throw new Error(`unknown command "${name}"\n${USAGE}`);
  }
}
