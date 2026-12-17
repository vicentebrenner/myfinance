// Falha se o build tiver algo com cara de segredo.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const PATTERNS = ['service_role', 'sb_secret_', 'SUPABASE_DB_PASSWORD', '-----BEGIN'];

function* files(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* files(path);
    else yield path;
  }
}

let found = 0;
for (const file of files('dist')) {
  const text = readFileSync(file, 'latin1');
  for (const pattern of PATTERNS) {
    if (text.includes(pattern)) {
      console.error(`Possível segredo em ${file}: "${pattern}"`);
      found++;
    }
  }
}
if (found > 0) process.exit(1);
console.log('Nenhum segredo encontrado no dist/.');
