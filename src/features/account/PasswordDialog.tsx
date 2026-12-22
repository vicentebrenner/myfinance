import { useState, type FormEvent } from 'react';
import { Alert } from '../../components/Alert';
import { Button } from '../../components/Button';
import { Dialog } from '../../components/Dialog';
import { Field } from '../../components/Field';
import { useToast } from '../../components/useToast';
import { changePassword } from '../../lib/auth';
import { tr } from '../../lib/i18n';
import { authErrorMessage } from '../auth/authErrors';
import { clearPasswords, parseForm, type FieldErrors } from '../auth/form';
import { PasswordRules } from '../auth/PasswordRules';
import { changePasswordSchema } from '../auth/schemas';

/** Trocar a senha. Quem entrou pelo Google cria a primeira pelo link do e-mail. */
export function PasswordDialog({
  onForgot,
  onClose,
}: {
  onForgot: () => void;
  onClose: () => void;
}) {
  const toast = useToast();
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [failure, setFailure] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const parsed = parseForm(changePasswordSchema, form);
    setErrors(parsed.errors ?? {});
    setFailure(undefined);
    if (!parsed.data) return;
    setBusy(true);
    try {
      await changePassword(parsed.data.current, parsed.data.password);
      onClose();
      toast.show(
        tr(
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
    <Dialog title={tr('Trocar senha', 'Change password')} onClose={onClose}>
      <form noValidate onSubmit={submit} className="flex flex-col gap-4">
        {failure && <Alert tone="error">{failure}</Alert>}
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
        <Button type="submit" busy={busy}>
          {tr('Salvar', 'Save')}
        </Button>
      </form>
    </Dialog>
  );
}
