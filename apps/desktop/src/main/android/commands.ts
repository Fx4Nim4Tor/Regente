/**
 * Comandos dos agentes no Android (E4), pensados para gastar poucas chamadas e poucos tokens:
 *
 * - toda ação devolve a tela nova (lida pelo ajudante, ~50 ms), então cada passo é UMA chamada;
 *   se nada mudou, só "(screen unchanged)";
 * - os alvos são os números da última leitura (`tap 3`), um texto (`tap "Wi‑Fi"`) ou `x,y`;
 * - `do 'tap 1; type 1 "wifi"; key enter'` roda vários passos numa chamada só e devolve só a tela
 *   final; para no primeiro erro.
 *
 * O texto que o agente vê é em inglês, como a skill (funciona igual em qualquer modelo).
 */
import type { UiDump } from './agent.ts';
import { buildScreen, formatScreen, resolveTarget, type Screen } from './screen.ts';

/** O aparelho, do ponto de vista dos comandos (o AndroidManager implementa; os testes usam um falso). */
export interface Device {
  readonly width: number;
  readonly height: number;
  /** `changeMs`: espera antes, até esse tempo, a tela reagir à última ação marcada (`mark`). */
  dump(idleMs: number, changeMs?: number): Promise<UiDump>;
  /** Marca o momento de uma ação (o ajudante passa a esperar a tela reagir a ela). */
  mark(): Promise<void>;
  tap(x: number, y: number, holdMs?: number): Promise<void>;
  swipe(x1: number, y1: number, x2: number, y2: number, ms: number): Promise<void>;
  /** Tecla com o nome do emulador (W3C): `GoBack`, `GoHome`, `Enter`... */
  key(name: string): Promise<void>;
  /** Digita onde está o foco (teclas). */
  text(text: string): Promise<void>;
  /** Troca o texto do campo com foco de uma vez (pelo ajudante). Falso se não deu. */
  setText(text: string): Promise<boolean>;
  shell(command: string, timeoutMs?: number): Promise<string>;
  push(local: string, remote: string): Promise<void>;
  /** PNG/JPEG em base64. */
  screenshot(full: boolean): Promise<string>;
}

/** Marca de imagem na saída: o daemon troca pelo caminho do arquivo salvo. */
export const IMAGE_MARK = (b64: string) => `[[regente-image:${b64}]]`;

export interface RunResult {
  ok: boolean;
  output: string;
}

/** Estado entre chamadas, por aparelho: a última tela lida (para `tap 3` e "unchanged"). */
export class DeviceSession {
  screen: Screen | null = null;
  lastText: string | null = null;
}

// ---------------------------------------------------------------------------------------------
// Leitura do roteiro: comandos separados por `;` ou quebra de linha; palavras ou "texto entre aspas".

export function parseScript(script: string): string[][] {
  const out: string[][] = [];
  let cur: string[] = [];
  let tok = '';
  let has = false;
  let q: '"' | "'" | null = null;
  const endTok = () => {
    if (has) cur.push(tok);
    tok = '';
    has = false;
  };
  const endCmd = () => {
    endTok();
    if (cur.length) out.push(cur);
    cur = [];
  };
  for (let i = 0; i < script.length; i++) {
    const c = script[i]!;
    if (q) {
      if (c === '\\' && q === '"' && i + 1 < script.length) {
        const n = script[++i]!;
        tok += n === 'n' ? '\n' : n === 't' ? '\t' : n;
      } else if (c === q) q = null;
      else tok += c;
      continue;
    }
    if (c === '"' || c === "'") {
      q = c;
      has = true;
    } else if (c === ';' || c === '\n') endCmd();
    else if (/\s/.test(c)) endTok();
    else {
      tok += c;
      has = true;
    }
  }
  if (q) throw new Error('unclosed quote in the command');
  endCmd();
  return out;
}

/** Junta palavras de volta num roteiro, com aspas onde precisa (para a CLI). */
export function quoteArgs(args: string[]): string {
  return args.map((a) => (a !== '' && /^[^\s"';\\]+$/.test(a) ? a : `"${a.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n')}"`)).join(' ');
}

// ---------------------------------------------------------------------------------------------

const KEYS: Record<string, string> = {
  back: 'GoBack',
  home: 'GoHome',
  recents: 'AppSwitch',
  apps: 'AppSwitch',
  enter: 'Enter',
  tab: 'Tab',
  delete: 'Backspace',
  del: 'Backspace',
  backspace: 'Backspace',
  forwarddelete: 'Delete',
  escape: 'GoBack',
  esc: 'GoBack',
  up: 'ArrowUp',
  down: 'ArrowDown',
  left: 'ArrowLeft',
  right: 'ArrowRight',
  search: 'BrowserSearch',
  space: ' ',
  power: 'Power',
  volumeup: 'AudioVolumeUp',
  volumedown: 'AudioVolumeDown',
};

/** Nomes comuns → pacote (a lista do sistema só tem pacotes, não os nomes que aparecem na tela). */
const APP_ALIASES: Record<string, string> = {
  'play store': 'com.android.vending',
  'google play': 'com.android.vending',
  settings: 'com.android.settings',
  chrome: 'com.android.chrome',
  camera: 'com.android.camera2',
  gmail: 'com.google.android.gm',
  maps: 'com.google.android.apps.maps',
  'google maps': 'com.google.android.apps.maps',
  youtube: 'com.google.android.youtube',
  'youtube music': 'com.google.android.apps.youtube.music',
  photos: 'com.google.android.apps.photos',
  messages: 'com.google.android.apps.messaging',
  phone: 'com.google.android.dialer',
  contacts: 'com.google.android.contacts',
  clock: 'com.google.android.deskclock',
  calendar: 'com.google.android.calendar',
  files: 'com.google.android.documentsui',
  drive: 'com.google.android.apps.docs',
  google: 'com.google.android.googlequicksearchbox',
  gemini: 'com.google.android.apps.bard',
};

const USAGE = `commands (targets: a number from the last read, "text", or x,y):
  read [--xy]                 the screen, numbered
  tap <target>                long <target>
  type <target|-> <text>      replaces the field's text (- = the focused field)
  clear <target|->            key <back|home|recents|enter|tab|delete|up|down|left|right|search>
  scroll <up|down|left|right> [target]
  swipe <x1,y1> <x2,y2> [ms]  launch <app name or package>   apps
  open <url>                  wait <text> [seconds]           sleep <seconds>
  install <path.apk>          rotate [portrait|landscape]     url
  screenshot [--full]         do '<cmd>; <cmd>; ...'  (several steps, one call)
  add --quiet to skip the screen read after an action.`;

/** Comandos que não mexem na tela (não marcam uma ação). */
const PASSIVE = new Set(['read', 'screen', 'apps', 'url', 'help', 'guide', 'screenshot', 'wait', 'sleep']);

/**
 * Roda um roteiro. `quiet` não lê a tela depois das ações. A saída: uma linha curta por ação e, no
 * fim, a tela nova (ou "(screen unchanged)").
 */
export async function runScript(dev: Device, ses: DeviceSession, script: string, opts: { quiet?: boolean } = {}): Promise<RunResult> {
  let cmds: string[][];
  try {
    cmds = parseScript(script);
  } catch (e) {
    return { ok: false, output: (e as Error).message };
  }
  // `do '<roteiro>'` é o mesmo que o roteiro.
  if (cmds.length === 1 && cmds[0]![0] === 'do') {
    try {
      cmds = parseScript(cmds[0]!.slice(1).join(' ; '));
    } catch (e) {
      return { ok: false, output: (e as Error).message };
    }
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
    try {
      // Marca a ação: a leitura do fim espera a tela reagir a ela.
      if (!PASSIVE.has(name.toLowerCase())) await dev.mark();
      const r = await runOne(dev, ses, name.toLowerCase(), args);
      if (r.line) log.push(r.line);
      if (r.acted) acted = true;
      showed = r.showed ?? false;
    } catch (e) {
      const where = cmds.length > 1 ? `step ${i + 1} (${raw.join(' ')}): ` : '';
      log.push(`error: ${where}${(e as Error).message}`);
      // Mostra a tela de agora, para o agente decidir o próximo passo sem outra chamada.
      if (acted && !quiet) log.push(await readScreen(dev, ses, false, false));
      return { ok: false, output: log.join('\n') };
    }
  }
  if (acted && !quiet && !showed) log.push(await readScreen(dev, ses, false, true));
  return { ok: true, output: log.join('\n') };
}

/** Depois de uma ação, a transição da tela começa ~100 ms depois: espera isso antes de esperar a tela parar. */
export const SETTLE_MS = 150;

/**
 * Depois de uma ação, quanto tempo esperar a tela reagir (o ajudante avisa pelo primeiro evento de
 * acessibilidade depois da marca). Sem reação nesse tempo, a tela de fato não mudou.
 */
export const CHANGE_WAIT_MS = 2500;

/** Depois de uma ação, a tela só vale quando duas leituras seguidas, com este intervalo, dão iguais. */
export const STABLE_MS = 200;

async function readScreen(dev: Device, ses: DeviceSession, xy: boolean, afterAction: boolean): Promise<string> {
  if (afterAction && SETTLE_MS) await new Promise((r) => setTimeout(r, SETTLE_MS));
  let screen = buildScreen(await dev.dump(300, afterAction ? CHANGE_WAIT_MS : 0));
  let text = formatScreen(screen, { xy });
  // No meio de uma troca de tela o Android fica "parado" entre um quadro e outro (a tela nova ainda
  // vazia): lê de novo até duas leituras seguidas darem iguais (até 2,5 s).
  if (afterAction && ses.lastText !== text) {
    const until = Date.now() + 2500;
    while (Date.now() < until) {
      await new Promise((r) => setTimeout(r, STABLE_MS));
      const next = buildScreen(await dev.dump(150));
      const nextText = formatScreen(next, { xy });
      if (nextText === text) break;
      screen = next;
      text = nextText;
    }
  }
  ses.screen = screen;
  const same = afterAction && ses.lastText === text;
  ses.lastText = text;
  return same ? '(screen unchanged)' : text;
}

async function target(dev: Device, ses: DeviceSession, sel: string | undefined): Promise<{ x: number; y: number; label: string; editable: boolean; bounds: [number, number, number, number] | undefined }> {
  if (!sel) throw new Error('missing target (a number from `read`, "text", or x,y)');
  // Número ou texto precisam de uma leitura: usa a última, ou lê agora.
  if (!/^\d+\s*,\s*\d+$/.test(sel.trim()) && !ses.screen) await readScreen(dev, ses, false, false);
  let t = resolveTarget(ses.screen, sel);
  // Texto que não estava na última leitura: a tela pode ter mudado; lê de novo uma vez.
  if (!t && !/^\[?\d+\]?$/.test(sel.trim())) {
    await readScreen(dev, ses, false, false);
    t = resolveTarget(ses.screen, sel);
  }
  if (!t) throw new Error(`nothing on screen matches "${sel}" (run \`read\` to see the numbered items)`);
  return { x: t.x, y: t.y, label: t.item ? `[${t.item.ref}] ${t.item.label}` : `${t.x},${t.y}`, editable: !!t.item?.editable, bounds: t.item?.bounds };
}

const point = (s: string | undefined): [number, number] => {
  const m = s?.match(/^(\d+)\s*,\s*(\d+)$/);
  if (!m) throw new Error(`expected x,y, got "${s ?? ''}"`);
  return [Number(m[1]), Number(m[2])];
};

interface StepResult {
  line?: string;
  acted?: boolean;
  /** Já mostrou a tela (não precisa ler de novo no fim). */
  showed?: boolean;
}

async function runOne(dev: Device, ses: DeviceSession, name: string, args: string[]): Promise<StepResult> {
  switch (name) {
    case 'help':
    case 'guide':
      return { line: USAGE, showed: true };
    case 'read':
    case 'screen': {
      return { line: await readScreen(dev, ses, args.includes('--xy'), false), showed: true };
    }
    case 'tap':
    case 'click': {
      const t = await target(dev, ses, args.join(' ') || undefined);
      await dev.tap(t.x, t.y);
      return { line: `tapped ${t.label}`, acted: true };
    }
    case 'long':
    case 'longpress': {
      const t = await target(dev, ses, args.join(' ') || undefined);
      await dev.tap(t.x, t.y, 800);
      return { line: `long-pressed ${t.label}`, acted: true };
    }
    case 'type':
    case 'clear': {
      const [sel, ...rest] = args;
      const text = name === 'clear' ? '' : rest.join(' ');
      if (name === 'type' && rest.length === 0) throw new Error('usage: type <target|-> <text>');
      let where = 'the focused field';
      if (sel && sel !== '-') {
        const t = await target(dev, ses, sel);
        await dev.tap(t.x, t.y);
        await new Promise((r) => setTimeout(r, 250));
        where = t.label;
      }
      // Troca o texto de uma vez (rápido e aceita acentos); sem o ajudante, digita tecla a tecla.
      if (await dev.setText(text)) {
        // O texto novo chega à árvore ~0,5 s depois: espera o campo mostrá-lo (até 2 s) antes de ler.
        const until = Date.now() + 2000;
        while (Date.now() < until) {
          const d = await dev.dump(0);
          const field = d.nodes.find((n) => n.e && n.f) ?? d.nodes.find((n) => n.e);
          if (!field || (field.t ?? '') === text || (text === '' && !field.t)) break;
          await new Promise((r) => setTimeout(r, 100));
        }
      } else {
        if (name === 'clear') throw new Error('could not clear the field (no focused text field?)');
        await dev.text(text);
      }
      return { line: name === 'clear' ? `cleared ${where}` : `typed into ${where}`, acted: true };
    }
    case 'key':
    case 'press': {
      const k = (args[0] ?? '').toLowerCase();
      const code = KEYS[k];
      if (!code) throw new Error(`unknown key "${args[0] ?? ''}" (${Object.keys(KEYS).join(', ')})`);
      await dev.key(code);
      return { line: `pressed ${k}`, acted: true };
    }
    case 'back':
    case 'home':
    case 'recents':
      await dev.key(KEYS[name]!);
      return { line: `pressed ${name}`, acted: true };
    case 'scroll': {
      const dir = args.find((a) => /^(up|down|left|right)$/i.test(a))?.toLowerCase() ?? 'down';
      const sel = args.filter((a) => !/^(up|down|left|right)$/i.test(a)).join(' ');
      let box: [number, number, number, number] = [0, Math.round(dev.height * 0.15), dev.width, Math.round(dev.height * 0.85)];
      if (sel) {
        const t = await target(dev, ses, sel);
        if (t.bounds) box = t.bounds;
      }
      const [l, top, r, b] = box;
      const cx = Math.round((l + r) / 2);
      const cy = Math.round((top + b) / 2);
      const dx = Math.round((r - l) * 0.3);
      const dy = Math.round((b - top) * 0.3);
      // "down" = ver o que está abaixo: o dedo sobe.
      const [x1, y1, x2, y2] = dir === 'down' ? [cx, cy + dy, cx, cy - dy] : dir === 'up' ? [cx, cy - dy, cx, cy + dy] : dir === 'right' ? [cx + dx, cy, cx - dx, cy] : [cx - dx, cy, cx + dx, cy];
      await dev.swipe(x1, y1, x2, y2, 250);
      return { line: `scrolled ${dir}`, acted: true };
    }
    case 'swipe': {
      const [a, b] = [point(args[0]), point(args[1])];
      const ms = Math.min(5000, Math.max(50, Number(args[2]) || 300));
      await dev.swipe(a[0], a[1], b[0], b[1], ms);
      return { line: `swiped ${args[0]} → ${args[1]}`, acted: true };
    }
    case 'open': {
      const url = args[0];
      if (!url || !/^[a-z][\w+.-]*:\S+$/i.test(url)) throw new Error('usage: open <url> (http://, https:// or an app link)');
      const before = (await dev.dump(0)).pkg;
      await dev.shell(`am start -a android.intent.action.VIEW -d '${url.replace(/'/g, '')}'`);
      await untilApp(dev, (pkg) => pkg !== before);
      return { line: `opened ${url}`, acted: true };
    }
    case 'launch':
    case 'start': {
      const want = args.join(' ').trim();
      if (!want) throw new Error('usage: launch <app name or package>');
      const comp = await findApp(dev, want);
      const before = (await dev.dump(0)).pkg;
      const out = await dev.shell(`am start -n '${comp}'`);
      if (/Error|does not exist/i.test(out)) throw new Error(out.trim().split('\n').pop() ?? 'could not start the app');
      // O `am start` volta antes de o app aparecer: espera ele (ou a tela em que ele reabriu, que
      // pode ser de outro pacote) estar na frente.
      const pkg = comp.split('/')[0]!;
      await untilApp(dev, (p) => p === pkg || (p !== null && p !== before));
      return { line: `launched ${pkg}`, acted: true };
    }
    case 'apps': {
      const list = await launchables(dev);
      return { line: list.map((c) => c.split('/')[0]).join('\n'), showed: true };
    }
    case 'url': {
      const out = await dev.shell('dumpsys window | grep -E "mCurrentFocus"');
      return { line: out.match(/u0 (\S+?)\}?\s*$/m)?.[1] ?? out.trim(), showed: true };
    }
    case 'wait': {
      const secs = args.length > 1 && /^\d+(\.\d+)?$/.test(args[args.length - 1]!) ? Number(args.pop()) : 10;
      const want = args.join(' ').trim().toLowerCase();
      if (!want) throw new Error('usage: wait <text> [seconds]');
      const until = Date.now() + Math.min(60, secs) * 1000;
      for (;;) {
        const d = await dev.dump(150);
        if (d.nodes.some((n) => (n.t ?? '').toLowerCase().includes(want) || (n.d ?? '').toLowerCase().includes(want))) {
          return { line: `"${args.join(' ')}" is on screen`, acted: true };
        }
        if (Date.now() > until) throw new Error(`"${args.join(' ')}" did not appear in ${secs} s`);
        await new Promise((r) => setTimeout(r, 300));
      }
    }
    case 'sleep': {
      const secs = Math.min(30, Math.max(0, Number(args[0]) || 1));
      await new Promise((r) => setTimeout(r, secs * 1000));
      return { line: `slept ${secs} s`, acted: true };
    }
    case 'install': {
      const file = args.join(' ');
      if (!/\.apk$/i.test(file)) throw new Error('usage: install <path to .apk>');
      const remote = `/data/local/tmp/regente-install.apk`;
      await dev.push(file, remote);
      const out = await dev.shell(`pm install -r -t ${remote}; rm -f ${remote}`, 120_000);
      if (!/Success/.test(out)) throw new Error(out.trim() || 'install failed');
      return { line: 'installed', acted: true };
    }
    case 'rotate': {
      const want = (args[0] ?? '').toLowerCase();
      const now = (await dev.shell('settings get system user_rotation')).trim();
      const next = want === 'portrait' ? 0 : want === 'landscape' ? 1 : now === '0' ? 1 : 0;
      await dev.shell(`settings put system accelerometer_rotation 0; settings put system user_rotation ${next}`);
      await new Promise((r) => setTimeout(r, 600));
      return { line: next ? 'rotated to landscape' : 'rotated to portrait', acted: true };
    }
    case 'screenshot': {
      const full = args.includes('--full');
      return { line: IMAGE_MARK(await dev.screenshot(full)), showed: true };
    }
    default:
      throw new Error(`unknown command "${name}"\n${USAGE}`);
  }
}

/** Espera o app da frente satisfazer `ok` (até 4 s; depois segue assim mesmo). */
async function untilApp(dev: Device, ok: (pkg: string | null) => boolean): Promise<void> {
  const until = Date.now() + 4000;
  while (Date.now() < until) {
    if (ok((await dev.dump(0)).pkg)) return;
    await new Promise((r) => setTimeout(r, 150));
  }
}

async function launchables(dev: Device): Promise<string[]> {
  const out = await dev.shell('cmd package query-activities --components -a android.intent.action.MAIN -c android.intent.category.LAUNCHER');
  return [...new Set(out.split(/\r?\n/).map((l) => l.trim()).filter((l) => /^[\w.]+\/[\w.$]+$/.test(l)))];
}

/** Acha o app pelo nome (tabela de apps comuns, depois partes do pacote) ou pelo pacote. */
export async function findApp(dev: Pick<Device, 'shell'>, want: string): Promise<string> {
  const list = await launchables(dev as Device);
  const w = want.toLowerCase().trim();
  const pkgOf = (c: string) => c.split('/')[0]!;
  const byPkg = list.find((c) => pkgOf(c) === w);
  if (byPkg) return byPkg;
  const alias = APP_ALIASES[w];
  if (alias) {
    const c = list.find((x) => pkgOf(x) === alias);
    if (c) return c;
  }
  const words = w.split(/[\s_.-]+/).filter(Boolean);
  const scored = list
    .map((c) => {
      const parts = pkgOf(c).toLowerCase().split(/[._]/);
      const tail = parts.slice(2).join(' ');
      let score = 0;
      for (const word of words) if (parts.includes(word)) score += 2;
      else if (tail.includes(word)) score += 1;
      return { c, score };
    })
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score);
  if (scored[0]) return scored[0].c;
  throw new Error(`no installed app matches "${want}" (run \`apps\` to list them)`);
}
