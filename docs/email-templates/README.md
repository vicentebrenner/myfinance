# Modelos de e-mail do Auth

Colados no painel do Supabase (Authentication → Emails → Templates). Este é o texto oficial: ao mudar no painel, mude aqui também.

| Arquivo               | Modelo no painel     | Assunto                               |
| --------------------- | -------------------- | ------------------------------------- |
| `confirm-signup.html` | Confirm signup       | Confirme seu e-mail no MyFinance      |
| `reset-password.html` | Reset password       | Crie uma nova senha no MyFinance      |
| `change-email.html`   | Change email address | Confirme seu novo e-mail no MyFinance |

O idioma vem do metadado `lang` da conta (`set_language` no banco, ou o cadastro). Conta sem ele recebe em português.

Os assuntos nos dois idiomas, prontos para colar:

```text
{{ if eq (printf "%v" .Data.lang) "en" }}Confirm your email on MyFinance{{ else }}Confirme seu e-mail no MyFinance{{ end }}
{{ if eq (printf "%v" .Data.lang) "en" }}Create a new MyFinance password{{ else }}Crie uma nova senha no MyFinance{{ end }}
{{ if eq (printf "%v" .Data.lang) "en" }}Confirm your new email on MyFinance{{ else }}Confirme seu novo e-mail no MyFinance{{ end }}
```

O Supabase local usa os mesmos arquivos (`supabase/config.jsonc`).

Remetente: `MyFinance <no-reply@vicentebrenner.com>`, pelo SMTP do Resend.
