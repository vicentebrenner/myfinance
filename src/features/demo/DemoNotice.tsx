import { useEffect, useState } from 'react';
import { useSession } from '../../app/session';
import { Alert } from '../../components/Alert';
import { Button } from '../../components/Button';
import { Dialog } from '../../components/Dialog';
import { tr } from '../../lib/i18n';
import { authErrorMessage } from '../auth/authErrors';
import { signOutAndLeave } from '../auth/client';

const DAY_MS = 24 * 3600_000;
const seenKey = (userId: string) => `myfinance:demo-seen:${userId}`;

/**
 * Demonstração: etiqueta e "Criar conta" no menu, e um pop-up de boas-vindas que aparece uma vez.
 * Depois de 24 h a limpeza de hora em hora apaga a conta, mas o token ainda vale até 1 h:
 * em vez de erros genéricos, o pop-up diz que acabou e oferece começar de novo.
 */
export function DemoNotice() {
  const { session } = useSession();
  const user = session?.user;
  const [error, setError] = useState<string>();
  const [welcomed, setWelcomed] = useState(
    () => !!user && localStorage.getItem(seenKey(user.id)) !== null,
  );
  // Relógio que anda de minuto em minuto: a aba pode ficar aberta até passar das 24 h.
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);
  if (!user?.is_anonymous) return null;
  const expired = now - Date.parse(user.created_at) > DAY_MS;

  function leave(path: string) {
    setError(undefined);
    signOutAndLeave('local', path).catch((e: unknown) => setError(authErrorMessage(e)));
  }

  function start() {
    localStorage.setItem(seenKey(user!.id), '1');
    setWelcomed(true);
  }

  return (
    <>
      <span className="ml-2 hidden rounded-full bg-alert-soft px-3 py-1 text-xs font-semibold text-alert-text sm:inline">
        {tr('Demonstração', 'Demo')}
      </span>
      {/* Sai da conta anônima e abre o cadastro do zero. */}
      <Button small className="mx-1" onClick={() => leave('/criar-conta')}>
        {tr('Criar conta', 'Sign up')}
      </Button>
      {error && !expired && <Alert tone="error">{error}</Alert>}
      {expired ? (
        <Dialog title={tr('A demonstração acabou', 'The demo is over')} onClose={() => leave('/')}>
          <div className="flex flex-col gap-4">
            <p>
              {tr(
                'Ela passou de 24 horas e os dados foram apagados.',
                'It is more than 24 hours old and its data was deleted.',
              )}
            </p>
            {error && <Alert tone="error">{error}</Alert>}
            <Button onClick={() => leave('/demonstracao')}>
              {tr('Começar de novo', 'Start over')}
            </Button>
          </div>
        </Dialog>
      ) : (
        !welcomed && (
          <Dialog title={tr('Esta é uma demonstração', 'This is a demo')} onClose={start}>
            <div className="flex flex-col gap-4">
              <p>
                {tr(
                  'Os dados são de mentira e somem em 24 horas. Pode mexer à vontade.',
                  'The data is made up and disappears in 24 hours. Feel free to try everything.',
                )}
              </p>
              <Button data-autofocus onClick={start}>
                {tr('Começar', 'Start')}
              </Button>
            </div>
          </Dialog>
        )
      )}
    </>
  );
}
