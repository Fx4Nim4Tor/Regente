/**
 * Apps de criação (H25): FilmCraft (vídeo) e PhotoCraft (imagem), do ArtCraft
 * (github.com/storytold). Código aberto (MIT/Apache), em alpha. O Regente baixa o zip portátil
 * oficial do GitHub, confere o SHA-256 publicado e descompacta numa pasta dele; abre o app com o
 * canal de controle (só 127.0.0.1, com token) e liga os agentes pelo MCP da CLI do app.
 *
 * Conferido nas versões FilmCraft 0.20.1 e PhotoCraft 0.23.1: o zip traz o app e a CLI; o MCP
 * lista as mesmas ferramentas com ou sem o app aberto; o FilmCraft abre a porta alguns segundos
 * antes de aceitar comandos ("still starting").
 */
import { CraftApp } from '@regente/protocol';

export { CraftApp };
export const CRAFT_APPS = CraftApp.options;

/** Um jeito de o app desenhar a tela: argumentos e variáveis de ambiente a mais. */
export interface GraphicsMode {
  name: string;
  args: string[];
  env: Record<string, string>;
}

export interface CraftDef {
  app: CraftApp;
  title: string;
  /** Para que serve, numa frase. */
  about: string;
  repo: string;
  /** Nome do zip portátil de Windows na versão `v` (sem o "v"). */
  asset: (v: string) => string;
  exe: string;
  cli: string;
  /** Argumentos para abrir com o canal de controle. `files` são abertos junto. */
  launchArgs: (o: { port: number; tokenFile: string; root: string; files: string[]; dataDir: string; recover: boolean }) => string[];
  /** Variáveis de ambiente do app e da CLI (o token). */
  env: (token: string) => Record<string, string>;
  /** Argumentos do MCP da CLI ligado ao app aberto. */
  mcpArgs: (o: { port: number; tokenFile: string }) => string[];
  /**
   * Modos de desenho da tela, do preferido ao mais seguro (H28). O app abre no primeiro; se cair
   * com erro da placa de vídeo (ou fechar ao abrir), a instalação desce um degrau e fica nele.
   * Medido num notebook Intel UHD (driver antigo), FilmCraft: DX12 cai ("Failed to create staging
   * buffer"), Vulkan cai ao abrir, OpenGL é estável e usa 20% do processador; o desenho pelo
   * processador ("software") usava 85% e deixava o app travado.
   */
  graphics: GraphicsMode[];
  /** Arquivo de projeto. */
  project: { ext: string; label: string };
}

export const CRAFT: Record<CraftApp, CraftDef> = {
  filmcraft: {
    app: 'filmcraft',
    title: 'FilmCraft',
    about: 'Edição de vídeo: cortes, cor, áudio, legendas e exportação.',
    repo: 'storytold/filmcraft',
    asset: (v) => `filmcraft-${v}-windows-x64-portable.zip`,
    exe: 'filmcraft.exe',
    cli: 'filmcraft-cli.exe',
    // H42: pasta de dados própria de cada bloco (auto-salvamento e recuperação): duas cópias abertas
    // não veem nem gravam por cima do trabalho uma da outra. Reaberto pelo Regente depois de cair:
    // recupera o que não estava salvo sem perguntar.
    launchArgs: ({ port, files, dataDir, recover }) => ['--control', String(port), '--data-dir', dataDir, ...(recover ? ['--recover'] : []), ...files],
    env: (token) => ({ FILMCRAFT_CONTROL_TOKEN: token }),
    mcpArgs: ({ port }) => ['mcp', '--bridge', `127.0.0.1:${port}`],
    graphics: [
      // OpenGL pela placa (o FilmCraft respeita WGPU_BACKEND e não troca de modo sozinho).
      { name: 'gl', args: [], env: { WGPU_BACKEND: 'gl' } },
      // A placa pelo DirectX 12 (o padrão do FilmCraft). H41: pedido explícito (`--graphics default`):
      // sem ele, o FilmCraft lembra quedas antigas e abre sozinho no modo lento (pelo processador).
      { name: 'auto', args: ['--graphics', 'default'], env: {} },
      // Pelo processador: nunca cai, mas é lento.
      { name: 'software', args: ['--graphics', 'software'], env: {} },
    ],
    project: { ext: 'fcproj', label: 'Projeto do FilmCraft' },
  },
  photocraft: {
    app: 'photocraft',
    title: 'PhotoCraft',
    about: 'Edição de imagem: camadas, pincéis, ajustes, texto e exportação.',
    repo: 'storytold/photocraft',
    asset: (v) => `photocraft-${v}-windows-x64-portable.zip`,
    exe: 'photocraft.exe',
    cli: 'photocraft-cli.exe',
    launchArgs: ({ port, tokenFile, root, files }) => [
      '--new-instance',
      '--control',
      String(port),
      '--control-token-file',
      tokenFile,
      '--automation-read-root',
      root,
      '--automation-write-root',
      root,
      ...(files.length ? ['--', ...files] : []),
    ],
    env: () => ({}),
    mcpArgs: ({ port, tokenFile }) => ['mcp', '--bridge', `127.0.0.1:${port}`, '--control-token-file', tokenFile],
    graphics: [
      { name: 'auto', args: [], env: {} },
      { name: 'safe', args: ['--safe-gpu'], env: {} },
    ],
    project: { ext: 'pcraft', label: 'Documento do PhotoCraft' },
  },
};

export const isCraftApp = (s: unknown): s is CraftApp => CraftApp.safeParse(s).success;
