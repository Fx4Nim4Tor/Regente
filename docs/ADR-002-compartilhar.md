# ADR-002: compartilhar um workspace ao vivo (C6)

Data: 2026-11-26. Estado: **aceito e construído (C6)**. Os pontos ❓ ficaram como propostos, com uma
mudança: no lugar de certificado autoassinado + impressão no convite, **TLS-PSK** (a chave do convite é a
chave do TLS, com troca de chaves efêmera ECDHE-PSK). O efeito é o mesmo (sem a chave não conecta, sem
"aceitar certificado"), com menos peças. O convite é `regente:<base64url>`. Resultado em
`docs/PLANO-CORRECOES.md`, seção C6.

## Contexto

Você quer que outra pessoa que também tenha o Regente entre no seu workspace para **ver** ou **editar** ao
mesmo tempo que você, e que o Claude dela possa ser ligado aos seus agentes. Hoje tudo é local: o daemon
só escuta em `127.0.0.1` (ponte da UI) e num pipe nomeado (CLI), e nada sai da sua máquina.

Compartilhar muda isso: o seu computador passa a aceitar conexões de outra máquina, e por elas passam
telas de terminal, notas, anexos e mensagens entre agentes. Um terminal do Claude Code roda comandos no
seu computador; quem digita nele executa coisas na sua máquina. Por isso as decisões abaixo são de
segurança antes de serem de interface.

## Decisões propostas

### 1. Conexão direta, com convite ❓

- O anfitrião clica **Compartilhar** no menu do workspace. O app abre um servidor **WebSocket com TLS**
  (porta livre, todas as interfaces) e mostra um **convite**: um texto curto
  (`regente://convite/<base64>`) com endereço, porta, um token aleatório de 256 bits, a impressão
  (SHA-256) do certificado e o papel (ver ou editar).
- O certificado é gerado pelo app (autoassinado). O convidado confere a impressão que veio no convite;
  sem ela, não conecta (sem "aceitar certificado" manual, sem ataque no meio).
- Funciona na mesma rede local ou por uma VPN entre as máquinas (Tailscale, ZeroTier). **Não** atravessa a
  internet sozinho: isso exigiria um servidor de retransmissão na nuvem (com custo, conta e um terceiro
  vendo o tráfego). Fica para depois, se você quiser.
- O Windows vai perguntar, na primeira vez, se o app pode aceitar conexões na rede (Firewall). É esperado.

### 2. Papéis ❓

| Papel | Pode |
|---|---|
| **Ver** | Ver o canvas, os terminais ao vivo, notas, anexos, desenhos e as conversas entre agentes do workspace compartilhado. Nada mais. |
| **Editar** | Tudo do "ver", e mexer no canvas (mover, ligar/desligar, notas, desenhos, anexos, portais). |
| **Digitar num terminal seu** | Só com liberação **terminal por terminal**, que você dá e tira no título do terminal. Vale para o editor; quem só vê nunca digita. |

O convidado **não** cria nem remove agentes na sua máquina, não troca de workspace, não vê os outros
workspaces e não exporta. (Criar agente na sua máquina = rodar programas no seu computador.) ❓

### 3. Ligar o Claude do convidado

- O editor pode pôr **o Claude dele** no seu canvas. Ele roda **no computador dele**; no seu canvas
  aparece como um nó "remoto" (com o nome da pessoa), sem terminal (você vê as mensagens, não a tela).
- No seu daemon ele é um nó externo (`addExternalNode`, que já existe). As mensagens para ele vão pela
  conexão do compartilhamento até o daemon do convidado, que as entrega no terminal dele; as respostas
  voltam pelo mesmo caminho. A regra de sempre vale: só conversa com quem estiver ligado no canvas.
- Seus agentes nunca ganham acesso à máquina do convidado, e vice-versa: só trocam mensagens.

### 4. O que passa pela conexão

O mesmo JSON-RPC da ponte da UI de hoje, **filtrado pelo papel** e **limitado ao workspace compartilhado**:
assinatura (nós, ligações, layout, notas, portais, anexos, desenhos do workspace), telas dos terminais
(`pty.snapshot`/`pty.data`) e, para editores, os métodos de canvas. Anexos vão pelo próprio socket (não
há servidor de arquivos aberto). Portais: o convidado vê o endereço e abre a página **no navegador
dele** (cookies e logins seus não passam). Presença: quem está conectado, com nome e cor.

### 5. Segurança

- Nada sai sem você clicar Compartilhar; "Parar de compartilhar" fecha a porta e derruba todos.
- Faixa visível enquanto compartilha, com quem está conectado e o papel de cada um; **expulsar** e
  **revogar o convite** (o token muda; conexões antigas caem).
- O convite expira (padrão: 8 horas) ❓ e pode ser de uso único ou de várias pessoas.
- Limites: tamanho de mensagem, taxa de pedidos, número de convidados (padrão 5).
- O token humano da CLI e os tokens dos agentes nunca passam pela conexão. Caminhos de pasta do seu disco
  aparecem para o convidado só como nome da pasta (não o caminho inteiro). ❓
- Log local de quem conectou, quando, e o que editou.

## Etapas de construção

1. **S1 Ver:** servidor TLS, convite, entrar como convidado (workspace remoto no trilho), canvas e
   terminais ao vivo só para ver, faixa e expulsar.
2. **S2 Editar:** métodos de canvas para editores, presença (cursores).
3. **S3 Digitar com liberação:** liberação por terminal, aviso no terminal liberado.
4. **S4 Claude do convidado:** nó remoto e mensagens indo e voltando entre os dois daemons.

Cada etapa com testes de unidade e um e2e com **duas instâncias do app na mesma máquina** (pastas de dados
diferentes, convite pelo `127.0.0.1`). Teste com duas máquinas de verdade fica com você.

## O que fica de fora

Retransmissão pela internet (servidor na nuvem), NAT traversal, áudio/vídeo, mais de um anfitrião editando
o mesmo arquivo do disco, e o convidado rodar agentes na máquina do anfitrião.
