# Changelog

Formato baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/);
versões seguem [SemVer](https://semver.org/lang/pt-BR/).

## [1.0.1] — 2026-12-22

### Adicionado
- Dois canais novos: **14 · Lactea** e **15 · Bruna Martiolli**, já com o catálogo completo de vídeos horizontais.

## [1.0.0] — 2026-12-17

Primeira versão estável do TVTube.

### Adicionado
- Quatro canais novos: **10 · Gaules** (aceita vídeos de até 4h, para as partidas completas), **11 · República Coisa de Nerd**, **12 · Cadê a Chave?** e **13 · Matheus e Guigo Show**. Começam com um catálogo semente (os ~30 vídeos mais recentes); o primeiro deploy diário depois da release faz a busca completa de cada um.
- **Dica para assinantes YouTube Premium**: na tela inicial e no painel de configurações, explica como ver sem anúncios usando a conta Premium do próprio navegador (Chrome/Edge/Opera, Firefox, Safari, Brave e janela anônima).

### Corrigido
- O vídeo não fica mais pausado nem com a tela do YouTube ao entrar num canal: se o navegador bloquear o som, o vídeo segue mudo com o aviso "Toque para ativar o som"; se bloquear até o vídeo mudo, aparece "Toque no vídeo para ligar a TV". Vídeo pausado volta a ficar coberto pela estática, e a estática esconde o título que o YouTube mostra no início.

## [0.6.0] — 2026-12-07

### Adicionado
- **Tela inicial**: o site abre num menu com os canais, o que está no ar em cada um e como o TVTube funciona (os vídeos são só incorporados do YouTube). Escolher um canal já liga o som. Links diretos para um canal continuam funcionando, e o painel de canais ganhou o botão **Início**.
- **Controle de volume**: deslizante ao lado do botão de som e atalhos `+`/`-`; o volume fica salvo. No celular valem os botões do aparelho.
- **Aviso "A seguir"** nos últimos 15 segundos de cada programa, com o título do próximo vídeo.

### Alterado
- A lista de programação saiu da tela (painel, botão e tecla `G`): o espectador vê só o que está no ar e, no fim, o próximo.
- **Catálogo incremental**: a busca diária só acrescenta vídeos novos (gasta muito menos cota da API); uma vez por semana cada canal faz a busca completa, que tira vídeos apagados ou privados.
- **Só vídeos horizontais**: Shorts e vídeos verticais ou quadrados ficam fora do catálogo. Os catálogos atuais passam pela busca completa no próximo deploy diário para os shorts saírem.

## [0.5.1] — 2026-12-07

### Corrigido
- **Anúncios do YouTube** agora aparecem na tela (antes ficava estática por cima) e o botão **Pular anúncio** pode ser clicado. Depois do anúncio, o vídeo volta a acompanhar a grade.

## [0.5.0] — 2026-12-07

### Adicionado
- Seis canais novos, com catálogo completo: **4 · Corbucci Eats**, **5 · Marina Guaragna**, **6 · Aqueles Caras**, **7 · Cortes do CidCidoso**, **8 · alanzoka** (aceita vídeos de até 4h) e **9 · Cortes do Casimito**.

## [0.4.0] — 2026-12-07

### Adicionado
- **Grade do dia seguinte publicada às 21h** (Brasília): todo dia o GitHub Actions atualiza os catálogos pela YouTube Data API, congela a grade de amanhã de cada canal (`grade/<canal>/<data>.json`) e publica o site. Grade publicada nunca muda.
- Branch `dados`, escrita só pelo GitHub Actions, com catálogos e grades.
- Comando `npm run grade`.
- **Intervalo** com barras de cor e contagem regressiva nos últimos segundos do dia que nenhum vídeo preenche.
- Catálogos completos dos três canais (Manual do Mundo 3.490, Mundo Sem Fim 1.040 e Jovem Nerd 3.330 vídeos).

### Alterado
- O dia vai de 00:00 a 23:59 sem cortar nenhum vídeo na meia-noite: entra o vídeo que ainda cabe, ou uma repetição curta, ou o intervalo.
- O site carrega a grade do dia (e a de amanhã) em vez do catálogo inteiro; o catálogo só é usado se faltar grade.

## [0.3.0] — 2026-12-07

### Adicionado
- Canais **2 · Mundo Sem Fim** e **3 · Jovem Nerd** (Jovem Nerd aceita vídeos de até 4h).
- Troca de canal: botões CH+/CH−, teclas `1`–`9` e `↑`/`↓`, deslizar no celular e painel **Canais** (`L`) com o que está passando em cada um.
- URL por canal (`/mundo-sem-fim`, `/jovem-nerd`).
- **Configurações** (`S`): legendas desligadas, originais ou traduzidas (~150 idiomas) e tamanho da legenda, salvas no navegador. Botão e atalho `C` para legendas.
- `CLAUDE.md` com as instruções do projeto para o Claude Code.

### Corrigido
- Legenda automática aparecia sozinha (o YouTube a liga no autoplay mudo); agora vem desligada por padrão.
- Controles quebravam em três linhas no celular.

### Alterado
- Um único player do YouTube por visita: trocar de canal ficou instantâneo.
- Catálogos de todos os canais carregados no início.

## [0.2.0] — 2026-12-06

### Adicionado
- CI (typecheck, testes e build) em PRs para `main` e `develop`.
- Deploy automático no GitHub Pages a cada push na `main`.
- Site funciona sob sub-caminho (`/tvtube/`).

## [0.1.0] — 2026-12-06

### Adicionado
- Canal **1 · Manual do Mundo** com grade 24h determinística e sincronizada, sorteio com prioridade para vídeos novos.
- Player ao vivo com overlay, programação e estática entre vídeos.
- Script de catálogo pela YouTube Data API v3.
