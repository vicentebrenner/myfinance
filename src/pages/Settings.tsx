import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router';
import { useSession } from '../app/session';
import { ThemeToggle } from '../app/ThemeToggle';
import { Alert } from '../components/Alert';
import { Button } from '../components/Button';
import { buttonClass } from '../components/buttonClass';
import { Card } from '../components/Card';
import { Field } from '../components/Field';
import { Icon, type IconName } from '../components/Icon';
import { Page } from '../components/Page';
import { QueryStatus } from '../components/QueryStatus';
import { Select } from '../components/Select';
import { useToast } from '../components/useToast';
import { DeleteAccountDialog } from '../features/account/DeleteAccountDialog';
import { PasswordDialog } from '../features/account/PasswordDialog';
import { useHasPassword } from '../features/account/useHasPassword';
import { authErrorMessage } from '../features/auth/authErrors';
import { appUrl, loadSupabase, signOutAndLeave } from '../features/auth/client';
import { ForgotPasswordDialog } from '../features/auth/ForgotPasswordDialog';
import { parseForm, type FieldErrors } from '../features/auth/form';
import { profileSchema } from '../features/auth/schemas';
import { ExportDialog } from '../features/export/ExportDialog';
import { useLastImport, useUndoImport } from '../features/import/api';
import { ImportDialog } from '../features/import/ImportDialog';
import { MfaSection } from '../features/mfa/MfaSection';
import { LangToggle } from '../features/profile/LangToggle';
import { useProfile, useUpdateProfile, type Profile } from '../features/profile/useProfile';
import { PushToggle } from '../features/push/PushToggle';
import { formatDate } from '../lib/dates';
import { errorMessage } from '../lib/errors';
import { tr } from '../lib/i18n';
import { CURRENCIES, currency, switchCurrency, type Currency } from '../lib/money';

const GROUPS: { id: string; icon: IconName; title: string }[] = [
  { id: 'perfil', icon: 'user', title: tr('Perfil e segurança', 'Profile and security') },
  { id: 'preferencias', icon: 'gear', title: tr('Preferências', 'Preferences') },
  { id: 'categorias', icon: 'tag', title: tr('Categorias', 'Categories') },
  { id: 'dados', icon: 'download', title: tr('Seus dados', 'Your data') },
  { id: 'conta', icon: 'shield', title: tr('Conta', 'Account') },
];

const CURRENCY_NAMES: Record<Currency, string> = {
  BRL: tr('Real (R$)', 'Brazilian real (R$)'),
  USD: tr('Dólar (US$)', 'US dollar ($)'),
  EUR: 'Euro (€)',
  GBP: tr('Libra (£)', 'Pound (£)'),
};

function Group({ id, children }: { id: string; children: ReactNode }) {
  const { title } = GROUPS.find((g) => g.id === id)!;
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-20">
      <h2 id={`${id}-title`} className="mb-2 px-1 text-lg font-semibold">
        {title}
      </h2>
      <Card as="div" className="divide-y divide-border/70 py-1!">
        {children}
      </Card>
    </section>
  );
}

function Row({ title, text, children }: { title: string; text?: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 py-4 sm:gap-x-6">
      <div className="min-w-min flex-1 sm:min-w-48">
        <h3 className="font-medium">{title}</h3>
        {text && <p className="text-sm text-muted">{text}</p>}
      </div>
      {children}
    </div>
  );
}

type Open = 'password' | 'forgot' | 'import' | 'export' | 'delete';

export function Settings() {
  const user = useSession().session?.user;
  const demo = !!user?.is_anonymous;
  const profile = useProfile();
  const update = useUpdateProfile();
  const hasPassword = useHasPassword();
  const toast = useToast();
  const { hash } = useLocation();
  const [params, setParams] = useSearchParams();
  // A página pública de exclusão traz direto para a confirmação.
  const [open, setOpen] = useState<Open | undefined>(
    params.has('excluir') && !demo ? 'delete' : undefined,
  );
  const ready = !profile.isPending;

  useEffect(() => {
    if (ready && hash) document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [ready, hash]);

  const close = () => {
    setOpen(undefined);
    if (params.has('excluir')) setParams({}, { replace: true });
  };

  function signOut(scope: 'local' | 'global') {
    signOutAndLeave(scope).catch((e: unknown) => toast.show(authErrorMessage(e)));
  }

  return (
    <Page title={tr('Configurações', 'Settings')}>
      <div className="grid items-start gap-8 lg:grid-cols-[15rem_minmax(0,1fr)]">
        <nav
          aria-label={tr('Seções', 'Sections')}
          className="sticky top-20 hidden flex-col gap-1 lg:flex"
        >
          {GROUPS.map((g) => (
            <a
              key={g.id}
              href={`#${g.id}`}
              className="flex min-h-11 items-center gap-3 rounded-xl px-3 font-medium text-muted hover:bg-fill hover:text-text"
            >
              <Icon name={g.icon} />
              {g.title}
            </a>
          ))}
        </nav>

        <div className="flex min-w-0 flex-col gap-8">
          <Group id="perfil">
            <div className="py-4">
              <QueryStatus query={profile}>
                {profile.data && (
                  <ProfileForm
                    profile={profile.data}
                    email={user?.email}
                    emailHint={
                      hasPassword === false
                        ? tr('É o e-mail da sua conta Google.', "It's your Google account email.")
                        : undefined
                    }
                  />
                )}
              </QueryStatus>
            </div>
            {!demo && (
              <>
                <Row title={tr('Senha', 'Password')}>
                  <Button
                    variant="soft"
                    disabled={hasPassword === undefined}
                    onClick={() => setOpen('password')}
                  >
                    {hasPassword === false
                      ? tr('Criar senha', 'Create a password')
                      : tr('Trocar senha', 'Change password')}
                  </Button>
                </Row>
                <div className="flex flex-col gap-3 py-4">
                  <h3 className="font-medium">
                    {tr('Verificação em duas etapas', 'Two-step verification')}
                  </h3>
                  <MfaSection />
                </div>
              </>
            )}
          </Group>

          <Group id="preferencias">
            <Row title={tr('Tema', 'Theme')}>
              <ThemeToggle
                onChange={(theme) =>
                  update.mutate(
                    { theme },
                    {
                      onError: (e) =>
                        toast.show(
                          tr(
                            `O tema não foi salvo na conta. ${errorMessage(e)}`,
                            `The theme wasn't saved to your account. ${errorMessage(e)}`,
                          ),
                        ),
                    },
                  )
                }
              />
            </Row>
            {!demo && (
              <Row
                title={tr('Avisos neste aparelho', 'Alerts on this device')}
                text={tr(
                  'De manhã, se uma conta estiver para vencer ou um orçamento perto do limite.',
                  'In the morning, if a bill is almost due or a budget is close to its limit.',
                )}
              >
                <PushToggle />
              </Row>
            )}
            <Row title={tr('Idioma', 'Language')}>
              <LangToggle save />
            </Row>
            <Row
              title={tr('Moeda', 'Currency')}
              text={tr(
                'Muda só o símbolo e o formato. Os valores não são convertidos.',
                'Only changes the symbol and format. Amounts are not converted.',
              )}
            >
              <div className="w-36 sm:w-56 [&_label]:sr-only">
                <Select
                  label={tr('Moeda', 'Currency')}
                  value={currency}
                  disabled={update.isPending}
                  onChange={(e) => {
                    const next = e.target.value as Currency;
                    update.mutate(
                      { currency: next },
                      {
                        onSuccess: () => switchCurrency(next),
                        onError: (error) => toast.show(errorMessage(error)),
                      },
                    );
                  }}
                >
                  {CURRENCIES.map((c) => (
                    <option key={c} value={c}>
                      {CURRENCY_NAMES[c]}
                    </option>
                  ))}
                </Select>
              </div>
            </Row>
          </Group>

          <Group id="categorias">
            <Row
              title={tr('Suas categorias', 'Your categories')}
              text={tr(
                'Nomes, cores, ícones e a ordem em que aparecem.',
                'Names, colors, icons and the order they show up in.',
              )}
            >
              <Link to="/configuracoes/categorias" className={buttonClass('soft')}>
                {tr('Organizar', 'Organize')}
              </Link>
            </Row>
          </Group>

          <Group id="dados">
            <Row
              title={tr('Importar planilha', 'Import a spreadsheet')}
              text={tr(
                'Traga seus gastos de um CSV ou Excel, ou restaure um backup.',
                'Bring your expenses from a CSV or Excel file, or restore a backup.',
              )}
            >
              <Button variant="soft" icon="upload" onClick={() => setOpen('import')}>
                {tr('Importar', 'Import')}
              </Button>
            </Row>
            <LastImport />
            <Row
              title={tr('Exportar dados', 'Export data')}
              text={tr(
                'Baixe tudo em Excel ou um backup completo.',
                'Download everything in Excel or a full backup.',
              )}
            >
              <Button variant="soft" icon="download" onClick={() => setOpen('export')}>
                {tr('Exportar', 'Export')}
              </Button>
            </Row>
          </Group>

          <Group id="conta">
            <Row title={tr('Sair deste aparelho', 'Sign out of this device')}>
              <Button variant="secondary" icon="logout" onClick={() => signOut('local')}>
                {tr('Sair', 'Sign out')}
              </Button>
            </Row>
            <Row
              title={tr('Sair de todos os aparelhos', 'Sign out of all devices')}
              text={tr(
                'Use se perdeu o celular ou entrou num computador que não é seu.',
                "Use it if you lost your phone or signed in on a computer that isn't yours.",
              )}
            >
              <Button variant="secondary" onClick={() => signOut('global')}>
                {tr('Sair de todos', 'Sign out of all')}
              </Button>
            </Row>
            <Row title={tr('Documentos', 'Documents')}>
              <div className="flex gap-2">
                <Link to="/privacidade" className={buttonClass('secondary')}>
                  {tr('Privacidade', 'Privacy')}
                </Link>
                <Link to="/termos" className={buttonClass('secondary')}>
                  {tr('Termos', 'Terms')}
                </Link>
              </div>
            </Row>
            {!demo && (
              <Row
                title={tr('Excluir conta', 'Delete account')}
                text={tr(
                  'Apaga a conta e todos os dados para sempre.',
                  'Deletes your account and all your data forever.',
                )}
              >
                <Button
                  variant="plain"
                  className="text-danger!"
                  disabled={hasPassword === undefined}
                  onClick={() => setOpen('delete')}
                >
                  {tr('Excluir conta', 'Delete account')}
                </Button>
              </Row>
            )}
          </Group>
        </div>
      </div>

      {open === 'password' && (
        <PasswordDialog
          hasPassword={hasPassword !== false}
          onForgot={() => setOpen('forgot')}
          onClose={close}
        />
      )}
      {open === 'forgot' && <ForgotPasswordDialog email={user?.email ?? ''} onClose={close} />}
      {open === 'import' && <ImportDialog onClose={close} />}
      {open === 'export' && <ExportDialog onClose={close} />}
      {open === 'delete' && hasPassword !== undefined && (
        <DeleteAccountDialog hasPassword={hasPassword} onClose={close} />
      )}
    </Page>
  );
}

/** Nome e e-mail num botão só. Trocar o e-mail só vale depois de confirmar pelos links. */
function ProfileForm({
  profile,
  email,
  emailHint,
}: {
  profile: Profile;
  email: string | undefined;
  /** Com aviso, o e-mail é só leitura (conta que entra pelo Google). */
  emailHint: string | undefined;
}) {
  const update = useUpdateProfile();
  const toast = useToast();
  const [errors, setErrors] = useState<FieldErrors>({});
  const [failure, setFailure] = useState<string>();
  const [notice, setNotice] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [changed, setChanged] = useState(false);

  function check(form: HTMLFormElement) {
    const data = new FormData(form);
    setChanged(
      data.get('displayName') !== (profile.display_name ?? '') ||
        (!!email && data.get('email') !== email),
    );
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const parsed = parseForm(
      email ? profileSchema : profileSchema.pick({ displayName: true }),
      form,
    );
    setErrors(parsed.errors ?? {});
    setFailure(undefined);
    setNotice(undefined);
    if (!parsed.data) return;
    const next = email && String(new FormData(form).get('email')).trim();
    setBusy(true);
    try {
      await update.mutateAsync({ display_name: parsed.data.displayName });
      if (next && next.toLowerCase() !== email?.toLowerCase()) {
        const { auth } = await loadSupabase();
        const { error } = await auth.updateUser(
          { email: next },
          { emailRedirectTo: appUrl('/auth/callback') },
        );
        if (error) throw error;
        setNotice(
          tr(
            `Para trocar o e-mail, confirme pelos links que enviamos para ${email} e ${next}.`,
            `To change your email, confirm it through the links we sent to ${email} and ${next}.`,
          ),
        );
      } else toast.show(tr('Salvo.', 'Saved.'));
      setChanged(false);
    } catch (e) {
      setFailure(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={submit}
      onInput={(e) => check(e.currentTarget)}
      noValidate
      className="flex flex-col gap-4"
    >
      {failure && <Alert tone="error">{failure}</Alert>}
      {notice && <Alert tone="success">{notice}</Alert>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label={tr('Nome', 'Name')}
          name="displayName"
          maxLength={60}
          autoComplete="given-name"
          defaultValue={profile.display_name ?? ''}
          error={errors.displayName}
        />
        {email && (
          <Field
            label={tr('E-mail', 'Email')}
            name="email"
            type="email"
            autoComplete="email"
            defaultValue={email}
            readOnly={!!emailHint}
            hint={emailHint}
            error={errors.email}
          />
        )}
      </div>
      {(changed || busy) && (
        <Button type="submit" busy={busy} className="self-start">
          {tr('Salvar', 'Save')}
        </Button>
      )}
    </form>
  );
}

/** A última importação, com o botão de desfazer. Some quando não há o que desfazer. */
function LastImport() {
  const last = useLastImport().data;
  const undo = useUndoImport();
  const toast = useToast();
  if (!last) return null;
  const day = formatDate(last.at.slice(0, 10));
  return (
    <Row
      title={tr('Última importação', 'Last import')}
      text={tr(`${last.count} lançamentos em ${day}`, `${last.count} transactions on ${day}`)}
    >
      <Button
        variant="secondary"
        icon="restore"
        busy={undo.isPending}
        onClick={() =>
          undo.mutate(last.importId, {
            onSuccess: () => toast.show(tr('Importação desfeita.', 'Import undone.')),
            onError: (e) => toast.show(errorMessage(e)),
          })
        }
      >
        {tr('Desfazer', 'Undo')}
      </Button>
    </Row>
  );
}
