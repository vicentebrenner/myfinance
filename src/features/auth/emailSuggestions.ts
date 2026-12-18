const DOMAINS = ['gmail.com', 'outlook.com', 'hotmail.com', 'icloud.com', 'yahoo.com.br'];

const TYPOS: Record<string, string> = {
  'gmial.com': 'gmail.com',
  'gmai.com': 'gmail.com',
  'gmal.com': 'gmail.com',
  'gmil.com': 'gmail.com',
  'gmail.con': 'gmail.com',
  'gmail.co': 'gmail.com',
  'gmail.com.br': 'gmail.com',
  'hotmal.com': 'hotmail.com',
  'hotmial.com': 'hotmail.com',
  'hotmail.con': 'hotmail.com',
  'outlok.com': 'outlook.com',
  'outlook.con': 'outlook.com',
  'iclou.com': 'icloud.com',
  'yaho.com.br': 'yahoo.com.br',
};

/** E-mails completos para oferecer depois do "@", enquanto o final não está pronto. */
export function emailSuggestions(text: string): string[] {
  const match = /^([^\s@]+)@([^\s@]*)$/.exec(text);
  if (!match) return [];
  const [, user, domain] = match as unknown as [string, string, string];
  const typed = domain.toLowerCase();
  if (DOMAINS.includes(typed)) return [];
  return DOMAINS.filter((d) => d.startsWith(typed)).map((d) => `${user}@${d}`);
}

/** "ana@gmial.com" → "ana@gmail.com"; sem erro conhecido, `undefined`. */
export function emailTypo(text: string): string | undefined {
  const at = text.lastIndexOf('@');
  const fixed = TYPOS[text.slice(at + 1).toLowerCase()];
  return at > 0 && fixed ? `${text.slice(0, at)}@${fixed}` : undefined;
}
