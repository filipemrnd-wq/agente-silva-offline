# Agente Silva 11.0 Implementation Plan

**Goal:** Consolidar navegação, acessibilidade e desenho visual e homologar o programa com dados sintéticos.

**Architecture:** Manter rotas internas e armazenamento local. Mapear as rotas para Hoje, Treinar, Evolução, Academia e Perfil. A atualização protegida continua com service worker em espera e ponto validado no IndexedDB.

- [x] Testar as cinco áreas, seleção da rota principal, atalho de teclado e barra a 320–430 px.
- [x] Consolidar atalhos repetidos, manter o início da ficha a partir de Hoje e o resumo em Treinar.
- [x] Testar o aviso acessível de descanso concluído e reduzir trabalho repetido na leitura do histórico.
- [x] Verificar 20 toques, offline essencial, recuperação e atualização protegida com rascunho ativo.
- [x] Rodar o workflow cumulativo em Chromium e WebKit e inspecionar capturas reais da 10.5 e da 11.0.
- [x] Registrar `11.0-rc` localmente. Manter a aprovação de experiência e a publicação sob decisão do proprietário.
