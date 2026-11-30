import { describe, expect, it } from 'vitest';
import { TEAM_MAX_AGENTS, TeamSpec, checkTeamSpec, pruneTeamSpec } from './team.ts';

const base = {
  summary: 'Migrar o site',
  agents: [
    { ref: 'a1', name: 'Dev', role: 'Porta as páginas', instructions: 'Porte src/pages.' },
    { ref: 'a2', name: 'QA', preset: 'codex', role: 'Confere', instructions: 'Compare as telas.', model: 'gpt-5' },
  ],
  connections: [
    { a: 'self', b: 'a1', lead: 'self' },
    { a: 'a1', b: 'a2' },
  ],
  notes: [{ ref: 'n1', title: 'Briefing', text: '## Meta', connect: ['self', 'a1', 'a2'] }],
};

describe('proposta de equipe do Mestre (H32)', () => {
  it('aceita uma proposta boa, com padrões (preset claude-code, ligação livre, sem remover)', () => {
    const spec = TeamSpec.parse(base);
    expect(spec.agents[0]!.preset).toBe('claude-code');
    expect(spec.connections[1]!.lead).toBeNull();
    expect(spec.remove).toEqual([]);
    expect(checkTeamSpec(spec, ['Mestre'])).toEqual([]);
  });

  it('recusa no esquema: ref fora do formato, preset desconhecido, equipe grande demais', () => {
    expect(TeamSpec.safeParse({ ...base, agents: [{ ...base.agents[0], ref: 'x1' }] }).success).toBe(false);
    expect(TeamSpec.safeParse({ ...base, agents: [{ ...base.agents[0], preset: 'gemini' }] }).success).toBe(false);
    const many = Array.from({ length: TEAM_MAX_AGENTS + 1 }, (_, i) => ({ ref: `a${i + 1}`, name: `A${i}`, role: 'r', instructions: 'i' }));
    expect(TeamSpec.safeParse({ ...base, agents: many, connections: [], notes: [] }).success).toBe(false);
  });

  it('aponta o que o esquema não vê: refs desconhecidas, nomes repetidos ou já usados, líder fora do par, laço', () => {
    const spec = TeamSpec.parse({
      ...base,
      agents: [...base.agents, { ref: 'a3', name: 'dev', role: 'r', instructions: 'i' }],
      connections: [
        { a: 'a1', b: 'a9' },
        { a: 'a1', b: 'a1' },
        { a: 'a1', b: 'a2', lead: 'self' },
        { a: 'a2', b: 'a1' },
      ],
      notes: [{ ref: 'n1', title: 'B', text: '', connect: ['a7'] }],
    });
    const p = checkTeamSpec(spec, ['QA']).join(' | ');
    expect(p).toMatch(/já existe um agente chamado QA/);
    expect(p).toMatch(/já existe um agente chamado dev/);
    expect(p).toMatch(/ref desconhecida: a9/);
    expect(p).toMatch(/a1 com ele mesmo/);
    expect(p).toMatch(/líder de a1–a2/);
    expect(p).toMatch(/ligação repetida/);
    expect(p).toMatch(/nota n1 ligada a ref desconhecida: a7/);
    expect(checkTeamSpec(TeamSpec.parse({ summary: 'nada' }))).toEqual(['a proposta está vazia']);
  });

  it('tirar um agente no modal tira também as ligações dele e o nome das notas', () => {
    const out = pruneTeamSpec(TeamSpec.parse(base), new Set(['a2']));
    expect(out.agents.map((a) => a.ref)).toEqual(['a1']);
    expect(out.connections).toEqual([{ a: 'self', b: 'a1', lead: 'self' }]);
    expect(out.notes[0]!.connect).toEqual(['self', 'a1']);
    expect(checkTeamSpec(out)).toEqual([]);
  });

  it('H39: apps de criação na proposta: refs conferidas, tirar no modal, só FilmCraft e PhotoCraft', () => {
    const withApps = TeamSpec.parse({ ...base, crafts: [{ ref: 'c1', app: 'filmcraft', connect: ['a1', 'a9'] }, { ref: 'c2', app: 'photocraft' }] });
    expect(withApps.crafts[1]!.connect).toEqual([]);
    expect(checkTeamSpec(withApps)).toEqual(['app c1 ligado a ref desconhecida: a9']);
    const out = pruneTeamSpec(withApps, new Set(['a1', 'c2']));
    expect(out.crafts).toEqual([{ ref: 'c1', app: 'filmcraft', connect: ['a9'] }]);
    expect(TeamSpec.safeParse({ ...base, crafts: [{ ref: 'c1', app: 'blender' }] }).success).toBe(false);
    expect(TeamSpec.safeParse({ ...base, crafts: [{ ref: 'x1', app: 'filmcraft' }] }).success).toBe(false);
    expect(checkTeamSpec(TeamSpec.parse({ summary: 's', crafts: [{ ref: 'c1', app: 'photocraft' }] }))).toEqual([]);
  });
});
