/**
 * Portal (C4): um navegador no canvas, com barra de endereço e modo celular (iPhone, Android,
 * iPad, com user agent e tela de celular). É um `<webview>` dentro do nó do xyflow: ao contrário
 * do xterm, ele acerta o mouse mesmo escalado pelo zoom (testado antes de construir).
 *
 * Agentes ligados ao portal o controlam pela CLI (`regente portal …`); o comando chega aqui pela
 * sessão e este componente executa (abrir, ler o texto, clicar, digitar, capturar a tela).
 */
import { createElement, useEffect, useRef, useState, type FormEvent } from 'react';
import { NodeResizer, type Node, type NodeProps } from '@xyflow/react';
import { PORTAL_DEVICES, normalizeWebUrl as normalizeUrl, type PortalCommand, type PortalDevice, type UiPortal } from '@regente/protocol';
import { Icon } from './Icon.tsx';
import { ConnHandles } from './Links.tsx';
import { session } from './session.ts';
import { ask } from './Confirm.tsx';
import { AndroidNode } from './AndroidNode.tsx';

export type PortalData = { portal: UiPortal };
export type PortalFlowNode = Node<PortalData, 'portal'>;

export const PORTAL_W = 800;
export const PORTAL_H = 560;
const HEAD = 40;
const PARTITION = 'persist:regente-portal';
const READ_MAX = 200_000;

/** O que este componente usa do `<webview>` do Electron. */
interface WebviewEl extends HTMLElement {
  src: string;
  loadURL(url: string): Promise<void>;
  getURL(): string;
  getTitle(): string;
  canGoBack(): boolean;
  canGoForward(): boolean;
  goBack(): void;
  goForward(): void;
  reload(): void;
  setUserAgent(ua: string): void;
  getUserAgent(): string;
  executeJavaScript(code: string): Promise<unknown>;
  insertText(text: string): Promise<void>;
  getWebContentsId(): number;
}

/** Navegador, ou o simulador Android (D5), conforme o aparelho do portal. */
export function PortalNode(props: NodeProps<PortalFlowNode>) {
  return props.data.portal.device === 'android' ? <AndroidNode {...props} /> : <WebPortal {...props} />;
}

function WebPortal({ data, selected, width, height }: NodeProps<PortalFlowNode>) {
  const p = data.portal;
  const view = useRef<WebviewEl | null>(null);
  const ready = useRef(false);
  const [address, setAddress] = useState(p.url === 'about:blank' ? '' : p.url);
  const [loading, setLoading] = useState(false);
  const [nav, setNav] = useState({ back: false, forward: false });
  // O endereço inicial é lido uma vez: depois quem navega é o próprio webview.
  const [initialSrc] = useState(p.url);

  const dev = PORTAL_DEVICES[p.device];
  const [dw, dh] = p.landscape ? [dev.height, dev.width] : [dev.width, dev.height];
  const bodyW = (width ?? PORTAL_W) - 2;
  const bodyH = (height ?? PORTAL_H) - HEAD - 2;
  const scale = dev.mobile ? Math.min(1, (bodyW - 24) / dw, (bodyH - 24) / dh) : 1;

  // Eventos do webview: endereço e título vão ao daemon (guardar, mostrar aos agentes).
  useEffect(() => {
    const v = view.current;
    if (!v) return undefined;
    const sync = () => setNav({ back: v.canGoBack(), forward: v.canGoForward() });
    const onNav = (e: Event) => {
      const url = (e as Event & { url: string; isMainFrame?: boolean }).url;
      if ((e as { isMainFrame?: boolean }).isMainFrame === false) return;
      sync();
      // A página em branco "navega" de novo ao trocar o user agent; isso não pode apagar o
      // endereço que você está digitando.
      if (url === 'about:blank') return;
      setAddress(url);
      if (/^https?:\/\//i.test(url)) session.request('portal.update', { portal: p.id, url }).catch(() => {});
    };
    const onTitle = (e: Event) => {
      const title = String((e as Event & { title: string }).title ?? '').slice(0, 200);
      if (title) session.request('portal.update', { portal: p.id, title }).catch(() => {});
    };
    const onReady = () => {
      if (!ready.current) {
        ready.current = true;
        // O user agent já veio no atributo; aqui só a tela de celular, sem recarregar (recarregar a
        // página em branco roubava o foco de quem estava digitando o endereço).
        if (PORTAL_DEVICES[p.device].mobile) void window.regente.setPortalDevice(v.getWebContentsId(), p.device, p.landscape).catch(() => false);
      }
      sync();
    };
    const start = () => setLoading(true);
    const stop = () => {
      setLoading(false);
      sync();
    };
    v.addEventListener('did-navigate', onNav);
    v.addEventListener('did-navigate-in-page', onNav);
    v.addEventListener('page-title-updated', onTitle);
    v.addEventListener('dom-ready', onReady);
    v.addEventListener('did-start-loading', start);
    v.addEventListener('did-stop-loading', stop);
    return () => {
      v.removeEventListener('did-navigate', onNav);
      v.removeEventListener('did-navigate-in-page', onNav);
      v.removeEventListener('page-title-updated', onTitle);
      v.removeEventListener('dom-ready', onReady);
      v.removeEventListener('did-start-loading', start);
      v.removeEventListener('did-stop-loading', stop);
    };
    // Registrado uma vez por portal; aparelho e giro são tratados abaixo.
  }, [p.id]);

  // Trocou o aparelho ou girou: user agent, tela de celular e recarrega.
  const applied = useRef(`${p.device}|${p.landscape}`);
  useEffect(() => {
    const key = `${p.device}|${p.landscape}`;
    const v = view.current;
    if (!v || !ready.current || applied.current === key) return;
    applied.current = key;
    void applyDevice(v, p.device, p.landscape);
  }, [p.device, p.landscape]);

  // Comandos dos agentes (regente portal …).
  useEffect(
    () =>
      session.onPortalCommand(p.id, async (c: PortalCommand) => {
        const v = view.current;
        if (!v) return { ok: false, output: 'o portal não está na tela' };
        if (!ready.current) {
          // Nenhuma página ainda: só "open" faz sentido, pelo atributo src (loadURL ainda lançaria).
          if (c.cmd !== 'open') return { ok: false, output: 'o portal ainda não abriu nenhuma página; use: regente portal <título> open <url>' };
          const url = normalizeUrl(c.url);
          if (!url) return { ok: false, output: 'o portal só abre endereços http:// ou https://' };
          v.src = url;
          const loaded = await new Promise<boolean>((resolve) => {
            const t = setTimeout(() => resolve(false), 20_000);
            v.addEventListener('dom-ready', () => (clearTimeout(t), resolve(true)), { once: true });
          });
          return loaded ? { ok: true, output: v.getURL() } : { ok: false, output: 'a página não carregou em 20 s' };
        }
        return runCommand(v, c);
      }),
    [p.id],
  );

  const go = (e: FormEvent) => {
    e.preventDefault();
    // O valor do campo, não o estado: o Enter pode vir antes de o React redesenhar.
    navigate((e.currentTarget as HTMLFormElement).querySelector('input')?.value ?? address);
  };
  const navigate = (typed: string) => {
    const url = normalizeUrl(typed);
    if (!url) return session.say('o portal só abre endereços http:// ou https://');
    // Pelo atributo src: navega a qualquer momento (loadURL só depois do primeiro dom-ready e,
    // antes disso, lança). O dom-ready da página nova marca o portal como pronto.
    const v = view.current;
    if (v) v.src = url;
  };
  const update = (patch: Record<string, unknown>) => session.request('portal.update', { portal: p.id, ...patch }).catch((e: Error) => session.say(`não consegui mudar o portal: ${e.message}`));
  const remove = async () => {
    if (!(await ask(`Fechar o portal "${p.title}"? Os agentes ligados a ele deixam de usá-lo.`))) return;
    session.request('portal.remove', { portal: p.id }).catch((e: Error) => session.say(`não consegui fechar o portal: ${e.message}`));
  };

  const webview = createElement('webview', {
    ref: view,
    src: initialSrc,
    partition: PARTITION,
    className: 'portal-view',
    useragent: dev.mobile ? dev.ua : DESKTOP_UA,
    style: dev.mobile ? { width: dw, height: dh } : { width: '100%', height: '100%' },
  });

  return (
    <>
      <NodeResizer isVisible={!!selected} minWidth={360} minHeight={300} handleClassName="resize-handle" lineClassName="resize-line" />
      <div className="portal" data-portal={p.id} data-device={p.device}>
        <div className="portal-head">
          <Icon name="globe" size={14} />
          <button className="icon-btn nodrag" title="Voltar" aria-label="Voltar" disabled={!nav.back} onClick={() => view.current?.goBack()}>
            <Icon name="back" size={14} />
          </button>
          <button className="icon-btn nodrag" title="Avançar" aria-label="Avançar" disabled={!nav.forward} onClick={() => view.current?.goForward()}>
            <Icon name="forward" size={14} />
          </button>
          <button className="icon-btn nodrag" title="Recarregar" aria-label="Recarregar" onClick={() => view.current?.reload()}>
            <Icon name={loading ? 'close' : 'reload'} size={14} />
          </button>
          <form className="portal-address nodrag" onSubmit={go}>
            <input
              aria-label="Endereço"
              placeholder="Digite um endereço (ex.: localhost:3000)"
              spellCheck={false}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              // Enter tratado aqui: dentro do nó do xyflow o envio implícito do formulário nem sempre acontece.
              onKeyDown={(e) => {
                if (e.key !== 'Enter') return;
                e.preventDefault();
                e.stopPropagation();
                navigate(e.currentTarget.value);
              }}
            />
          </form>
          {/* O celular agora é o simulador Android (botão próprio); só portais antigos em modo celular voltam ao computador por aqui. */}
          {p.device !== 'desktop' && (
            <select className="portal-device nodrag" aria-label="Aparelho" value={p.device} onChange={(e) => void update({ device: e.target.value })}>
              {Object.entries(PORTAL_DEVICES)
                .filter(([id]) => id === 'desktop' || id === p.device)
                .map(([id, d]) => (
                  <option key={id} value={id}>
                    {d.label}
                  </option>
                ))}
            </select>
          )}
          {dev.mobile && (
            <button className="icon-btn nodrag" title="Girar" aria-label="Girar" aria-pressed={p.landscape} onClick={() => void update({ landscape: !p.landscape })}>
              <Icon name="rotate" size={14} />
            </button>
          )}
          <button className="icon-btn nodrag" title="Fechar o portal" aria-label={`Fechar o portal ${p.title}`} onClick={remove}>
            <Icon name="close" size={13} />
          </button>
        </div>
        <div className={`portal-body nodrag nowheel${dev.mobile ? ' device' : ''}`}>
          {/* Mesma estrutura nos dois modos: trocar o pai do <webview> o recriaria (e a página se perderia). */}
          <div
            className={dev.mobile ? 'portal-frame phone' : 'portal-frame'}
            style={dev.mobile ? { width: dw + 16, height: dh + 16, ...(scale !== 1 && { transform: `scale(${scale})` }) } : undefined}
          >
            {webview}
          </div>
        </div>
        <ConnHandles hint="Arraste até um agente para ligá-los" />
      </div>
    </>
  );
}

/** Como um Chrome comum: sem o nome do app nem "Electron/…" (alguns sites estranham). */
const DESKTOP_UA = navigator.userAgent.replace(/\s(?:@regente\/desktop|regente|Electron)\/\S+/gi, '');

/**
 * Trocou o aparelho: o processo principal troca o user agent, liga/desliga a tela de celular e
 * recarrega, nessa ordem (a página já nasce com a largura e o user agent certos).
 */
async function applyDevice(v: WebviewEl, device: PortalDevice, landscape: boolean): Promise<void> {
  await window.regente.setPortalDevice(v.getWebContentsId(), device, landscape, true).catch(() => false);
}

async function runCommand(v: WebviewEl, c: PortalCommand): Promise<{ ok: boolean; output: string }> {
  switch (c.cmd) {
    case 'open': {
      const url = normalizeUrl(c.url);
      if (!url) return { ok: false, output: 'o portal só abre endereços http:// ou https://' };
      // Navegação interrompida (redirecionamento) rejeita; o endereço final é o que vale.
      await v.loadURL(url).catch(() => {});
      return { ok: true, output: v.getURL() };
    }
    case 'url':
      return { ok: true, output: `${v.getURL()}\n${v.getTitle()}` };
    case 'android':
      return { ok: false, output: 'este portal é um navegador, não um Android' };
    case 'back':
      if (!v.canGoBack()) return { ok: false, output: 'não há página anterior' };
      v.goBack();
      await new Promise((r) => setTimeout(r, 800));
      return { ok: true, output: v.getURL() };
    case 'read': {
      const text = String((await v.executeJavaScript('document.body ? document.body.innerText : ""')) ?? '');
      const body = text.length > READ_MAX ? `${text.slice(0, READ_MAX)}\n…(cortado)` : text;
      return { ok: true, output: `${v.getTitle()}\n${v.getURL()}\n\n${body}` };
    }
    case 'screenshot':
      return { ok: true, output: await window.regente.capturePortal(v.getWebContentsId()) };
    case 'click': {
      const sel = JSON.stringify(c.selector);
      const hit = await v.executeJavaScript(`(() => { const el = document.querySelector(${sel}); if (!el) return false; el.scrollIntoView({ block: 'center' }); el.click(); return true; })()`);
      return hit ? { ok: true, output: 'clicked' } : { ok: false, output: `nada com o seletor ${c.selector}` };
    }
    case 'type': {
      const sel = JSON.stringify(c.selector);
      const hit = await v.executeJavaScript(`(() => { const el = document.querySelector(${sel}); if (!el) return false; el.scrollIntoView({ block: 'center' }); el.focus(); if (typeof el.select === 'function') el.select(); return true; })()`);
      if (!hit) return { ok: false, output: `nada com o seletor ${c.selector}` };
      // insertText digita como teclado (frameworks como React veem o evento).
      await v.insertText(c.text);
      return { ok: true, output: 'typed' };
    }
  }
}
