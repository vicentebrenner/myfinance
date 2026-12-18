import { ContactLink, LegalPage, type LegalSection } from '../features/legal/LegalPage';
import { tr } from '../lib/i18n';

const SECTIONS: LegalSection[] = [
  {
    id: 'servico',
    title: tr('O que é o serviço', 'What the service is'),
    content: (
      <>
        <p>
          {tr(
            'O MyFinance é um projeto pessoal, gratuito e sem fins lucrativos, para organizar as próprias finanças. Ele não é um banco, não movimenta dinheiro e não dá recomendação de investimento.',
            "MyFinance is a free, non-profit personal project for organizing your own finances. It is not a bank, it doesn't move money and it doesn't give investment advice.",
          )}
        </p>
      </>
    ),
  },
  {
    id: 'conta',
    title: tr('Sua conta', 'Your account'),
    content: (
      <>
        <ul>
          <li>
            {tr(
              'Use um e-mail seu e guarde sua senha com cuidado.',
              'Use your own email and keep your password safe.',
            )}
          </li>
          <li>
            {tr(
              'Você é responsável pelos dados que cadastra e pelas decisões que toma com eles.',
              'You are responsible for the data you enter and for the decisions you make with it.',
            )}
          </li>
          <li>
            {tr(
              'Você pode excluir sua conta a qualquer momento em Configurações.',
              'You can delete your account at any time in Settings.',
            )}
          </li>
        </ul>
      </>
    ),
  },
  {
    id: 'uso',
    title: tr('Uso permitido', 'Acceptable use'),
    content: (
      <>
        <p>
          {tr(
            'Não tente acessar dados de outras pessoas, sobrecarregar o serviço ou usá-lo para algo ilegal. Contas que fizerem isso podem ser encerradas.',
            "Don't try to access other people's data, overload the service or use it for anything illegal. Accounts that do so may be closed.",
          )}
        </p>
      </>
    ),
  },
  {
    id: 'garantia',
    title: tr('Sem garantia', 'No warranty'),
    content: (
      <>
        <p>
          {tr(
            'O serviço é oferecido como está. Fazemos o possível para que funcione bem e mantenha seus dados seguros, mas ele pode ficar fora do ar ou mudar. Se o serviço for encerrado, avisaremos com antecedência para você exportar seus dados.',
            'The service is provided as is. We do our best to keep it working well and your data safe, but it may go offline or change. If the service is shut down, we will give you advance notice so you can export your data.',
          )}
        </p>
      </>
    ),
  },
  {
    id: 'mudancas',
    title: tr('Mudanças nestes termos', 'Changes to these terms'),
    content: (
      <>
        <p>
          {tr(
            'Se os termos mudarem, a data da versão no topo desta página muda junto. Mudanças importantes serão avisadas dentro do app.',
            'If the terms change, the version date at the top of this page changes too. Important changes will be announced in the app.',
          )}
        </p>
      </>
    ),
  },
  {
    id: 'contato',
    title: tr('Contato', 'Contact'),
    content: (
      <>
        <p>
          {tr('Dúvidas: ', 'Questions: ')}
          <ContactLink />
          {tr(
            '. Estes termos seguem a lei brasileira.',
            '. These terms are governed by Brazilian law.',
          )}
        </p>
      </>
    ),
  },
];

export function Terms() {
  return (
    <LegalPage
      title={tr('Termos de Uso', 'Terms of Use')}
      date={tr('18/12/2026', '12/18/2026')}
      intro={
        <>
          <p>
            {tr(
              'Ao criar uma conta no MyFinance, você concorda com estes termos. Eles são curtos de propósito.',
              'By creating a MyFinance account, you agree to these terms. They are short on purpose.',
            )}
          </p>
        </>
      }
      sections={SECTIONS}
    />
  );
}
