import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '../../components/Button';
import { useToast } from '../../components/useToast';
import { errorMessage } from '../../lib/errors';
import { tr } from '../../lib/i18n';
import { pushState, turnOff, turnOn, type PushState } from './device';

const HELP: Partial<Record<PushState, string>> = {
  install: tr(
    'No iPhone, adicione o MyFinance à Tela de Início e ative por lá.',
    'On iPhone, add MyFinance to your Home Screen and turn this on from there.',
  ),
  blocked: tr(
    'Bloqueados. Libere as notificações nas permissões do site.',
    "Blocked. Allow notifications in this site's permissions.",
  ),
  unsupported: tr('Este navegador não recebe avisos.', "This browser can't receive alerts."),
};

export function PushToggle() {
  const client = useQueryClient();
  const toast = useToast();
  const state = useQuery({ queryKey: ['push-state'], queryFn: pushState, staleTime: 0 }).data;
  const change = useMutation({
    mutationFn: async () => {
      if (state !== 'on') return turnOn();
      await turnOff();
      return 'off' as const;
    },
    onSuccess: (next) => {
      if (next === 'on') toast.show(tr('Avisos ativados.', 'Alerts turned on.'));
      if (next === 'off' && state === 'on')
        toast.show(tr('Avisos desativados.', 'Alerts turned off.'));
    },
    onError: (e) => toast.show(errorMessage(e)),
    onSettled: () => client.invalidateQueries({ queryKey: ['push-state'] }),
  });

  if (!state) return null;
  if (HELP[state]) return <p className="max-w-64 text-sm text-muted">{HELP[state]}</p>;
  return (
    <Button
      variant={state === 'on' ? 'secondary' : 'soft'}
      busy={change.isPending}
      onClick={() => change.mutate()}
    >
      {state === 'on' ? tr('Desativar', 'Turn off') : tr('Ativar', 'Turn on')}
    </Button>
  );
}
