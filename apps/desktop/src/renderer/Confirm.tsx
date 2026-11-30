/**
 * Confirmação no visual do app (no lugar do `confirm()` do sistema, que abre a caixa cinza do
 * Windows). `ask` devolve uma promessa: verdadeiro em "Confirmar", falso em "Cancelar", Esc ou
 * clique fora. Enter confirma.
 */
import { useEffect, useRef, useSyncExternalStore } from 'react';

interface Pending {
  message: string;
  ok: string;
  danger: boolean;
  resolve: (v: boolean) => void;
  /** Escolha (H31): um botão por opção; `pick` recebe o índice. */
  options?: { label: string; hint?: string }[];
  pick?: (i: number) => void;
}

let current: Pending | null = null;

/**
 * Escolha no visual do app: uma pergunta e um botão por opção. Devolve o índice escolhido, ou
 * `null` em "Cancelar", Esc ou clique fora.
 */
export function choose(message: string, options: { label: string; hint?: string }[]): Promise<number | null> {
  current?.resolve(false);
  return new Promise((resolve) => {
    let picked: number | null = null;
    current = {
      message,
      ok: '',
      danger: false,
      options,
      pick: (i) => {
        picked = i;
      },
      resolve: () => resolve(picked),
    };
    emit();
  });
}
const listeners = new Set<() => void>();
const emit = () => {
  for (const l of listeners) l();
};

export function ask(message: string, opts: { ok?: string; danger?: boolean } = {}): Promise<boolean> {
  current?.resolve(false);
  return new Promise((resolve) => {
    current = { message, ok: opts.ok ?? 'Confirmar', danger: opts.danger ?? true, resolve };
    emit();
  });
}

function settle(v: boolean): void {
  const p = current;
  current = null;
  emit();
  p?.resolve(v);
}

export function ConfirmDialog() {
  const p = useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => current,
  );
  const okRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!p) return undefined;
    okRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        settle(false);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [p]);
  if (!p) return null;
  if (p.options)
    return (
      <div className="confirm-backdrop no-drag" onPointerDown={(e) => e.target === e.currentTarget && settle(false)}>
        <div id="choose" className="confirm choose" role="dialog" aria-modal="true" aria-label={p.message}>
          <p className="confirm-text">{p.message}</p>
          <div className="choose-options">
            {p.options.map((o, i) => (
              <button
                type="button"
                key={i}
                ref={i === 0 ? okRef : undefined}
                className={`choose-option${i === 0 ? ' primary' : ''}`}
                onClick={() => {
                  p.pick?.(i);
                  settle(true);
                }}
              >
                <span className="choose-label">{o.label}</span>
                {o.hint && <span className="choose-hint">{o.hint}</span>}
              </button>
            ))}
          </div>
          <div className="row end">
            <button type="button" id="choose-cancel" onClick={() => settle(false)}>
              Cancelar
            </button>
          </div>
        </div>
      </div>
    );
  return (
    <div className="confirm-backdrop no-drag" onPointerDown={(e) => e.target === e.currentTarget && settle(false)}>
      <div id="confirm" className="confirm" role="alertdialog" aria-modal="true" aria-label="Confirmar">
        <p className="confirm-text">{p.message}</p>
        <div className="row end">
          <button type="button" id="confirm-cancel" onClick={() => settle(false)}>
            Cancelar
          </button>
          <button type="button" id="confirm-ok" ref={okRef} className={p.danger ? 'danger-solid' : 'primary'} onClick={() => settle(true)}>
            {p.ok}
          </button>
        </div>
      </div>
    </div>
  );
}
