// Falha se o build tiver algo com cara de segredo. Roda na CI e no build de produção.
import { findSecrets } from './find-secrets.mjs';

const found = findSecrets('dist');
for (const hit of found) console.error(`Possível segredo em ${hit}`);
if (found.length > 0) process.exit(1);
console.log('Nenhum segredo encontrado no dist/.');
