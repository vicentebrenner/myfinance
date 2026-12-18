import { useState } from 'react';
import { useSession } from '../../app/session';
import { Alert } from '../../components/Alert';
import { Button } from '../../components/Button';
import { Dialog } from '../../components/Dialog';
import { authErrorMessage } from '../auth/authErrors';
import { CodeForm } from './CodeForm';
import { disableMfa, startEnrollment, verifiedFactor, type Enrollment } from './mfa';
import { tr } from '../../lib/i18n';

export function MfaSection() {
  const { session } = useSession();
  const [enrollment, setEnrollment] = useState<Enrollment>();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const factor = session && verifiedFactor(session);

  async function run(action: () => Promise<void>) {
    setError(undefined);
    setBusy(true);
    try {
      await action();
    } catch (e) {
      setError(authErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  if (factor) {
    return (
      <>
        <p className="text-sm">
          <strong>{tr('Ligada.', 'On.')}</strong>
          {tr(
            ' Ao entrar, pedimos o código do seu app autenticador.',
            ' When you sign in, we ask for the code from your authenticator app.',
          )}
        </p>
        <div>
          <Button variant="secondary" onClick={() => setConfirming(true)}>
            {tr('Desligar', 'Turn off')}
          </Button>
        </div>
        {confirming && (
          <Dialog
            title={tr('Desligar verificação', 'Turn off verification')}
            onClose={() => setConfirming(false)}
          >
            <div className="flex flex-col gap-4">
              <p className="text-sm text-muted">
                {tr(
                  'Para entrar, vai bastar a senha ou a conta Google. Você pode ligar de novo depois.',
                  'To sign in, your password or Google account will be enough. You can turn it on again later.',
                )}
              </p>
              {error && <Alert tone="error">{error}</Alert>}
              <div>
                <Button
                  variant="danger"
                  busy={busy}
                  onClick={() =>
                    void run(async () => {
                      await disableMfa(factor.id);
                      setEnrollment(undefined);
                      setConfirming(false);
                    })
                  }
                >
                  {tr('Desligar verificação', 'Turn off verification')}
                </Button>
              </div>
            </div>
          </Dialog>
        )}
      </>
    );
  }

  return (
    <>
      <p className="text-sm text-muted">
        {tr(
          'Além da senha, pede um código do app autenticador do seu celular, como o Google Authenticator.',
          'Besides your password, asks for a code from an authenticator app on your phone, such as Google Authenticator.',
        )}
      </p>
      {error && <Alert tone="error">{error}</Alert>}
      {enrollment ? (
        <>
          <p className="text-sm">
            {tr(
              '1. Leia o QR code com o app autenticador.',
              '1. Scan the QR code with your authenticator app.',
            )}
          </p>
          <img
            src={enrollment.qrCode}
            alt={tr('QR code para o app autenticador', 'QR code for the authenticator app')}
            className="size-48 rounded-md bg-white p-2"
          />
          <p className="text-sm">
            {tr('Está no celular? ', 'On your phone? ')}
            <a href={enrollment.uri} className="text-primary underline">
              {tr('Abrir no app autenticador', 'Open in the authenticator app')}
            </a>
            {tr(' ou digite esta chave nele:', ' or type this key in it:')}
          </p>
          <code className="rounded-md bg-track p-2 text-sm break-all select-all">
            {enrollment.secret}
          </code>
          <p className="text-sm text-muted">
            {tr(
              'Guarde a chave num lugar seguro. Se trocar ou perder o celular, é com ela que você configura o app de novo.',
              'Keep the key somewhere safe. If you change or lose your phone, you need it to set up the app again.',
            )}
          </p>
          <p className="text-sm">
            {tr(
              '2. Digite o código que apareceu no app.',
              '2. Type the code that showed up in the app.',
            )}
          </p>
          <CodeForm
            factorId={enrollment.factorId}
            submitLabel={tr('Ligar verificação', 'Turn on verification')}
          />
        </>
      ) : (
        <div>
          <Button
            variant="secondary"
            busy={busy}
            onClick={() => void run(async () => setEnrollment(await startEnrollment()))}
          >
            {tr('Configurar', 'Set up')}
          </Button>
        </div>
      )}
    </>
  );
}
