import { describe, expect, it } from 'vitest';
import type { UiDump, UiNode } from './agent.ts';
import { DeviceSession, findApp, parseScript, quoteArgs, runScript, type Device } from './commands.ts';
import { buildScreen, formatScreen, resolveTarget } from './screen.ts';

/** E4: tela compacta e comandos dos agentes no Android. */

const n = (o: Partial<UiNode> & { b: [number, number, number, number] }): UiNode => ({ p: 1, ...o });

const SETTINGS: UiNode[] = [
  n({ s: 1, id: 'com.android.settings:id/recycler_view', b: [0, 200, 1080, 2300], p: 1 }),
  n({ e: 1, h: 'Search settings', k: 1, b: [40, 220, 1040, 340], p: 2 }),
  // Grupo clicável sem texto: o título e o subtítulo vêm dos filhos.
  n({ k: 1, b: [0, 400, 1080, 560], p: 2 }),
  n({ t: 'Network & internet', b: [180, 420, 900, 480], p: 3 }),
  n({ t: 'Mobile, Wi‑Fi, hotspot', b: [180, 490, 900, 540], p: 3 }),
  n({ t: 'Wi‑Fi', k: 1, x: 1, b: [0, 600, 1080, 700], p: 2 }),
  n({ t: 'Battery', b: [180, 800, 900, 860], p: 2 }),
  // Repetido no mesmo lugar (texto e descrição em views sobrepostas).
  n({ t: 'Battery', b: [182, 801, 902, 861], p: 3 }),
  n({ t: 'Fora da tela', b: [0, 2500, 1080, 2600], p: 2 }),
  n({ k: 1, d: 'Navigate up', b: [0, 60, 120, 180], p: 2, off: 1 }),
];

const dumpOf = (nodes: UiNode[], over: Partial<UiDump> = {}): UiDump => ({ pkg: 'com.android.settings', ime: false, w: 1080, h: 2400, settled: true, nodes, via: 'agent', ...over });

describe('tela compacta', () => {
  it('numera o que dá para usar, junta título e subtítulo, marca estados e corta o que sobra', () => {
    const s = buildScreen(dumpOf(SETTINGS));
    expect(formatScreen(s)).toBe(
      [
        'com.android.settings · keyboard hidden',
        '[1] recycler view {scroll}',
        '[2] Search settings {field}',
        '[3] Network & internet · Mobile, Wi‑Fi, hotspot',
        '[4] Wi‑Fi {on}',
        '[5] Battery {text}',
        '[6] Navigate up {disabled}',
      ].join('\n'),
    );
    expect(formatScreen(s, { xy: true })).toContain('[4] Wi‑Fi {on} @540,650');
  });

  it('acha o alvo por número, texto ou x,y', () => {
    const s = buildScreen(dumpOf(SETTINGS));
    expect(resolveTarget(s, '4')).toMatchObject({ x: 540, y: 650 });
    expect(resolveTarget(s, '[3]')?.item?.label).toBe('Network & internet · Mobile, Wi‑Fi, hotspot');
    expect(resolveTarget(s, 'network & internet')?.item?.ref).toBe(3);
    expect(resolveTarget(s, 'batt')?.item?.ref).toBe(5);
    expect(resolveTarget(s, '10,20')).toEqual({ x: 10, y: 20 });
    expect(resolveTarget(s, '99')).toBeNull();
    expect(resolveTarget(s, 'nada disso')).toBeNull();
  });

  it('textos longos são cortados', () => {
    const s = buildScreen(dumpOf([n({ t: 'x'.repeat(200), b: [0, 0, 100, 100] })]));
    expect(s.items[0]!.label.length).toBe(80);
  });
});

describe('roteiro', () => {
  it('separa comandos e respeita aspas', () => {
    expect(parseScript(`tap 3; type 1 "olá; mundo"\nkey enter`)).toEqual([['tap', '3'], ['type', '1', 'olá; mundo'], ['key', 'enter']]);
    expect(parseScript(`type - 'it''s'`)).toEqual([['type', '-', 'its']]);
    expect(parseScript(`type 1 "a \\"b\\""`)).toEqual([['type', '1', 'a "b"']]);
    expect(() => parseScript('type 1 "aberto')).toThrow(/unclosed/);
    expect(quoteArgs(['type', '1', 'olá mundo', 'a"b'])).toBe('type 1 "olá mundo" "a\\"b"');
    expect(parseScript(quoteArgs(['type', '1', 'olá mundo; x', 'a"b']))).toEqual([['type', '1', 'olá mundo; x', 'a"b']]);
  });
});

/** Aparelho falso: guarda o que foi feito; a tela muda conforme `screens`. */
function fakeDevice(screens: UiNode[][], opts: { setText?: boolean; apps?: string } = {}) {
  const did: string[] = [];
  let i = 0;
  const dev: Device = {
    width: 1080,
    height: 2400,
    dump: async () => dumpOf(screens[Math.min(i, screens.length - 1)]!),
    mark: async () => {},
    tap: async (x, y, hold) => {
      did.push(`tap ${x},${y}${hold ? ` ${hold}` : ''}`);
      i++;
    },
    swipe: async (x1, y1, x2, y2) => {
      did.push(`swipe ${x1},${y1} ${x2},${y2}`);
      i++;
    },
    key: async (k) => {
      did.push(`key ${k}`);
      i++;
    },
    text: async (t) => void did.push(`text ${t}`),
    setText: async (t) => (did.push(`set ${t}`), opts.setText ?? true),
    shell: async (c) => (did.push(`shell ${c}`), c.startsWith('cmd package') ? (opts.apps ?? '') : ''),
    push: async () => {},
    screenshot: async () => 'AAAA',
  };
  return { dev, did };
}

describe('comandos', () => {
  it('ação devolve a tela nova; tela igual vira "(screen unchanged)"', async () => {
    const other = [n({ t: 'Internet', k: 1, b: [0, 300, 1080, 400] })];
    const { dev, did } = fakeDevice([SETTINGS, other]);
    const ses = new DeviceSession();
    const r = await runScript(dev, ses, 'tap 3');
    expect(r.ok).toBe(true);
    expect(did).toEqual(['tap 540,480']);
    expect(r.output).toBe('tapped [3] Network & internet · Mobile, Wi‑Fi, hotspot\ncom.android.settings · keyboard hidden\n[1] Internet');
    const again = await runScript(dev, ses, 'key back');
    expect(again.output).toBe('pressed back\n(screen unchanged)');
    expect((await runScript(dev, ses, 'key back --quiet')).output).toBe('pressed back');
  });

  it('do: vários passos, só a tela final; para no primeiro erro mostrando a tela', async () => {
    const { dev, did } = fakeDevice([SETTINGS]);
    const ses = new DeviceSession();
    const r = await runScript(dev, ses, `do 'type 2 "wifi"; key enter'`);
    expect(r.ok).toBe(true);
    expect(did).toEqual(['tap 540,280', 'set wifi', 'key Enter']);
    expect(r.output.split('\n').slice(0, 2)).toEqual(['typed into [2] Search settings', 'pressed enter']);
    const bad = await runScript(dev, ses, 'tap 4; tap "Bluetooth"; key back');
    expect(bad.ok).toBe(false);
    expect(bad.output).toMatch(/error: step 2 \(tap Bluetooth\): nothing on screen matches "Bluetooth"/);
    expect(bad.output).toContain('[4] Wi‑Fi {on}');
    expect(did.at(-1)).toBe('tap 540,650');
  });

  it('type sem o ajudante digita tecla a tecla; scroll e swipe viram arrastos', async () => {
    const { dev, did } = fakeDevice([SETTINGS], { setText: false });
    const ses = new DeviceSession();
    await runScript(dev, ses, 'type - "olá" --quiet');
    expect(did).toEqual(['set olá', 'text olá']);
    await runScript(dev, ses, 'scroll down --quiet; scroll 1 up --quiet; swipe 10,20 30,40 --quiet');
    // Tela toda (de 15% a 85% da altura) e a lista [1] (200 a 2300): o dedo anda 60% da área.
    expect(did.slice(2)).toEqual(['swipe 540,1704 540,696', 'swipe 540,620 540,1880', 'swipe 10,20 30,40']);
  });

  it('erros claros: comando, tecla, alvo', async () => {
    const { dev } = fakeDevice([SETTINGS]);
    const ses = new DeviceSession();
    expect((await runScript(dev, ses, 'voar')).output).toMatch(/unknown command "voar"/);
    expect((await runScript(dev, ses, 'key piscar')).output).toMatch(/unknown key/);
    expect((await runScript(dev, ses, 'tap')).output).toMatch(/missing target/);
  });

  it('launch: pelo pacote, por um nome conhecido ou por partes do pacote', async () => {
    const apps = 'com.android.settings/.Settings\ncom.android.vending/.AssetBrowserActivity\nbr.com.iopoint.app_basic/.MainActivity\n';
    const { dev } = fakeDevice([SETTINGS], { apps });
    expect(await findApp(dev, 'com.android.settings')).toBe('com.android.settings/.Settings');
    expect(await findApp(dev, 'Play Store')).toBe('com.android.vending/.AssetBrowserActivity');
    expect(await findApp(dev, 'app basic')).toBe('br.com.iopoint.app_basic/.MainActivity');
    await expect(findApp(dev, 'telegram')).rejects.toThrow(/no installed app/);
  });

  it('screenshot vira marca de imagem (o daemon troca pelo caminho)', async () => {
    const { dev } = fakeDevice([SETTINGS]);
    expect((await runScript(dev, new DeviceSession(), 'screenshot')).output).toBe('[[regente-image:AAAA]]');
  });
});
