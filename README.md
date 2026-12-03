# Workbench de Crédito Atacado

Aplicação web desenvolvida como parte de um desafio técnico, com o objetivo de centralizar e organizar o fluxo de solicitações de crédito atacado, conectando as áreas Comercial, Riscos e Gestão.

## Objetivo

Desenvolver uma solução que permita acompanhar solicitações de crédito desde sua abertura pelo Gerente Comercial até a conclusão da análise pelo time de Riscos, proporcionando maior visibilidade sobre pendências, prazos e andamento operacional.

## Funcionalidades planejadas

- **Comercial:** abertura de solicitações, consulta de pedidos e acompanhamento de pendências.
- **Riscos:** visualização de solicitações, atualização de etapas, registro de pendências e histórico de movimentações.
- **Gestão:** acompanhamento de indicadores, solicitações em aberto, pedidos aguardando documentos e solicitações em atraso.

## Tecnologias

- HTML5
- CSS3
- JavaScript
- LocalStorage
- Chart.js

## Arquitetura

A aplicação será desenvolvida como uma solução web estática, utilizando JavaScript para as regras de negócio e LocalStorage para persistência dos dados no navegador.

A base inicial será estruturada a partir de um arquivo Excel disponibilizado no desafio, com tratamento e organização das informações para utilização na aplicação.

## Estrutura do projeto

```text
workbench-credito-atacado/
│
├── index.html
├── css/
│   └── style.css
├── js/
│   ├── app.js
│   ├── database.js
│   └── utils.js
├── data/
│   └── database.json
│
└── README.md
```

*Estrutura planejada, sujeita a alterações durante o desenvolvimento.*

## Status do projeto

Em desenvolvimento.

## Observações

Projeto acadêmico/de recrutamento desenvolvido com dados totalmente sintéticos. Não representa sistemas, processos internos ou ferramentas oficiais de instituições financeiras.
