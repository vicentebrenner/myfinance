import { CONTACT, LegalPage } from '../features/legal/LegalPage';
import { tr } from '../lib/i18n';

export function Terms() {
  return (
    <LegalPage
      title={tr('Termos de Uso', 'Terms of Use')}
      version={tr('17 de dezembro de 2026', 'December 17, 2026')}
    >
      <p>
        {tr(
          'Ao criar uma conta no MyFinance, você concorda com estes termos. Eles são curtos de propósito.',
          'By creating a MyFinance account, you agree to these terms. They are short on purpose.',
        )}
      </p>
      <h2>{tr('O que é o serviço', 'What the service is')}</h2>
      <p>
        {tr(
          'O MyFinance é um projeto pessoal, gratuito e sem fins lucrativos, para organizar as próprias finanças. Ele não é um banco, não movimenta dinheiro e não dá recomendação de investimento.',
          "MyFinance is a free, non-profit personal project for organizing your own finances. It is not a bank, it doesn't move money and it doesn't give investment advice.",
        )}
      </p>
      <h2>{tr('Sua conta', 'Your account')}</h2>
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
      <h2>{tr('Uso permitido', 'Acceptable use')}</h2>
      <p>
        {tr(
          'Não tente acessar dados de outras pessoas, sobrecarregar o serviço ou usá-lo para algo ilegal. Contas que fizerem isso podem ser encerradas.',
          "Don't try to access other people's data, overload the service or use it for anything illegal. Accounts that do so may be closed.",
        )}
      </p>
      <h2>{tr('Sem garantia', 'No warranty')}</h2>
      <p>
        {tr(
          'O serviço é oferecido como está. Fazemos o possível para que funcione bem e mantenha seus dados seguros, mas ele pode ficar fora do ar ou mudar. Se o serviço for encerrado, avisaremos com antecedência para você exportar seus dados.',
          'The service is provided as is. We do our best to keep it working well and your data safe, but it may go offline or change. If the service is shut down, we will give you advance notice so you can export your data.',
        )}
      </p>
      <h2>{tr('Mudanças nestes termos', 'Changes to these terms')}</h2>
      <p>
        {tr(
          'Se os termos mudarem, a data da versão no topo desta página muda junto. Mudanças importantes serão avisadas dentro do app.',
          'If the terms change, the version date at the top of this page changes too. Important changes will be announced in the app.',
        )}
      </p>
      <h2>{tr('Contato', 'Contact')}</h2>
      <p>
        {tr('Dúvidas: ', 'Questions: ')}
        <a href={`mailto:${CONTACT}`} className="text-primary underline">
          {CONTACT}
        </a>
        {tr(
          '. Estes termos seguem a lei brasileira.',
          '. These terms are governed by Brazilian law.',
        )}
      </p>
    </LegalPage>
  );
}
