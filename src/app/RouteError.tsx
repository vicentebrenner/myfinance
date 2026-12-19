import { useEffect } from 'react';
import { useRouteError } from 'react-router';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { Message } from '../components/Message';
import { tr } from '../lib/i18n';
import { report } from '../lib/report';

/** Erro que nenhuma tela tratou, ou tela que não baixou (sem internet ou versão nova no ar). */
export function RouteError() {
  const error = useRouteError();
  useEffect(() => void report(error), [error]);
  const offline = !navigator.onLine;
  return (
    <Message
      art={<Icon name={offline ? 'wifi' : 'tool'} className="size-28" />}
      title={
        offline
          ? tr('Você está sem internet', 'You are offline')
          : tr('Algo deu errado', 'Something went wrong')
      }
      text={
        offline
          ? tr('Confira a conexão e tente de novo.', 'Check your connection and try again.')
          : tr(
              'Seus dados estão guardados. Tente de novo em instantes.',
              'Your data is safe. Try again in a moment.',
            )
      }
    >
      <Button onClick={() => window.location.reload()}>{tr('Tentar de novo', 'Try again')}</Button>
    </Message>
  );
}
