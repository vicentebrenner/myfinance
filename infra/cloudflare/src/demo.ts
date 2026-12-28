import { rpc, type PushEnv } from './pushes';

export const DEMO_PATH = '/api/auth/demo';

export interface DemoEnv extends PushEnv {
  DEMO_LIMIT: RateLimit;
}

/** Cria a conta temporária de um visitante. Só o Worker pode: assim o limite por pessoa vale. */
export async function createDemo(request: Request, env: PushEnv): Promise<Response> {
  const { lang } = await request.json<{ lang?: string }>().catch(() => ({ lang: undefined }));
  const headers = { 'cache-control': 'no-store' };
  try {
    const res = await rpc(env, 'create_demo_user', {
      p_secret: env.PUSH_SECRET,
      p_language: lang === 'en' ? 'en' : 'pt',
    });
    const [account] = await res.json<object[]>();
    return Response.json(account, { headers });
  } catch (error) {
    console.error(`demo: ${(error as Error).message}`);
    return Response.json({ code: 'demo_busy' }, { status: 503, headers });
  }
}
