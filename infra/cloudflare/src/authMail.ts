/** Monta os e-mails da conta no idioma da tela em que a pessoa pediu (`lang` no endereço de volta). */
export type LinkType = 'email-verification' | 'forget-password';

const TEXTS = {
  'email-verification': {
    pt: {
      title: 'Confirme seu e-mail',
      body: 'Falta só um passo para ativar sua conta no MyFinance.',
      button: 'Confirmar e-mail',
      foot: 'O link vale por pouco tempo. Se você não criou esta conta, ignore este e-mail.',
    },
    en: {
      title: 'Confirm your email',
      body: 'Just one step left to activate your MyFinance account.',
      button: 'Confirm email',
      foot: "The link is valid for a short time. If you didn't create this account, ignore this email.",
    },
  },
  'forget-password': {
    pt: {
      title: 'Crie uma nova senha',
      body: 'Recebemos um pedido para trocar a senha da sua conta no MyFinance.',
      button: 'Criar nova senha',
      foot: 'O link vale por pouco tempo e só pode ser usado uma vez. Se não foi você, ignore este e-mail: sua senha continua a mesma.',
    },
    en: {
      title: 'Create a new password',
      body: 'We received a request to change the password of your MyFinance account.',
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

export function authMail(type: LinkType, linkUrl: string, site: string) {
  const link = ownLink(linkUrl, site);
  const back = link.searchParams.get('callbackURL');
  const lang = back && URL.canParse(back) && new URL(back).searchParams.get('lang');
  const t = TEXTS[type][lang === 'en' ? 'en' : 'pt'];
  return {
    subject: `${t.title} · MyFinance`,
    text: `${t.body}\n\n${t.button}: ${link.href}\n\n${t.foot}\n\nMyFinance · myfinance.vicentebrenner.com`,
    html: `<div style="font-family: Arial, sans-serif; font-size: 16px; line-height: 1.5; color: #1f2937">
  <h2 style="margin: 0 0 16px">${t.title}</h2>
  <p>${t.body}</p>
  <p><a href="${escape(link.href)}" style="display: inline-block; background: #a3570f; color: #ffffff; padding: 12px 20px; border-radius: 6px; text-decoration: none; font-weight: bold">${t.button}</a></p>
  <p style="font-size: 14px; color: #6b7280">${t.foot}</p>
  <p style="font-size: 14px; color: #6b7280">MyFinance · myfinance.vicentebrenner.com</p>
</div>`,
  };
}
