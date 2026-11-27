/**
 * Leitura da página para os agentes (F3): só o que dá para usar ou ler, numerado, no mesmo formato
 * do Android (`[3] "Entrar" button`). Roda DENTRO da página (a função é serializada e avaliada pelo
 * CDP), então não pode usar nada de fora dela.
 *
 * - Elementos interativos (links, botões, campos, caixas, abas, itens com `role`...) viram itens com
 *   o nome que um leitor de tela daria (aria-label, <label>, placeholder, texto, title, alt).
 * - Texto solto (títulos, parágrafos, células, alertas) vira item de texto, cortado.
 * - Só o que está na tela e até meia tela abaixo, por padrão; `all` pega a página inteira.
 * - Cada número fica guardado na página (`window.__regente.refs`), então `click 3` acha o mesmo
 *   elemento mesmo que a página mude de lugar.
 */

export interface PageItem {
  ref: number;
  /** button, link, field, checkbox, radio, select, tab, option, switch, text, heading... */
  kind: string;
  label: string;
  /** Detalhes curtos: valor do campo, marcado, desabilitado, tipo do campo, nível do título. */
  tags: string[];
}

export interface PageSnapshot {
  title: string;
  url: string;
  width: number;
  height: number;
  /** Quanto rolou e a altura total (para o agente saber se há mais abaixo). */
  scrollY: number;
  scrollHeight: number;
  items: PageItem[];
  /** Itens que ficaram de fora (abaixo do limite de tela ou do máximo). */
  more: number;
  /** Diálogo modal aberto (o resto da página fica atrás). */
  modal: boolean;
}

/** Corpo da função que roda na página. Recebe `{ all, max }`. */
export function snapshotInPage(opts: { all: boolean; max: number }): PageSnapshot {
  const MAXL = 80;
  const w = window as unknown as { __regente?: { refs: Element[] } };
  const state = (w.__regente ??= { refs: [] });
  state.refs = [];
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const limitY = opts.all ? Infinity : vh * 1.5;
  const clean = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();
  const cut = (s: string) => (s.length > MAXL ? `${s.slice(0, MAXL - 1)}…` : s);

  const INTERACTIVE =
    'a[href],button,input:not([type=hidden]),select,textarea,summary,[role=button],[role=link],[role=checkbox],[role=radio],[role=tab],[role=menuitem],[role=menuitemcheckbox],[role=option],[role=switch],[role=combobox],[role=textbox],[role=searchbox],[role=slider],[contenteditable=""],[contenteditable=true],[onclick]';
  const TEXTY = 'h1,h2,h3,h4,h5,h6,[role=heading],p,li,td,th,dt,dd,label,legend,caption,figcaption,blockquote,pre,[role=alert],[role=status],[role=note]';

  const visible = (el: Element) => {
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return false;
    if (r.bottom < 0 || r.top > limitY) return false;
    const s = getComputedStyle(el);
    return s.visibility !== 'hidden' && s.display !== 'none' && Number(s.opacity) > 0.05;
  };
  const kindOf = (el: Element): string => {
    const role = el.getAttribute('role');
    if (role) {
      if (role === 'textbox' || role === 'searchbox' || role === 'combobox') return 'field';
      if (role === 'menuitem' || role === 'menuitemcheckbox') return 'menu item';
      return role;
    }
    const tag = el.tagName.toLowerCase();
    if (tag === 'a') return 'link';
    if (tag === 'button' || tag === 'summary') return 'button';
    if (tag === 'select') return 'select';
    if (tag === 'textarea') return 'field';
    if (tag === 'input') {
      const t = (el as HTMLInputElement).type;
      if (t === 'checkbox' || t === 'radio') return t;
      if (t === 'submit' || t === 'button' || t === 'reset' || t === 'image') return 'button';
      if (t === 'file') return 'file';
      if (t === 'range') return 'slider';
      return 'field';
    }
    if ((el as HTMLElement).isContentEditable) return 'field';
    return 'button';
  };
  const nameOf = (el: Element): string => {
    const aria = el.getAttribute('aria-label');
    if (aria) return clean(aria);
    const by = el.getAttribute('aria-labelledby');
    if (by) {
      const t = by
        .split(/\s+/)
        .map((id) => clean(document.getElementById(id)?.textContent))
        .join(' ')
        .trim();
      if (t) return t;
    }
    const f = el as HTMLInputElement;
    if (f.labels && f.labels.length) {
      const t = clean([...f.labels].map((l) => l.innerText).join(' '));
      if (t) return t;
    }
    if (el.tagName === 'INPUT' && (f.type === 'submit' || f.type === 'button') && f.value) return clean(f.value);
    const own = clean((el as HTMLElement).innerText);
    if (own && el.tagName !== 'SELECT' && el.tagName !== 'TEXTAREA') return own;
    const ph = el.getAttribute('placeholder');
    if (ph) return clean(ph);
    const title = el.getAttribute('title');
    if (title) return clean(title);
    const img = el.querySelector('img[alt],svg[aria-label],[title]');
    if (img) return clean(img.getAttribute('alt') ?? img.getAttribute('aria-label') ?? img.getAttribute('title'));
    if (f.name) return clean(f.name);
    return '';
  };

  // Diálogo modal aberto: só ele interessa.
  const dialogs = [...document.querySelectorAll('dialog[open],[role=dialog],[role=alertdialog],[aria-modal=true]')].filter((d) => {
    const r = d.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && getComputedStyle(d).visibility !== 'hidden';
  });
  const root: Element = dialogs.length ? dialogs[dialogs.length - 1]! : document.body ?? document.documentElement;

  const items: PageItem[] = [];
  let more = 0;
  const seen = new Set<string>();
  const add = (el: Element, kind: string, label: string, tags: string[]) => {
    if (items.length >= opts.max) {
      more++;
      return;
    }
    const key = `${kind}|${label}|${tags.join(',')}`;
    // Texto repetido (menus duplicados para celular, rodapés): uma vez só.
    if (kind === 'text' && seen.has(key)) return;
    seen.add(key);
    state.refs.push(el);
    items.push({ ref: state.refs.length, kind, label, tags });
  };

  const walk = (node: Element | ShadowRoot) => {
    for (const el of [...node.children]) {
      if (el.matches('script,style,noscript,template,head,meta,link')) continue;
      if (el.getAttribute('aria-hidden') === 'true') continue;
      const host = (el as HTMLElement).shadowRoot;
      if (el.matches(INTERACTIVE) && !(el as HTMLButtonElement).matches('label')) {
        if (!visible(el)) {
          if (el.getBoundingClientRect().top > limitY) more++;
          continue;
        }
        const kind = kindOf(el);
        const tags: string[] = [];
        const f = el as HTMLInputElement;
        if (kind === 'field' || kind === 'select' || kind === 'slider') {
          const t = el.tagName === 'INPUT' ? f.type : '';
          if (t && t !== 'text' && t !== 'search') tags.push(t);
          const v = el.tagName === 'SELECT' ? clean((el as HTMLSelectElement).selectedOptions[0]?.text) : (el as HTMLElement).isContentEditable ? clean((el as HTMLElement).innerText) : f.value;
          if (v) tags.push(`= "${cut(t === 'password' ? '•'.repeat(Math.min(8, v.length)) : clean(v))}"`);
          if (f.required) tags.push('required');
        }
        if (kind === 'checkbox' || kind === 'radio' || kind === 'switch') {
          const on = el.tagName === 'INPUT' ? f.checked : el.getAttribute('aria-checked') === 'true';
          tags.push(on ? 'on' : 'off');
        }
        if (el.getAttribute('aria-selected') === 'true') tags.push('selected');
        if (el.getAttribute('aria-expanded') === 'true') tags.push('expanded');
        if ((el as HTMLButtonElement).disabled || el.getAttribute('aria-disabled') === 'true') tags.push('disabled');
        if (document.activeElement === el) tags.push('focused');
        if (kind === 'link') {
          const href = el.getAttribute('href') ?? '';
          if (href && !href.startsWith('#') && !href.startsWith('javascript:')) tags.push(`→ ${cut(href.replace(location.origin, ''))}`);
        }
        add(el, kind, cut(nameOf(el)), tags);
        // O texto de dentro já é o nome do item; só os campos internos continuam (ex.: botão com input).
        if (el.querySelector(INTERACTIVE)) walk(el);
        continue;
      }
      if (el.matches(TEXTY)) {
        if (!visible(el)) {
          if (el.getBoundingClientRect().top > limitY) more++;
          continue;
        }
        // Texto do próprio elemento, sem os itens interativos de dentro (que entram sozinhos).
        const inner = el.querySelector(INTERACTIVE);
        if (!inner) {
          const t = clean((el as HTMLElement).innerText);
          if (t) {
            const h = el.matches('h1,h2,h3,h4,h5,h6,[role=heading]');
            const alert = el.matches('[role=alert],[role=status]');
            add(el, h ? 'heading' : 'text', cut(t), alert ? ['alert'] : []);
          }
          continue;
        }
      }
      walk(el);
      if (host) walk(host);
    }
  };
  walk(root);

  return {
    title: document.title,
    url: location.href,
    width: vw,
    height: vh,
    scrollY: Math.round(window.scrollY),
    scrollHeight: Math.round(document.documentElement.scrollHeight),
    items,
    more,
    modal: dialogs.length > 0,
  };
}

/** Texto que o agente vê. */
export function formatSnapshot(s: PageSnapshot): string {
  const below = s.scrollHeight - (s.scrollY + s.height);
  const head = [`${s.title || '(no title)'} · ${s.url} · ${s.width}x${s.height}`];
  if (s.modal) head.push('dialog open (only its items are listed)');
  const lines = s.items.map((it) => {
    const label = it.kind === 'text' || it.kind === 'heading' ? `"${it.label}"` : `"${it.label}" ${it.kind}`;
    const tags = it.tags.length ? ` {${it.tags.join(', ')}}` : '';
    return `[${it.ref}] ${it.kind === 'heading' ? '# ' : ''}${label}${tags}`;
  });
  if (s.items.length === 0) lines.push('(nothing readable on this part of the page)');
  if (s.more > 0 || below > 40) lines.push(`(more below${s.more > 0 ? `: ${s.more} items` : ''}; scroll down, or read --all)`);
  return [...head, ...lines].join('\n');
}

/** Acha o item pelo número ou pelo texto (igual ao Android: exato, depois começo, depois contém). */
export function findItem(s: PageSnapshot | null, sel: string): PageItem | null {
  if (!s) return null;
  const n = sel.trim().match(/^\[?(\d+)\]?$/);
  if (n) return s.items.find((i) => i.ref === Number(n[1])) ?? null;
  const want = sel.trim().toLowerCase();
  const usable = s.items.filter((i) => i.kind !== 'text' && i.kind !== 'heading');
  const pools = [usable, s.items];
  for (const pool of pools) {
    const exact = pool.find((i) => i.label.toLowerCase() === want);
    if (exact) return exact;
  }
  for (const pool of pools) {
    const starts = pool.find((i) => i.label.toLowerCase().startsWith(want));
    if (starts) return starts;
  }
  for (const pool of pools) {
    const has = pool.find((i) => i.label.toLowerCase().includes(want));
    if (has) return has;
  }
  return null;
}
