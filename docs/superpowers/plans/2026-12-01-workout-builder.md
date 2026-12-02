# Agente Silva 10.7 Implementation Plan

**Goal:** Editar fichas com referências visuais, operações em lote, recuperação de versões e agenda opcional.

**Architecture:** Ampliar o editor e o versionamento existentes. Manter a referência do exercício por ID e a agenda em preferências locais. Usar o formulário estruturado existente como entrada para uma revisão antes de gravar.

**Spec:** `MATRIZ-REQUISITOS-11.0.md`, fase 10.7.

- [x] Testar miniaturas e seleção coletiva no editor.
- [x] Testar intervalo e replicação em lote com menos ações de aplicação.
- [x] Testar recuperação como nova versão, duplicação e histórico preservado.
- [x] Testar agenda sem ficha padrão e atribuição voluntária persistida.
- [x] Testar importação com revisão e salvar explicitamente.
- [x] Verificar o navegador e registrar o checkpoint local `10.7-dev`.
