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
- **`packages/core` não pode depender de DOM nem de React:** ele será
  reutilizado em React Native e apps de TV. Lógica de canal, grade e
  preferências vai lá; o que é de navegador fica em `apps/web`.
- **Um único player do YouTube** por visita (`TvPlayer.tsx`); zapear só troca
  a grade.
- Canais ficam em `packages/core/src/channels.ts`; catálogos em
  `apps/web/public/catalog/<id>.json` (servidos como arquivo estático).

## Catálogos de vídeos

- O jeito oficial é `npm run catalog` (YouTube Data API v3), que precisa de
  `YOUTUBE_API_KEY` no `.env` (nunca commitar a chave; em Actions, usar
  Secret). **O usuário ainda não criou a chave.**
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
