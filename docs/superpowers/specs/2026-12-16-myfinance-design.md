# MyFinance: especificação do projeto

Versão 2 · 16/12/2026 · Autor: Vicente Brenner (com Claude)

Este é o documento oficial de referência do desenvolvimento. Convenção usada em todo o texto:

- **[Decidido]**: decisão fechada. Mudar exige conversar e atualizar este documento.
- **[Recomendado]**: escolha padrão que vale até alguém decidir diferente.
- **[Verificar]**: depende de algo que ainda precisa ser conferido (painel de um serviço, limite de plano). Não é suposição.
- **[Pendente: Vicente]**: decisão de produto que só o Vicente pode tomar. Até lá vale a recomendação indicada.

---

## 1. O que é e por quê

MyFinance é um painel financeiro pessoal na web. A pessoa vê quanto entra, quanto sai e quanto sobra no mês. Também controla gastos fixos (assinaturas, contas, parcelados), define um orçamento por categoria e guarda dinheiro em "caixinhas" para objetivos.

Por que existe:
- O Vicente hoje controla as finanças numa planilha Excel (receitas, gastos fixos por categoria, resumo mensal com saldo acumulado). O app substitui essa planilha por algo mais fácil, bonito e que funciona no celular.
- É aberto ao público: qualquer pessoa cria conta. A ideia é compartilhar uma ferramenta útil.
- É projeto de portfólio: o repositório no GitHub é público para recrutadores verem do que o Vicente é capaz. Código organizado, testes, CI, documentação e um quadro de tarefas contam tanto quanto as funcionalidades.

**Sucesso:** uma pessoa leiga em tecnologia cria conta, cadastra seus fixos e entende em segundos quanto sobra no mês. Um recrutador abre o link, testa sem criar conta e vê um projeto profissional.

## 2. Metas, não-metas e anti-metas

**Metas**
- Controlar entradas, gastos fixos, gastos variáveis e sobra do mês.
- Orçamento por categoria com acompanhamento e fechamento do mês.
- Caixinhas (metas de economia).
- Responsivo de verdade: celular primeiro, mas bom no computador.
- Rápido: carregamento quase instantâneo.
- Seguro: nenhum usuário vê dado de outro, nenhum segredo vaza.
- Números corretos: o histórico nunca muda sozinho, e o mesmo cálculo vale para o site e para o futuro app.

**Não-metas (agora)**
- Conectar com banco ou Open Finance, importar extrato (OFX/CSV).
- App Flutter (vem depois, seção 14).
- Outras moedas: só real (BRL). Na v1, interface só em português do Brasil (inglês vem na Fase 2, baixa prioridade).
- Contas compartilhadas entre pessoas (casal, família).
- Funcionalidades com IA.
- Notificação push.

**Anti-metas (seria fracasso mesmo funcionando)**
- Demorar para carregar ou travar.
- Vazar dado de usuário ou ter segredo no código.
- Ter anúncio ou rastreador de terceiros.
- Visual genérico com "cara de IA" ou de template pronto.
- Ser difícil para quem não entende de tecnologia.
- Mostrar um número diferente para a mesma coisa em telas diferentes.

## 3. Restrições [Decidido]

- Nome **MyFinance**.
- Repositório **público** no GitHub chamado `myfinance`.
- Site no **Render (Static Site)**.
- Banco e autenticação no **Supabase** (Auth + Postgres + RLS).
- Endereço **`vicentebrenner.com/myfinance`**, com DNS e roteamento pelo **Cloudflare**.
- **Custo zero** na primeira versão (planos grátis). O único gasto é o domínio `vicentebrenner.com`, que o Vicente já paga. Se algum serviço pedir plano pago ou cartão para uma etapa, parar e perguntar antes.
- Stack: React, Vite, TypeScript, Tailwind CSS, Supabase, PostgreSQL, Render, GitHub Actions, Playwright, Vitest.
- App Flutter no futuro, usando o mesmo backend.
- Interface em pt-BR, moeda BRL (`R$ 1.234,56`), fuso `America/Sao_Paulo`.
- Dinheiro sempre em **centavos (inteiro)**.
- Tema claro e escuro.
- Design próprio, sem cara de template nem de interface gerada por IA.
- Sem anúncios, sem integração bancária ou Open Finance na v1, sem IA.
- Desenvolvimento no Windows 11: todo comando tem que funcionar no **PowerShell**.
- Commits em inglês, em Conventional Commits. Títulos e descrições de PR em inglês.
- Commit e push só quando o Vicente pedir.
- Gestão de tarefas no **GitHub Projects**, com issues numeradas.

**Nome e marca:** no INPI existem pedidos de "My Finance" para software e serviços financeiros (classes 9, 36 e 42), de uma empresa, ainda em andamento. Para um portfólio sem fins comerciais o risco é baixo. **Antes de publicar na Play Store, reavaliar o nome.**

**Problemas técnicos encontrados nas restrições:** nenhum impede o projeto. Há dois pontos de atenção, tratados nas seções indicadas:
1. Planos grátis: o Supabase pausa o projeto depois de uma semana sem atividade no banco e **não tem backup automático** (seções 5.6 e 5.7).
2. A cor de alerta `#D9822B` não passa no contraste WCAG AA sobre o fundo creme (2,8:1). Ela continua na marca, mas com variantes acessíveis para texto e barras (seção 10).

## 4. Abordagens consideradas

| | Como funciona | Prós | Contras |
|---|---|---|---|
| **A (escolhida)** | React + Vite + TS como site estático no Render, falando direto com o Supabase. Segurança por RLS no Postgres. | Carrega rápido, site estático grátis não dorme, o Flutter usa o mesmo Supabase sem retrabalho, custo zero. | Regras de negócio ficam em SQL. Pouco backend tradicional para mostrar. |
| B | React + API própria (Spring Boot ou ASP.NET) + Supabase só como banco. | Mostra backend completo. | API grátis no Render dorme (30 a 60 s na primeira visita) ou custa uns US$ 7/mês. Mais superfície de segurança. |
| C | Next.js (front e back juntos). | Muito usado no mercado. | Precisa de servidor Node (mesmo problema de dormir), mais pesado que o A para um painel atrás de login. |

**[Decidido] Abordagem A.** É a única que atende "não pode demorar" com custo zero e encaixa o Flutter depois. O diferencial de portfólio vem de banco bem modelado, RLS testado, regras financeiras testadas, testes automatizados e deploy automático. Nesta revisão não apareceu motivo técnico para trocar.

## 5. Arquitetura

### 5.1 Visão geral

```mermaid
flowchart LR
  U[Navegador] -->|vicentebrenner.com/myfinance/*| CF[Cloudflare]
  CF -->|roteamento do subcaminho| R[Render Static Site]
  U -->|HTTPS + JWT| SB[(Supabase: Auth + Postgres + RLS)]
  FL[App Flutter - futuro] --> SB
  CR[Cloudflare Cron] -->|ping diário| SB
  GH[GitHub Actions] -->|migrations| SB
  GH -->|deploy hook| R
```

- O Render só entrega arquivos estáticos (HTML, JS, CSS).
- Todo dado vem do Supabase, direto do navegador, com o token do usuário logado.
- Quem garante que cada um só vê o que é seu é o **RLS no Postgres**, não o código do site.

### 5.2 Front e subcaminho

- **[Decidido]** SPA estática. `base: '/myfinance/'` no `vite.config.ts` e `basename="/myfinance"` no React Router.
- **[Verificar] Passo 1:** ver no painel do Cloudflare como o Churrasdora está ligado ao Render (Worker, regra de origem ou outra coisa) e **copiar o mesmo esquema**. O resultado vai para `docs/deploy.md` e para o ADR 0004.
- O rewrite certo depende de o Cloudflare repassar o caminho com ou sem o prefixo `/myfinance`. O documento anterior dizia "rewrite de `/*`", o que só está certo em um dos dois casos:

| O Cloudflare repassa para o Render... | Build | Regra no Render |
|---|---|---|
| **sem o prefixo** (`/myfinance/assets/x.js` → `/assets/x.js`) | `dist/` normal | rewrite `/*` → `/index.html` |
| **com o prefixo** (caminho igual) | saída em `dist/myfinance/` (`build.outDir`) | rewrite `/myfinance/*` → `/myfinance/index.html` |

- O Render só aplica rewrite quando **não existe arquivo** no caminho pedido. Então os arquivos de `assets/` continuam sendo servidos normalmente, e só as rotas do app (como `/myfinance/lancamentos`) caem no `index.html`.
- **[Recomendado]** Se for preciso criar algo novo no Cloudflare, usar um **Worker** com rota `vicentebrenner.com/myfinance*`, que remove o prefixo e repassa para `myfinance.onrender.com`. Ele também redireciona `/myfinance` para `/myfinance/` e é o mesmo Worker do keep-alive (5.7). Atenção: o plano grátis de Workers tem limite de 100 mil requisições por dia, o que sobra para um portfólio.
- **Teste de aceite do roteamento:** abrir direto `vicentebrenner.com/myfinance/lancamentos`, dar F5 numa rota interna, carregar os assets com cache e conferir os cabeçalhos de segurança. Os quatro precisam passar.
- **Cache:** `assets/*` (com hash no nome) com `Cache-Control: public, max-age=31536000, immutable`. O `index.html` com `no-cache`.

### 5.3 Backend e regras de cálculo

- **[Decidido]** O banco é a **fonte oficial** de todo cálculo financeiro. Sobra do mês, total comprometido, situação do orçamento, fechamento, saldo das caixinhas e previsão ficam em **views e funções SQL**, chamadas via RPC. O React e o futuro Flutter só exibem o resultado.
- **[Decidido]** Toda operação com mais de um passo (criar um parcelado, mudar valor "daqui pra frente", guardar numa caixinha, salvar o fechamento, copiar o orçamento) é **uma função SQL**. Ou tudo dá certo, ou nada muda.
- **[Decidido]** Views com `security_invoker = true`. Sem isso, uma view no Postgres ignora o RLS de quem consulta.
- **[Decidido]** Funções são `SECURITY INVOKER` (respeitam o RLS). `SECURITY DEFINER` só onde não tem jeito (excluir conta, limpeza da demonstração, keep-alive), sempre com `set search_path = ''` e permissão de execução só para o papel necessário.
- **[Decidido]** RLS estrito em **todas** as tabelas, testado com **pgTAP** (seção 13).
- Nomes no código e no banco em inglês (padrão para portfólio). Textos da interface em pt-BR.

### 5.4 Ambientes e migrations

- **[Decidido]** Um único projeto Supabase na nuvem: produção, plano grátis, região São Paulo (`sa-east-1`).
- **[Decidido]** Desenvolvimento e testes no **Supabase local** (Supabase CLI + Docker Desktop), no PC do Vicente e na CI. A CLI entra como dependência de desenvolvimento do projeto (`npx supabase ...`), o que funciona igual no PowerShell e na CI.
- **[Decidido]** Migrations versionadas em `supabase/migrations/`. **Migration aplicada nunca é editada**: correção é sempre uma migration nova.
- **Deploy do banco:** workflow `deploy.yml`, disparado por merge na `main`:
  1. A CI completa precisa estar verde (seção 5.5).
  2. Job `migrate` no GitHub Environment **`production`**, que só aceita a `main` e roda sozinho depois da CI verde (sem aprovação manual desde 17/12/2026, decisão do Vicente): `supabase db push` para produção.
  3. Depois do banco, o workflow chama o **deploy hook do Render** para publicar o site. O deploy automático do Render fica desligado, para o site novo nunca ir ao ar antes do banco que ele usa.
- **Estratégia de correção e rollback** (o plano grátis não tem backup automático):
  - Migrations no padrão **expand/contract**: primeiro adiciona (coluna, tabela, função nova), depois o front passa a usar, e só numa migration seguinte remove o antigo. Assim o site anterior continua funcionando durante o deploy.
  - Toda migration roda do zero na CI, com `supabase db lint` e os testes pgTAP, antes de chegar perto da produção.
  - **Antes de migration arriscada** (que apaga ou transforma dados): o Vicente roda `npx supabase db dump --data-only -f <arquivo>` para uma pasta do PC dele, **fora do repositório**. Dump com dado de usuário nunca vira artifact do GitHub, porque artifacts de repositório público podem ser baixados por terceiros.
  - Migration com problema em produção: escrever uma migration corretiva e fazer novo deploy. Restaurar o dump é o último recurso.
  - **[Recomendado]** Backup manual mensal do banco pelo mesmo comando, guardado no PC do Vicente.

### 5.5 CI/CD e qualidade

Workflow `ci.yml`, em todo PR e em push na `main`:

| Job | O que faz |
|---|---|
| `lint` | ESLint, Prettier (checagem), `tsc --noEmit` |
| `unit` | Vitest |
| `db` | sobe o Supabase local, aplica as migrations do zero, roda `supabase db lint` e os testes pgTAP (RLS e regras financeiras) |
| `e2e` | build + Supabase local + Playwright em dois projetos: celular (Pixel 7) e computador (1280×800) |
| `build` | build de produção + checagem de tamanho do bundle inicial |
| `lighthouse` | Lighthouse CI contra o build servido por `vite preview` em **modo simulado** |

- **Lighthouse sem depender de rede:** o front acessa o Supabase por uma camada fina (`src/lib/api/`). No modo `mock` do Vite (`vite build --mode mock`), essa camada usa dados fixos de `src/lib/api/mock/`. O código de mock só entra nesse build, nunca no de produção. Páginas medidas: página pública e Início (com dados simulados). Reprova se desempenho ou acessibilidade ficar abaixo de 90 (perfil celular).
- **Orçamento de tamanho [Recomendado]:** JS inicial (página pública + casca do app) até 170 KB gzip. Cada tela é carregada sob demanda.
- **Segurança do repositório:**
  - **CodeQL** (JavaScript/TypeScript) em PR e semanalmente.
  - **Dependabot** para npm e GitHub Actions, semanal, com PRs agrupados.
  - **Secret scanning + push protection** do GitHub ligados (gratuitos em repositório público).
  - Branch `main` protegida: PR obrigatório e CI verde.

### 5.6 Variáveis de ambiente

| Variável | Onde fica | Pública? |
|---|---|---|
| `VITE_SUPABASE_URL` | `.env.local`, Render | Sim (vai no bundle) |
| `VITE_SUPABASE_ANON_KEY` (chave pública *anon/publishable*) | `.env.local`, Render | Sim. Só funciona com o RLS. |
| `VITE_TURNSTILE_SITE_KEY` | `.env.local`, Render | Sim |
| `SUPABASE_ACCESS_TOKEN` | GitHub Environment `production` | **Não** |
| `SUPABASE_DB_PASSWORD` | GitHub Environment `production` | **Não** |
| `SUPABASE_PROJECT_REF` | GitHub Environment `production` | Não é segredo, mas fica junto |
| `RENDER_DEPLOY_HOOK_URL` | GitHub Environment `production` | **Não** |
| Chave secreta do Turnstile, senha do SMTP, segredo do Google OAuth | Só no painel do Supabase | **Não** |
| Chave `service_role` / *secret* | **Em lugar nenhum do projeto.** Não é usada. | **Não** |

- Localmente: `.env.example` versionado (só nomes, sem valores) e `.env.local` fora do git. As chaves locais vêm de `npx supabase status`.
- A CI de testes usa só o Supabase local. **Nenhum segredo de produção fica disponível em PR.**

### 5.7 Keep-alive do Supabase grátis

O Supabase grátis pausa o projeto quando ele não tem atividade suficiente no banco durante uma semana. O projeto pausado pode ser restaurado em até 90 dias, mas o site fica fora do ar até isso.

O plano anterior (cron semanal no GitHub Actions) **não é confiável**: em repositório público, o GitHub desliga workflows agendados depois de **60 dias sem atividade** no repositório.

**[Decidido] Recomendação final:**
1. **Principal:** um **Cron Trigger do Cloudflare Worker** (grátis, não depende de commits), **uma vez por dia**, chama a função `public.keepalive()`. Ela grava a data/hora numa tabela `ops.heartbeat` de uma linha só. É uma escrita real no banco, não só um "select 1".
2. A função `keepalive()` é a única que o papel `anon` pode executar. Ela não recebe parâmetro e não lê nada de usuário.
3. **Rede de segurança:** o Supabase manda um e-mail de aviso antes de pausar. O Vicente deixa esse e-mail visível (filtro na caixa de entrada).
4. **[Verificar]** Na Fase 0, confirmar no painel do Supabase que essa chamada diária conta como atividade (a métrica de uso do banco precisa registrar).

## 6. Autenticação e contas

- **[Decidido]** E-mail e senha e conta Google. Confirmação por e-mail obrigatória para e-mail e senha. Recuperação de senha.
- **[Decidido]** Fluxo PKCE do `supabase-js` (padrão para SPA).
- **URLs no subcaminho** (no painel do Supabase):
  - Site URL: `https://vicentebrenner.com/myfinance/`
  - Redirect URLs: `https://vicentebrenner.com/myfinance/**` e `http://localhost:5173/myfinance/**`
  - Telas de retorno: `/myfinance/auth/callback` (Google e confirmação de e-mail) e `/myfinance/redefinir-senha` (recuperação).
  - No Google Cloud, a URL de retorno autorizada é a do Supabase (`https://<ref>.supabase.co/auth/v1/callback`), não a do site.
- **Senha:** mínimo de 8 caracteres, com letras e números (configuração do Supabase). **[Verificar]** A checagem de senhas vazadas (HaveIBeenPwned) do Supabase é de plano pago. Se continuar assim, fica de fora.
- **SMTP próprio [Decidido]:** o e-mail padrão do Supabase manda só 2 e-mails por hora. Usar o **Resend** (grátis: 100 e-mails por dia, 3.000 por mês), remetente `no-reply@mail.vicentebrenner.com`, com SPF, DKIM e DMARC no DNS do Cloudflare. No Supabase, o limite de envio começa em 30 por hora. Modelos de e-mail em pt-BR. **[Verificar]** Regras atuais de personalização de modelos de e-mail no plano grátis.
- **Cloudflare Turnstile [Decidido]:** ligado no Supabase Auth para cadastro, login, recuperação de senha e login anônimo (demonstração). O widget roda no modo invisível ou gerenciado, para não atrapalhar.
- **Encerrar todas as sessões [Decidido, Fase 1]:** botão "Sair de todos os dispositivos" em Configurações (`signOut({ scope: 'global' })`).
- **Dois fatores (TOTP) [Decidido, Fase 2]:** opcional, por app autenticador, com o MFA do Supabase. Não entra na v1 para não atrasar o lançamento. O schema e o RLS não mudam por causa disso: uma função roda antes de cada pedido à API e recusa quem ligou a verificação e ainda não digitou o código.
- **Excluir conta [Decidido]:** função `delete_my_account()` (`SECURITY DEFINER`) que apaga o próprio registro em `auth.users`. Todos os dados saem junto por `ON DELETE CASCADE`. A pessoa confirma digitando "EXCLUIR". **[Verificar]** Na Fase 1, se o Supabase não permitir apagar `auth.users` por função, usar uma Edge Function com a API de admin (a chave fica só no ambiente da função).

## 7. Regras de negócio

### 7.1 Conceitos e fórmulas do mês [Decidido]

Para um usuário e um mês M:

- **R (entradas)** = receitas recorrentes de M + entradas avulsas lançadas em M.
- **F (fixos)** = soma dos gastos fixos que valem em M, pelo **valor planejado do mês** (seção 7.3). Pago ou não, o valor conta.
- **Vc (variável considerado da categoria c)** = se o mês está **fechado** e a categoria tem ajuste: o **total informado** no fechamento. Senão: a soma dos lançamentos de gasto da categoria em M.
- **V** = soma de todos os Vc.
- **G (guardado)** = depósitos em caixinhas em M. **S (resgatado)** = resgates em M.
- **Oc** = orçamento da categoria c em M (0 se não tem).

Fórmulas:
- **Sobra realizada(M)** = R − F − V − G + S
- **Sobra prevista(M)** = R − F − Σc max(Oc, Vc) − G + S. Se você seguir o orçamento, é isso que sobra. Se estourar uma categoria, o estouro entra na conta.
- **Saldo acumulado(M)** = soma da sobra realizada de todos os meses com dados até M. Equivale à linha "Saldo acumulado" da planilha.

O que aparece:
- **Mês atual:** número principal = **Sobra prevista**. Embaixo, menor: "Gasto até agora".
- **Meses passados:** **Sobra realizada**. O orçamento não entra mais.
- **Meses futuros (previsão):** Sobra prevista, com V = 0 e só os orçamentos já definidos.

**[Decidido pelo Vicente em 16/12/2026]**
1. **O orçamento cobre só o gasto variável.** Os fixos aparecem separados como "já comprometido".
2. **O número principal do mês atual é a Sobra prevista.**

### 7.2 Início (dashboard)

- Destaque: **Sobra prevista do mês**, em número grande, com "Entra" e "Sai" (F + V) logo abaixo.
- **Comparação com o mês anterior:** variação de Entra, Sai e Guardado ("↑ R$ 120 vs dezembro"), em texto. Sem gráfico nessa tela.
- **Orçamento do mês:** barra por categoria com orçamento, com estado em texto e cor (seção 7.5).
- **Vencimentos:** fixos pendentes e atrasados dos próximos 7 dias, com botão "Marcar como pago".
- **Caixinhas (a partir da Fase 2):** as duas principais, com o progresso.
- Gráficos de evolução ficam no Histórico, para o Início não virar um painel cheio de gráficos.
- O seletor de mês (‹ Jan 2027 ›) troca o mês de todas as telas que dependem dele.

### 7.3 Gastos fixos e receitas recorrentes

Os dois usam o mesmo modelo (`recurring_items`), mudando só o tipo (`expense` ou `income`).

**Campos:** nome, categoria (obrigatória para gasto, sem categoria para receita), valor, dia de vencimento (1 a 31, opcional), mês de início e, conforme o tipo, mês de fim.

**Tipos [Decidido]:**
- **Sem fim:** vale do mês de início até ser encerrado (ex.: internet).
- **Com fim:** tem mês de fim conhecido (ex.: faculdade).
- **Parcelado:** valor da parcela + número de parcelas + mês da primeira. O mês de fim é calculado (início + parcelas − 1) e mostrado como "parcela 3 de 10". Só para gastos.

**Valor de cada mês [Decidido]:**
- Cada mudança "daqui pra frente" grava uma nova **versão de valor** com o mês em que começa a valer (`recurring_amounts`). O valor do mês M é o da versão mais recente com início ≤ M.
- "Só este mês" grava um **ajuste daquele mês** (`recurring_overrides`), que tem prioridade sobre a versão. Valor 0 é permitido (ex.: faculdade nas férias).
- Resultado: editar nunca altera o valor de um mês anterior ao escolhido. **O histórico fica certo depois de qualquer edição.**

**Editar [Decidido]:**
- Mudança de **valor**: o app pergunta "Só este mês" ou "Daqui pra frente". O mês de referência é o que está no seletor (padrão: mês atual).
- Mudança de **nome** ou **dia de vencimento**: vale para todos os meses. É identificação, não muda nenhum valor.
- Mudança de **categoria**: vale para todos os meses. A sobra não muda, mas os totais por categoria dos meses passados passam a mostrar o item na categoria nova. O formulário avisa isso.

**Pago, pendente e atrasado [Decidido, só para gastos]:**
- **Vencimento do mês** = dia de vencimento naquele mês. Se o mês tem menos dias, vale o último dia (31 vira 28/29/30). Sem dia de vencimento, vence no último dia do mês.
- **Pagamento efetivo** = a data em que a pessoa marcou "pago" (padrão hoje, editável). Fica em `recurring_payments`.
- Estado: **pago** se tem pagamento no mês; **atrasado** se não tem e o vencimento já passou (data de hoje em São Paulo); senão, **pendente**.
- Se o valor pago foi diferente, a tela de "Marcar como pago" deixa corrigir o valor, e isso vira um ajuste "só este mês". Assim existe um único valor por mês, e nunca dois números diferentes para a mesma coisa.
- O estado **não muda a sobra**: o valor planejado do mês conta, pago ou não.
- Desmarcar o pagamento apaga o registro.

**Tirar um item [Decidido]:**
- **Encerrar** (cancelei): define o último mês que conta (padrão: mês atual). Os meses anteriores ficam. Num parcelado, encerrar antes do fim aparece como "quitado antecipadamente".
- **Apagar** (cadastrei errado): remove o item de **todos** os meses, com versões, ajustes e pagamentos. Pede **confirmação explícita** ("Apagar de todos os meses? Os meses passados vão mudar."). Não tem "Desfazer".

**Total comprometido:** soma dos fixos (versão vigente) e parcelas dos próximos 12 meses, com o mês em que cada compromisso termina.

### 7.4 Lançamentos (gastos variáveis e entradas avulsas)

- Campos: tipo (gasto ou entrada), valor, categoria (obrigatória para gasto), data (padrão: hoje em São Paulo) e descrição opcional (até 140 caracteres).
- **Lançamento rápido:** botão "+" com teclado numérico já aberto. As últimas 3 categorias usadas aparecem primeiro. Pensado para 3 toques.
- **Lista:** pesquisa por descrição, filtros por categoria, tipo e período (mês selecionado ou intervalo de datas), e ordenação por data ou valor (crescente e decrescente). Padrão: mês selecionado, por data, mais recente primeiro.
- Paginação por cursor (data + id), 50 itens por vez.

### 7.5 Orçamento

- Teto por categoria e por mês. Botão "Copiar do mês anterior" (uma função SQL que só cria o que ainda não existe no mês).
- Estado da categoria: **sem orçamento**; **ok** (abaixo de 80%); **atenção** (de 80% a 100%); **passou** (acima de 100%, mostrando "passou R$ 40"). O estado sempre aparece em texto, nunca só pela cor.
- O orçamento compara só o gasto variável da categoria (ver 7.1).

### 7.6 Fechamento do mês [Fase 2]

- Fica disponível a partir do dia 1 do mês seguinte. O app sugere fechar no primeiro acesso, mas não obriga.
- Mostra cada categoria com gasto variável ou orçamento no mês e três números:
  - **Lançado:** soma atual dos lançamentos (sempre ao vivo).
  - **Ajuste:** diferença entre o considerado e o lançado.
  - **Considerado:** o que vale para a sobra e para o histórico.
- Para cada categoria, a pessoa **confirma o lançado** ou **informa o total real** (para quem não lançou tudo).
- **[Decidido] O ajuste é guardado como total fixo** (o valor informado), junto com o lançado no momento do fechamento, só para referência.
  - **Por quê:** quem informa o total real normalmente tirou do extrato do banco. Um lançamento esquecido, adicionado depois, já está dentro desse total. Guardar como diferença somaria duas vezes.
  - **Regra:** enquanto o mês está fechado, o considerado de uma categoria ajustada é o informado, e lançamentos novos naquele mês **não mudam** esse total. A tela do mês mostra o aviso "Total ajustado no fechamento". Na lista, os lançamentos posteriores ao fechamento aparecem marcados como "depois do fechamento".
  - Categorias **confirmadas** (sem ajuste) continuam seguindo os lançamentos ao vivo.
- **Os lançamentos originais nunca são alterados nem apagados pelo fechamento.**
- **Reabrir** um mês desliga os ajustes (o considerado volta a ser o lançado) e guarda os valores informados para preencher o próximo fechamento. Nenhum lançamento é apagado.
- Mês fechado **não fica travado**: aceita lançar e editar.
- Resultado: "bateu" ou "passou" por categoria e no geral, guardado no histórico.
- Todo esse cálculo está numa única função (`month_summary`), usada pelo Início, pelo Histórico e pelo gráfico do ano.

### 7.7 Caixinhas [Fase 2]

- Objetivo com nome, valor-alvo e prazo opcional. Com prazo, o app calcula quanto guardar por mês: (alvo − saldo) ÷ meses restantes, arredondado para cima no centavo.
- **Guardar** é uma **transferência para reserva, não um gasto**: diminui a sobra (G), mas não entra em nenhuma categoria, no orçamento nem em "Sai".
- **Resgatar** devolve o dinheiro para a sobra do mês do resgate (S).
- **Saldo** = depósitos − resgates, calculado no banco. **Nunca fica negativo:** resgatar mais do que tem é recusado pela função, que trava a caixinha durante a operação para dois resgates ao mesmo tempo não passarem.
- Apagar um depósito também é recusado se deixar o saldo negativo.
- **Remover uma caixinha:**
  - **Sem movimentações:** apaga com "Apagado · Desfazer".
  - **Com movimentações:** não é apagada, porque isso mudaria a sobra dos meses passados. A opção é **Encerrar**. Se tiver saldo, pede **confirmação explícita** ("Resgatar R$ 350,00 e encerrar?"): gera um resgate no mês atual e arquiva a caixinha.

### 7.8 Previsão financeira [Fase 2]

- Tela "Próximos meses" (6 meses à frente): entradas recorrentes, fixos, parcelas, orçamentos já definidos e sobra prevista por mês.
- Lista de compromissos com o mês em que cada um termina ("Notebook: termina em ago/2027").
- Vem da mesma função `month_summary`, aplicada aos meses futuros.

### 7.9 Notificações internas [Fase 2]

- Central de notificações (ícone de sino com contador). **Sem push.**
- **[Decidido] As notificações são calculadas, não agendadas.** Uma view gera os alertas atuais a partir dos dados, e uma tabela guarda só quais foram lidas ou dispensadas. Não precisa de job rodando por usuário.
- Tipos:
  - Fixo vence em até 3 dias.
  - Fixo atrasado.
  - Orçamento chegou a 80% e passou de 100%.
  - Caixinha atingiu o alvo, ou está atrás do ritmo para o prazo.
  - Mês anterior ainda não fechado.
- Cada alerta tem uma chave estável (ex.: `due:<item>:2027-01`). Lido uma vez, não volta.

### 7.10 Categorias

- Padrão, criadas no cadastro: Assinaturas, Contas, Impostos, Educação, Lazer, Moradia, Mercado, Alimentação, Saúde, Transporte e Outros. **[Decidido]** Mercado fica separado de Alimentação (restaurante e delivery), porque costuma ser o maior gasto variável e o que mais pede orçamento.
- Renomear, criar, mudar a ordem e arquivar. Categoria com uso é **arquivada**, nunca apagada. Nome único por usuário entre as ativas.

### 7.11 Editar, apagar e desfazer [Decidido]

- Tudo que o usuário cadastra pode ser editado (tocar abre o formulário preenchido).
- **"Apagado · Desfazer" por 6 segundos** para: lançamento, orçamento, pagamento marcado, caixinha sem movimento e movimentação de caixinha (se não deixar saldo negativo). O apagar é imediato no banco. O "Desfazer" recria o mesmo registro, com o mesmo id.
- **Confirmação explícita** para: apagar fixo ou receita de todos os meses, encerrar caixinha com saldo e excluir a conta.

### 7.12 Demonstração ("Testar sem conta")

- Login **anônimo** do Supabase, protegido pelo Turnstile. Limite do Supabase: 30 logins anônimos por hora por IP.
- Ao entrar, a função `seed_demo_data()` cria os dados **fictícios** (renda, fixos, parcelado, lançamentos de 3 meses, orçamento, caixinhas). Ela só roda se o JWT for anônimo e a conta estiver vazia.
- **Banner fixo:** "Você está numa demonstração. Os dados são fictícios e serão apagados em 24 horas. Criar minha conta".
- O visitante pode mexer em tudo, com o mesmo RLS de qualquer usuário.
- **Limites para conta anônima** (trigger no banco): até 300 lançamentos, 30 fixos ou receitas, 10 caixinhas e 100 movimentações de caixinha. Passou disso, a operação é recusada com uma mensagem clara.
- **Limpeza:** `pg_cron` de hora em hora apaga de `auth.users` os anônimos criados há mais de 24 h. Os dados vão junto por cascata. Um teste pgTAP prova que, depois da limpeza, não sobra nenhuma linha daqueles usuários em nenhuma tabela.
- **[Decidido]** A demonstração **nunca vira conta real**. "Criar minha conta" sai da demonstração e abre o cadastro do zero.

### 7.13 Primeiro acesso [Fase 1]

Passo a passo curto e pulável, em 3 telas: renda mensal, principais fixos (com sugestões comuns: internet, celular, streaming, aluguel) e orçamento do mercado. Depois, vai direto para o Início.

### 7.14 LGPD, exportação e backup

- **Exportar [Fase 1]:** "Exportar lançamentos (CSV)" do período escolhido e "Exportar tudo" (ZIP com um CSV por tipo de dado). CSV em UTF-8 com BOM e separador `;`, para abrir certo no Excel em português.
- **Backup em JSON [Fase 2]:** exportação completa em JSON (portabilidade).
- **Importar ou restaurar JSON [Futuro]:** fica para depois, porque importar exige validar tudo e tratar conflitos sem quebrar a integridade.
- **Excluir conta [Fase 1]:** definitivo (seção 6).
- **Política de Privacidade e Termos de Uso [Fase 1]**, em linguagem simples: quais dados são guardados, onde (no Brasil; os fornecedores só por tipo, sem nome), por quanto tempo, que não são vendidos nem compartilhados, como exportar e excluir, e o contato.
- Sem rastreadores de terceiros. Fontes servidas pelo próprio site, sem chamar o Google Fonts.

### 7.15 Configurações

Perfil (nome; o e-mail é só para ver), tema (sistema, claro ou escuro), categorias, sair de todos os dispositivos, exportar, excluir conta, Privacidade e Termos. Dois fatores entra na Fase 2.

## 8. Integridade financeira [Decidido]

1. **Centavos inteiros:** colunas `bigint` com `CHECK` de faixa (valor > 0 e até R$ 10.000.000,00). No front, o texto digitado ("1.234,56") vira centavos por manipulação de texto, **nunca por `parseFloat`**. A exibição usa `Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })`. Divisões (como o valor por mês de uma caixinha) arredondam para cima no centavo, por regra explícita.
2. **Operações transacionais:** toda operação com vários passos é uma função SQL (seção 5.3), que roda numa transação só.
3. **Sem lançamento duplicado:** o front gera o `id` (UUID) quando o formulário abre. Reenvio, duplo clique ou nova tentativa por falha de rede repetem o mesmo `id`, e o banco ignora o repetido (`ON CONFLICT (id) DO NOTHING`). Numa nova tentativa, o app grava em seguida os valores atuais do formulário por `id` (a pessoa pode ter mudado algo antes de tentar de novo). O botão de salvar fica desativado durante o envio.
4. **Parcelamentos consistentes:** `installments_total` entre 2 e 120. O mês de fim é calculado e protegido por `CHECK`. Só existe uma versão de valor (não tem "daqui pra frente" em parcelado). O número da parcela é calculado, nunca guardado.
5. **Caixinhas consistentes:** saldo calculado (nunca guardado num campo que pode ficar desatualizado), depósito e resgate só por função, com trava da linha da caixinha (`SELECT ... FOR UPDATE`) e checagem de saldo.
6. **Histórico preservado:** versões de valor em vez de sobrescrever (7.3). O fechamento não toca nos lançamentos (7.6). Caixinha com movimentação não é apagada (7.7). Categoria com uso só é arquivada (7.10).
7. **Sem dupla contagem:**
   - Fixos ficam só em `recurring_items`. Lançamento avulso nunca é gerado a partir de um fixo, e marcar como pago não cria lançamento.
   - Depósito em caixinha não é gasto (fica fora de V e das categorias).
   - O ajuste de fechamento substitui a soma (total fixo), em vez de somar a ela.
8. **Dono consistente:** toda tabela filha tem `user_id`, e a chave estrangeira é composta (`(item_id, user_id)` referencia `(id, user_id)` da tabela pai). Assim é impossível ligar um registro a um item de outro usuário, mesmo com uma requisição montada na mão.
9. **Mês e fuso:** datas de lançamento e pagamento são `date` (dia do calendário em São Paulo). Meses são `date` no dia 1, protegidos por `CHECK`. "Hoje" no banco é sempre `(now() at time zone 'America/Sao_Paulo')::date`, sem depender do fuso da sessão. No front, o "hoje" também é calculado em `America/Sao_Paulo`.
10. **Regras centralizadas e resultados iguais:** React e Flutter chamam as mesmas funções (`month_summary`, `budget_status`, `recurring_status`, `goal_balances`, `forecast`). Nenhum dos dois recalcula sobra, orçamento ou saldo por conta própria. Os cenários de cálculo de `docs/financial-rules.md` viram testes pgTAP com valores esperados.

## 9. Schema inicial do banco

**[Decidido]** Estrutura e regras. Nomes de coluna e detalhes menores podem ser ajustados na implementação, mantendo as regras. Todas as tabelas têm `created_at` e `updated_at timestamptz` (este atualizado por trigger).

```sql
-- Perfil (1:1 com auth.users)
profiles(
  user_id uuid PK REFERENCES auth.users ON DELETE CASCADE,
  display_name text CHECK (length <= 60),
  theme text NOT NULL DEFAULT 'system' CHECK (theme IN ('system','light','dark')),
  onboarding_done boolean NOT NULL DEFAULT false
)

categories(
  id uuid PK, user_id uuid NOT NULL REFERENCES auth.users ON DELETE CASCADE,
  name text NOT NULL CHECK (length 1..40),
  sort_order int NOT NULL, archived_at timestamptz,
  UNIQUE (id, user_id),
  UNIQUE (user_id, lower(name)) WHERE archived_at IS NULL   -- índice único parcial
)

recurring_items(            -- gastos fixos e receitas recorrentes
  id uuid PK, user_id uuid NOT NULL REFERENCES auth.users ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('expense','income')),
  schedule text NOT NULL CHECK (schedule IN ('open_ended','fixed_term','installment')),
  name text NOT NULL CHECK (length 1..60),
  category_id uuid,          -- obrigatório se kind='expense', nulo se 'income'
  due_day smallint CHECK (due_day BETWEEN 1 AND 31),
  start_month date NOT NULL CHECK (dia 1),
  end_month date CHECK (dia 1 AND end_month >= start_month),
  installments_total smallint CHECK (installments_total BETWEEN 2 AND 120),
  UNIQUE (id, user_id),
  FOREIGN KEY (category_id, user_id) REFERENCES categories(id, user_id),
  CHECK (schedule <> 'installment' OR (kind = 'expense' AND installments_total IS NOT NULL
         AND end_month IS NOT NULL
         AND end_month <= start_month + (installments_total - 1) months)),  -- menor = quitado antes
  CHECK ((kind = 'expense') = (category_id IS NOT NULL)),
  CHECK (schedule <> 'fixed_term' OR end_month IS NOT NULL)
)

recurring_amounts(          -- versões de valor ("daqui pra frente")
  id uuid PK, user_id uuid NOT NULL,
  item_id uuid NOT NULL, effective_month date NOT NULL CHECK (dia 1),
  amount_cents bigint NOT NULL CHECK (amount_cents BETWEEN 1 AND 1000000000),
  FOREIGN KEY (item_id, user_id) REFERENCES recurring_items(id, user_id) ON DELETE CASCADE,
  UNIQUE (item_id, effective_month)
)

recurring_overrides(        -- "só este mês"
  user_id, item_id, month date CHECK (dia 1),
  amount_cents bigint NOT NULL CHECK (amount_cents BETWEEN 0 AND 1000000000),
  PK (item_id, month), FK (item_id, user_id) ... ON DELETE CASCADE
)

recurring_payments(         -- pago / pendente / atrasado (só kind='expense')
  user_id, item_id, month date CHECK (dia 1), paid_on date NOT NULL,
  PK (item_id, month), FK (item_id, user_id) ... ON DELETE CASCADE
)

transactions(               -- lançamentos
  id uuid PK,               -- gerado no front (idempotência)
  user_id uuid NOT NULL REFERENCES auth.users ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('expense','income')),
  amount_cents bigint NOT NULL CHECK (amount_cents BETWEEN 1 AND 1000000000),
  category_id uuid,          -- obrigatório se 'expense'
  occurred_on date NOT NULL,
  description text CHECK (length <= 140),
  FK (category_id, user_id) REFERENCES categories(id, user_id),
  CHECK ((kind = 'expense') = (category_id IS NOT NULL))
)
INDEX transactions (user_id, occurred_on DESC, id)
INDEX transactions (user_id, category_id, occurred_on)

budgets(
  user_id, category_id, month date CHECK (dia 1),
  amount_cents bigint NOT NULL CHECK (amount_cents BETWEEN 0 AND 1000000000),
  PK (user_id, category_id, month), FK (category_id, user_id) ...
)

month_closings(             -- Fase 2
  user_id, month date CHECK (dia 1),
  status text NOT NULL CHECK (status IN ('closed','reopened')),
  closed_at timestamptz NOT NULL, PK (user_id, month)
)
closing_adjustments(        -- Fase 2; total fixo informado
  user_id, month, category_id,
  informed_total_cents bigint NOT NULL CHECK (BETWEEN 0 AND 1000000000),
  launched_at_closing_cents bigint NOT NULL,
  PK (user_id, month, category_id),
  FK (user_id, month) REFERENCES month_closings ON DELETE CASCADE
)

savings_goals(              -- Fase 2
  id uuid PK, user_id, name text CHECK (length 1..40),
  target_cents bigint NOT NULL CHECK (BETWEEN 1 AND 1000000000),
  deadline_month date CHECK (dia 1), archived_at timestamptz,
  UNIQUE (id, user_id)
)
savings_movements(          -- Fase 2; só por função
  id uuid PK, user_id, goal_id,
  kind text NOT NULL CHECK (kind IN ('deposit','withdrawal')),
  amount_cents bigint NOT NULL CHECK (BETWEEN 1 AND 1000000000),
  occurred_on date NOT NULL,
  FK (goal_id, user_id) REFERENCES savings_goals(id, user_id)   -- sem CASCADE
)

notification_reads(         -- Fase 2
  user_id, key text, read_at timestamptz, PK (user_id, key)
)

ops.heartbeat(id int PK CHECK (id = 1), pinged_at timestamptz)   -- keep-alive
```

**Funções e views principais:**

| Nome | Tipo | Faz |
|---|---|---|
| `month_summary(p_month date)` | função | R, F, V, G, S, sobra realizada e prevista do usuário logado |
| `budget_status(p_month date)` | função | por categoria: orçamento, gasto, estado |
| `recurring_status(p_month date)` | função | itens do mês com valor, vencimento e estado (pago, pendente, atrasado) |
| `forecast(p_months int default 6)` | função | `month_summary` dos próximos meses + compromissos que terminam |
| `goal_balances` | view (security_invoker) | saldo e progresso por caixinha |
| `set_recurring_amount(item, month, amount, scope)` | função | "só este mês" ou "daqui pra frente" |
| `create_recurring_item(...)` | função | cria o item + primeira versão de valor |
| `end_recurring_item(item, last_month)` | função | encerrar |
| `mark_paid(item, month, paid_on, amount)` | função | pagamento + ajuste de valor, se mudou |
| `copy_budget(from_month, to_month)` | função | copia o que ainda não existe |
| `close_month(month, adjustments jsonb)` / `reopen_month(month)` | função | fechamento |
| `goal_deposit(goal, amount, on)` / `goal_withdraw(...)` / `close_goal(goal)` | função | com trava e checagem de saldo |
| `seed_demo_data()` | função | só para JWT anônimo e conta vazia |
| `delete_my_account()` | definer | apaga `auth.users` do próprio usuário |
| `cleanup_anonymous_users()` | definer, pg_cron | apaga anônimos com mais de 24 h |
| `keepalive()` | definer, papel `anon` | atualiza `ops.heartbeat` |

**Políticas RLS (padrão em todas as tabelas de usuário):**
```sql
ALTER TABLE <t> ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_rows ON <t> FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));
REVOKE ALL ON <t> FROM anon;
```
- `savings_movements`: sem `INSERT/UPDATE/DELETE` direto. Só leitura pela política, e escrita pelas funções.
- `closing_adjustments`, `month_closings`: escrita só pelas funções de fechamento.
- `recurring_amounts`: escrita só por `set_recurring_amount` e `create_recurring_item`.
- `(SELECT auth.uid())` entre parênteses é a forma recomendada pelo Supabase para a política não reavaliar a função em cada linha.
- Usuários anônimos usam o papel `authenticated`, com o mesmo isolamento. Os limites de quantidade vêm por trigger que lê `auth.jwt() ->> 'is_anonymous'`.

## 10. Identidade visual

- **Nome:** MyFinance.
- **Tom:** profissional, calmo, sem exageros. Números grandes e legíveis. Linguagem simples ("Sobra no mês", e não "Saldo líquido").
- **[Recomendado] Fonte:** uma fonte variável servida pelo próprio site, com algarismos tabulares para os valores (ex.: Figtree ou Manrope). Evitar a combinação "Inter + cards com sombra + gradiente roxo", que é a cara de interface gerada por IA.
- **[Recomendado] Ícones:** um único conjunto de traço simples (ex.: Lucide), importado ícone por ícone.

**Paleta [Decidido, com contraste conferido]**

| Papel | Claro | Escuro |
|---|---|---|
| Fundo | `#FBFAF6` creme | `#0E1712` |
| Superfície (cartões) | `#FFFFFF` | `#16231B` |
| Texto | `#14281D` (14,9:1) | `#E9EFE9` (15,6:1) |
| Texto secundário | `#4A5E52` (6,7:1) | `#A3B3A8` (8,3:1) |
| Principal (texto, ícone, barra) | `#1E5A3C` (7,8:1) | `#7CC49A` (8,9:1) |
| Botão principal (fundo / texto) | `#1E5A3C` / `#FFFFFF` (8,1:1) | `#2F7A52` / `#FFFFFF` (5,2:1) |
| Apoio | `#A7D3B5` menta (só fundos e decoração) | `#A7D3B5` (11:1) |
| Trilho das barras | `#E3E8DF` | `#2A3A30` |
| Alerta: barra/ícone | `#B8661A` (4,1:1 no fundo; 3,4:1 no trilho) | `#F0A24B` (8,7:1) |
| Alerta: texto | `#9A4E0C` (5,8:1) | `#F0A24B` |
| Erro | `#B42318` (6,3:1) | `#F97066` (6,6:1) |
| Borda | `#DDE3D8` | `#2A3A30` |

- O laranja original `#D9822B` fica como **cor de marca** (ilustração, destaque grande), mas **não** é usado em texto nem em barra de estado, porque tem 2,8:1 sobre o creme e não passa no WCAG AA (mínimo de 3:1 para elementos de interface e 4,5:1 para texto).
- A menta `#A7D3B5` tem 1,6:1 sobre o creme: no tema claro serve só para fundo e decoração, nunca como única indicação de algo.
- **Tema escuro na v1**, com padrão seguindo o sistema e seletor nas Configurações. A preferência fica em `profiles.theme` e também no `localStorage`, aplicada antes da primeira pintura da tela (sem "piscar" claro).
- Tokens como variáveis CSS (`--color-bg`, `--color-primary`...) ligados ao Tailwind. Nenhuma cor escrita direto nos componentes.
- **Acessibilidade:** WCAG AA nos dois temas, alvos de toque de pelo menos 44 px, foco visível, navegação por teclado, rótulos para leitor de tela, `prefers-reduced-motion` respeitado e estado nunca indicado só por cor.
- **Logo [Decidido]:** wordmark com moeda no pingo do "i" e ícone quadrado com o "MF" branco dentro de uma moeda grande (Apêndice A).

## 11. Telas

Navegação no celular: barra inferior **Início · Lançamentos · (+) · Caixinhas · Mais** (Caixinhas aparece a partir da Fase 2; antes disso, o lugar é de **Fixos**). No computador: menu lateral com os mesmos itens. O seletor de mês fica no topo das telas que dependem do mês.

| # | Tela | Fase | Conteúdo |
|---|---|---|---|
| 1 | Página pública (`/myfinance/`) | 1 | O que o app faz, prints, Entrar, Criar conta, Testar sem conta, links de Privacidade e Termos |
| 2 | Entrar / Criar conta / Recuperar e redefinir senha / Callback | 1 | E-mail e senha, Google, Turnstile |
| 3 | Primeiro acesso | 1 | 3 passos (7.13) |
| 4 | Início | 1 | Seção 7.2 |
| 5 | Lançar (+) | 1 | Painel que sobe de baixo (no computador, uma janela) |
| 6 | Lançamentos | 1 | Pesquisa, filtros, ordenação |
| 7 | Fixos | 1 | Gastos fixos agrupados por categoria, estado do mês, total comprometido, parcelados "3 de 10" |
| 8 | Receitas | 1 | Receitas recorrentes |
| 9 | Orçamento | 1 | Teto por categoria, copiar do mês anterior |
| 10 | Mais / Configurações | 1 | Seção 7.15 |
| 11 | Privacidade e Termos | 1 | Páginas públicas |
| 12 | Caixinhas (lista e detalhe) | 2 | Progresso, quanto guardar por mês, movimentações |
| 13 | Fechamento do mês | 2 | Seção 7.6 |
| 14 | Histórico | 2 | Meses anteriores (entrou, saiu, guardou, sobrou, bateu o orçamento), saldo acumulado e um gráfico do ano |
| 15 | Próximos meses | 2 | Seção 7.8 |
| 16 | Notificações | 2 | Seção 7.9 |

**Início (Fase 1, mês atual):**
```
MyFinance                 ‹ Jan 2027 ›
Sobra prevista
R$ 1.407,35
Entra R$ 4.200 · Sai R$ 2.792
↑ R$ 120 de gastos vs dezembro
Gasto até agora: R$ 1.250,00
──────────────────────────────
Orçamento do mês
Mercado   ███████░░░ 320/500   ok
Lazer     █████████░ 180/200   atenção
──────────────────────────────
Vence nos próximos 7 dias
Internet · dia 10 · R$ 99,90   [Pago]
Streaming · atrasado · R$ 39,90 [Pago]
```

Estados obrigatórios em toda tela com dados: carregando (esqueleto), vazio (com chamada para o primeiro cadastro), erro (com "Tentar de novo") e sem conexão.

## 12. Segurança e desempenho

**Segurança**
- RLS em todas as tabelas, com testes (seção 13). No site só vai a chave pública. Nenhum segredo no repositório, no bundle ou nos logs.
- Validação em três camadas: formulário (Zod), funções SQL e constraints.
- **Cabeçalhos** (no `render.yaml`, versionados):
  - `Content-Security-Policy: default-src 'self'; script-src 'self' https://challenges.cloudflare.com; frame-src https://challenges.cloudflare.com; connect-src 'self' https://<ref>.supabase.co wss://<ref>.supabase.co; img-src 'self' data: blob:; style-src 'self'; font-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'`
  - `Strict-Transport-Security: max-age=31536000`. **Sem `includeSubDomains`**: o cabeçalho vale para o domínio `vicentebrenner.com` inteiro, e com essa opção qualquer subdomínio sem HTTPS pararia de abrir. Se o Cloudflare já manda HSTS para o domínio, manter o dele.
  - `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`
  - **[Verificar]** Se alguma biblioteca precisar de estilo inline, ajustar o `style-src` com hash, e não com `'unsafe-inline'`.
- Sessão: tokens geridos pelo `supabase-js`. Como não há conteúdo de terceiros na página e a CSP é estrita, o risco de XSS ler o token fica controlado. Nada de `dangerouslySetInnerHTML`.
- Turnstile e limites do Supabase contra abuso. Limites por usuário anônimo (7.12).
- Dados reais do Vicente nunca entram no git. Para testar com os números da planilha, ele cadastra na própria conta. O `supabase/seed.sql` tem só dados fictícios.
- `docs/security.md` descreve o modelo de ameaças (o que acontece se alguém pegar a chave pública, montar requisição na mão, tentar ver dados de outro, abusar da demonstração) e como cada caso é bloqueado.

**Desempenho**
- Code splitting por rota. Gráficos carregados só no Histórico e em Próximos meses.
- Cache de dados com TanStack Query: dados do mês reaproveitados ao navegar, atualização otimista no lançamento rápido.
- Orçamento de bundle e Lighthouse na CI (5.5).
- Fontes servidas pelo próprio site, com `font-display: swap` e só os caracteres latinos.
- Índices da seção 9. A paginação da lista é por cursor.

**Riscos dos planos grátis**

| Risco | Tratamento |
|---|---|
| Supabase pausa sem atividade | Cron diário do Cloudflare (5.7) |
| Supabase grátis sem backup | Dump manual antes de migration arriscada e mensal (5.4) |
| Banco de 500 MB no grátis | Limites para anônimos e limpeza de 24 h. Acompanhar o tamanho no painel. |
| E-mail: 100 por dia no Resend | Suficiente para o começo. Se faltar, avaliar outro provedor grátis. |
| Workers: 100 mil requisições por dia | Suficiente para portfólio. Acompanhar no painel do Cloudflare. |
| Cron do GitHub desligado após 60 dias | Não usado para nada crítico |

## 13. Testes

| Camada | Ferramenta | O que cobre |
|---|---|---|
| Banco | pgTAP (`supabase/tests/`) | RLS de cada tabela; isolamento A×B; regras financeiras; limpeza dos anônimos; limites da demonstração |
| Isolamento pela API | Vitest + `supabase-js` contra o Supabase local | Usuário B tenta `select`, `insert`, `update`, `delete` e RPC com IDs do usuário A, direto na API (sem passar pela interface). Tudo tem que falhar ou voltar vazio. |
| Unidade | Vitest | Conversão e formatação de dinheiro, datas no fuso de São Paulo, componentes com lógica |
| Ponta a ponta | Playwright (celular e computador) | Cadastro e login, demonstração, lançamento rápido, fixo com "daqui pra frente", marcar como pago, orçamento estourado, apagar e desfazer, excluir conta |
| Qualidade | Lighthouse CI | Desempenho e acessibilidade ≥ 90 |

**Cenários financeiros obrigatórios** (documentados em `docs/financial-rules.md` com os valores esperados, e cada um vira teste pgTAP):
1. Fixo sem fim com mudança "daqui pra frente": os meses anteriores não mudam.
2. "Só este mês" com valor 0 (férias).
3. Parcelado 10x: parcela 3 de 10, termina no mês certo, quitação antecipada.
4. Vencimento no dia 31 em fevereiro.
5. Atrasado e pendente na virada do dia em São Paulo (23h59 e 00h00).
6. Lançamento em 31/01 às 23h30 em São Paulo conta em janeiro.
7. Fechamento com total informado e lançamento adicionado depois: nada é somado duas vezes.
8. Reabrir o fechamento volta para o lançado.
9. Depósito e resgate: sobra correta, fora das categorias, sem saldo negativo, resgates simultâneos.
10. Sobra prevista com categoria estourada (max(O, V)).
11. Mesmo `id` enviado duas vezes cria um lançamento só.
12. Apagar fixo de todos os meses e encerrar: efeito correto no histórico.

## 14. Futuro: app Flutter

- Usa o mesmo Supabase, com o pacote oficial `supabase_flutter`, o mesmo RLS e as mesmas funções (seção 8, item 10).
- Para isso dar certo desde já:
  - Nada de regra financeira só no React.
  - Funções com parâmetros simples (datas como `date`, valores em centavos) e retorno em tabela ou JSON estável.
  - Mudança que quebra uma função ganha um nome novo (`month_summary_v2`), e a antiga continua até o app ser atualizado na Play Store. Apps antigos ficam instalados por meses.
  - Login com Google no Flutter vai precisar de configuração própria (deep link). Fica para a fase do app.
- O deploy do site no Render não atualiza o app. O app sai pela Play Store. O que fica sempre igual entre os dois são os dados e os cálculos.

## 15. Fases

**Fase 0: base (sem funcionalidade para o usuário).** Ver a lista de issues na seção 17.

**Fase 1: lançamento (v1.0), o essencial**
- Página pública, Privacidade e Termos.
- Cadastro e login (e-mail e senha, Google, confirmação, recuperação), Turnstile, SMTP próprio, sair de todos os dispositivos.
- Demonstração com limpeza de 24 h.
- Primeiro acesso.
- Início (sobra prevista, entra e sai, comparação com o mês anterior, orçamento, vencimentos).
- Lançar, Lançamentos (pesquisa, filtros, ordenação).
- Fixos (três tipos, versões, "só este mês", pago/pendente/atrasado, encerrar e apagar, total comprometido) e Receitas.
- Orçamento.
- Categorias, tema claro e escuro, exportar CSV/ZIP, excluir conta.
- README, documentação e ADRs da seção 16 atualizados.

**Fase 2: melhorias logo depois do lançamento (v1.x)**
- Caixinhas.
- Fechamento do mês.
- Histórico com saldo acumulado e gráfico do ano.
- Próximos meses (previsão).
- Notificações internas.
- Dois fatores (TOTP).
- Backup em JSON.
- **[Decidido pelo Vicente em 17/12/2026] App em português e inglês**, baixa prioridade, só depois da v1.0 pronta: todos os textos da interface, e-mails do Auth, Privacidade e Termos nos dois idiomas, com troca de idioma em Configurações. Moeda continua real (BRL).

**Futuro**
- App Flutter (Android).
- Importar ou restaurar backup JSON.
- Importar extrato (CSV/OFX).
- Notificação push.
- Contas compartilhadas.
- **[Pedido pelo Vicente em 17/12/2026] Revisão final, depois da Fase 2:** instalar ferramentas e skills de design e redesenhar a interface de todas as telas, no estilo dos apps da Apple (limpo, espaçado, tipografia clara, cantos arredondados, animações suaves; inspiração nas Human Interface Guidelines, sem usar marcas, ícones ou fontes da Apple); usar skills de segurança, de otimização e de QA para uma auditoria e um teste completo do app pronto; estudar APIs gratuitas que valham a pena integrar; code review do app inteiro (simplificar, facilitar a manutenção e tirar comentários em excesso).

**Não implementar**
- Anúncios.
- Rastreadores de terceiros ou venda de dados.
- Funcionalidades com IA.
- Open Finance ou conexão com banco na v1 (reavaliar só depois do Flutter).
- Backend próprio (API) enquanto a abordagem A atender.

## 16. Portfólio e documentação

- **README** em português (`README.md`) e inglês (`README.en.md`): o que é, prints com dados fictícios (claro e escuro, celular e computador), link da demonstração, diagrama de arquitetura, stack, como rodar localmente, como testar e as decisões principais.
- **`docs/`:**
  - `architecture.md` (diagrama da seção 5.1 e fluxo de dados)
  - `database.md` (diagrama ER em Mermaid, tabelas e funções)
  - `financial-rules.md` (fórmulas da seção 7.1 e cenários da seção 13)
  - `security.md` (modelo de ameaças, RLS, cabeçalhos, segredos)
  - `testing.md`
  - `setup.md` (instalação no Windows/PowerShell)
  - `deploy.md` (Render, Cloudflare, migrations, keep-alive)
- **ADRs** em `docs/adr/`, formato curto (contexto, decisão, consequências):
  - 0001: SPA estática + Supabase, sem API própria
  - 0002: regras financeiras no Postgres
  - 0003: dinheiro em centavos inteiros
  - 0004: roteamento do subcaminho pelo Cloudflare
  - 0005: Supabase local para desenvolvimento e CI, produção única
  - 0006: ajuste de fechamento como total fixo
  - 0007: keep-alive pelo Cron do Cloudflare
  - 0008: versões de valor para gastos fixos
- **Quadro no GitHub Projects** com issues numeradas, labels (`phase-0`, `phase-1`, `db`, `ui`, `security`, `docs`) e PRs ligados às issues (`Closes #N`).
- CodeQL, Dependabot e selos de CI no README.
- **`SITUACAO.md`** na raiz, no `.gitignore`, com o estado real do projeto.

## 17. Estrutura, issues da Fase 0 e primeiro passo

### 17.1 Estrutura de pastas [Decidido]

```
myfinance/
├─ .github/
│  ├─ workflows/ ci.yml · deploy.yml · codeql.yml
│  ├─ dependabot.yml
│  ├─ ISSUE_TEMPLATE/ feature.yml · bug.yml
│  └─ pull_request_template.md
├─ src/
│  ├─ app/              rotas, layout, providers, tema
│  ├─ features/         auth · dashboard · transactions · recurring · budget
│  │                    · categories · settings · demo
│  │                    (Fase 2: goals · closing · history · forecast · notifications)
│  ├─ components/ui/    componentes próprios (botão, campo, barra, painel...)
│  ├─ lib/
│  │  ├─ api/           acesso ao Supabase por feature (+ mock/ para o build de Lighthouse)
│  │  ├─ money.ts       centavos ↔ texto
│  │  ├─ dates.ts       hoje e mês em America/Sao_Paulo
│  │  └─ supabase.ts    cliente
│  ├─ styles/           tokens.css, base.css
│  └─ types/database.ts gerado por `supabase gen types`
├─ public/              favicon, ícones
├─ supabase/
│  ├─ config.toml
│  ├─ migrations/
│  ├─ tests/            *.test.sql (pgTAP)
│  └─ seed.sql          só dados fictícios
├─ tests/
│  ├─ e2e/              Playwright
│  └─ api/              isolamento pela API (Vitest)
├─ infra/cloudflare/    Worker (roteamento, se necessário) + cron de keep-alive
├─ docs/                ver seção 16 + adr/
├─ render.yaml          site estático, rewrite e cabeçalhos
├─ .env.example
├─ README.md · README.en.md · LICENSE (MIT)
└─ SITUACAO.md          (fora do git)
```

### 17.2 Issues da Fase 0 (para o GitHub Projects)

1. **Verificar como o Churrasdora está roteado no Cloudflare e no Render** e registrar em `docs/deploy.md` (passo de verificação, antes de tudo).
2. Criar o repositório público `myfinance` com `.gitignore` (inclui `.env*` exceto `.env.example`, e `SITUACAO.md`), `LICENSE` MIT, `.editorconfig` e README inicial.
3. Criar o quadro no GitHub Projects, labels e modelos de issue e PR.
4. Criar o projeto Vite + React + TypeScript (strict) com `base: '/myfinance/'` e React Router com `basename`.
5. Configurar ESLint, Prettier e scripts npm (`dev`, `build`, `lint`, `typecheck`, `test`, `test:e2e`, `db:*`).
6. Configurar Tailwind com os tokens dos temas claro e escuro e uma página "olá mundo" com o seletor de tema.
7. Iniciar o Supabase local (`supabase init`), criar a primeira migration (`profiles` + RLS + trigger de criação de perfil) e o primeiro teste pgTAP.
8. Configurar o Vitest com os primeiros testes (`money.ts`, `dates.ts`).
9. Configurar o Playwright (celular e computador) com um teste de fumaça.
10. Criar a CI (`ci.yml`): lint, typecheck, unit, db, e2e e build com limite de bundle.
11. Configurar o Lighthouse CI com o build em modo `mock`.
12. Ligar CodeQL, Dependabot, secret scanning, push protection e proteção da `main`.
13. Criar o projeto Supabase de produção (São Paulo) e o GitHub Environment `production` com aprovação e segredos.
14. Criar o Static Site no Render (deploy automático desligado), com `render.yaml` (rewrite e cabeçalhos) e variáveis `VITE_*`.
15. Criar o workflow `deploy.yml` (migrations com aprovação, depois o deploy hook do Render).
16. Configurar a rota `vicentebrenner.com/myfinance` no Cloudflare, igual ao Churrasdora, e rodar o teste de aceite do roteamento (5.2).
17. Criar o Worker com o Cron de keep-alive e a função `keepalive()`, e confirmar a atividade no painel do Supabase.
18. Escrever `docs/` iniciais (`architecture`, `setup`, `deploy`) e os ADRs 0001 a 0005 e 0007.

**Fase 0 pronta quando:** "olá mundo" com tema claro e escuro está em `vicentebrenner.com/myfinance`, F5 numa rota interna funciona, cabeçalhos de segurança aparecem, CI verde com todos os jobs e um deploy de migration aprovado e aplicado em produção.

### 17.3 Primeiro passo prático

**1. Verificar o Churrasdora (issue 1).** O Vicente entra no painel do Cloudflare pelo navegador integrado. Claude olha, sem alterar nada: Workers & Routes, Rules (Origin Rules, Transform Rules, Page Rules) e DNS de `vicentebrenner.com`. E no Render, o serviço do Churrasdora (tipo, Redirects/Rewrites, domínio). O que for encontrado vai para `docs/deploy.md`, e é isso que decide a coluna da tabela da seção 5.2.

**2. Instalar o que falta no PC (PowerShell):**
```powershell
winget install OpenJS.NodeJS.LTS
```
```powershell
winget install Docker.DockerDesktop
```
```powershell
winget install GitHub.cli
```
(Antes, conferir o que já está instalado com `node -v`, `docker -v` e `gh --version`.)

**3. Criar o projeto local:**
```powershell
npm create vite@latest myfinance -- --template react-ts
```
```powershell
cd myfinance; npm install; npm install -D supabase
```
```powershell
npx supabase init; npx supabase start
```
O `supabase start` precisa do Docker Desktop aberto. No fim ele mostra a URL e as chaves locais para o `.env.local`.

**4. Repositório no GitHub:** criar o repositório público `myfinance` (`gh repo create`) só com o "ok" do Vicente. O primeiro commit e o push, só quando ele pedir.

**5. Render e Cloudflare:** seguir as issues 13 a 17, sempre com o Vicente logado no navegador integrado. Criar conta, aceitar termos e mudar configuração de DNS pedem o "ok" dele antes. Senhas e códigos ficam com ele.

## 18. Convenções do projeto

- Commits em Conventional Commits, em inglês (`feat(budget): copy previous month budget`). Títulos e descrições de PR em inglês.
- **[Decidido pelo Vicente em 17/12/2026]** Sem PR: commit e push direto na `main`, depois de rodar lint, typecheck, testes e build no PC. Issues fechadas pelo commit (`Closes #N`). **[Decidido pelo Vicente em 17/12/2026]** Deploy automático: o Environment `production` não pede mais aprovação; migration que chega na `main` com CI verde vai para produção. Por isso migration destrutiva exige expand/contract e dump antes.
- `SITUACAO.md` atualizado ao fechar cada tarefa.
- Prints de README e de PR só com dados fictícios.

## 19. Configuração das contas

Claude guia o Vicente em cada serviço (GitHub, Supabase, Render, Cloudflare, Resend, Google Cloud). O Vicente faz os logins no navegador integrado, e a configuração segue a partir dali. Senhas, códigos de verificação e aprovações ficam com ele. Criar conta, aceitar termos, mudar DNS e qualquer ação que não dá para desfazer pedem o "ok" dele antes.

## 20. Principais mudanças realizadas

**Corrigido**
- **Rewrite do subcaminho:** "rewrite de `/*`" só funciona se o Cloudflare tirar o prefixo `/myfinance`. Agora a seção 5.2 cobre os dois casos, e a decisão sai da verificação do Churrasdora.
- **Keep-alive:** o cron do GitHub Actions para depois de 60 dias sem commits em repositório público. Trocado pelo Cron do Cloudflare Worker, com uma escrita real no banco.
- **Cor de alerta:** `#D9822B` tem 2,8:1 sobre o creme e reprova no WCAG AA. Foram adicionadas variantes acessíveis para barra (`#B8661A`) e texto (`#9A4E0C`). O laranja original continua como cor de marca.
- **Fechamento:** "o total informado substitui a soma" era ambíguo com lançamentos feitos depois. Agora o ajuste é um total fixo, com a regra e o que a tela mostra definidos.
- **Caixinhas:** "conta como saída do mês" virou "transferência para reserva". Reduz a sobra, mas não é gasto nem entra no orçamento. Caixinha com movimentação não pode mais ser apagada, porque isso mudaria meses passados: ela é encerrada.
- **Mudança de categoria de um fixo:** antes não estava definido o efeito no histórico. Agora está.
- **Texto da categoria Mercado:** estava marcado como "decisão de quem construir". Agora está como decidido, com o motivo.

**Adicionado**
- Fórmulas exatas de sobra prevista, sobra realizada e saldo acumulado (7.1). Orçamento só do variável e sobra prevista como número principal, aprovados pelo Vicente.
- Pago, pendente e atrasado, com vencimento separado do pagamento efetivo (7.3).
- Comparação com o mês anterior no Início, pesquisa, filtros e ordenação nos lançamentos, previsão de 6 meses e notificações internas calculadas.
- Seção de integridade financeira (8), schema inicial com RLS e funções (9), cenários de teste financeiros (13).
- Ambientes, migrations com deploy automático pela `main`, expand/contract e estratégia de correção (5.4). Variáveis de ambiente (5.6).
- Autenticação no subcaminho, Turnstile em todos os fluxos, sair de todos os dispositivos, TOTP na Fase 2, exclusão de conta pelo banco (6).
- Demonstração com banner, limites por usuário anônimo e teste da limpeza (7.12).
- Paleta do tema escuro com contraste conferido, e o logo aprovado em SVG (Apêndice A).
- CodeQL, secret scanning, Lighthouse em modo simulado, ADRs, `docs/`, estrutura de pastas, 18 issues da Fase 0 e o primeiro passo prático.

**Adiado**
- Caixinhas, fechamento e histórico continuam na Fase 2. Previsão, notificações, TOTP e backup JSON também foram para a Fase 2, para a v1 sair antes.
- Importar ou restaurar JSON foi para "Futuro", pelo risco à integridade.

**Removido**
- "Fica a cargo de quem construir" (antiga seção 14): os itens foram definidos nas seções 9, 10 e 17. Só ficaram como recomendação a fonte e os ícones exatos.

---

## Apêndice A: logo [Decidido]

Aprovado pelo Vicente em 16/12/2026. É um wordmark "MyFinance" em letras geométricas desenhadas como formas (sem depender de fonte), com uma moeda no lugar do pingo do "i".

| Arquivo | Uso |
|---|---|
| `brand/myfinance-logo-light.svg` | Tema claro: letras `#1E5A3C` |
| `brand/myfinance-logo-dark.svg` | Tema escuro: letras `#A7D3B5`, desenho idêntico |
| `brand/myfinance-icon.svg` | Ícone quadrado (favicon, ícone do app, PWA): fundo `#1E5A3C` com cantos 112/512, moeda grande `#D9822B` (raio 208/512) com aro `#B8661A`, e "MF" branco `#FFFFFF` no centro |

**Onde usar cada um [Decidido]:**
- **Dentro do site** (topo no computador e no celular, página pública, telas de login, e-mails): **só o nome** (wordmark), na versão clara ou escura conforme o tema. O ícone não aparece ao lado do nome.
- **Ícone** (`myfinance-icon.svg`), só fora da interface:
  - **Favicon:** a imagem ao lado do endereço, na aba do navegador. Em SVG, com PNG de 32 px como reserva.
  - **Atalho na tela inicial ou na área de trabalho** ("Adicionar à tela inicial" ou "Instalar app"): `manifest.webmanifest` com PNGs de 192 e 512 px, uma versão *maskable* e `apple-touch-icon` em PNG de 180 px, porque o iPhone não aceita SVG nesse caso.
  - **Ícone do app na Play Store**, quando o app Flutter sair.
- **Versão *maskable*:** o Android recorta o ícone em círculo ou em outros formatos e só garante o centro (raio de 40% do tamanho). Nela, a moeda fica uns 15% menor para não ser cortada. Fica em `brand/myfinance-icon-maskable.svg`.

- Moeda: `#D9822B` com aro `#B8661A`, sem símbolo de moeda.
- As letras e a moeda são iguais nas duas versões. Só muda a cor das letras.
- Os arquivos ficam em `docs/brand/` no repositório. O ícone também vai para `public/` como favicon.
- No ícone, branco sobre o laranja tem contraste 2,9:1. Logos ficam fora das exigências do WCAG, e as letras foram aumentadas para continuar legíveis a partir de 32 px. A 16 px, o ícone vira uma moeda laranja, o que é esperado.

## Apêndice B: fontes consultadas nesta revisão

- Render, Redirects and Rewrites (regras não se aplicam quando o arquivo existe): https://render.com/docs/redirects-rewrites
- GitHub, workflows agendados desligados após 60 dias sem atividade em repositório público: https://docs.github.com/en/actions/reference/usage-limits-billing-and-administration
- Supabase, pausa de projetos grátis e restauração em 90 dias: https://supabase.com/docs/guides/platform/free-project-pausing
- Supabase, limites de autenticação (2 e-mails/h no padrão, 30 logins anônimos/h por IP): https://supabase.com/docs/guides/auth/rate-limits
- Supabase, CAPTCHA com Turnstile: https://supabase.com/docs/guides/auth/auth-captcha
- Supabase, SMTP próprio: https://supabase.com/docs/guides/auth/auth-smtp
- Resend, limites do plano grátis (100/dia, 3.000/mês): https://resend.com/docs/knowledge-base/account-quotas-and-limits
- INPI, busca de marcas "myfinance" feita em 16/12/2026: https://busca.inpi.gov.br/pePI/jsp/marcas/Pesquisa_classe_basica.jsp
