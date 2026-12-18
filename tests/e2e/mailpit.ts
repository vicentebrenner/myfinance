const MAILPIT = 'http://127.0.0.1:54324/api/v1';

interface Summary {
  ID: string;
}

/** Espera o e-mail mais recente para `email` no Mailpit local e devolve o primeiro link dele. */
export async function latestLinkFor(email: string, after = 0): Promise<string> {
  for (let attempt = 0; attempt < 40; attempt++) {
    const res = await fetch(`${MAILPIT}/search?query=${encodeURIComponent(`to:"${email}"`)}`);
    const { messages } = (await res.json()) as { messages: Summary[] };
    if (messages.length > after) {
      const latest = messages[0]!;
      const msg = (await (await fetch(`${MAILPIT}/message/${latest.ID}`)).json()) as {
        Text: string;
      };
      const link = msg.Text.match(/https?:\/\/\S+verify\?\S+/)?.[0];
      if (link) return link.replace(/[)\]>]+$/, '');
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Nenhum e-mail para ${email}`);
}

export async function countMessagesFor(email: string): Promise<number> {
  const res = await fetch(`${MAILPIT}/search?query=${encodeURIComponent(`to:"${email}"`)}`);
  return ((await res.json()) as { messages: Summary[] }).messages.length;
}

export async function latestMessageFor(email: string): Promise<{ Subject: string; Text: string }> {
  const res = await fetch(`${MAILPIT}/search?query=${encodeURIComponent(`to:"${email}"`)}`);
  const { messages } = (await res.json()) as { messages: Summary[] };
  return (await (await fetch(`${MAILPIT}/message/${messages[0]!.ID}`)).json()) as {
    Subject: string;
    Text: string;
  };
}
