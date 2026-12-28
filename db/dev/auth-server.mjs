// Faz o papel do Neon Auth no computador e na CI: a mesma biblioteca, sem limite de pedidos.
// Os e-mails não saem: ficam em /mails?to=, com o mesmo texto que o Worker manda.
import { createServer } from 'node:http';
import { betterAuth } from 'better-auth';
import { toNodeHandler } from 'better-auth/node';
import { admin, jwt } from 'better-auth/plugins';
import { SignJWT } from 'jose';
import pg from 'pg';
import { authMail } from '../../infra/cloudflare/src/authMail.ts';

const PORT = 54323;
const SECRET = new TextEncoder().encode('segredo-local-so-para-desenvolvimento');
const mails = [];

const sign = (claims) =>
  new SignJWT(claims).setProtectedHeader({ alg: 'HS256' }).setExpirationTime('15m').sign(SECRET);

function deliver(type, to, url) {
  const site = new URL(new URL(url).searchParams.get('callbackURL')).origin;
  mails.unshift({ to, ...authMail(type, url, site) });
}

const pool = new pg.Pool({
  connectionString: 'postgres://postgres@db:5432/postgres',
  options: '-c search_path=neon_auth',
});

const auth = betterAuth({
  baseURL: `http://localhost:${PORT}`,
  basePath: '/auth',
  secret: 'segredo-local-so-para-desenvolvimento',
  database: pool,
  trustedOrigins: ['http://localhost:*'],
  rateLimit: { enabled: false },
  advanced: { cookiePrefix: 'neon-auth', database: { generateId: 'uuid' } },
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url }) => deliver('forget-password', user.email, url),
  },
  emailVerification: {
    sendOnSignUp: true,
    autoSignInAfterVerification: true,
    sendVerificationEmail: async ({ user, url }) => deliver('email-verification', user.email, url),
  },
  plugins: [
    admin(),
    jwt({
      jwks: { remoteUrl: 'http://localhost/nao-usado', keyPairConfig: { alg: 'EdDSA' } },
      jwt: { sign: ({ sub }) => sign({ sub, role: 'authenticated' }) },
    }),
  ],
});

const handler = toNodeHandler(auth);
createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const json = (body) => {
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify(body));
  };
  if (url.pathname === '/mails')
    return json(mails.filter((m) => m.to === url.searchParams.get('to')));
  if (url.pathname === '/auth/token/anonymous')
    return json({ token: await sign({ sub: 'anonymous', role: 'anonymous' }) });
  // Em produção quem cria a conta de demonstração é o Worker.
  if (url.pathname === '/auth/demo' && req.method === 'POST') {
    let body = '';
    for await (const chunk of req) body += chunk;
    const { lang } = JSON.parse(body || '{}');
    try {
      const { rows } = await pool.query('select * from private.new_demo_user($1)', [lang]);
      return json(rows[0]);
    } catch (error) {
      res.statusCode = 503;
      return json({ code: error.message });
    }
  }
  return handler(req, res);
}).listen(PORT);
