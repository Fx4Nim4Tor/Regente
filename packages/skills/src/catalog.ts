/**
 * Biblioteca de skills (F2): uma lista curada das skills mais usadas do GitHub, cada uma presa a um
 * commit (o que foi lido e conferido é o que se instala; uma mudança no repositório não entra
 * sozinha). Licenças conferidas no commit: Apache-2.0 (Anthropic) e MIT (superpowers, Matt Pocock,
 * Vercel). `code`: a skill traz scripts que o agente pode rodar (a confirmação avisa).
 *
 * Formato das skills: o padrão aberto Agent Skills (pasta com `SKILL.md` + arquivos), lido pelo
 * Claude Code, Codex, Gemini CLI e outros.
 */

import { GENERATED } from './catalog.generated.ts';
import { PT } from './catalog-pt.ts';

export type SkillCategory = 'dev' | 'test' | 'docs' | 'frontend' | 'git' | 'plan' | 'design' | 'marketing' | 'media' | 'security';

export const CATEGORY_LABELS: Record<SkillCategory, string> = {
  dev: 'Desenvolvimento',
  test: 'Testes',
  docs: 'Documentos',
  frontend: 'Frontend',
  git: 'Git',
  plan: 'Planejamento',
  design: 'Design',
  marketing: 'Marketing',
  media: 'Vídeo e mídia',
  security: 'Segurança',
};

export interface CatalogSkill {
  /** Id estável no Regente (`<publicador>/<pasta>`). */
  id: string;
  /** Nome da skill para o agente (o `name` do SKILL.md). */
  name: string;
  /** Nome mostrado no cartão. */
  title: string;
  repo: string;
  /** Pasta da skill no repositório. */
  path: string;
  /** Commit (40 caracteres) em que foi conferida. */
  sha: string;
  license: string;
  publisher: string;
  category: SkillCategory;
  /** O que faz, em português (o SKILL.md original é em inglês). */
  summary: string;
  /** Quando o agente a usa. */
  when: string;
  code: boolean;
  /** Fora da lista curada (adicionada por URL): o app avisa mais forte. */
  verified: boolean;
  /** G2: estrelas do repositório e instalações (skills.sh) na data da coleta. */
  stars?: number;
  installs?: number | null;
  /** Dono no GitHub (para o avatar). */
  owner?: string;
  /** Descrição original do SKILL.md (inglês). */
  description?: string;
  /** Posição no ranking da coleta (1 = mais popular). */
  rank?: number;
  files?: number;
  bytes?: number;
  /** Data da coleta (ISO). */
  collected?: string;
  /** Do catálogo antigo (F2): continua valendo para quem já instalou, mas não aparece em Populares. */
  legacy?: boolean;
}

const ANTHROPIC = { repo: 'anthropics/skills', sha: 'e4bb5d960d87126ff3b3a8af1a104b7db67560ba', license: 'Apache-2.0', publisher: 'Anthropic', verified: true } as const;
const SUPERPOWERS = { repo: 'obra/superpowers', sha: '22f0b463e7a5e579904dd6211a520321035526f7', license: 'MIT', publisher: 'obra/superpowers', verified: true } as const;
const POCOCK = { repo: 'mattpocock/skills', sha: '6f7f7831a625f040a8e06a0e7954826b87ce775a', license: 'MIT', publisher: 'Matt Pocock', verified: true } as const;
const VERCEL = { repo: 'vercel-labs/agent-skills', sha: '5a37a6329fbad3666c3207392a6a7c0110e92efb', license: 'MIT', publisher: 'Vercel', verified: true } as const;

/** O catálogo do F2 (20 skills). Fica para quem já instalou alguma delas. */
const F2_CATALOG: readonly CatalogSkill[] = [
  {
    ...ANTHROPIC,
    id: 'anthropic/frontend-design',
    name: 'frontend-design',
    title: 'Frontend design',
    path: 'skills/frontend-design',
    category: 'frontend',
    summary: 'Interfaces com cara própria e acabamento de produção, fugindo do visual genérico de IA: tipografia, cor, layout e detalhes.',
    when: 'Ao criar ou refazer telas, componentes, páginas e landing pages.',
    code: false,
  },
  {
    ...ANTHROPIC,
    id: 'anthropic/webapp-testing',
    name: 'webapp-testing',
    title: 'Testar app web (Playwright)',
    path: 'skills/webapp-testing',
    category: 'test',
    summary: 'Testa apps web locais com Playwright em Python: sobe o servidor, navega, confere a interface, captura telas e lê o console.',
    when: 'Ao verificar uma funcionalidade de frontend ou depurar um comportamento na interface.',
    code: true,
  },
  {
    ...ANTHROPIC,
    id: 'anthropic/pdf',
    name: 'pdf',
    title: 'PDF',
    path: 'skills/pdf',
    category: 'docs',
    summary: 'Lê, extrai texto e tabelas, junta, divide e cria PDFs; preenche formulários de PDF.',
    when: 'Sempre que a tarefa envolve um arquivo PDF.',
    code: true,
  },
  {
    ...ANTHROPIC,
    id: 'anthropic/docx',
    name: 'docx',
    title: 'Word (.docx)',
    path: 'skills/docx',
    category: 'docs',
    summary: 'Cria e edita documentos do Word, com estilos, tabelas, comentários e controle de alterações.',
    when: 'Quando pedem um documento do Word ou para mexer num .docx.',
    code: true,
  },
  {
    ...ANTHROPIC,
    id: 'anthropic/xlsx',
    name: 'xlsx',
    title: 'Excel (.xlsx)',
    path: 'skills/xlsx',
    category: 'docs',
    summary: 'Planilhas com fórmulas, formatação e gráficos; lê e corrige .xlsx e .csv.',
    when: 'Quando a entrega ou a entrada é uma planilha.',
    code: true,
  },
  {
    ...ANTHROPIC,
    id: 'anthropic/pptx',
    name: 'pptx',
    title: 'PowerPoint (.pptx)',
    path: 'skills/pptx',
    category: 'docs',
    summary: 'Cria, lê e edita apresentações do PowerPoint, com layouts, temas e anotações.',
    when: 'Quando pedem slides ou um arquivo .pptx.',
    code: true,
  },
  {
    ...ANTHROPIC,
    id: 'anthropic/skill-creator',
    name: 'skill-creator',
    title: 'Criador de skills',
    path: 'skills/skill-creator',
    category: 'dev',
    summary: 'Cria skills novas, melhora as existentes e mede se funcionam (avaliações e ajuste da descrição).',
    when: 'Ao escrever ou melhorar uma skill.',
    code: true,
  },
  {
    ...ANTHROPIC,
    id: 'anthropic/mcp-builder',
    name: 'mcp-builder',
    title: 'Construtor de MCP',
    path: 'skills/mcp-builder',
    category: 'dev',
    summary: 'Guia para construir servidores MCP de qualidade (Python ou TypeScript) que dão ferramentas a um LLM.',
    when: 'Ao integrar uma API ou serviço como servidor MCP.',
    code: true,
  },
  {
    ...SUPERPOWERS,
    id: 'superpowers/test-driven-development',
    name: 'test-driven-development',
    title: 'TDD',
    path: 'skills/test-driven-development',
    category: 'test',
    summary: 'Teste primeiro, sempre: escreve o teste, vê falhar, implementa o mínimo e refatora (vermelho, verde, refatorar).',
    when: 'Antes de implementar uma funcionalidade ou correção.',
    code: false,
  },
  {
    ...SUPERPOWERS,
    id: 'superpowers/systematic-debugging',
    name: 'systematic-debugging',
    title: 'Depuração sistemática',
    path: 'skills/systematic-debugging',
    category: 'dev',
    summary: 'Acha a causa raiz antes de corrigir: reproduz, isola, levanta hipóteses e só então muda o código.',
    when: 'Diante de um bug, teste falhando ou comportamento inesperado.',
    code: true,
  },
  {
    ...SUPERPOWERS,
    id: 'superpowers/verification-before-completion',
    name: 'verification-before-completion',
    title: 'Verificar antes de concluir',
    path: 'skills/verification-before-completion',
    category: 'test',
    summary: 'Não declara pronto sem prova: roda os comandos de verificação e mostra a saída antes de dizer que funcionou.',
    when: 'Antes de dizer que terminou, corrigiu ou que os testes passam.',
    code: false,
  },
  {
    ...SUPERPOWERS,
    id: 'superpowers/writing-plans',
    name: 'writing-plans',
    title: 'Escrever planos',
    path: 'skills/writing-plans',
    category: 'plan',
    summary: 'Transforma uma especificação num plano de implementação em passos pequenos, com arquivos, testes e verificação.',
    when: 'Com uma especificação em mãos, antes de mexer no código.',
    code: false,
  },
  {
    ...SUPERPOWERS,
    id: 'superpowers/executing-plans',
    name: 'executing-plans',
    title: 'Executar planos',
    path: 'skills/executing-plans',
    category: 'plan',
    summary: 'Executa um plano escrito em lotes, com pontos de revisão entre eles.',
    when: 'Quando há um plano pronto para implementar.',
    code: false,
  },
  {
    ...SUPERPOWERS,
    id: 'superpowers/using-git-worktrees',
    name: 'using-git-worktrees',
    title: 'Git worktrees',
    path: 'skills/using-git-worktrees',
    category: 'git',
    summary: 'Trabalha numa cópia isolada do repositório (worktree), sem mexer no que está aberto.',
    when: 'Ao começar uma funcionalidade que precisa de isolamento.',
    code: false,
  },
  {
    ...SUPERPOWERS,
    id: 'superpowers/finishing-a-development-branch',
    name: 'finishing-a-development-branch',
    title: 'Terminar um branch',
    path: 'skills/finishing-a-development-branch',
    category: 'git',
    summary: 'Fecha o trabalho de um branch: confere os testes e oferece merge, PR ou limpeza.',
    when: 'Quando a implementação acabou e os testes passam.',
    code: false,
  },
  {
    ...SUPERPOWERS,
    id: 'superpowers/requesting-code-review',
    name: 'requesting-code-review',
    title: 'Pedir revisão de código',
    path: 'skills/requesting-code-review',
    category: 'git',
    summary: 'Prepara e pede uma revisão do que foi feito antes de juntar, conferindo se atende ao pedido.',
    when: 'Ao terminar uma tarefa grande ou antes do merge.',
    code: false,
  },
  {
    ...VERCEL,
    id: 'vercel/react-best-practices',
    name: 'vercel-react-best-practices',
    title: 'React e Next.js: boas práticas',
    path: 'skills/react-best-practices',
    category: 'frontend',
    summary: 'Regras de desempenho para React e Next.js da Vercel: renderização, dados, bundle e cache.',
    when: 'Ao escrever, revisar ou otimizar código React ou Next.js.',
    code: false,
  },
  {
    ...VERCEL,
    id: 'vercel/web-design-guidelines',
    name: 'web-design-guidelines',
    title: 'Revisão de interface web',
    path: 'skills/web-design-guidelines',
    category: 'frontend',
    summary: 'Revisa a interface pelas diretrizes de design web: acessibilidade, UX e boas práticas.',
    when: 'Ao revisar uma tela ou auditar a acessibilidade.',
    code: false,
  },
  {
    ...POCOCK,
    id: 'mattpocock/grill-me',
    name: 'grill-me',
    title: 'Sabatina do plano',
    path: 'skills/productivity/grill-me',
    category: 'plan',
    summary: 'Faz perguntas duras sobre um plano ou design até cada decisão estar resolvida.',
    when: 'Para testar um plano antes de começar.',
    code: false,
  },
  {
    ...POCOCK,
    id: 'mattpocock/diagnosing-bugs',
    name: 'diagnosing-bugs',
    title: 'Diagnóstico de bugs',
    path: 'skills/engineering/diagnosing-bugs',
    category: 'dev',
    summary: 'Diagnóstico disciplinado: reproduz, reduz e prova a causa antes da correção.',
    when: 'Quando um bug é difícil ou a primeira correção não resolveu.',
    code: true,
  },
];

/**
 * G2: as skills mais populares do GitHub, pelo nome que têm lá, cada uma revisada (SKILL.md e
 * scripts) no commit fixado. Os dados vêm de `catalog.generated.ts` (gerado por
 * `scripts/update-skill-catalog.ts`); o resumo em português, de `catalog-pt.ts`.
 */
const POPULAR: readonly CatalogSkill[] = GENERATED.map((g) => ({
  ...g,
  title: g.name,
  summary: PT[g.id]?.summary ?? g.description,
  when: PT[g.id]?.when ?? '',
  verified: true,
}));

/** Populares primeiro; as do F2 que saíram ficam no fim, como legado. */
export const CATALOG: readonly CatalogSkill[] = [...POPULAR, ...F2_CATALOG.filter((s) => !POPULAR.some((p) => p.id === s.id)).map((s) => ({ ...s, legacy: true }))];

/** Nomes que o Regente usa no próprio plugin; uma skill de fora não pode tomar o lugar delas. */
export const RESERVED_SKILL_NAMES = new Set(['regente', 'android', 'browser']);

/** Nome de skill válido no padrão (letras minúsculas, números e hífens; até 64). */
export function validSkillName(name: string): boolean {
  return /^[a-z0-9]([a-z0-9-]{0,62}[a-z0-9])?$/.test(name) && !RESERVED_SKILL_NAMES.has(name);
}
