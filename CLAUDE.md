# TVTube — instruções para o Claude

TV aberta feita de vídeos do YouTube: canais 24h, ordem aleatória com
prioridade para vídeos novos, e todos os espectadores vendo o mesmo vídeo no
mesmo segundo. Hoje é um site; depois virão apps para celular e TV. Visão geral
e comandos em [README.md](README.md).

## Comunicação

- Fale com o usuário em **português do Brasil**. Commits, PRs e textos da
  interface também em pt-BR. Comentários no código em inglês.
- O usuário não é especialista em infraestrutura/deploy: explique decisões
  dessa área em linguagem simples, sem jargão.

## Arquitetura (não quebrar)

- **Sem servidor.** A grade é determinística (`packages/core/src/schedule.ts`):
  semente = canal + dia de transmissão (00:00 de Brasília = 03:00 UTC). Todo
  dispositivo calcula a mesma grade. Não introduza backend sem o usuário pedir.
- **Grade estável:** vídeos publicados durante o dia só entram no dia
  seguinte; cada vídeo tem sua própria semente. Mudanças no algoritmo mudam o
  que está no ar para todos; cubra com testes em `schedule.test.ts`.
- **Dia de 00:00 a 24:00 sem cortar vídeo:** o fim do dia é "encaixado"
  (vídeo que cabe → repetição curta → intervalo com `video: null`). A UI
  precisa tratar `video: null` (use `slotTitle`).
- **Grade congelada:** o deploy diário (~21h, `deploy.yml`) roda
  `npm run catalog` + `npm run grade` e guarda `catalog/` e `grade/` na branch
  `dados` (só o robô escreve nela; não é Git Flow). O site lê
  `grade/<canal>/<data>.json` de hoje e amanhã e só usa o catálogo se faltar
  grade. Arquivo de grade já publicado nunca é reescrito.
- **`packages/core` não pode depender de DOM nem de React:** ele será
  reutilizado em React Native e apps de TV. Lógica de canal, grade e
  preferências vai lá; o que é de navegador fica em `apps/web`.
- **Sem lista de programação na tela:** o espectador não pode ver os próximos
  vídeos (escolheria um e iria para o YouTube). Só o atual e, nos últimos 15 s,
  o próximo (`schedule.comingUp`). Não reintroduza guia/lista de "a seguir".
- **Um único player do YouTube** por visita (`TvPlayer.tsx`); zapear só troca
  a grade.
- Canais ficam em `packages/core/src/channels.ts`; catálogos em
  `apps/web/public/catalog/<id>.json` (servidos como arquivo estático).

## Catálogos de vídeos

- O jeito oficial é `npm run catalog` (YouTube Data API v3), que precisa de
  `YOUTUBE_API_KEY` no `.env` (nunca commitar a chave; em Actions, Secret
  `YOUTUBE_API_KEY`). Sem o Secret, o deploy diário só gera a grade com o
  catálogo que já existe. A chave já existe (no `.env` do usuário e no Secret).
- Busca **diária** só adiciona vídeos novos (~3 unidades por canal); a
  **completa** (todo o canal, tira apagados/privados) roda uma vez por semana
  por canal, espalhada pelo número do canal (`packages/core/src/catalog.ts`).
  Um vídeo apagado pode ficar até 7 dias na grade; o player mostra "fora do
  ar" no horário dele.
- Só entram vídeos **horizontais**: Shorts e vídeos verticais/quadrados
  ficam de fora (`isLandscape`, pelo tamanho do player que a API devolve com
  `part=player&maxHeight`). Mudou uma regra de quais vídeos entram? Suba
  `CATALOG_RULES_VERSION`: catálogos antigos ganham busca completa na hora.
- Os catálogos atuais são **sementes** (~25 vídeos mais recentes de cada
  canal), tiradas da página pública do canal.
- **Não** use a API interna do YouTube (`youtubei/v1`, chave extraída da
  página): o bloqueio de segurança do Claude Code recusou esse caminho.

## Limites da API de embed do YouTube (já verificados)

- Legendas: `unloadModule('captions')` desliga;
  `setOption('captions','track',{languageCode, translationLanguage})` liga ou
  traduz; o YouTube religa a legenda a cada vídeo novo (autoplay mudo), então
  reaplicar no `onApiChange` e no primeiro `PLAYING` de cada vídeo.
  `getOption('captions','track')` volta valor desatualizado; não confie nele.
- Qualidade (`setPlaybackQuality`) não tem efeito. Velocidade não faz sentido
  (quebra a sincronia).
- Autoplay só funciona mudo; ativar o som exige toque/tecla do usuário.

## Git Flow (obrigatório)

Detalhes em [CONTRIBUTING.md](CONTRIBUTING.md). Resumo:

- `main` = produção (cada push publica no GitHub Pages). `develop` =
  integração. **Nunca commitar direto em `main` ou `develop`.**
- Toda mudança nova: `feature/<nome>` a partir de `develop` atualizada → PR
  para `develop`. Correção urgente em produção: `hotfix/X.Y.Z` a partir de
  `main`.
- **Quem aprova e faz merge dos PRs é o usuário.** Não faça merge por conta
  própria.
- Release: `release/X.Y.Z` a partir de `develop` → PR para `main`. Depois do
  merge, **criar a tag `vX.Y.Z` na `main`** e **apagar a branch da release**
  (local e remota). Já houve release esquecida sem tag.
- Commits no formato `tipo: descrição` (`feat`, `fix`, `chore`, `docs`,
  `refactor`, `test`). PR com descrição do que mudou e do que foi testado.
- Antes de abrir PR: `npm run typecheck`, `npm test` e `npm run build`
  passando (é o que o CI roda).

## Testes no navegador

- Servidor de desenvolvimento: `.claude/launch.json` (`web` na porta 5173;
  `web-pages-preview` simula o GitHub Pages em `/tvtube/` na 4173).
- Em modo dev, `window.__tv` expõe `player`, `schedule` e `clock` para
  conferir a sincronia (`player.getCurrentTime()` vs.
  `schedule.nowPlaying(clock()).offset`).
- **Ao terminar de testar: pare o servidor E feche todas as abas do navegador
  embutido.** O vídeo vem direto do YouTube e continua tocando escondido
  mesmo com o servidor parado; o usuário já passou por isso.
- Teste também no tamanho de celular (layout e gesto de deslizar para trocar
  de canal).

## Ambiente (Windows)

- Shell padrão é PowerShell. Se aparecer erro de "execução de scripts
  desabilitada" com `npm`, use `npm.cmd` ou oriente o usuário sobre
  `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` (ele decide).
- No Git Bash, variáveis com caminho começando em `/` são convertidas para
  caminho do Windows: use `MSYS_NO_PATHCONV=1` (ex.: `BASE_PATH=/tvtube/`).
- Node 24 roda `.ts` direto (`node scripts/fetch-catalog.ts`); evite sintaxe
  TypeScript que não é só tipo (enum, parameter properties).
