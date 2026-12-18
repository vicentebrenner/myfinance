import { useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router';
import { useSession } from '../app/session';
import type { ThemePref } from '../app/theme';
import { ThemeToggle } from '../app/ThemeToggle';
import { Alert } from '../components/Alert';
import { Button } from '../components/Button';
import { Field } from '../components/Field';
import { ExportSection } from '../features/export/ExportSection';
import { DeleteAccountDialog } from '../features/account/DeleteAccountDialog';
import { authErrorMessage } from '../features/auth/authErrors';
import { signOutAndLeave } from '../features/auth/client';
import { MfaSection } from '../features/mfa/MfaSection';
import { useProfile, useUpdateProfile } from '../features/profile/useProfile';

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-5">
      <h2 className="text-lg font-semibold">{title}</h2>
      {children}
    </section>
  );
}

export function Settings() {
  const user = useSession().session?.user;
  const email = user?.email;
  const profile = useProfile();
  const update = useUpdateProfile();
  const [notice, setNotice] = useState<string>();
  const [nameError, setNameError] = useState<string>();
  const [saveError, setSaveError] = useState<string>();
  const [accountError, setAccountError] = useState<string>();

  function signOut(scope: 'local' | 'global') {
    setAccountError(undefined);
    signOutAndLeave(scope).catch((e: unknown) => setAccountError(authErrorMessage(e)));
  }

  async function saveName(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = String(new FormData(event.currentTarget).get('displayName') ?? '').trim();
    if (!name || name.length > 60) {
      setNameError('Use de 1 a 60 caracteres.');
      return;
    }
    setNameError(undefined);
    setNotice(undefined);
    setSaveError(undefined);
    await update.mutateAsync({ display_name: name }).then(
      () => setNotice('Nome salvo.'),
      (e: unknown) => setSaveError(authErrorMessage(e)),
    );
  }

  function saveTheme(theme: ThemePref) {
    setNotice(undefined);
    setSaveError(undefined);
    update.mutate(
      { theme },
      {
        onSuccess: () => setNotice('Tema salvo.'),
        onError: (e) => setSaveError(`O tema não foi salvo na conta. ${authErrorMessage(e)}`),
      },
    );
  }

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-5 px-5 py-8">
      <h1 className="text-2xl font-semibold">Configurações</h1>
      {notice && <Alert tone="success">{notice}</Alert>}
      {saveError && <Alert tone="error">{saveError}</Alert>}

      <Section title="Perfil">
        {profile.isPending ? (
          <div aria-busy="true" className="h-10 animate-pulse rounded bg-track" />
        ) : profile.isError ? (
          <Alert tone="error">
            {authErrorMessage(profile.error)}{' '}
            <button type="button" className="underline" onClick={() => profile.refetch()}>
              Tentar de novo
            </button>
          </Alert>
        ) : (
          <form onSubmit={saveName} noValidate className="flex flex-col gap-4">
            <Field
              label="Nome"
              name="displayName"
              maxLength={60}
              defaultValue={profile.data.display_name ?? ''}
              error={nameError}
            />
            {email && <Field label="E-mail" name="email" value={email} readOnly />}
            <div>
              <Button type="submit" busy={update.isPending}>
                Salvar nome
              </Button>
            </div>
          </form>
        )}
      </Section>

      <Section title="Aparência">
        <ThemeToggle onChange={saveTheme} />
      </Section>

      <Section title="Categorias">
        <p className="text-sm text-muted">Crie, renomeie, mude a ordem e arquive.</p>
        <Link to="/mais/categorias" className="text-primary underline">
          Categorias
        </Link>
      </Section>

      <Section title="Histórico">
        <p className="text-sm text-muted">Meses anteriores, saldo acumulado e fechamento do mês.</p>
        <Link to="/historico" className="text-primary underline">
          Histórico
        </Link>
      </Section>

      <Section title="Próximos meses">
        <p className="text-sm text-muted">
          Quanto deve sobrar nos próximos seis meses e o que vai terminar.
        </p>
        <Link to="/proximos-meses" className="text-primary underline">
          Próximos meses
        </Link>
      </Section>

      <Section title="Fixos">
        <p className="text-sm text-muted">Contas, assinaturas e parcelados de todo mês.</p>
        <Link to="/fixos" className="text-primary underline">
          Fixos
        </Link>
      </Section>

      <Section title="Orçamento">
        <p className="text-sm text-muted">Teto de gasto por categoria em cada mês.</p>
        <Link to="/orcamento" className="text-primary underline">
          Orçamento
        </Link>
      </Section>

      <Section title="Receitas">
        <p className="text-sm text-muted">Salário e outras entradas que se repetem todo mês.</p>
        <Link to="/receitas" className="text-primary underline">
          Receitas
        </Link>
      </Section>

      <Section title="Exportar">
        <ExportSection />
      </Section>

      {user && !user.is_anonymous && (
        <Section title="Verificação em duas etapas">
          <MfaSection />
        </Section>
      )}

      <Section title="Conta">
        {accountError && <Alert tone="error">{accountError}</Alert>}
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => signOut('local')}>
            Sair
          </Button>
          <Button variant="secondary" onClick={() => signOut('global')}>
            Sair de todos os dispositivos
          </Button>
          <DeleteAccountDialog />
        </div>
      </Section>

      <nav aria-label="Documentos" className="flex gap-4 text-sm">
        <Link to="/privacidade" className="text-primary">
          Privacidade
        </Link>
        <Link to="/termos" className="text-primary">
          Termos
        </Link>
      </nav>
    </main>
  );
}
