import { describe, expect, it } from 'vitest';
import { buildNodeEnv } from './env.ts';
import { PtyManager, type PtySpawner, type SpawnerOptions } from './manager.ts';
import { PtyGoneError, type PtyProcess } from './session.ts';

/** PTY de mentira: registra o que o daemon escreve e deixa o teste emitir saída e saída do processo. */
class FakePty implements PtyProcess {
  readonly pid = 4242;
  written: string[] = [];
  size: [number, number];
  killed = false;
  #data = new Set<(d: string) => void>();
  #exit = new Set<(e: { exitCode: number; signal?: number }) => void>();

  readonly opts: SpawnerOptions;

  constructor(opts: SpawnerOptions) {
    this.opts = opts;
    this.size = [opts.cols, opts.rows];
  }
  onData(l: (d: string) => void) {
    this.#data.add(l);
    return { dispose: () => this.#data.delete(l) };
  }
  onExit(l: (e: { exitCode: number; signal?: number }) => void) {
    this.#exit.add(l);
    return { dispose: () => this.#exit.delete(l) };
  }
  write(d: string) {
    this.written.push(d);
  }
  resize(c: number, r: number) {
    this.size = [c, r];
  }
  kill() {
    this.killed = true;
    queueMicrotask(() => this.emitExit(1));
  }
  emit(d: string) {
    for (const l of this.#data) l(d);
  }
  emitExit(code: number) {
    for (const l of this.#exit) l({ exitCode: code });
  }
}

function setup(baseEnv: Record<string, string> = { PATH: '/bin' }) {
  const ptys: FakePty[] = [];
  let clock = 1000;
  const spawner: PtySpawner = (_file, _args, opts) => {
    const p = new FakePty(opts);
    ptys.push(p);
    return p;
  };
  const manager = new PtyManager({ spawner, baseEnv, now: () => clock, defaultCols: 80, defaultRows: 24 });
  return { manager, ptys, tick: (ms: number) => (clock += ms) };
}

const identity = { nodeId: 'n_1', token: 'a'.repeat(64), sock: '\\\\.\\pipe\\regente-x', cli: 'C:/r/regente.exe' };

describe('buildNodeEnv', () => {
  it('remove REGENTE_* herdado e injeta a identidade do nó', () => {
    const env = buildNodeEnv(
      { PATH: '/bin', REGENTE_TOKEN: 'do-daemon', regente_node_id: 'outro' },
      { FOO: 'bar' },
      identity,
    );
    expect(env).toEqual({
      PATH: '/bin',
      FOO: 'bar',
      REGENTE_NODE_ID: 'n_1',
      REGENTE_TOKEN: identity.token,
      REGENTE_SOCK: identity.sock,
      REGENTE_CLI: identity.cli,
    });
  });

  it('não deixa o adaptador definir variáveis do daemon', () => {
    expect(() => buildNodeEnv({}, { REGENTE_TOKEN: 'x' })).toThrow(/reservada/);
  });

  it('extra com undefined remove a variável herdada', () => {
    expect(buildNodeEnv({ A: '1', B: '2' }, { B: undefined })).toEqual({ A: '1' });
  });

  it.runIf(process.platform === 'win32')('no Windows, Path e PATH são a mesma variável', () => {
    expect(buildNodeEnv({ Path: 'C:\\a' }, { PATH: 'C:\\b' })).toEqual({ PATH: 'C:\\b' });
  });
});

describe('PtyManager', () => {
  it('abre o PTY com o tamanho padrão e o env do nó', () => {
    const { manager, ptys } = setup({ PATH: '/bin', REGENTE_TOKEN: 'vazado' });
    const s = manager.spawn('n_1', { file: 'agent', cwd: '/w' }, identity);
    expect(ptys[0]!.opts).toMatchObject({ cols: 80, rows: 24, cwd: '/w' });
    expect(ptys[0]!.opts.env['REGENTE_TOKEN']).toBe(identity.token);
    expect(s.mirror.cols).toBe(80);
    expect(manager.knownSecrets()).toEqual([identity.token]);
  });

  it('alimenta o espelho e marca a hora da última saída', async () => {
    const { manager, ptys, tick } = setup();
    const s = manager.spawn('n_1', { file: 'agent', cwd: '/w' });
    const seen: string[] = [];
    s.onData((d) => seen.push(d));
    tick(500);
    ptys[0]!.emit('olá\r\n> ');
    await s.mirror.flush();
    expect(s.mirror.snapshot().lines.slice(0, 2)).toEqual(['olá', '>']);
    expect(s.lastOutputAt).toBe(1500);
    expect(seen).toEqual(['olá\r\n> ']);
  });

  it('paste usa bracketed paste só se o programa ligou o modo', async () => {
    const { manager, ptys } = setup();
    const s = manager.spawn('n_1', { file: 'agent', cwd: '/w' });
    s.paste('a');
    ptys[0]!.emit('\x1b[?2004h');
    await s.mirror.flush();
    s.paste('b');
    expect(ptys[0]!.written).toEqual(['a', '\x1b[200~b\x1b[201~']);
  });

  it('resize vai para o PTY e para o espelho', () => {
    const { manager, ptys } = setup();
    const s = manager.spawn('n_1', { file: 'agent', cwd: '/w' });
    s.resize(100, 40);
    expect(ptys[0]!.size).toEqual([100, 40]);
    expect([s.mirror.cols, s.mirror.rows]).toEqual([100, 40]);
    expect(() => s.resize(0, 10)).toThrow(RangeError);
  });

  it('depois da saída: guarda o código, recusa escrita e mantém a última tela', async () => {
    const { manager, ptys } = setup();
    const s = manager.spawn('n_1', { file: 'agent', cwd: '/w' });
    ptys[0]!.emit('panic: boom');
    ptys[0]!.emitExit(3);
    expect(await s.whenExited()).toEqual({ exitCode: 3, signal: undefined });
    expect(() => s.write('x')).toThrow(PtyGoneError);
    await s.mirror.flush();
    expect(s.mirror.text()).toBe('panic: boom');
  });

  it('recusa um segundo terminal para o mesmo nó vivo e aceita depois que ele saiu', () => {
    const { manager, ptys } = setup();
    manager.spawn('n_1', { file: 'agent', cwd: '/w' });
    expect(() => manager.spawn('n_1', { file: 'agent', cwd: '/w' })).toThrow(/já tem um terminal/);
    ptys[0]!.emitExit(0);
    const again = manager.spawn('n_1', { file: 'agent', cwd: '/w' });
    expect(again.exited).toBe(false);
    expect(manager.list()).toHaveLength(1);
  });

  it('waitForScreen falha com PtyGoneError se o processo sai antes', async () => {
    const { manager, ptys } = setup();
    const s = manager.spawn('n_1', { file: 'agent', cwd: '/w' });
    const wait = s.waitForScreen((m) => m.text().includes('nunca'), 5000);
    ptys[0]!.emitExit(1);
    await expect(wait).rejects.toBeInstanceOf(PtyGoneError);
  });

  it('shutdown mata todos e esquece os tokens', async () => {
    const { manager, ptys } = setup();
    manager.spawn('n_1', { file: 'a', cwd: '/w' }, identity);
    manager.spawn('n_2', { file: 'b', cwd: '/w' }, { ...identity, nodeId: 'n_2', token: 'b'.repeat(64) });
    await manager.shutdown();
    expect(ptys.every((p) => p.killed)).toBe(true);
    expect(manager.list()).toEqual([]);
    expect(manager.knownSecrets()).toEqual([]);
  });
});
