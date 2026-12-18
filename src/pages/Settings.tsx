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
import { LangToggle } from '../features/profile/LangToggle';
import { useProfile, useUpdateProfile } from '../features/profile/useProfile';
import { tr } from '../lib/i18n';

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
      setNameError(tr('Use de 1 a 60 caracteres.', 'Use 1 to 60 characters.'));
      return;
    }
    setNameError(undefined);
    setNotice(undefined);
    setSaveError(undefined);
    await update.mutateAsync({ display_name: name }).then(
      () => setNotice(tr('Nome salvo.', 'Name saved.')),
      (e: unknown) => setSaveError(authErrorMessage(e)),
    );
  }

  function saveTheme(theme: ThemePref) {
    setNotice(undefined);
    setSaveError(undefined);
    update.mutate(
      { theme },
      {
        onSuccess: () => setNotice(tr('Tema salvo.', 'Theme saved.')),
        onError: (e) =>
          setSaveError(
            tr(
              `O tema não foi salvo na conta. ${authErrorMessage(e)}`,
              `The theme wasn't saved to your account. ${authErrorMessage(e)}`,
            ),
          ),
      },
    );
  }

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-5 px-5 py-8">
      <h1 className="text-2xl font-semibold">{tr('Configurações', 'Settings')}</h1>
      {notice && <Alert tone="success">{notice}</Alert>}
      {saveError && <Alert tone="error">{saveError}</Alert>}

      <Section title={tr('Perfil', 'Profile')}>
        {profile.isPending ? (
          <div aria-busy="true" className="h-10 animate-pulse rounded bg-track" />
        ) : profile.isError ? (
          <Alert tone="error">
            {authErrorMessage(profile.error)}{' '}
            <button type="button" className="underline" onClick={() => profile.refetch()}>
              {tr('Tentar de novo', 'Try again')}
            </button>
          </Alert>
        ) : (
          <form onSubmit={saveName} noValidate className="flex flex-col gap-4">
            <Field
              label={tr('Nome', 'Name')}
              name="displayName"
              maxLength={60}
              defaultValue={profile.data.display_name ?? ''}
              error={nameError}
            />
            {email && <Field label={tr('E-mail', 'Email')} name="email" value={email} readOnly />}
            <div>
              <Button type="submit" busy={update.isPending}>
                {tr('Salvar nome', 'Save name')}
              </Button>
            </div>
          </form>
        )}
      </Section>

      <Section title={tr('Aparência', 'Appearance')}>
        <ThemeToggle onChange={saveTheme} />
      </Section>

      <Section title={tr('Idioma', 'Language')}>
        <LangToggle />
      </Section>

      <Section title={tr('Categorias', 'Categories')}>
        <p className="text-sm text-muted">
          {tr('Crie, renomeie, mude a ordem e arquive.', 'Create, rename, reorder and archive.')}
        </p>
        <Link to="/mais/categorias" className="text-primary underline">
          {tr('Categorias', 'Categories')}
        </Link>
      </Section>

      <Section title={tr('Histórico', 'History')}>
        <p className="text-sm text-muted">
          {tr(
            'Meses anteriores, saldo acumulado e fechamento do mês.',
            'Previous months, accumulated balance and month closing.',
          )}
        </p>
        <Link to="/historico" className="text-primary underline">
          {tr('Histórico', 'History')}
        </Link>
      </Section>

      <Section title={tr('Próximos meses', 'Next months')}>
        <p className="text-sm text-muted">
          {tr(
            'Quanto deve sobrar nos próximos seis meses e o que vai terminar.',
            'How much should be left over the next six months and what is about to end.',
          )}
        </p>
        <Link to="/proximos-meses" className="text-primary underline">
          {tr('Próximos meses', 'Next months')}
        </Link>
      </Section>

      <Section title={tr('Fixos', 'Fixed expenses')}>
        <p className="text-sm text-muted">
          {tr(
            'Contas, assinaturas e parcelados de todo mês.',
            'Bills, subscriptions and installments you pay every month.',
          )}
        </p>
        <Link to="/fixos" className="text-primary underline">
          {tr('Fixos', 'Fixed expenses')}
        </Link>
      </Section>

      <Section title={tr('Orçamento', 'Budget')}>
        <p className="text-sm text-muted">
          {tr(
            'Teto de gasto por categoria em cada mês.',
            'Spending limit by category for each month.',
          )}
        </p>
        <Link to="/orcamento" className="text-primary underline">
          {tr('Orçamento', 'Budget')}
        </Link>
      </Section>

      <Section title={tr('Receitas', 'Income')}>
        <p className="text-sm text-muted">
          {tr(
            'Salário e outras entradas que se repetem todo mês.',
            'Salary and other income that repeats every month.',
          )}
        </p>
        <Link to="/receitas" className="text-primary underline">
          {tr('Receitas', 'Income')}
        </Link>
      </Section>

      <Section title={tr('Exportar', 'Export')}>
        <ExportSection />
      </Section>

      {user && !user.is_anonymous && (
        <Section title={tr('Verificação em duas etapas', 'Two-step verification')}>
          <MfaSection />
        </Section>
      )}

      <Section title={tr('Conta', 'Account')}>
        {accountError && <Alert tone="error">{accountError}</Alert>}
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => signOut('local')}>
            {tr('Sair', 'Sign out')}
          </Button>
          <Button variant="secondary" onClick={() => signOut('global')}>
            {tr('Sair de todos os dispositivos', 'Sign out of all devices')}
          </Button>
          <DeleteAccountDialog />
        </div>
      </Section>

      <nav aria-label={tr('Documentos', 'Documents')} className="flex gap-4 text-sm">
        <Link to="/privacidade" className="text-primary">
          {tr('Privacidade', 'Privacy')}
        </Link>
        <Link to="/termos" className="text-primary">
          {tr('Termos', 'Terms')}
        </Link>
      </nav>
    </main>
  );
}
