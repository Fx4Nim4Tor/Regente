import { newId, type UiAutomation } from '@regente/protocol';
import { describe, expect, it } from 'vitest';
import { AutomationStore } from './automations.ts';

const WS = newId('workspace');
const DEV = newId('node');
const REV = newId('node');
const QA = newId('node');
const NAMES: Record<string, string> = { [DEV]: 'Dev', [REV]: 'Revisor', [QA]: 'QA' };

function setup(opts: { links?: string[]; alive?: (n: string) => boolean; send?: (to: string, text: string) => void } = {}) {
  let now = 1_000_000;
  const sent: Array<{ to: string; text: string; ask: boolean; via: string }> = [];
  const store = new AutomationStore({
    now: () => now,
    linked: () => opts.links ?? [DEV, REV],
    nodeName: (n) => NAMES[n] ?? null,
    alive: opts.alive ?? (() => true),
    send: (a: UiAutomation, to, text, ask) => {
      opts.send?.(to, text);
      sent.push({ to, text, ask, via: a.name });
    },
  });
  return { store, sent, advance: (ms: number) => (now += ms) };
}

describe('automações (H21)', () => {
  it('quando o Dev termina, manda a resposta dele ao Revisor; o filtro "contém" decide', () => {
    const { store, sent, advance } = setup();
    const a = store.add(WS, { name: 'Revisão' });
    store.update(a.id, { trigger: { kind: 'turn-end', from: DEV, contains: 'pronto' }, to: REV, text: 'Revise ({rodada}) o que {agente} fez: {resposta}', enabled: true });

    store.turnEnded(DEV, 'ainda mexendo');
    expect(sent).toEqual([]);
    store.turnEnded(DEV, 'pronto: login feito');
    expect(sent).toEqual([{ to: REV, text: 'Revise (1) o que Dev fez: pronto: login feito', ask: true, via: 'Revisão' }]);
    expect(store.get(a.id)).toMatchObject({ rounds: 1, stopped: null });
    expect(store.get(a.id)!.runs.at(-1)).toMatchObject({ from: 'Dev', to: 'Revisor', ok: true });

    // O Revisor terminar não dispara (só o Dev); agente não ligado também não.
    advance(60_000);
    store.turnEnded(REV, 'pronto');
    store.turnEnded(QA, 'pronto');
    expect(sent).toHaveLength(1);
  });

  it('loop: para no texto de parada e no máximo de rodadas; respeita o intervalo mínimo', () => {
    const { store, sent, advance } = setup();
    const a = store.add(WS);
    store.update(a.id, { trigger: { kind: 'turn-end', from: REV }, to: DEV, text: 'Corrija: {resposta}', stopWhen: 'APROVADO', maxRounds: 2, cooldownSec: 10, enabled: true });

    store.turnEnded(REV, 'falta teste');
    store.turnEnded(REV, 'falta lint'); // dentro do intervalo: ignora
    expect(sent).toHaveLength(1);
    advance(11_000);
    store.turnEnded(REV, 'falta lint');
    expect(sent).toHaveLength(2);
    advance(11_000);
    store.turnEnded(REV, 'falta doc');
    expect(sent).toHaveLength(2);
    expect(store.get(a.id)!.stopped).toBe('parou depois de 2 rodadas');

    // Reiniciar volta a contar; a resposta com o texto de parada encerra sem mandar.
    store.reset(a.id);
    advance(11_000);
    store.turnEnded(REV, 'Tudo certo, aprovado!');
    expect(sent).toHaveLength(2);
    expect(store.get(a.id)!.stopped).toMatch(/tem "APROVADO"/);
  });

  it('a cada N minutos; desligada não dispara; erros seguidos desligam', () => {
    let fail = false;
    const { store, sent, advance } = setup({
      send: () => {
        if (fail) throw new Error('fila cheia');
      },
    });
    const a = store.add(WS);
    store.update(a.id, { trigger: { kind: 'every', minutes: 30 }, to: DEV, text: 'Cheque os logs', ask: false, maxRounds: 100, cooldownSec: 0 });
    advance(31 * 60_000);
    store.tick();
    expect(sent).toEqual([]);

    store.update(a.id, { enabled: true });
    advance(29 * 60_000);
    store.tick();
    expect(sent).toEqual([]);
    advance(60_000);
    store.tick();
    expect(sent).toEqual([{ to: DEV, text: 'Cheque os logs', ask: false, via: 'Automação' }]);

    fail = true;
    for (let i = 0; i < 3; i++) {
      advance(30 * 60_000);
      store.tick();
    }
    expect(store.get(a.id)).toMatchObject({ enabled: false, stopped: 'desligada: 3 erros seguidos' });
    expect(store.get(a.id)!.runs.at(-1)).toMatchObject({ ok: false, note: 'fila cheia' });
  });

  it('o botão dispara mesmo desligada, com a última resposta; recusa destino errado com aviso no bloco', () => {
    const { store, sent } = setup({ alive: (n) => n !== QA, links: [DEV, REV, QA] });
    const a = store.add(WS);
    store.turnEnded(DEV, 'fiz o login');
    expect(store.run(a.id).runs.at(-1)).toMatchObject({ ok: false, note: 'escolha quem recebe' });
    store.update(a.id, { to: REV, text: '{resposta}' });
    store.run(a.id);
    expect(sent).toEqual([{ to: REV, text: 'fiz o login', ask: true, via: 'Automação' }]);
    store.update(a.id, { to: QA });
    expect(store.run(a.id).runs.at(-1)).toMatchObject({ ok: false, note: 'QA não está rodando' });
    expect(() => store.update(a.id, { trigger: { kind: 'turn-end', from: QA } })).toThrow(/quem dispara/);
  });

  it('grava só a configuração', () => {
    const { store } = setup();
    const a = store.add(WS, { name: 'Revisão' });
    const saved = store.saved(store.get(a.id)!);
    expect(saved).not.toHaveProperty('runs');
    expect(saved).not.toHaveProperty('ws');
    expect(saved).toMatchObject({ id: a.id, name: 'Revisão', enabled: false, maxRounds: 5 });
  });
});
