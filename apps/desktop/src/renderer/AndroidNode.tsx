/**
 * Simulador Android no canvas (D5): a tela do emulador do Android SDK, ao vivo, num nó. Clique e
 * arraste viram toque; o teclado digita no aparelho; a roda do mouse rola. Voltar, Início e Apps
 * recentes ficam no cabeçalho. É um portal com `device: 'android'` (mesmo lugar no canvas, mesmas
 * ligações): agentes ligados o controlam pela CLI (`regente portal <nome> screenshot | read |
 * click <texto ou x,y> | type <texto ou x,y> <texto> | open <url> | back`).
 */
import { useEffect, useRef, useState } from 'react';
import { NodeResizer, useStore, type NodeProps } from '@xyflow/react';
import type { PortalCommand } from '@regente/protocol';
import { ask } from './Confirm.tsx';
import { Icon } from './Icon.tsx';
import { ConnHandles } from './Links.tsx';
import type { PortalFlowNode } from './PortalNode.tsx';
import { session, useSession } from './session.ts';

export const ANDROID_W = 380;
export const ANDROID_H = 860;
const HEAD = 40;

type Status = { kind: 'pick' } | { kind: 'booting' } | { kind: 'on' } | { kind: 'error'; message: string };

/** Teclas do teclado → nomes que o emulador entende (W3C). Esc volta, como o botão Voltar. */
const KEYS: Record<string, string> = {
  Enter: 'Enter',
  Backspace: 'Backspace',
  Delete: 'Delete',
  Tab: 'Tab',
  Escape: 'GoBack',
  ArrowUp: 'ArrowUp',
  ArrowDown: 'ArrowDown',
  ArrowLeft: 'ArrowLeft',
  ArrowRight: 'ArrowRight',
  Home: 'Home',
  End: 'End',
};

export function AndroidNode({ data, selected, width, height }: NodeProps<PortalFlowNode>) {
  const p = data.portal;
  const { workspaces } = useSession();
  const remote = workspaces.find((w) => w.id === p.ws)?.remote;
  const [status, setStatus] = useState<Status>(p.avd ? { kind: 'booting' } : { kind: 'pick' });
  const [avds, setAvds] = useState<string[] | null>(null);
  const [choice, setChoice] = useState('');
  const [lcd, setLcd] = useState({ width: 1080, height: 2400 });
  const [boot, setBoot] = useState<{ boot: 'running' | 'ready' | 'none' | 'gpu-changed'; poster: string | null } | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const view = useRef(`${p.id}-${Math.random().toString(36).slice(2, 8)}`).current;

  const bodyW = (width ?? ANDROID_W) - 2;
  const bodyH = (height ?? ANDROID_H) - HEAD - 2;
  // A tela cabe no corpo do nó mantendo a proporção do aparelho.
  const fit = Math.min((bodyW - 16) / lcd.width, (bodyH - 16) / lcd.height);
  const screenW = Math.max(40, Math.floor(lcd.width * fit));
  const screenH = Math.max(40, Math.floor(lcd.height * fit));

  // Aparelhos disponíveis (para escolher).
  useEffect(() => {
    if (remote || p.avd) return;
    void window.regente.android
      .list()
      .then((r) => {
        setAvds(r.avds);
        setChoice(r.avds[0] ?? '');
        if (!r.sdk) setStatus({ kind: 'error', message: 'Android SDK não encontrado. Instale o Android Studio e crie um aparelho virtual (Device Manager).' });
      })
      .catch((e: Error) => setStatus({ kind: 'error', message: e.message }));
  }, [p.avd, remote]);

  // Liga o aparelho escolhido. Enquanto liga, mostra a última tela salva e avisa se vai demorar.
  useEffect(() => {
    if (remote || !p.avd) return undefined;
    let alive = true;
    const avd = p.avd;
    setStatus({ kind: 'booting' });
    void window.regente.android
      .info(avd)
      .then((i) => alive && setBoot(i))
      .catch(() => {});
    window.regente.android
      .start(avd)
      .then((size) => {
        if (!alive) return;
        setLcd(size);
        setStatus({ kind: 'on' });
      })
      .catch((e: Error) => alive && setStatus({ kind: 'error', message: e.message }));
    return () => {
      alive = false;
    };
  }, [p.avd, remote]);

  // Só manda a tela quando o nó está à vista: fora da área visível do canvas ou com a janela
  // minimizada, o fluxo para (E2).
  const box = useRef<HTMLDivElement>(null);
  const [onScreen, setOnScreen] = useState(true);
  const [pageVisible, setPageVisible] = useState(!document.hidden);
  useEffect(() => {
    const el = box.current;
    if (!el) return undefined;
    const io = new IntersectionObserver((es) => setOnScreen(es.some((e) => e.isIntersecting)));
    io.observe(el);
    const vis = () => setPageVisible(!document.hidden);
    document.addEventListener('visibilitychange', vis);
    return () => {
      io.disconnect();
      document.removeEventListener('visibilitychange', vis);
    };
  }, []);

  // Resolução do fluxo = o tamanho em que a tela aparece agora (com o zoom do canvas), em pixels
  // do monitor, sem passar do tamanho real do aparelho. Arredondada para não pedir de novo a cada
  // passo do zoom.
  const zoom = useStore((s) => s.transform[2]);
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const quant = (n: number) => Math.max(64, Math.ceil(n / 64) * 64);
  const streamW = Math.min(lcd.width, quant(screenW * zoom * dpr));
  const streamH = Math.round((streamW * lcd.height) / lcd.width);
  const streaming = status.kind === 'on' && onScreen && pageVisible;

  // Tela ao vivo: guarda só o quadro mais novo e desenha uma vez por quadro de vídeo (os que chegam
  // no meio são descartados).
  useEffect(() => {
    if (!streaming || !p.avd) return undefined;
    const avd = p.avd;
    let latest: { width: number; height: number; data: Uint8Array } | null = null;
    let raf = 0;
    const draw = () => {
      raf = 0;
      const f = latest;
      latest = null;
      const c = canvas.current;
      const ctx = c?.getContext('2d');
      if (!f || !c || !ctx || f.data.byteLength < f.width * f.height * 4) return;
      if (c.width !== f.width || c.height !== f.height) {
        c.width = f.width;
        c.height = f.height;
      }
      ctx.putImageData(new ImageData(new Uint8ClampedArray(f.data.buffer as ArrayBuffer, f.data.byteOffset, f.width * f.height * 4), f.width, f.height), 0, 0);
    };
    const t = setTimeout(() => void window.regente.android.stream(view, avd, streamW, streamH).catch(() => {}), 150);
    const off = window.regente.android.onFrame((f) => {
      if (f.view !== view) return;
      latest = f;
      if (!raf) raf = requestAnimationFrame(draw);
    });
    return () => {
      clearTimeout(t);
      if (raf) cancelAnimationFrame(raf);
      off();
      void window.regente.android.unstream(view).catch(() => {});
    };
  }, [streaming, p.avd, view, streamW, streamH]);

  const input = (ev: unknown) => p.avd && void window.regente.android.input(p.avd, ev).catch(() => {});
  const at = (e: { clientX: number; clientY: number }) => {
    const r = canvas.current!.getBoundingClientRect();
    return { x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) };
  };
  const down = useRef(false);
  const lastMove = useRef(0);
  const lastWheel = useRef(0);

  const remove = async () => {
    if (!(await ask(`Fechar o Android "${p.title}"? O aparelho continua ligado até você fechar o Regente.`))) return;
    session.request('portal.remove', { portal: p.id }).catch((e: Error) => session.say(`não consegui fechar: ${e.message}`));
  };
  const choose = () => {
    if (!choice) return;
    session.request('portal.update', { portal: p.id, avd: choice, title: `Android · ${choice.replace(/_/g, ' ')}` }).catch((e: Error) => session.say(`não consegui escolher o aparelho: ${e.message}`));
  };

  return (
    <>
      <NodeResizer isVisible={!!selected} minWidth={240} minHeight={360} handleClassName="resize-handle" lineClassName="resize-line" />
      <div ref={box} className="portal android" data-portal={p.id} data-device="android" data-status={status.kind} data-streaming={streaming ? '1' : '0'}>
        <div className="portal-head">
          <Icon name="phone" size={14} />
          <span className="android-title">{p.title}</span>
          {status.kind === 'on' && (
            <>
              <button className="icon-btn nodrag" title="Voltar" aria-label="Voltar" onClick={() => input({ kind: 'key', key: 'GoBack' })}>
                <Icon name="back" size={14} />
              </button>
              <button className="icon-btn nodrag" title="Início" aria-label="Início" onClick={() => input({ kind: 'key', key: 'GoHome' })}>
                <Icon name="home" size={14} />
              </button>
              <button className="icon-btn nodrag" title="Apps recentes" aria-label="Apps recentes" onClick={() => input({ kind: 'key', key: 'AppSwitch' })}>
                <Icon name="arrange" size={14} />
              </button>
            </>
          )}
          <button className="icon-btn nodrag" title="Fechar" aria-label={`Fechar ${p.title}`} onClick={remove}>
            <Icon name="close" size={13} />
          </button>
        </div>
        <div className="portal-body android-body nodrag nowheel">
          {remote ? (
            <p className="android-msg">O Android de {remote.host} roda no computador dessa pessoa; a tela dele não passa pela conexão.</p>
          ) : status.kind === 'pick' ? (
            <div className="android-pick">
              <Icon name="phone" size={28} />
              {avds === null ? (
                <span>Procurando aparelhos…</span>
              ) : avds.length === 0 ? (
                <span>Nenhum aparelho virtual. Crie um no Android Studio (Device Manager).</span>
              ) : (
                <>
                  <label>
                    Aparelho
                    <select className="android-avd" value={choice} onChange={(e) => setChoice(e.target.value)}>
                      {avds.map((a) => (
                        <option key={a} value={a}>
                          {a.replace(/_/g, ' ')}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button type="button" className="primary android-start" onClick={choose}>
                    Ligar
                  </button>
                </>
              )}
            </div>
          ) : status.kind === 'error' ? (
            <p className="android-msg error">{status.message}</p>
          ) : (
            <div className="android-phone" style={{ width: screenW + 12, height: screenH + 12 }}>
              {status.kind === 'booting' && (
                <>
                  {boot?.poster && <img className="android-poster" src={`data:image/png;base64,${boot.poster}`} alt="" />}
                  <span className="android-boot">
                    {boot?.boot === 'running'
                      ? 'Conectando ao Android…'
                      : boot?.boot === 'none' || boot?.boot === 'gpu-changed'
                        ? 'Primeira inicialização deste aparelho: pode levar 1 a 2 min. As próximas são rápidas.'
                        : 'Ligando o Android…'}
                  </span>
                </>
              )}
              <canvas
                ref={canvas}
                className="android-screen"
                tabIndex={0}
                style={{ width: screenW, height: screenH, visibility: status.kind === 'on' ? 'visible' : 'hidden' }}
                onPointerDown={(e) => {
                  if (e.button !== 0) return;
                  e.currentTarget.setPointerCapture(e.pointerId);
                  e.currentTarget.focus();
                  down.current = true;
                  input({ kind: 'mouse', ...at(e), buttons: 1 });
                }}
                onPointerMove={(e) => {
                  if (!down.current) return;
                  const now = performance.now();
                  if (now - lastMove.current < 16) return;
                  lastMove.current = now;
                  input({ kind: 'mouse', ...at(e), buttons: 1 });
                }}
                onPointerUp={(e) => {
                  if (!down.current) return;
                  down.current = false;
                  input({ kind: 'mouse', ...at(e), buttons: 0 });
                }}
                onWheel={(e) => {
                  const now = performance.now();
                  if (now - lastWheel.current < 150) return;
                  lastWheel.current = now;
                  input({ kind: 'wheel', dy: e.deltaY });
                }}
                onKeyDown={(e) => {
                  if (e.ctrlKey && e.key.toLowerCase() === 'v') return; // colar: onPaste
                  const special = KEYS[e.key];
                  if (special) input({ kind: 'key', key: special });
                  else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) input({ kind: 'text', text: e.key });
                  else return;
                  e.preventDefault();
                  e.stopPropagation();
                }}
                onPaste={(e) => {
                  const text = e.clipboardData.getData('text/plain');
                  if (text) input({ kind: 'text', text });
                  e.preventDefault();
                }}
              />
            </div>
          )}
        </div>
        <ConnHandles hint="Arraste até um agente para ele usar o Android" />
      </div>
    </>
  );
}

const run = (avd: string, op: string, arg?: unknown) => window.regente.android.run(avd, op, arg);

/** Acha um texto na tela (como aparece, sem diferenciar maiúsculas) ou aceita "x,y" em pixels do aparelho. */
async function target(avd: string, sel: string): Promise<{ x: number; y: number } | null> {
  const xy = sel.match(/^\s*(\d+)\s*,\s*(\d+)\s*$/);
  if (xy) return { x: Number(xy[1]), y: Number(xy[2]) };
  const items = (await run(avd, 'read')) as Array<{ text: string; x: number; y: number }>;
  const s = sel.trim().toLowerCase();
  return items.find((i) => i.text.toLowerCase() === s) ?? items.find((i) => i.text.toLowerCase().includes(s)) ?? null;
}

/**
 * Comandos dos agentes ligados a um Android (E3). Ficam registrados pelo App, não pelo nó: o agente
 * usa o aparelho mesmo com o workspace dele em outra aba (o nó não está montado). Liga o aparelho se
 * ainda estiver desligado.
 */
export async function runAndroid(avd: string, c: PortalCommand): Promise<{ ok: boolean; output: string }> {
  await window.regente.android.start(avd);
  switch (c.cmd) {
    case 'open':
      await run(avd, 'open', c.url);
      return { ok: true, output: `aberto no Android: ${c.url}` };
    case 'url':
      return { ok: true, output: String(await run(avd, 'top')) };
    case 'back':
      await window.regente.android.input(avd, { kind: 'key', key: 'GoBack' });
      return { ok: true, output: 'voltou' };
    case 'screenshot':
      return { ok: true, output: String(await run(avd, 'screenshot')) };
    case 'read': {
      const d = (await run(avd, 'dump')) as { pkg: string | null; nodes: Array<{ t?: string; d?: string; b: [number, number, number, number] }> };
      const items = d.nodes.filter((n) => n.t || n.d).map((n) => `${n.t || n.d}\t(${Math.round((n.b[0] + n.b[2]) / 2)},${Math.round((n.b[1] + n.b[3]) / 2)})`);
      return { ok: true, output: `${d.pkg ?? ''}\n\n${items.join('\n')}` };
    }
    case 'click': {
      const t = await target(avd, c.selector);
      if (!t) return { ok: false, output: `nada na tela com o texto "${c.selector}" (use regente portal … read para ver os textos, ou passe x,y)` };
      await run(avd, 'tap', t);
      return { ok: true, output: `tocou em ${t.x},${t.y}` };
    }
    case 'type': {
      if (c.selector.trim() && c.selector.trim() !== '-') {
        const t = await target(avd, c.selector);
        if (!t) return { ok: false, output: `nada na tela com o texto "${c.selector}"` };
        await run(avd, 'tap', t);
        await new Promise((r) => setTimeout(r, 300));
      }
      await window.regente.android.input(avd, { kind: 'text', text: c.text });
      return { ok: true, output: 'digitado' };
    }
  }
}
