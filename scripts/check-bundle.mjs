// Soma o gzip dos .js que o index.html do build carrega. Falha acima de 170 KB.
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const LIMIT_KB = 170;
const html = readFileSync('dist/myfinance/index.html', 'utf8');
const scripts = [
  ...html.matchAll(/<(?:script|link)[^>]+(?:src|href)="\/myfinance\/([^"]+\.js)"/g),
].map((m) => m[1]);
if (scripts.length === 0) {
  console.error('Nenhum .js encontrado no dist/myfinance/index.html');
  process.exit(1);
}
let total = 0;
for (const file of scripts) {
  const size = gzipSync(readFileSync(`dist/myfinance/${file}`)).length;
  total += size;
  console.log(`${file}: ${(size / 1024).toFixed(1)} KB gzip`);
}
const kb = total / 1024;
console.log(`Total: ${kb.toFixed(1)} KB gzip (limite ${LIMIT_KB} KB)`);
if (kb > LIMIT_KB) process.exit(1);
