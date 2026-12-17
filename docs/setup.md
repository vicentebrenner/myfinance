# Rodar do zero (Windows, PowerShell)

Precisa de: Node.js LTS, Git e Docker Desktop aberto.

```powershell
git clone https://github.com/vicentebrenner/myfinance.git
cd myfinance
npm ci
npx supabase start
```

O `supabase start` mostra a `API URL` e a chave `anon`/publishable. Crie o `.env.local` a partir do `.env.example` com esses dois valores (o arquivo fica fora do git):

```powershell
Copy-Item .env.example .env.local
```

```powershell
npm run dev
```

Abra http://localhost:5173/myfinance/.

## Testes

| Comando                                                     | O que testa                                 |
| ----------------------------------------------------------- | ------------------------------------------- |
| `npm run lint`, `npm run typecheck`, `npm run format:check` | qualidade                                   |
| `npm test`                                                  | unitários (Vitest)                          |
| `npm run db:test`                                           | RLS e funções do banco (pgTAP)              |
| `npm run test:api`                                          | isolamento entre usuários pela API          |
| `npm run test:e2e`                                          | Playwright, celular e computador            |
| `npm run lighthouse`                                        | performance e acessibilidade (build `mock`) |
| `npm run test:prod`                                         | fumaça em produção (sob demanda)            |
