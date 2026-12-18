import { useState } from 'react';
import { useSession } from '../../app/session';
import { Alert } from '../../components/Alert';
import { Button } from '../../components/Button';
import { Dialog } from '../../components/Dialog';
import { authErrorMessage } from '../auth/authErrors';
import { CodeForm } from './CodeForm';
import { disableMfa, startEnrollment, verifiedFactor, type Enrollment } from './mfa';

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
          <strong>Ligada.</strong> Ao entrar, pedimos o código do seu app autenticador.
        </p>
        <div>
          <Button variant="secondary" onClick={() => setConfirming(true)}>
            Desligar
          </Button>
        </div>
        {confirming && (
          <Dialog title="Desligar verificação" onClose={() => setConfirming(false)}>
            <div className="flex flex-col gap-4">
              <p className="text-sm text-muted">
                Para entrar, vai bastar a senha ou a conta Google. Você pode ligar de novo depois.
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
                  Desligar verificação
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
        Além da senha, pede um código do app autenticador do seu celular, como o Google
        Authenticator.
      </p>
      {error && <Alert tone="error">{error}</Alert>}
      {enrollment ? (
        <>
          <p className="text-sm">1. Leia o QR code com o app autenticador.</p>
          <img
            src={enrollment.qrCode}
            alt="QR code para o app autenticador"
            className="size-48 rounded-md bg-white p-2"
          />
          <p className="text-sm">
            Está no celular?{' '}
            <a href={enrollment.uri} className="text-primary underline">
              Abrir no app autenticador
            </a>{' '}
            ou digite esta chave nele:
          </p>
          <code className="rounded-md bg-track p-2 text-sm break-all select-all">
            {enrollment.secret}
          </code>
          <p className="text-sm text-muted">
            Guarde a chave num lugar seguro. Se trocar ou perder o celular, é com ela que você
            configura o app de novo.
          </p>
          <p className="text-sm">2. Digite o código que apareceu no app.</p>
          <CodeForm factorId={enrollment.factorId} submitLabel="Ligar verificação" />
        </>
      ) : (
        <div>
          <Button
            variant="secondary"
            busy={busy}
            onClick={() => void run(async () => setEnrollment(await startEnrollment()))}
          >
            Configurar
          </Button>
        </div>
      )}
    </>
  );
}
