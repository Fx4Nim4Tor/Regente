/**
 * Portal (C4): um navegador no canvas, com barra de endereço. Este nó do xyflow tem só a moldura e
 * o cabeçalho (endereço, voltar, recarregar); a página em si (`<webview>`) mora na camada de tela
 * `PortalLayer` (G1), fora do `scale` do zoom do canvas, para as janelas nativas da página (lista
 * do select, calendário, menu) abrirem no lugar certo.
 *
 * Agentes ligados ao portal o controlam pela CLI (`regente browser …`); quem executa é a camada.
 */
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { NodeResizer, type Node, type NodeProps } from '@xyflow/react';
import { PORTAL_DEVICES, normalizeWebUrl as normalizeUrl, type UiPortal } from '@regente/protocol';
import { Icon } from './Icon.tsx';
import { ConnHandles } from './Links.tsx';
import { session } from './session.ts';
import { ask } from './Confirm.tsx';
import { AndroidNode } from './AndroidNode.tsx';
import { usePortalUi, viewOf } from './portal-store.ts';

/** `downloads`: pasta de downloads deste navegador (H8), se já tem. */
export type PortalData = { portal: UiPortal; downloads?: string | undefined };
export type PortalFlowNode = Node<PortalData, 'portal'>;

export const PORTAL_W = 800;
export const PORTAL_H = 560;
const HEAD = 40;
/** Onde a página fica dentro do nó: abaixo do cabeçalho (40 px + borda), dentro da borda de 1 px. */
export const PORTAL_BODY_INSET = { x: 1, top: HEAD + 1, bottom: 1 };

/** Navegador, ou o simulador Android (D5), conforme o aparelho do portal. */
export function PortalNode(props: NodeProps<PortalFlowNode>) {
  return props.data.portal.device === 'android' ? <AndroidNode {...props} /> : <WebPortal {...props} />;
}

function WebPortal({ data, selected }: NodeProps<PortalFlowNode>) {
  const p = data.portal;
  const ui = usePortalUi(p.id);
  const [address, setAddress] = useState(p.url === 'about:blank' ? '' : p.url);
  const editing = useRef(false);
  // A página navegou: o campo mostra o endereço novo (salvo enquanto você digita nele).
  useEffect(() => {
    if (ui.url && !editing.current) setAddress(ui.url);
  }, [ui.url]);

  const view = () => viewOf(p.id);
  const go = (e: FormEvent) => {
    e.preventDefault();
    // O valor do campo, não o estado: o Enter pode vir antes de o React redesenhar.
    navigate((e.currentTarget as HTMLFormElement).querySelector('input')?.value ?? address);
  };
  const navigate = (typed: string) => {
    const url = normalizeUrl(typed);
    if (!url) return session.say('o portal só abre endereços http:// ou https://');
    editing.current = false;
    // Pelo atributo src: navega a qualquer momento (loadURL só depois do primeiro dom-ready e,
    // antes disso, lança). O dom-ready da página nova marca o portal como pronto.
    const v = view();
    if (v) v.src = url;
  };
  const update = (patch: Record<string, unknown>) => session.request('portal.update', { portal: p.id, ...patch }).catch((e: Error) => session.say(`não consegui mudar o portal: ${e.message}`));
  const remove = async () => {
    if (!(await ask(`Fechar o portal "${p.title}"? Os agentes ligados a ele deixam de usá-lo.`))) return;
    session.request('portal.remove', { portal: p.id }).catch((e: Error) => session.say(`não consegui fechar o portal: ${e.message}`));
  };
  const dev = PORTAL_DEVICES[p.device];

  return (
    <>
      <NodeResizer isVisible={!!selected} minWidth={360} minHeight={300} handleClassName="resize-handle" lineClassName="resize-line" />
      <div className="portal" data-portal={p.id} data-device={p.device}>
        <div className="portal-head">
          <Icon name="globe" size={14} />
          <button className="icon-btn nodrag" title="Voltar" aria-label="Voltar" disabled={!ui.back} onClick={() => view()?.goBack()}>
            <Icon name="back" size={14} />
          </button>
          <button className="icon-btn nodrag" title="Avançar" aria-label="Avançar" disabled={!ui.forward} onClick={() => view()?.goForward()}>
            <Icon name="forward" size={14} />
          </button>
          <button
            className="icon-btn nodrag"
            title={ui.loading ? 'Parar' : 'Recarregar'}
            aria-label={ui.loading ? 'Parar' : 'Recarregar'}
            onClick={() => (ui.loading ? view()?.stop() : view()?.reload())}
          >
            <Icon name={ui.loading ? 'close' : 'reload'} size={14} />
          </button>
          <form className="portal-address nodrag" onSubmit={go}>
            <input
              aria-label="Endereço"
              placeholder="Digite um endereço (ex.: localhost:3000)"
              spellCheck={false}
              value={address}
              onFocus={() => (editing.current = true)}
              onBlur={() => (editing.current = false)}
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
        {/* A página fica na camada de tela, por cima deste espaço. */}
        <div className={`portal-body${dev.mobile ? ' device' : ''}`} />
        <ConnHandles hint="Arraste até um agente para ligá-los" />
      </div>
    </>
  );
}
