/**
 * Simulador Android no canvas (D5): a tela do emulador do Android SDK, ao vivo, num nó. Clique e
 * arraste viram toque; o teclado digita no aparelho; a roda do mouse rola. Voltar, Início e Apps
 * recentes ficam no cabeçalho. É um portal com `device: 'android'` (mesmo lugar no canvas, mesmas
 * ligações): agentes ligados o controlam pela CLI (`regente portal <nome> screenshot | read |
 * click <texto ou x,y> | type <texto ou x,y> <texto> | open <url> | back`).
 */
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { NodeResizer, useStore, type NodeProps } from '@xyflow/react';
import type { PortalCommand } from '@regente/protocol';
import { ask } from './Confirm.tsx';
import { Icon } from './Icon.tsx';
import { ConnHandles } from './Links.tsx';
import type { PortalFlowNode } from './PortalNode.tsx';
import { session, useSession, type AndroidPerf, type AndroidPerfInfo, type AvdEntry, type InstallProgress, type PhoneSetup } from './session.ts';

const VERSIONS: Record<number, string> = { 29: '10', 30: '11', 31: '12', 32: '12L', 33: '13', 34: '14', 35: '15', 36: '16', 37: '17' };

function deviceLabel(a: AvdEntry): string {
  const v = a.api === null ? '' : ` · Android ${VERSIONS[a.api] ?? `API ${a.api}`}`;
  return `${a.name.replace(/_/g, ' ')}${v}${a.recommended ? ' (recomendado)' : ''}`;
}

const mb = (bytes: number) => Math.round(bytes / 1048576);

/**
 * Android 14 com Play Store (G3): o aparelho recomendado para testar apps. Se falta, oferece baixar
 * a imagem oficial do Google (a licença do Android SDK aparece antes, para você aceitar) e cria o
 * "Regente Phone".
 */
function PhoneSetupCard({ onReady }: { onReady: (avd: string) => void }) {
  const [setup, setSetup] = useState<PhoneSetup | null>(null);
  const [err, setErr] = useState('');
  const [license, setLicense] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [progress, setProgress] = useState<InstallProgress | null>(null);
  useEffect(() => {
    window.regente.android
      .setup()
      .then((s) => {
        setSetup(s);
        if (s.installing) setProgress(s.installing);
      })
      .catch((e: Error) => setErr(`não consegui consultar o Android 14: ${e.message}`));
    return window.regente.android.onProgress(setProgress);
  }, []);
  if (err) return <p className="android-msg error">{err}</p>;
  if (!setup) return <span className="android-setup-note">Conferindo o Android 14…</span>;
  if (!setup.sdk || (setup.installed && setup.exists)) return null;
  const install = (accept: boolean) => {
    setErr('');
    setLicense(false);
    setProgress({ phase: 'download', done: 0, total: (setup.sizeMb ?? 0) * 1048576 });
    window.regente.android
      .install(accept)
      .then((avd) => onReady(avd))
      .catch((e: Error) => {
        setProgress(null);
        setErr(e.message);
      });
  };
  if (progress) {
    const pct = progress.total ? Math.min(100, Math.round((progress.done / progress.total) * 100)) : 0;
    return (
      <div className="android-setup" role="status">
        <strong>Instalando o Android 14</strong>
        <progress max={100} value={progress.phase === 'download' ? pct : undefined} />
        <span className="android-setup-note">
          {progress.phase === 'download'
            ? `Baixando do Google: ${mb(progress.done)} de ${mb(progress.total)} MB`
            : progress.phase === 'verify'
              ? 'Conferindo o arquivo (SHA-1)…'
              : progress.phase === 'extract'
                ? 'Descompactando…'
                : 'Criando o Colmeia Phone…'}
        </span>
      </div>
    );
  }
  if (license && setup.license) {
    return (
      <div className="android-setup android-license">
        <strong>Licença do Android SDK</strong>
        <span className="android-setup-note">Para baixar a imagem do Google, leia e aceite a licença (a mesma do SDK Manager do Android Studio).</span>
        <pre className="android-license-text" tabIndex={0}>
          {setup.license.text}
        </pre>
        <label className="android-agree">
          <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} /> Li e aceito a licença
        </label>
        <div className="row end">
          <button type="button" onClick={() => setLicense(false)}>
            Cancelar
          </button>
          <button type="button" className="primary android-license-accept" disabled={!agreed} onClick={() => install(true)}>
            Aceitar e baixar
          </button>
        </div>
      </div>
    );
  }
  return (
    <div className="android-setup">
      <strong>Android 14 com Play Store</strong>
      <span className="android-setup-note">
        Recomendado para testar apps: a maioria dos apps roda nele. {setup.installed ? 'A imagem já está instalada.' : `Download de ${setup.sizeMb ?? '?'} MB do Google.`}
      </span>
      <button
        type="button"
        className="primary android-install"
        onClick={() => (setup.installed || setup.license?.accepted ? install(false) : setLicense(true))}
      >
        {setup.installed ? 'Criar o Colmeia Phone' : 'Instalar Android 14'}
      </button>
      {!setup.installed && <span className="android-setup-note small">Ou pelo Android Studio: SDK Manager → Android 14 → Google Play Intel x86_64 Atom System Image.</span>}
    </div>
  );
}

const gb = (mb: number) => `${Number.isInteger(mb / 1024) ? mb / 1024 : (mb / 1024).toFixed(1)} GB`;

/**
 * Menu "Desempenho" (F1): RAM, núcleos e vídeo do aparelho. Aplicar reinicia o aparelho quando ele
 * está ligado com outra configuração (o estado salvo não serve com outra RAM).
 */
function PerfPopover({ avd, title, at, onClose, onRestart }: { avd: string; title: string; at: DOMRect; onClose: () => void; onRestart: (p: Promise<unknown>) => void }) {
  const [info, setInfo] = useState<AndroidPerfInfo | null>(null);
  const [p, setP] = useState<AndroidPerf | null>(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    window.regente.android
      .perf(avd)
      .then((i) => {
        setInfo(i);
        setP(i.perf);
      })
      .catch((e: Error) => setErr(e.message));
  }, [avd]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [onClose]);
  const changed = !!info && !!p && (p.ramMb !== info.perf.ramMb || p.cores !== info.perf.cores || p.gpu !== info.perf.gpu || !info.saved);
  const apply = async () => {
    if (!p || !info) return;
    const running = info.gpuNow !== null;
    if (running && (changed || info.software)) {
      if (!(await ask(`Aplicar e reiniciar o Android "${title}"? Com outra memória o estado salvo não serve: ligar leva 1 a 2 minutos, e o que está aberto nele é fechado.`, { ok: 'Aplicar e reiniciar', danger: false }))) return;
    }
    onClose();
    onRestart(window.regente.android.perf(avd, p));
  };
  const style = { left: Math.max(8, Math.min(window.innerWidth - 348, at.right - 340)), top: at.bottom + 6 };
  return createPortal(
    <>
      <div className="pop-backdrop" onMouseDown={onClose} />
      <div className="popover placed android-perf" style={style} role="dialog" aria-label="Desempenho do Android">
        <strong>Desempenho do Android</strong>
        {err && <p className="android-msg error">{err}</p>}
        {info && p && (
          <>
            {info.software && (
              <p className="perf-warn">
                Vídeo por software agora ({info.gpuNow}): a tela é desenhada pela CPU e tudo fica lento.
                {info.fallback ? ` A placa de vídeo falhou ao ligar: ${info.fallback}` : ' Aplique com "Placa de vídeo" para reiniciar com ela.'}
              </p>
            )}
            <label>
              Memória (RAM)
              <select value={p.ramMb} onChange={(e) => setP({ ...p, ramMb: Number(e.target.value) })}>
                {[...new Set([...info.ram, info.perf.ramMb])]
                  .filter((v) => v <= info.limits.maxRamMb || v === info.perf.ramMb)
                  .sort((a, b) => a - b)
                  .map((v) => (
                    <option key={v} value={v}>
                      {gb(v)}
                    </option>
                  ))}
              </select>
            </label>
            <label>
              Processadores (núcleos)
              <select value={p.cores} onChange={(e) => setP({ ...p, cores: Number(e.target.value) })}>
                {[...new Set([...info.cores, info.perf.cores])]
                  .filter((v) => v <= info.limits.maxCores || v === info.perf.cores)
                  .sort((a, b) => a - b)
                  .map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
              </select>
            </label>
            <label>
              Vídeo
              <select value={p.gpu} onChange={(e) => setP({ ...p, gpu: e.target.value === 'auto' ? 'auto' : 'host' })}>
                <option value="host">Placa de vídeo (rápido)</option>
                <option value="auto">Por software (compatível, lento)</option>
              </select>
            </label>
            <p className="perf-note">
              Este computador: {gb(info.limits.totalMb)} de RAM ({gb(info.limits.freeMb)} livres agora), {info.limits.logical} núcleos. O máximo oferecido deixa sobra para a Colmeia e os agentes.
            </p>
            <div className="row end">
              <button type="button" onClick={onClose}>
                Cancelar
              </button>
              <button type="button" className="primary" disabled={!changed && !info.software} onClick={() => void apply()}>
                Aplicar
              </button>
            </div>
          </>
        )}
      </div>
    </>,
    document.body,
  );
}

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
  const { workspaces } = useSession('workspaces');
  const remote = workspaces.find((w) => w.id === p.ws)?.remote;
  const [status, setStatus] = useState<Status>(p.avd ? { kind: 'booting' } : { kind: 'pick' });
  const [avds, setAvds] = useState<AvdEntry[] | null>(null);
  const [choice, setChoice] = useState('');
  const [lcd, setLcd] = useState({ width: 1080, height: 2400 });
  const [boot, setBoot] = useState<{ boot: 'running' | 'ready' | 'none' | 'changed'; poster: string | null } | null>(null);
  const [perfAt, setPerfAt] = useState<DOMRect | null>(null);
  /** O aparelho está com vídeo por software (lento): o botão de desempenho fica em destaque. */
  const [slow, setSlow] = useState(false);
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
        setAvds(r.devices);
        setChoice(r.devices[0]?.name ?? '');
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

  // Ligado: confere se caiu no vídeo por software (a causa mais comum de travar).
  useEffect(() => {
    if (status.kind !== 'on' || !p.avd || remote) return;
    void window.regente.android
      .perf(p.avd)
      .then((i) => setSlow(i.software))
      .catch(() => {});
  }, [status.kind, p.avd, remote]);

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
    if (!(await ask(`Fechar o Android "${p.title}"? O aparelho continua ligado até você fechar a Colmeia.`))) return;
    session.request('portal.remove', { portal: p.id }).catch((e: Error) => session.say(`não consegui fechar: ${e.message}`));
  };
  const restart = async () => {
    if (!p.avd) return;
    if (!(await ask(`Reiniciar o Android "${p.title}" do zero? O que está aberto nele é fechado, e ligar leva 1 a 2 minutos. Use quando ele travar.`, { ok: 'Reiniciar', danger: true }))) return;
    const avd = p.avd;
    setBoot({ boot: 'none', poster: null });
    setStatus({ kind: 'booting' });
    window.regente.android
      .restart(avd)
      .then((size) => {
        setLcd(size);
        setStatus({ kind: 'on' });
      })
      .catch((e: Error) => setStatus({ kind: 'error', message: e.message }));
  };
  /** Depois de aplicar o desempenho: se reiniciou, mostra "ligando" até voltar. */
  const afterPerf = (job: Promise<unknown>) => {
    setBoot({ boot: 'changed', poster: null });
    setStatus({ kind: 'booting' });
    job
      .then(() => window.regente.android.start(p.avd!))
      .then((size) => {
        setLcd(size);
        setStatus({ kind: 'on' });
      })
      .catch((e: Error) => setStatus({ kind: 'error', message: e.message }));
  };
  const pick = (avd: string) =>
    session.request('portal.update', { portal: p.id, avd, title: `Android · ${avd.replace(/_/g, ' ')}` }).catch((e: Error) => session.say(`não consegui escolher o aparelho: ${e.message}`));
  const choose = () => {
    if (choice) void pick(choice);
  };

  // Primeiro uso do Regente Phone: avisa enquanto o Android termina de se preparar (G3).
  const [warming, setWarming] = useState(false);
  useEffect(() => {
    if (status.kind !== 'on' || !p.avd || remote) return undefined;
    const avd = p.avd;
    let alive = true;
    const check = () =>
      void window.regente.android
        .warming(avd)
        .then((w) => alive && setWarming(w))
        .catch(() => {});
    check();
    const t = setInterval(check, 5000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [status.kind, p.avd, remote]);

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
          {p.avd && !remote && (status.kind === 'on' || status.kind === 'error') && (
            <button
              className={`icon-btn nodrag${slow ? ' warn' : ''}`}
              title={slow ? 'Desempenho: o vídeo está por software (lento)' : 'Desempenho (memória, processadores, vídeo)'}
              aria-label="Desempenho do Android"
              onClick={(e) => setPerfAt(e.currentTarget.getBoundingClientRect())}
            >
              <Icon name="gauge" size={14} />
            </button>
          )}
          {perfAt && p.avd && <PerfPopover avd={p.avd} title={p.title} at={perfAt} onClose={() => setPerfAt(null)} onRestart={afterPerf} />}
          {p.avd && !remote && (status.kind === 'on' || status.kind === 'error') && (
            <button className="icon-btn nodrag" title="Reiniciar o Android do zero (se travou)" aria-label="Reiniciar o Android" onClick={restart}>
              <Icon name="reload" size={13} />
            </button>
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
              <PhoneSetupCard onReady={(avd) => pick(avd)} />
              {avds === null ? (
                <span>Procurando aparelhos…</span>
              ) : avds.length === 0 ? (
                <span>Nenhum outro aparelho virtual.</span>
              ) : (
                <>
                  <label>
                    Aparelho
                    <select className="android-avd" value={choice} onChange={(e) => setChoice(e.target.value)}>
                      {avds.map((a) => (
                        <option key={a.name} value={a.name}>
                          {deviceLabel(a)}
                        </option>
                      ))}
                    </select>
                  </label>
                  {avds.find((a) => a.name === choice)?.warning && <p className="android-compat">{avds.find((a) => a.name === choice)!.warning}</p>}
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
                      : boot?.boot === 'none' || boot?.boot === 'changed'
                        ? 'Primeira inicialização com esta configuração: pode levar 1 a 2 min. As próximas são rápidas.'
                        : 'Ligando o Android…'}
                  </span>
                </>
              )}
              {status.kind === 'on' && warming && (
                <span className="android-warm" role="status" title="O Play Services se atualiza e o Android prepara os apps no primeiro uso; depois disso o aparelho fica leve.">
                  Preparando o aparelho (primeiro uso): pode ficar lento por alguns minutos
                </span>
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

/** Aspas para o roteiro (o mesmo formato de `quoteArgs` no processo principal). */
const q = (s: string) => `"${s.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n')}"`;

/**
 * Comandos dos agentes ligados a um Android (E3/E4). Ficam registrados pelo App, não pelo nó: o
 * agente usa o aparelho mesmo com o workspace dele em outra aba (o nó não está montado). Liga o
 * aparelho se ainda estiver desligado. Tudo vira um roteiro executado no processo principal
 * (`android/commands.ts`); os comandos de portal antigos (`click`, `type`...) também.
 */
export async function runAndroid(avd: string, c: PortalCommand): Promise<{ ok: boolean; output: string }> {
  await window.regente.android.start(avd);
  let script: string;
  let quiet = false;
  switch (c.cmd) {
    case 'android':
      script = c.script;
      quiet = !!c.quiet;
      break;
    case 'browser':
      return { ok: false, output: 'this portal is an Android, not a browser (use regente android ...)' };
    case 'open':
      script = `open ${q(c.url)}`;
      break;
    case 'url':
      script = 'url';
      break;
    case 'back':
      script = 'back';
      break;
    case 'screenshot':
      // A janela devolve só o base64 (o daemon salva o arquivo, como no navegador).
      return { ok: true, output: String(await window.regente.android.run(avd, 'screenshot')) };
    case 'read':
      script = 'read';
      break;
    case 'click':
      script = `tap ${q(c.selector)}`;
      break;
    case 'type':
      script = `type ${c.selector.trim() === '-' ? '-' : q(c.selector)} ${q(c.text)}`;
      break;
  }
  return (await window.regente.android.run(avd, 'exec', { script, quiet })) as { ok: boolean; output: string };
}
