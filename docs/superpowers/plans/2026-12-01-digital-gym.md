# Agente Silva 10.8 Implementation Plan

**Goal:** Integrar os cadastros da academia, o catálogo mestre e os indicadores de figuras com revisão explícita.

**Architecture:** Preservar o catálogo IndexedDB e os IDs existentes. Consultar o Cache Storage para cobertura. Auditar sem mesclar registros ou reescrever sessões.

- [x] Testar busca combinada por nome, número, equipamento e vínculo.
- [x] Testar cadastro explícito com foto, vínculo e regulagens.
- [x] Testar cobertura local e auditoria de números compartilhados e vínculos ausentes.
- [x] Testar preservação de vínculos antigos e histórico.
- [x] Rodar Chromium e WebKit e registrar o checkpoint `10.8-dev`.
