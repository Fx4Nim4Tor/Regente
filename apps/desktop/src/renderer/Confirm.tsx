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
}

let current: Pending | null = null;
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
