import { Link } from 'react-router';
import { useSession } from '../app/session';
import { buttonClass } from '../components/buttonClass';
import { ContactLink } from '../features/legal/LegalPage';
import { LangToggle } from '../features/profile/LangToggle';
import { tr } from '../lib/i18n';

const DIALOG = '/configuracoes?excluir';

const STEPS = [
  tr(
    'Toque em "Excluir minha conta" e entre, se precisar.',
    'Tap "Delete my account" and sign in if needed.',
  ),
  tr(
    'Confirme com sua senha. Se você entra com o Google, digite "excluir".',
    'Confirm with your password. If you sign in with Google, type "delete".',
  ),
  tr('Pronto: a conta é apagada na hora.', "That's it: the account is deleted right away."),
];

const DELETED = [
  tr('Nome, e-mail, senha e preferências', 'Name, email, password and preferences'),
  tr('Lançamentos, receitas e gastos fixos', 'Transactions, income and fixed expenses'),
  tr(
    'Orçamentos, caixinhas, categorias e fechamentos do mês',
    'Budgets, goals, categories and month closings',
  ),
  tr('Avisos ativados nos seus aparelhos', 'Alerts turned on for your devices'),
];

/** Página aberta que a Play Store exige para pedir a exclusão sem ter o app instalado. */
export function DeleteAccount() {
  const signedIn = !!useSession().session;
  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-8 sm:px-6">
      <div className="mb-4 flex justify-end">
        <LangToggle />
      </div>
      <article className="flex flex-col gap-6 rounded-card bg-surface p-6 leading-relaxed shadow-card sm:p-10">
        <header className="flex flex-col gap-2">
          <h1 className="text-3xl font-bold">
            {tr('Excluir conta do MyFinance', 'Delete your MyFinance account')}
          </h1>
          <p className="text-muted">
            {tr(
              'Você mesmo apaga a conta, sem esperar resposta de ninguém. Não dá para desfazer.',
              "You delete the account yourself, without waiting for anyone. It can't be undone.",
            )}
          </p>
        </header>

        <Link
          to={signedIn ? DIALOG : '/entrar'}
          state={signedIn ? undefined : { from: DIALOG }}
          className={`${buttonClass('danger')} self-start max-sm:w-full`}
        >
          {tr('Excluir minha conta', 'Delete my account')}
        </Link>

        <section className="flex flex-col gap-2">
          <h2 className="text-xl font-semibold">{tr('Como funciona', 'How it works')}</h2>
          <ol className="flex list-decimal flex-col gap-1.5 pl-5">
            {STEPS.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </section>

        <section className="flex flex-col gap-2">
          <h2 className="text-xl font-semibold">{tr('O que é apagado', 'What is deleted')}</h2>
          <ul className="flex list-disc flex-col gap-1.5 pl-5">
            {DELETED.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <p>
            {tr(
              'Nada da sua conta fica guardado. Se quiser uma cópia, exporte seus dados em Configurações antes de excluir.',
              'Nothing from your account is kept. If you want a copy, export your data in Settings before deleting.',
            )}
          </p>
        </section>

        <section className="flex flex-col gap-2">
          <h2 className="text-xl font-semibold">{tr('Não consegue entrar?', "Can't sign in?")}</h2>
          <p>
            {tr('Escreva do e-mail da sua conta para ', 'Write from your account email to ')}
            <ContactLink />
            {tr(' pedindo a exclusão.', ' asking for the deletion.')}
          </p>
        </section>
      </article>
    </main>
  );
}
