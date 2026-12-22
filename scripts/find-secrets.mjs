import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const PATTERNS = ['service_role', 'postgresql://', 'napi_', '-----BEGIN'];
// Chave secreta nova: o prefixo seguido do valor. O prefixo sozinho aparece no supabase-js,
// que usa o texto para reconhecer (e recusar no navegador) esse tipo de chave.
const SECRET_KEY = /sb_secret_[A-Za-z0-9_-]{20,}/;
const JWT = /eyJ[\w-]+\.(eyJ[\w-]+)\.[\w-]+/g;

function* files(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* files(path);
    else yield path;
  }
}

/** JWT com papel diferente de anon (ex.: a service_role antiga, com o papel em base64). */
function privilegedJwt(text) {
  for (const [, payload] of text.matchAll(JWT)) {
    try {
      const { role } = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
      if (role && role !== 'anon') return `JWT com role "${role}"`;
    } catch {
      // Não é um JWT de verdade.
    }
  }
  return null;
}

/** Lista o que parece segredo dentro de `dir`. Falha se a pasta não existir. */
export function findSecrets(dir) {
  if (!statSync(dir).isDirectory()) throw new Error(`${dir} não é uma pasta`);
  const found = [];
  for (const file of files(dir)) {
    const text = readFileSync(file, 'latin1');
    for (const pattern of PATTERNS) {
      if (text.includes(pattern)) found.push(`${file}: "${pattern}"`);
    }
    if (SECRET_KEY.test(text)) found.push(`${file}: chave sb_secret_`);
    const jwt = privilegedJwt(text);
    if (jwt) found.push(`${file}: ${jwt}`);
  }
  return found;
}
