import { useState, type FormEvent } from 'react';
import { useSession } from '../../app/session';
import { Alert } from '../../components/Alert';
import { Button } from '../../components/Button';
import { Dialog } from '../../components/Dialog';
import { Field } from '../../components/Field';
import { errorMessage } from '../../lib/errors';
import { tr } from '../../lib/i18n';
import { loadSupabase, signOutAndLeave } from '../auth/client';
import { CodeField } from '../mfa/CodeField';
import { codeSchema } from '../mfa/codeSchema';
import { verifiedFactor, verifyCode } from '../mfa/mfa';

const WORD = tr('excluir', 'delete');

/** Pede a senha (conferida no banco); conta sem senha digita uma palavra. Com duas etapas, também o código. */
export function DeleteAccountDialog({
  hasPassword,
  onClose,
}: {
  hasPassword: boolean;
  onClose: () => void;
}) {
  const { session } = useSession();
  const factor = session && verifiedFactor(session);
  const [errors, setErrors] = useState<{ confirm?: string; code?: string }>({});
  const [failure, setFailure] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const confirm = String(data.get('confirm') ?? '');
    const code = codeSchema.safeParse(data.get('code') ?? '');
    const next: typeof errors = {};
    if (hasPassword && !confirm) next.confirm = tr('Digite sua senha.', 'Enter your password.');
    if (!hasPassword && confirm.trim().toLowerCase() !== WORD)
      next.confirm = tr(`Digite "${WORD}".`, `Type "${WORD}".`);
    if (factor && !code.success) next.code = code.error.issues[0]!.message;
    setErrors(next);
    setFailure(undefined);
    if (Object.keys(next).length > 0) return;
    setBusy(true);
    try {
      const supabase = await loadSupabase();
      if (factor) await verifyCode(factor.id, code.data!);
      const { error } = await supabase.rpc(
        'delete_my_account',
        hasPassword ? { p_password: confirm } : {},
      );
      if (error) throw error;
      await signOutAndLeave();
    } catch (e) {
      setFailure(errorMessage(e));
      setBusy(false);
    }
  }

  return (
    <Dialog title={tr('Excluir conta', 'Delete account')} onClose={onClose}>
      <form noValidate onSubmit={submit} className="flex flex-col gap-4">
        <p>
          {tr(
            'Isso apaga sua conta e todos os seus dados para sempre. Não dá para desfazer.',
            "This deletes your account and all your data forever. It can't be undone.",
          )}
        </p>
        {failure && <Alert tone="error">{failure}</Alert>}
        <Field
          data-autofocus
          label={
            hasPassword
              ? tr('Sua senha', 'Your password')
              : tr(`Digite "${WORD}" para confirmar`, `Type "${WORD}" to confirm`)
          }
          name="confirm"
          type={hasPassword ? 'password' : 'text'}
          autoComplete={hasPassword ? 'current-password' : 'off'}
          error={errors.confirm}
        />
        {factor && <CodeField error={errors.code} />}
        <div className="flex gap-2 [&>*]:flex-1">
          <Button variant="secondary" onClick={onClose}>
            {tr('Cancelar', 'Cancel')}
          </Button>
          <Button type="submit" variant="danger" busy={busy}>
            {tr('Excluir para sempre', 'Delete forever')}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
