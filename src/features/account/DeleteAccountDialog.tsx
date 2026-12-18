import { useRef, useState } from 'react';
import { Alert } from '../../components/Alert';
import { Button } from '../../components/Button';
import { Field } from '../../components/Field';
import { authErrorMessage } from '../auth/authErrors';
import { loadSupabase, signOutAndLeave } from '../auth/client';
import { tr } from '../../lib/i18n';

const WORD = tr('EXCLUIR', 'DELETE');

/** `<dialog>` nativo: prende o foco e fecha com Esc. */
export function DeleteAccountDialog() {
  const ref = useRef<HTMLDialogElement>(null);
  const [typed, setTyped] = useState('');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function confirm() {
    setBusy(true);
    setError(undefined);
    try {
      const supabase = await loadSupabase();
      const { error } = await supabase.rpc('delete_my_account');
      if (error) throw error;
      await signOutAndLeave();
    } catch (e) {
      setError(authErrorMessage(e));
      setBusy(false);
    }
  }

  return (
    <>
      <Button variant="danger" onClick={() => ref.current?.showModal()}>
        {tr('Excluir conta', 'Delete account')}
      </Button>
      <dialog
        ref={ref}
        aria-labelledby="delete-title"
        onClose={() => setTyped('')}
        className="m-auto max-w-sm rounded-lg border border-border bg-surface p-5 text-text backdrop:bg-black/50"
      >
        <h2 id="delete-title" className="text-lg font-semibold">
          {tr('Excluir conta', 'Delete account')}
        </h2>
        <p className="mt-2 text-sm text-muted">
          {tr(
            'Isso apaga sua conta e todos os seus dados para sempre. Não dá para desfazer.',
            "This deletes your account and all your data forever. It can't be undone.",
          )}
        </p>
        <div className="mt-4 flex flex-col gap-4">
          {error && <Alert tone="error">{error}</Alert>}
          <Field
            label={tr(`Digite ${WORD} para confirmar`, `Type ${WORD} to confirm`)}
            name="confirm"
            autoComplete="off"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => ref.current?.close()}>
              {tr('Cancelar', 'Cancel')}
            </Button>
            <Button variant="danger" busy={busy} disabled={typed !== WORD} onClick={confirm}>
              {tr('Excluir definitivamente', 'Delete permanently')}
            </Button>
          </div>
        </div>
      </dialog>
    </>
  );
}
