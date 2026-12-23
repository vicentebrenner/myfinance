// Build de produção. Os dois endereços são públicos e valem mais que os do .env.local.
import { execSync } from 'node:child_process';

const env = {
  ...process.env,
  VITE_DATA_API_URL:
    'https://ep-fancy-hall-b6tw3sy7.apirest.c-2.sa-east-1.aws.neon.tech/neondb/rest/v1',
  // Só permite enviar erros, e só a partir do nosso domínio.
  VITE_SENTRY_DSN:
    'https://2ea640dc08587ce5a9296f7f2cf3fee8@o4512050795315200.ingest.us.sentry.io/4512631483531264',
};
for (const step of ['build', 'check:secrets'])
  execSync(`npm run ${step}`, { env, stdio: 'inherit' });
