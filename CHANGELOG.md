# Changelog

Formato baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/);
versões seguem [SemVer](https://semver.org/lang/pt-BR/).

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
