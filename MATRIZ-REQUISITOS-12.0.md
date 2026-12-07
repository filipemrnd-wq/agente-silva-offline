# Matriz da versão 12.0 · Smart Workout Lifecycle e Apple Watch

Base conferida em `2fd8ab9`, integração da 11.0 pelo PR #32. O repositório não trazia uma branch nem uma matriz 12.0. Esta matriz acrescenta o adendo. O [programa da 11.0](MATRIZ-REQUISITOS-11.0.md) continua como referência para regressão.

| Requisitos | Implementação e evidência |
| --- | --- |
| AW01–AW05 | Hoje e treino ativo oferecem escolha manual. A escolha feita antes do treino vale para a próxima sessão iniciada no mesmo dia. Depois disso, estado e horário pertencem à sessão. Testes unitários e de navegador. |
| AW06–AW10 | Orientações intermediárias e do fim são opcionais, com adiamento de 15 minutos, dispensa e correção. Hoje retoma um lembrete pendente com a data do treino. Testes de navegador e persistência offline. |
| LC01–LC07 | Primeira confirmação válida registra início do registro. O ciclo mantém identidade por exercício e série, conclusão explícita, pendência e reabertura. Testes unitários e de navegador. |
| LC08–LC10 | Cronômetro existente fornece descanso e ajustes. Pausas e transições ficam na sessão. Atribuição usa a identidade do exercício e da série. Teste com exercícios alternados e duas metas de descanso. |
| LC11–LC13 | Inclusão durante a sessão, resumo no cartão e linha do tempo no histórico de treinos. O histórico do exercício existente continua disponível. Integração com a tela oficial do Passaporte pendente, pois a tela 12.0 ainda não consta na base auditada. |
| LC14–LC15 | Extensão opcional do esquema 8, validação no backup, teste de restauração JSON e histórico sem datas retrospectivas. |
| LC16 | Fluxo básico anterior de 20 interações preservado. Fluxo completo de 28 toques essenciais medido em Chromium e WebKit. |
| LC17 | Regressão do motor, editor, academia, navegação, comparação e qualidade. Resultados e bloqueios em [evidências da 12.0](docs/verification/12.0-workout-lifecycle.md). |

## Continuidade do programa

O motor de treino, fichas, academia e biblioteca visual, figuras, backup, navegação e armazenamento offline da 11.0 foram reaproveitados. As entregas anteriores do programa 12.0 — motor unificado, editor profissional, passaportes, linha do tempo inteligente, academia visual, Silva Equipment Collection, Silva Exercise Guide, cobertura visual, backup integrado e design system — seguem como escopo cumulativo para a homologação. Os componentes que ainda não existem na base auditada precisam ser conciliados quando a matriz anterior ou a respectiva branch estiver disponível.

## Critério de publicação

A candidata é de desenvolvimento. Exige homologação cumulativa, teste no Safari da PWA instalada em iPhone e autorização final do proprietário antes de qualquer publicação.
