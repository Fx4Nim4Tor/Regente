import { describe, expect, it } from 'vitest';
import { PROTOCOL_VERSION, REGENTE_VERSION } from './index.ts';

describe('@regente/protocol', () => {
  it('expõe a versão do envelope', () => {
    expect(PROTOCOL_VERSION).toBe(1);
  });

  it('expõe uma versão semver', () => {
    expect(REGENTE_VERSION).toMatch(/^\d+\.\d+\.\d+/);
  });
});
