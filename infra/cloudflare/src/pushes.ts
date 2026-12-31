import { HOST } from './rewrite';
import { encrypt, vapidHeader } from './webpush';

export interface PushEnv {
  AUTH_URL: string;
  DATA_API_URL: string;
  PUSH_SECRET: string;
  VAPID_PUBLIC_KEY: string;
  VAPID_PRIVATE_KEY: string;
}

interface Alert {
  kind:
    | 'late'
    | 'due'
    | 'card_late'
    | 'card_due'
    | 'budget_80'
    | 'budget_over'
    | 'warranty'
    | 'yearly'
    | 'review'
    | 'closing';
  name: string;
  month: string;
  due_on: string | null;
}

interface Push {
  endpoint: string;
  p256dh: string;
  auth: string;
  language: string | null;
  alerts: Alert[];
}

function line(a: Alert, en: boolean): string {
  const [, month, day] = (a.due_on ?? '').split('-');
  switch (a.kind) {
    case 'late':
      return en ? `${a.name} is late` : `${a.name} está atrasado`;
    case 'due':
      return en ? `${a.name} is due on ${month}/${day}` : `${a.name} vence em ${day}/${month}`;
    case 'card_late':
      return en ? `Your ${a.name} bill is late` : `A fatura ${a.name} está atrasada`;
    case 'card_due':
      return en
        ? `Your ${a.name} bill is due on ${month}/${day}`
        : `A fatura ${a.name} vence em ${day}/${month}`;
    case 'warranty':
      return en ? `The warranty for ${a.name} is ending` : `A garantia de ${a.name} está acabando`;
    case 'yearly':
    case 'review':
    case 'closing': {
      const name = new Intl.DateTimeFormat(en ? 'en' : 'pt-BR', { month: 'long', timeZone: 'UTC' });
      const text = name.format(new Date(`${a.month}T00:00:00Z`));
      if (a.kind === 'yearly')
        return en ? `${a.name} is back in ${text}` : `${a.name} volta em ${text}`;
      if (a.kind === 'review')
        return en
          ? `${a.name} may change price in ${text}`
          : `${a.name} pode ter reajuste em ${text}`;
      return en ? `Your ${text} summary is ready` : `O resumo de ${text} está pronto`;
    }
    case 'budget_over':
      return en ? `${a.name} went over budget` : `${a.name} passou do orçamento`;
    case 'budget_80':
      return en ? `${a.name} has used 80% of its budget` : `${a.name} já usou 80% do orçamento`;
  }
}

const SCREENS: Partial<Record<Alert['kind'], string>> = {
  budget_80: 'orcamento',
  budget_over: 'orcamento',
  warranty: 'lancamentos',
  closing: 'fechamento',
  card_late: 'cartoes',
  card_due: 'cartoes',
};

/** Sem valores: o aviso aparece na tela bloqueada. */
export function message(alerts: Alert[], language: string | null) {
  const en = language === 'en';
  const [first] = alerts;
  if (alerts.length === 1 && first) {
    const screen = SCREENS[first.kind] ?? 'fixos';
    return {
      title: line(first, en),
      body: en ? 'Tap to see it in MyFinance.' : 'Toque para ver no MyFinance.',
      path: `/${screen}?mes=${first.month.slice(0, 7)}`,
    };
  }
  return {
    title: en ? `${alerts.length} alerts in MyFinance` : `${alerts.length} avisos no MyFinance`,
    body: alerts
      .slice(0, 4)
      .map((a) => line(a, en))
      .join('\n'),
    path: '/inicio?avisos',
  };
}

export async function rpc(
  env: Pick<PushEnv, 'AUTH_URL' | 'DATA_API_URL'>,
  name: string,
  args: object,
) {
  // O banco pede um token mesmo de quem não tem conta; o que libera é o segredo em `args`.
  const auth = await fetch(`${env.AUTH_URL}/token/anonymous`, {
    headers: { origin: `https://${HOST}` },
  });
  if (!auth.ok) throw new Error(`token falhou: ${auth.status}`);
  const { token } = await auth.json<{ token: string }>();
  const res = await fetch(`${env.DATA_API_URL}/rpc/${name}`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify(args),
  });
  if (!res.ok) throw new Error(`${name} falhou: ${res.status}`);
  return res;
}

/** Envia um aviso e devolve o status do serviço de push. */
async function send(push: Push, env: PushEnv): Promise<number> {
  const res = await fetch(push.endpoint, {
    method: 'POST',
    headers: {
      authorization: await vapidHeader(push.endpoint, {
        publicKey: env.VAPID_PUBLIC_KEY,
        privateKey: env.VAPID_PRIVATE_KEY,
      }),
      'content-encoding': 'aes128gcm',
      'content-type': 'application/octet-stream',
      ttl: '43200',
    },
    body: await encrypt(JSON.stringify(message(push.alerts, push.language)), push),
  });
  return res.status;
}

const RETRY_MS = 2000;
const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));

/** Uma nova tentativa quando o serviço de push está fora: o aviso já saiu da fila. */
async function sendTwice(push: Push, env: PushEnv): Promise<number> {
  const status = await send(push, env).catch(() => 503);
  if (status !== 429 && status < 500) return status;
  await sleep(RETRY_MS);
  return send(push, env);
}

export async function sendPushes(env: PushEnv): Promise<void> {
  // Cada alerta entra na fila uma vez só: repetir a cada lote não duplica.
  await rpc(env, 'queue_pushes', { p_secret: env.PUSH_SECRET });
  const pushes = await (
    await rpc(env, 'take_pushes', { p_secret: env.PUSH_SECRET })
  ).json<Push[]>();
  const sent = await Promise.allSettled(pushes.map((push) => sendTwice(push, env)));
  const gone: string[] = [];
  sent.forEach((result, i) => {
    const status = result.status === 'fulfilled' ? result.value : 'sem resposta';
    if (status === 404 || status === 410) gone.push(pushes[i]!.endpoint);
    else if (typeof status !== 'number' || status >= 400) console.error(`push: ${status}`);
  });
  if (gone.length > 0) {
    await rpc(env, 'drop_pushes', { p_secret: env.PUSH_SECRET, p_endpoints: gone });
  }
}
