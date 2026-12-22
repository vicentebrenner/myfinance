export const AUTH = 'http://localhost:54323';

interface Mail {
  subject: string;
  text: string;
}

async function mailsFor(email: string): Promise<Mail[]> {
  return (await (await fetch(`${AUTH}/mails?to=${encodeURIComponent(email)}`)).json()) as Mail[];
}

/** Espera o e-mail mais recente para `email` no servidor local e devolve o link dele. */
export async function latestLinkFor(email: string, after = 0): Promise<string> {
  for (let attempt = 0; attempt < 40; attempt++) {
    const mails = await mailsFor(email);
    if (mails.length > after) return mails[0]!.text.match(/https?:\/\/\S+/)![0];
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Nenhum e-mail para ${email}`);
}

export async function countMessagesFor(email: string): Promise<number> {
  return (await mailsFor(email)).length;
}

export async function latestMessageFor(email: string): Promise<Mail> {
  return (await mailsFor(email))[0]!;
}
