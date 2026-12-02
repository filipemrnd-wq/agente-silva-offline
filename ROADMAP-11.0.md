# Agente Silva 11.0

A base é a versão 10.5, na `main`, commit `02a5e3e` (PR #31). Chromium e WebKit passaram e o GitHub Pages registrou a publicação desse commit.

O objetivo é uma aplicação pessoal de musculação de nível profissional, com simplicidade operacional, experiência visual, confiabilidade, personalização e inteligência descritiva de desempenho.

| Versão | Fase | Dependência |
| --- | --- | --- |
| 10.5.1 | Quality & Reliability | 10.5 |
| 10.6 | Smart Training Focus | 10.5.1 |
| 10.7 | Smart Workout Builder | 10.6 |
| 10.8 | Digital Gym | 10.7 |
| 10.9 | Performance Intelligence | 10.8 |
| 11.0 | Unified Professional Experience | 10.9 |

A [matriz de requisitos](MATRIZ-REQUISITOS-11.0.md) registra o escopo e os critérios de saída de cada fase.

## Governança

A branch de integração é `release/11.0-unified-experience`. Os checkpoints são `10.5.1-dev`, `10.6-dev`, `10.7-dev`, `10.8-dev`, `10.9-dev` e `11.0-rc`. Os marcos intermediários são de desenvolvimento.

## Restrições permanentes

- PWA offline-first, com IndexedDB e Cache Storage.
- Operação gratuita no GitHub Pages, sem dependências externas essenciais em runtime.
- Sem IA embarcada, prescrição automática de treinamento ou exposição de dados pessoais.
- Preservar os dados e funcionalidades anteriores.
- Preservar o projeto Vida em Equilíbrio.

## Critérios de publicação

- Aprovação técnica e aprovação de experiência do usuário.
- Testes cumulativos Chromium e WebKit aprovados.
- Integridade comprovada dos dados nos cenários testados e funcionamento offline essencial.
- Capturas reais inspecionadas e atualização protegida validada.
- Meta de 20 toques na jornada padrão e nenhuma regressão crítica conhecida.
- Autorização final explícita do proprietário.
