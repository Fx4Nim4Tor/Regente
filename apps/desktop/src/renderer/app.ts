/**
 * A janela: grade de terminais (xterm) ligados ao daemon pela ponte da UI,
 * contorno com a cor do estado de cada agente, lista de mensagens e um campo
 * para perguntar ou avisar um agente como o humano.
 *
 * Tudo o que vem dos agentes (texto de mensagem, motivo de estado) entra no DOM
 * só por `textContent`, nunca como HTML.
 */
import { FitAddon } from '@xterm/addon-fit';
import { Unicode11Addon } from '@xterm/addon-unicode11';
import { Terminal } from '@xterm/xterm';
import type { UiHelloResult, UiMessage, UiNode, UiNotification, UiPreset, UiSubscribeResult } from '@regente/protocol';
import { UiClient, type Connection, type SocketLike } from '../shared/client.ts';
import { MessageLog, STATE_LOOK, describeNode, gridShape } from '../shared/model.ts';

declare global {
  interface Window {
    regente: {
      connection(): Promise<Connection>;
      pickFolder(): Promise<string | null>;
    };
  }
}

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
};

const grid = $<HTMLElement>('grid');
const empty = $<HTMLElement>('empty');
const conn = $<HTMLElement>('conn');
const notice = $<HTMLElement>('notice');
const list = $<HTMLOListElement>('messages');
const addForm = $<HTMLFormElement>('add');
const addName = $<HTMLInputElement>('add-name');
const addPreset = $<HTMLSelectElement>('add-preset');
const addCwdBox = $<HTMLElement>('add-cwd-box');
const addCwd = $<HTMLInputElement>('add-cwd');
const addModel = $<HTMLSelectElement>('add-model');
const compose = $<HTMLFormElement>('compose');
const composeTo = $<HTMLSelectElement>('compose-to');
const composeText = $<HTMLTextAreaElement>('compose-text');

let presets: UiPreset[] = [];
const panels = new Map<string, Panel>();
const log = new MessageLog();
const items = new Map<string, HTMLLIElement>();

function say(text: string): void {
  notice.textContent = text;
}

// ───────────────────────────── terminais

class Panel {
  readonly el = el('div', 'panel');
  readonly term: Terminal;
  #fit = new FitAddon();
  #node: UiNode;
  #name = el('span', 'panel-name');
  #preset = el('span', 'panel-preset');
  #cwd = el('span', 'panel-cwd');
  #state = el('span', 'panel-state');
  #stop = el('button', '', 'Parar');
  #box = el('div', 'panel-term');
  #observer: ResizeObserver;
  #fitTimer: ReturnType<typeof setTimeout> | null = null;
  #sent = { cols: 0, rows: 0 };

  constructor(node: UiNode) {
    this.#node = node;
    const head = el('div', 'panel-head');
    head.append(el('span', 'dot'), this.#name, this.#preset, this.#cwd, this.#state, this.#stop);
    this.el.append(head, this.#box);
    this.el.dataset['node'] = node.id;
    this.#stop.title = 'Encerrar o processo deste agente';
    this.#stop.addEventListener('click', () => void this.#onStop());

    this.term = new Terminal({
      fontFamily: "'Cascadia Mono', Consolas, 'DejaVu Sans Mono', monospace",
      fontSize: 13,
      cursorBlink: true,
      scrollback: 5000,
      allowProposedApi: true,
      theme: { background: '#0b0d11' },
    });
    this.term.loadAddon(this.#fit);
    this.term.loadAddon(new Unicode11Addon());
    this.term.unicode.activeVersion = '11';
    this.term.open(this.#box);
    // Teclado do humano vai para o daemon, que controla o rascunho e o PTY.
    this.term.onData((data) => client.notify('pty.input', { node: node.id, data }));
    this.term.onBinary((data) => client.notify('pty.input', { node: node.id, data }));
    this.#observer = new ResizeObserver(() => this.scheduleFit());
    this.#observer.observe(this.#box);
    this.update(node);
  }

  get node(): UiNode {
    return this.#node;
  }

  update(node: UiNode): void {
    this.#node = node;
    const look = STATE_LOOK[node.state];
    this.el.dataset['state'] = node.state;
    this.el.style.setProperty('--state', look.color);
    this.#name.textContent = node.name;
    this.#preset.textContent = presets.find((p) => p.id === node.preset)?.label ?? node.preset;
    this.#cwd.textContent = node.cwd ?? '';
    this.#cwd.title = node.cwd ?? '';
    this.#state.textContent = describeNode(node);
    this.#state.title = describeNode(node);
    this.#stop.disabled = node.state === 'exited';
  }

  snapshot(data: string): void {
    this.term.reset();
    this.term.write(data);
    this.#sent = { cols: 0, rows: 0 };
    this.scheduleFit();
  }

  scheduleFit(): void {
    if (this.#fitTimer) clearTimeout(this.#fitTimer);
    this.#fitTimer = setTimeout(() => this.#fitNow(), 60);
  }

  #fitNow(): void {
    if (!this.#box.isConnected || this.#box.clientWidth === 0) return;
    this.#fit.fit();
    const { cols, rows } = this.term;
    if (this.#node.state === 'exited' || (cols === this.#sent.cols && rows === this.#sent.rows)) return;
    this.#sent = { cols, rows };
    client.request('pty.resize', { node: this.#node.id, cols, rows }).catch(() => {});
  }

  async #onStop(): Promise<void> {
    if (!confirm(`Encerrar ${this.#node.name}? O processo do agente será finalizado.`)) return;
    try {
      await client.request('node.stop', { node: this.#node.id });
    } catch (e) {
      say(`não consegui parar ${this.#node.name}: ${(e as Error).message}`);
    }
  }

  dispose(): void {
    this.#observer.disconnect();
    if (this.#fitTimer) clearTimeout(this.#fitTimer);
    this.term.dispose();
    this.el.remove();
  }
}

function layout(): void {
  const n = panels.size;
  empty.hidden = n > 0;
  const { cols, rows } = gridShape(n);
  grid.style.gridTemplateColumns = `repeat(${cols}, minmax(0, 1fr))`;
  grid.style.gridTemplateRows = `repeat(${rows}, minmax(0, 1fr))`;
  for (const p of panels.values()) p.scheduleFit();
}

function addPanel(node: UiNode): void {
  if (!node.terminal) return;
  const existing = panels.get(node.id);
  if (existing) return existing.update(node);
  const p = new Panel(node);
  panels.set(node.id, p);
  grid.append(p.el);
  layout();
}

function refreshTargets(): void {
  const current = composeTo.value;
  composeTo.replaceChildren();
  for (const p of panels.values()) {
    if (p.node.state === 'exited') continue;
    const o = el('option', '', p.node.name);
    o.value = p.node.name;
    composeTo.append(o);
  }
  if ([...composeTo.options].some((o) => o.value === current)) composeTo.value = current;
}

// ───────────────────────────── mensagens

function renderMessage(m: UiMessage): void {
  log.upsert(m);
  const v = log.view(m);
  let li = items.get(m.id);
  const stick = list.scrollHeight - list.scrollTop - list.clientHeight < 40;
  if (!li) {
    li = el('li', 'msg');
    items.set(m.id, li);
    list.append(li);
  }
  li.dataset['kind'] = v.kind;
  li.dataset['failed'] = String(v.failed);
  li.dataset['status'] = v.status;
  const parts: HTMLElement[] = [el('div', 'msg-head', v.header)];
  if (v.answers !== null) parts.push(el('div', 'msg-answers', `responde a: ${v.answers}`));
  parts.push(el('div', 'msg-text', v.text));
  li.replaceChildren(...parts);
  if (stick) list.scrollTop = list.scrollHeight;
}

// ───────────────────────────── conexão

function onSession(hello: UiHelloResult, state: UiSubscribeResult): void {
  presets = hello.presets;
  addPreset.replaceChildren(
    ...presets.map((p) => {
      const o = el('option', '', p.label);
      o.value = p.id;
      return o;
    }),
  );
  if (!addCwd.value) addCwd.value = hello.defaultCwd;
  onPresetChange();

  for (const p of panels.values()) p.dispose();
  panels.clear();
  for (const n of state.nodes) addPanel(n);
  layout();
  refreshTargets();

  items.clear();
  list.replaceChildren();
  for (const m of state.messages) renderMessage(m);
}

function onNotification(n: UiNotification): void {
  switch (n.method) {
    case 'node.added':
      addPanel(n.params.node);
      refreshTargets();
      break;
    case 'node.state':
      panels.get(n.params.node.id)?.update(n.params.node);
      refreshTargets();
      break;
    case 'pty.snapshot':
      panels.get(n.params.node)?.snapshot(n.params.data);
      break;
    case 'pty.data':
      panels.get(n.params.node)?.term.write(n.params.data);
      break;
    case 'pty.exit':
      break;
    case 'message':
      renderMessage(n.params.message);
      break;
  }
}

const client = new UiClient({
  connection: () => window.regente.connection(),
  socket: (url) => new WebSocket(url) as unknown as SocketLike,
  onSession,
  onNotification,
  onStatus: (s, detail) => {
    conn.dataset['status'] = s;
    conn.textContent = s === 'open' ? 'conectado' : s === 'connecting' ? 'conectando…' : 'sem daemon, tentando de novo…';
    conn.title = detail ?? '';
  },
});

// ───────────────────────────── formulários

function onPresetChange(): void {
  const p = presets.find((x) => x.id === addPreset.value);
  addCwdBox.hidden = !p?.needsCwd;
  addModel.hidden = addPreset.value !== 'claude-code';
}
addPreset.addEventListener('change', onPresetChange);

$<HTMLButtonElement>('add-cwd-pick').addEventListener('click', () => {
  void window.regente.pickFolder().then((dir) => {
    if (dir) addCwd.value = dir;
  });
});

addForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const preset = presets.find((p) => p.id === addPreset.value);
  if (!preset) return;
  const params: Record<string, string> = { preset: preset.id, name: addName.value.trim() };
  if (preset.needsCwd && addCwd.value.trim()) params['cwd'] = addCwd.value.trim();
  if (preset.id === 'claude-code' && addModel.value) params['model'] = addModel.value;
  const button = $<HTMLButtonElement>('add-submit');
  button.disabled = true;
  client
    .request('node.add', params)
    .then(() => {
      addName.value = '';
      say('');
    })
    .catch((err: Error) => say(`não consegui adicionar: ${err.message}`))
    .finally(() => (button.disabled = false));
});

function send(kind: 'ask' | 'say'): void {
  const to = composeTo.value;
  const text = composeText.value.trim();
  if (!to || !text) return;
  client
    .request(kind, { to, text })
    .then(() => {
      composeText.value = '';
      say('');
    })
    .catch((err: Error) => say(`não consegui enviar: ${err.message}`));
}

compose.addEventListener('submit', (e) => {
  e.preventDefault();
  send('ask');
});
$<HTMLButtonElement>('compose-say').addEventListener('click', () => send('say'));
composeText.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
    e.preventDefault();
    send('ask');
  }
});

client.start();
