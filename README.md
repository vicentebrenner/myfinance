# MyFinance

[![CI](https://github.com/vicentebrenner/myfinance/actions/workflows/ci.yml/badge.svg)](https://github.com/vicentebrenner/myfinance/actions/workflows/ci.yml)
[![CodeQL](https://github.com/vicentebrenner/myfinance/actions/workflows/codeql.yml/badge.svg)](https://github.com/vicentebrenner/myfinance/actions/workflows/codeql.yml)
[![Deploy](https://github.com/vicentebrenner/myfinance/actions/workflows/deploy.yml/badge.svg)](https://github.com/vicentebrenner/myfinance/actions/workflows/deploy.yml)

Painel financeiro pessoal que responde uma pergunta: **quanto vai sobrar no fim do mês?** Projeto completo e no ar: design, front, banco, login, app Android, testes e deploy.

**[Abrir o app](https://myfinance.vicentebrenner.com/)** · **[Testar sem conta](https://myfinance.vicentebrenner.com/demonstracao)** (dados fictícios) · [English](README.en.md)

![Início do MyFinance no computador, tema claro, e no celular, tema escuro](docs/screenshots/capa.webp)

## O que faz

- **Início:** sobra prevista do mês, orçamento e o que vence nos próximos 7 dias.
- **Lançamentos:** lançar em poucos toques, pesquisar, filtrar, desfazer e guardar a garantia da compra.
- **Gastos fixos e renda:** o que se repete por semana, por mês ou por ano, como a diarista e o IPVA, com parcelas e um toque para marcar como pago.
- **Cartões:** a fatura de cada mês, compras parceladas e aviso antes de vencer.
- **Assinaturas:** acha nos lançamentos o que se repete todo mês, o que ficou mais caro e cobranças em dobro.
- **Orçamento e caixinhas:** limite por categoria e metas que dizem quanto guardar por mês.
- **Fechamento e previsão:** resumo do que mudou no mês, histórico e a sobra dos próximos seis.
- **Seus dados:** importação de extrato, fatura ou planilha (OFX, CSV ou Excel) que reconhece a categoria de cada gasto e pergunta na dúvida, também direto do menu Compartilhar do celular, exportação e restauração de backup.
- **Em todo lugar:** site instalável, app Android, avisos de contas a vencer, tema claro e escuro, português e inglês, quatro moedas.

<p align="center">
  <img src="docs/screenshots/fixos.webp" alt="Gastos fixos no celular, com o total do mês e as contas pagas" width="24%">
  <img src="docs/screenshots/orcamento.webp" alt="Orçamento no celular, com o que ainda pode gastar" width="24%">
  <img src="docs/screenshots/caixinhas.webp" alt="Caixinhas no celular, tema escuro" width="24%">
  <img src="docs/screenshots/proximos-meses.webp" alt="Previsão dos próximos meses no celular, tema escuro" width="24%">
</p>

<p align="center">
  <img src="docs/screenshots/lancamentos.webp" alt="Lançamentos no computador, com pesquisa, filtros e gráfico por categoria" width="49%">
  <img src="docs/screenshots/historico.webp" alt="Histórico no computador, tema escuro, com gráfico de entradas, saídas e sobra" width="49%">
</p>

## Arquitetura

```mermaid
flowchart LR
  U[Navegador ou app Android] --> CF[Cloudflare Worker<br/>site + borda]
  CF -->|/api/auth| A[Neon Auth]
  U -->|token + RLS| S[(Neon Postgres<br/>Data API)]
  A --> S
  CF -->|avisos| S
  GH[GitHub Actions] -->|migrations| S
  GH -->|deploy| CF
```

**Decisões que valem a leitura:**

- **Regras financeiras no banco.** Sobra, orçamento e previsão são funções SQL, então site e app sempre mostram o mesmo número.
- **Isolamento no Postgres.** RLS em todas as tabelas de usuário, e chaves estrangeiras compostas impedem apontar para dados de outra pessoa.
- **Dinheiro em centavos inteiros.** Somas exatas, sem erro de arredondamento.
- **Login no próprio domínio.** O Worker repassa a autenticação, para o cookie ser do site e funcionar também no Safari.
- **Deploy em ordem segura.** CI verde, depois migration atômica, depois o site. Se a migration falhar, o site não sobe.

Mais em [Arquitetura](docs/architecture.md).

## Banco de dados

```mermaid
erDiagram
  users ||--o{ categories : ""
  users ||--o{ savings_goals : ""
  users ||--o{ month_closings : ""
  users ||--o{ cards : ""
  cards ||--o{ transactions : ""
  cards ||--o{ card_payments : ""
  categories ||--o{ transactions : ""
  categories ||--o{ recurring_items : ""
  categories ||--o{ budgets : ""
  recurring_items ||--o{ recurring_amounts : ""
  recurring_items ||--o{ recurring_overrides : ""
  recurring_items ||--o{ recurring_payments : ""
  savings_goals ||--o{ savings_movements : ""
  month_closings ||--o{ closing_adjustments : ""
```

Todas as tabelas têm dono. Colunas, relações e funções em [Banco de dados](docs/database.md); fórmulas em [Regras financeiras](docs/financial-rules.md).

## Qualidade

| Camada         | Como é testada                                                                       |
| -------------- | ------------------------------------------------------------------------------------ |
| Banco          | mais de 400 verificações pgTAP das regras e do RLS                                   |
| Código         | mais de 290 testes no Vitest                                                         |
| API            | um usuário tentando ler e mudar os dados de outro                                    |
| Telas          | mais de 70 cenários no Playwright, no celular e no computador                        |
| Acessibilidade | axe dentro dos testes de tela                                                        |
| Desempenho     | Lighthouse com nota mínima de 90 e limite de 170 KB (gzip) para o JavaScript inicial |
| Segurança      | CodeQL, Dependabot, CSP restrita e busca de segredos no build                        |

Tudo isso roda no GitHub Actions a cada envio, antes do deploy.

## Stack

| Parte    | Tecnologias                                                     |
| -------- | --------------------------------------------------------------- |
| Front    | React 19, TypeScript, Vite, Tailwind CSS 4, TanStack Query, Zod |
| Dados    | PostgreSQL (Neon), Neon Auth, Data API, RLS, PL/pgSQL           |
| Borda    | Cloudflare Workers: rotas, login, e-mails e avisos push         |
| Android  | Flutter                                                         |
| Testes   | Vitest, Playwright, axe, pgTAP, Lighthouse CI                   |
| Operação | GitHub Actions, Cloudflare Workers, Docker, Sentry              |

## Rodar localmente

Precisa de Node.js LTS, Git e Docker aberto. Banco e login sobem no Docker, sem criar conta em nada.

```powershell
git clone https://github.com/vicentebrenner/myfinance.git
cd myfinance
npm ci
npm run db:start
Copy-Item .env.example .env.local
npm run dev
```

Abra http://localhost:5173/myfinance/.

Testes: `npm test`, `npm run db:test`, `npm run test:api` e `npm run test:e2e`. Para desligar o banco: `npm run db:stop`.

## Autor

Vicente Brenner · [vicentebrenner.com](https://vicentebrenner.com/) · [GitHub](https://github.com/vicentebrenner)

Licença [MIT](LICENSE).
