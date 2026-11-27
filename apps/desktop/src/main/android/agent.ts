/**
 * Ajudante do Regente dentro do Android (E3): `apps/desktop/android-agent/` compilado num `.dex`
 * pequeno, rodado com `app_process` (como o scrcpy). Ele mantém o UiAutomation conectado e lê a
 * árvore de acessibilidade em ~20 ms (ou ~0,5 s esperando a tela parar), contra 4 a 8 s do
 * `uiautomator dump`, que liga uma máquina Java nova a cada leitura.
 *
 * Se o ajudante não subir (versão do Android que mudou a API escondida, por exemplo), a leitura
 * volta para o `uiautomator dump` (lento, mas funciona) e o motivo vai para o log.
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { connect, createServer, type Socket } from 'node:net';
import type { Adb, AdbStream } from './adb.ts';

/** Um elemento da tela, como o ajudante manda (nomes curtos: a árvore inteira vai a cada leitura). */
export interface UiNode {
  /** texto */
  t?: string;
  /** descrição de acessibilidade */
  d?: string;
  /** dica (placeholder) de campo */
  h?: string;
  /** id da view (`pacote:id/nome`) */
  id?: string;
  /** classe (`android.widget.Button`) */
  c?: string;
  /** clicável */
  k?: 1;
  /** campo editável */
  e?: 1;
  /** rolável */
  s?: 1;
  /** marcável: 1 marcado, 0 desmarcado */
  x?: 0 | 1;
  /** com o foco */
  f?: 1;
  /** desabilitado */
  off?: 1;
  /** selecionado */
  sel?: 1;
  /** [esquerda, topo, direita, baixo] em px do aparelho */
  b: [number, number, number, number];
  /** profundidade na árvore */
  p: number;
}

export interface UiDump {
  /** App em primeiro plano. */
  pkg: string | null;
  /** Teclado aberto. */
  ime: boolean;
  w: number;
  h: number;
  /** A tela parou de animar antes da leitura. */
  settled: boolean;
  nodes: UiNode[];
  /** De onde veio: o ajudante (rápido) ou o `uiautomator` (reserva). */
  via: 'agent' | 'uiautomator';
}

const SOCKET = 'regente-agent';
const MAIN = 'com.regente.agent.Main';

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const s = createServer();
    s.once('error', reject);
    s.listen(0, '127.0.0.1', () => {
      const a = s.address();
      s.close(() => resolve(typeof a === 'object' && a ? a.port : 0));
    });
  });
}

/** Ajudante sem uso por este tempo é encerrado (G3). */
export const AGENT_IDLE_MS = 120_000;

export class DeviceAgent {
  readonly #adb: Adb;
  readonly #serial: string;
  readonly #dex: string;
  readonly #log: (line: string) => void;
  #starting: Promise<void> | null = null;
  #shell: AdbStream | null = null;
  #sock: Socket | null = null;
  #buf = '';
  #pending: Array<{ resolve: (v: Record<string, unknown>) => void; reject: (e: Error) => void }> = [];
  /** O ajudante falhou ao subir: usa o `uiautomator` por um tempo e depois tenta de novo. */
  #broken: string | null = null;
  #brokenAt = 0;
  /**
   * Sem pedidos por {@link AGENT_IDLE_MS}, o ajudante é encerrado (G3): com ele conectado, a
   * acessibilidade fica ligada e todo app do aparelho trabalha mais. O próximo pedido o sobe de
   * novo (~1 s; o `.dex` já está no aparelho).
   */
  #idle: ReturnType<typeof setTimeout> | null = null;
  readonly #idleMs: number;

  constructor(adb: Adb, serial: string, dexPath: string, log: (line: string) => void = () => {}, idleMs = AGENT_IDLE_MS) {
    this.#adb = adb;
    this.#serial = serial;
    this.#dex = dexPath;
    this.#log = log;
    this.#idleMs = idleMs;
  }

  #armIdle(): void {
    if (this.#idle) clearTimeout(this.#idle);
    this.#idle = setTimeout(() => {
      this.#idle = null;
      if (this.#pending.length) return this.#armIdle();
      if (this.#sock) this.#log(`ajudante do Android encerrado em ${this.#serial} (sem uso)`);
      this.close();
    }, this.#idleMs);
    this.#idle.unref?.();
  }

  /** Marca o momento de uma ação; `dump(..., changeMs)` depois espera a tela reagir a ela. */
  async mark(): Promise<void> {
    if (this.#broken) return;
    try {
      await this.#ensure();
      await this.#ask({ op: 'mark' });
    } catch {
      // sem marca: a leitura só espera a tela parar
    }
  }

  /**
   * Lê a tela. `idleMs` > 0 espera a tela ficar parada esse tempo (até ~3 s) antes de ler;
   * `changeMs` > 0 espera antes, até esse tempo, a tela reagir à última ação marcada.
   */
  async dump(idleMs = 300, changeMs = 0): Promise<UiDump> {
    // Logo depois do boot o aparelho está ocupado e o ajudante pode não subir: tenta de novo depois.
    if (this.#broken && Date.now() - this.#brokenAt > 20_000) this.#broken = null;
    if (!this.#broken) {
      try {
        await this.#ensure();
        const r = await this.#ask({ op: 'dump', idle: idleMs, timeout: 3000, change: changeMs });
        if (r['ok'] !== true) throw new Error(String(r['error'] ?? 'falhou'));
        return { pkg: (r['pkg'] as string) ?? null, ime: !!r['ime'], w: Number(r['w']) || 0, h: Number(r['h']) || 0, settled: r['settled'] !== false, nodes: (r['nodes'] as UiNode[]) ?? [], via: 'agent' };
      } catch (e) {
        this.close();
        // Logo depois do boot o adb vê o aparelho "offline" por alguns segundos: não é o ajudante
        // que falhou. Quem chamou tenta de novo (sem cair no uiautomator, que travaria igual).
        if (/offline|not found|no devices|unauthorized/i.test(e instanceof Error ? e.message : String(e))) throw e;
        // Uma queda (o Android matou o processo): tenta subir de novo uma vez.
        try {
          await this.#ensure();
          const r = await this.#ask({ op: 'dump', idle: idleMs, timeout: 3000, change: changeMs });
          if (r['ok'] === true) return { pkg: (r['pkg'] as string) ?? null, ime: !!r['ime'], w: Number(r['w']) || 0, h: Number(r['h']) || 0, settled: r['settled'] !== false, nodes: (r['nodes'] as UiNode[]) ?? [], via: 'agent' };
        } catch {
          // segue para a reserva
        }
        this.#broken = e instanceof Error ? e.message : String(e);
        this.#brokenAt = Date.now();
        this.#log(`ajudante do Android não subiu em ${this.#serial} (${this.#broken}); lendo a tela pelo uiautomator (lento)`);
        this.close();
      }
    }
    return this.#uiautomator();
  }

  /** Troca o texto do campo com foco (só com o ajudante; falso se não deu). */
  async setText(text: string): Promise<boolean> {
    if (this.#broken) return false;
    try {
      await this.#ensure();
      const r = await this.#ask({ op: 'settext', text });
      return r['ok'] === true;
    } catch {
      return false;
    }
  }

  /** Esquece a falha e tenta o ajudante de novo na próxima leitura. */
  reset(): void {
    this.#broken = null;
    this.close();
  }

  close(): void {
    if (this.#idle) clearTimeout(this.#idle);
    this.#idle = null;
    this.#sock?.destroy();
    this.#sock = null;
    this.#shell?.sock.destroy();
    this.#shell = null;
    this.#starting = null;
    this.#buf = '';
    for (const p of this.#pending.splice(0)) p.reject(new Error('o ajudante do Android fechou'));
  }

  #ensure(): Promise<void> {
    if (this.#sock && !this.#sock.destroyed) return Promise.resolve();
    this.#starting ??= this.#start().catch((e: unknown) => {
      this.close();
      throw e;
    });
    return this.#starting;
  }

  async #start(): Promise<void> {
    const t0 = Date.now();
    const bytes = readFileSync(this.#dex);
    const remote = `/data/local/tmp/regente-agent-${createHash('sha1').update(bytes).digest('hex').slice(0, 10)}.dex`;
    // Encerra o que sobrou de antes (o estado salvo do aparelho traz os processos de volta): um
    // ajudante antigo (o socket dele ficaria ocupado) e `uiautomator dump` travados (só um processo
    // pode ter o UiAutomation registrado; com outro, o ajudante cai ao conectar). O `[t]`/`[r]`
    // impede o pkill de casar com a própria linha de comando deste shell.
    const ls = await this.#adb.shell(this.#serial, `ls ${remote} 2>/dev/null; pkill -f '${MAIN.replace(/t\.Main$/, '[t].Main')}' 2>/dev/null; pkill -f 'uiautomato[r]' 2>/dev/null; true`);
    if (!ls.includes(remote)) await this.#adb.push(this.#serial, this.#dex, remote);
    // A conexão do shell fica aberta: o ajudante morre junto com ela (fechar o Regente o encerra).
    const shell = await this.#adb.service(this.#serial, `shell:CLASSPATH=${remote} app_process / ${MAIN}`);
    this.#shell = shell;
    await new Promise<void>((resolve, reject) => {
      let out = '';
      // Logo depois do boot, subir leva ~10 s (o aparelho ainda está ocupado).
      const t = setTimeout(() => reject(new Error(`não respondeu em 45 s: ${out.trim().slice(-300)}`)), 45_000);
      shell.sock.on('data', (d: Buffer) => {
        out += d.toString('utf8');
        if (out.includes('regente-agent ready')) {
          clearTimeout(t);
          resolve();
        }
      });
      shell.sock.once('close', () => {
        clearTimeout(t);
        reject(new Error(`fechou ao subir: ${out.trim().slice(-300) || 'sem saída'}`));
      });
    });
    shell.sock.on('close', () => {
      if (this.#shell === shell) this.close();
    });
    const port = await freePort();
    await this.#adb.forward(this.#serial, port, `localabstract:${SOCKET}`);
    const sock = await new Promise<Socket>((resolve, reject) => {
      const s = connect(port, '127.0.0.1');
      s.once('connect', () => resolve(s));
      s.once('error', reject);
    });
    sock.setNoDelay(true);
    sock.setEncoding('utf8');
    sock.on('data', (d: string) => {
      this.#buf += d;
      let i: number;
      while ((i = this.#buf.indexOf('\n')) >= 0) {
        const line = this.#buf.slice(0, i);
        this.#buf = this.#buf.slice(i + 1);
        const p = this.#pending.shift();
        if (!p) continue;
        try {
          p.resolve(JSON.parse(line) as Record<string, unknown>);
        } catch (e) {
          p.reject(e as Error);
        }
      }
    });
    sock.on('close', () => {
      if (this.#sock === sock) this.close();
    });
    this.#sock = sock;
    this.#log(`ajudante do Android pronto em ${this.#serial} (${Date.now() - t0} ms)`);
  }

  #ask(req: Record<string, unknown>, timeoutMs = 10_000): Promise<Record<string, unknown>> {
    const sock = this.#sock;
    if (!sock) return Promise.reject(new Error('o ajudante do Android não está conectado'));
    return new Promise((resolve, reject) => {
      const t = setTimeout(() => {
        reject(new Error('o ajudante do Android não respondeu'));
        this.close();
      }, timeoutMs);
      this.#pending.push({
        resolve: (v) => {
          clearTimeout(t);
          resolve(v);
        },
        reject: (e) => {
          clearTimeout(t);
          reject(e);
        },
      });
      this.#armIdle();
      sock.write(JSON.stringify(req) + '\n');
    });
  }

  /** Reserva: o `uiautomator dump` do próprio Android (4 a 8 s; recusa enquanto a tela anima). */
  async #uiautomator(): Promise<UiDump> {
    let xml: string;
    for (let i = 0; ; i++) {
      xml = await this.#adb.shell(this.#serial, 'uiautomator dump /dev/tty', 30_000);
      if (xml.includes('<hierarchy')) break;
      if (i >= 3) throw new Error(`não consegui ler a tela do Android: ${xml.trim().split('\n').pop() ?? ''}`);
      await new Promise((r) => setTimeout(r, 800));
    }
    const dump = parseUiXml(xml);
    return { ...dump, via: 'uiautomator' };
  }
}

/** Converte o XML do `uiautomator dump` para o mesmo formato do ajudante. */
export function parseUiXml(xml: string): Omit<UiDump, 'via'> {
  const nodes: UiNode[] = [];
  let pkg: string | null = null;
  let w = 0;
  let h = 0;
  let depth = 0;
  for (const m of xml.matchAll(/<(\/?)node\b([^>]*?)(\/?)>/g)) {
    if (m[1]) {
      depth--;
      continue;
    }
    const tag = m[2]!;
    const attr = (k: string) => decodeXml(tag.match(new RegExp(`\\b${k}="([^"]*)"`))?.[1] ?? '');
    const b = attr('bounds').match(/\[(-?\d+),(-?\d+)\]\[(-?\d+),(-?\d+)\]/);
    const bounds: [number, number, number, number] = b ? [Number(b[1]), Number(b[2]), Number(b[3]), Number(b[4])] : [0, 0, 0, 0];
    if (depth === 0) {
      pkg ??= attr('package') || null;
      w = Math.max(w, bounds[2]);
      h = Math.max(h, bounds[3]);
    }
    const n: UiNode = { b: bounds, p: depth };
    const text = attr('text');
    const desc = attr('content-desc');
    const hint = attr('hint');
    const id = attr('resource-id');
    const cls = attr('class');
    if (text) n.t = text;
    if (desc) n.d = desc;
    if (hint) n.h = hint;
    if (id) n.id = id;
    if (cls) n.c = cls;
    if (attr('clickable') === 'true' || attr('long-clickable') === 'true') n.k = 1;
    if (cls.endsWith('EditText')) n.e = 1;
    if (attr('scrollable') === 'true') n.s = 1;
    if (attr('checkable') === 'true') n.x = attr('checked') === 'true' ? 1 : 0;
    if (attr('focused') === 'true') n.f = 1;
    if (attr('enabled') === 'false') n.off = 1;
    if (attr('selected') === 'true') n.sel = 1;
    if (n.t || n.d || n.k || n.e || n.s || n.x !== undefined) nodes.push(n);
    if (!m[3]) depth++;
  }
  return { pkg, ime: false, w, h, settled: true, nodes };
}

function decodeXml(s: string): string {
  return s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#10;/g, ' ')
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCharCode(Number(n)))
    .replace(/&amp;/g, '&');
}
