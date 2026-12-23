/** Monta os e-mails da conta no idioma da tela em que a pessoa pediu (`lang` no endereço de volta). */
export type LinkType = 'email-verification' | 'forget-password';

const TEXTS = {
  'email-verification': {
    pt: {
      title: 'Confirme seu e-mail',
      body: 'Falta só um passo para ativar sua conta e ver quanto vai sobrar no fim do mês.',
      button: 'Confirmar e-mail',
      foot: 'O link vale por pouco tempo. Se você não criou esta conta, é só ignorar.',
    },
    en: {
      title: 'Confirm your email',
      body: 'Just one step left to activate your account and see how much will be left at the end of the month.',
      button: 'Confirm email',
      foot: "The link is valid for a short time. If you didn't create this account, ignore this email.",
    },
  },
  'forget-password': {
    pt: {
      title: 'Crie uma nova senha',
      body: 'Recebemos um pedido para trocar a senha da sua conta. Clique no botão para escolher a nova.',
      button: 'Criar nova senha',
      foot: 'O link vale por pouco tempo e só pode ser usado uma vez. Se não foi você, é só ignorar: sua senha continua a mesma.',
    },
    en: {
      title: 'Create a new password',
      body: 'We received a request to change your account password. Click the button to choose a new one.',
      button: 'Create new password',
      foot: "The link is valid for a short time and can only be used once. If this wasn't you, ignore this email: your password stays the same.",
    },
  },
};

/** Troca o endereço do Neon pelo do site, para a sessão valer aqui. */
function ownLink(linkUrl: string, site: string): URL {
  const link = new URL(linkUrl);
  return new URL(`${site}/api/auth/${link.pathname.split('/auth/').pop()}${link.search}`);
}

const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/"/g, '&quot;');

/** Logo e nome no topo de todos os e-mails. Tabela, e não flex, por causa do Outlook. */
const header = (site: string) =>
  `<table role="presentation" cellpadding="0" cellspacing="0"><tr>
<td style="padding-right: 12px"><img src="${site}/email-icon.png" width="48" height="48" alt="" style="display: block; border: 0"></td>
<td style="font-size: 26px; font-weight: bold; color: #ffffff">MyFinance</td>
</tr></table>`;

export function authMail(type: LinkType, linkUrl: string, site: string) {
  const link = ownLink(linkUrl, site);
  const back = link.searchParams.get('callbackURL');
  const lang = back && URL.canParse(back) && new URL(back).searchParams.get('lang');
  const en = lang === 'en';
  const t = TEXTS[type][en ? 'en' : 'pt'];
  return {
    subject: `${t.title} · MyFinance`,
    text: `${t.body}\n\n${t.button}: ${link.href}\n\n${t.foot}\n\nMyFinance · myfinance.vicentebrenner.com`,
    // Tabelas e estilo na própria tag: é o que Gmail e Outlook entendem.
    html: `<!doctype html>
<html lang="${en ? 'en' : 'pt-BR'}">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${t.title}</title></head>
<body style="margin: 0; padding: 0; background: #f4f5f1">
<div style="display: none; max-height: 0; overflow: hidden">${t.body}${'&#8199;&#847; '.repeat(60)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#f4f5f1" style="background: #f4f5f1; font-family: -apple-system, 'Segoe UI', Roboto, Arial, sans-serif">
<tr><td align="center" style="padding: 32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#ffffff" style="max-width: 480px; background: #ffffff; border-radius: 20px; overflow: hidden">
<tr><td align="center" bgcolor="#1e5a3c" style="background: #1e5a3c; padding: 24px; border-radius: 20px 20px 0 0">${header(site)}</td></tr>
<tr><td align="center" style="padding: 36px 28px 32px">
<h1 style="margin: 0 0 12px; font-size: 26px; line-height: 1.25; color: #14281d">${t.title}</h1>
<p style="margin: 0 0 28px; font-size: 16px; line-height: 1.5; color: #54645a">${t.body}</p>
<table role="presentation" cellpadding="0" cellspacing="0"><tr><td align="center" bgcolor="#1e5a3c" style="background: #1e5a3c; border-radius: 999px"><a href="${escape(link.href)}" style="display: inline-block; padding: 14px 32px; font-size: 16px; font-weight: bold; color: #ffffff; text-decoration: none">${t.button}</a></td></tr></table>
<p style="margin: 28px 0 0; font-size: 13px; line-height: 1.5; color: #54645a">${t.foot}</p>
</td></tr>
</table>
<p style="margin: 20px 0 0; font-size: 13px"><a href="${site}/" style="color: #54645a; text-decoration: none">myfinance.vicentebrenner.com</a></p>
</td></tr>
</table>
</body>
</html>`,
  };
}
