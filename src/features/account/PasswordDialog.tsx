import { useState, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useSession } from '../../app/session';
import { Alert } from '../../components/Alert';
import { Button } from '../../components/Button';
import { Dialog } from '../../components/Dialog';
import { Field } from '../../components/Field';
import { useToast } from '../../components/useToast';
import { tr } from '../../lib/i18n';
import { authErrorMessage } from '../auth/authErrors';
import { loadSupabase } from '../auth/client';
import { clearPasswords, parseForm, type FieldErrors } from '../auth/form';
import { PasswordRules } from '../auth/PasswordRules';
import { changePasswordSchema } from '../auth/schemas';
import { verifiedFactor, verifyCode } from '../mfa/mfa';
import { CodeField } from '../mfa/CodeField';

/** Trocar a senha (pede a atual) ou criar a primeira, para quem entrou pelo Google. */
export function PasswordDialog({
  hasPassword,
  onForgot,
  onClose,
}: {
  hasPassword: boolean;
  onForgot: () => void;
  onClose: () => void;
}) {
  const { session } = useSession();
  const factor = session && verifiedFactor(session);
  const client = useQueryClient();
  const toast = useToast();
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [failure, setFailure] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const parsed = parseForm(changePasswordSchema({ current: hasPassword, code: !!factor }), form);
    setErrors(parsed.errors ?? {});
    setFailure(undefined);
    if (!parsed.data) return;
    setBusy(true);
    try {
      const { auth } = await loadSupabase();
      if (factor) await verifyCode(factor.id, parsed.data.code);
      // Quem confere a senha atual é o servidor.
      const { error } = await auth.updateUser({
        password: parsed.data.password,
        ...(hasPassword && { current_password: parsed.data.current }),
      });
      if (error) throw error;
      // A senha já mudou: se sair dos outros aparelhos falhar, avisa sem desfazer.
      const others = await auth.signOut({ scope: 'others' });
      void client.invalidateQueries({ queryKey: ['has-password'] });
      onClose();
      toast.show(
        others.error
          ? tr(
              'Senha salva, mas não deu para sair dos outros aparelhos.',
              "Password saved, but we couldn't sign out your other devices.",
            )
          : tr(
              'Senha salva. Saímos dos seus outros aparelhos.',
              'Password saved. Your other devices were signed out.',
            ),
      );
    } catch (e) {
      clearPasswords(form);
      setPassword('');
      setFailure(authErrorMessage(e));
      setBusy(false);
    }
  }

  return (
    <Dialog
      title={
        hasPassword ? tr('Trocar senha', 'Change password') : tr('Criar senha', 'Create a password')
      }
      onClose={onClose}
    >
      <form noValidate onSubmit={submit} className="flex flex-col gap-4">
        {failure && <Alert tone="error">{failure}</Alert>}
        {hasPassword && (
          <Field
            data-autofocus
            label={tr('Senha atual', 'Current password')}
            name="current"
            type="password"
            autoComplete="current-password"
            error={errors.current}
            aside={
              <button
                type="button"
                onClick={onForgot}
                className="text-sm font-medium text-primary hover:underline"
              >
                {tr('Esqueci minha senha', 'I forgot my password')}
              </button>
            }
          />
        )}
        <Field
          label={tr('Nova senha', 'New password')}
          name="password"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={errors.password}
        />
        <PasswordRules password={password} />
        {factor && <CodeField error={errors.code} />}
        <Button type="submit" busy={busy}>
          {tr('Salvar', 'Save')}
        </Button>
      </form>
    </Dialog>
  );
}
