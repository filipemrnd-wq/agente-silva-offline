# Agente Silva 10.5.1 Implementation Plan

**Goal:** Fechar as inconsistências reproduzíveis da versão 10.5 e registrar a base de comparação da 10.6.

**Architecture:** Preservar o modelo de dados. Reusar a identidade explícita do exercício, o catálogo e o pipeline local de imagens. Manter as verificações no navegador e os recursos da aplicação no service worker existente.

**Tech Stack:** JavaScript, CSS, IndexedDB, Cache Storage, Chromium, WebKit e GitHub Actions.

**Spec:** `ROADMAP-11.0.md` e `MATRIZ-REQUISITOS-11.0.md`.

## Restrições

PWA offline-first, operação gratuita, sem dependências externas essenciais em runtime. Preservar o histórico e a instalação existente. Publicação só após autorização final.

## Verificação

- [x] Medir o percurso de seis exercícios e 18 séries na 10.5 com `tests/smart-training-browser.cjs`.
- [x] Provar que uma foto de aparelho vinculado aparece com o mesmo vínculo na seleção e na execução quando não há figura instalada.
- [x] Provar que o teclado simulado deixa o campo de busca acessível e a barra retorna após a edição.
- [x] Provar que os controles do cronômetro clássico refletem a expiração após recarga e que o tempo registrado permanece íntegro.
- [x] Revisar contraste, nomes acessíveis, foco, área segura e redundâncias na seleção e execução.
- [x] Rodar as verificações cumulativas, registrar resultados e gravar o checkpoint local `10.5.1-dev`.
