import { CONTACT, LegalPage } from '../features/legal/LegalPage';
import { tr } from '../lib/i18n';

export function Privacy() {
  return (
    <LegalPage
      title={tr('Política de Privacidade', 'Privacy Policy')}
      version={tr('18 de dezembro de 2026', 'December 18, 2026')}
    >
      <p>
        {tr(
          'O MyFinance é um projeto pessoal e gratuito de controle de finanças. Esta página explica, em linguagem simples, quais dados ele guarda e o que você pode fazer com eles, conforme a Lei Geral de Proteção de Dados (LGPD).',
          'MyFinance is a free personal project for keeping track of your finances. This page explains, in plain language, what data it stores and what you can do with it, in line with the Brazilian General Data Protection Law (LGPD).',
        )}
      </p>
      <h2>{tr('Quais dados guardamos', 'What data we store')}</h2>
      <ul>
        <li>
          {tr(
            'Nome, e-mail e senha (a senha é guardada só de forma criptografada).',
            'Name, email and password (the password is stored only in encrypted form).',
          )}
        </li>
        <li>
          {tr(
            'O que você cadastra: entradas, gastos, fixos, orçamentos, caixinhas e categorias.',
            'What you enter: income, expenses, fixed expenses, budgets, goals and categories.',
          )}
        </li>
        <li>
          {tr(
            'Se você ligar a verificação em duas etapas, a chave que confere os códigos do seu app autenticador.',
            'If you turn on two-step verification, the key that checks the codes from your authenticator app.',
          )}
        </li>
        <li>
          {tr(
            'Suas preferências, como o tema claro ou escuro e o idioma.',
            'Your preferences, such as the light or dark theme and the language.',
          )}
        </li>
      </ul>
      <h2>{tr('Onde ficam', 'Where it is stored')}</h2>
      <p>
        {tr(
          'Os dados ficam num banco de dados no Brasil. Para o app funcionar, usamos empresas contratadas de hospedagem, envio de e-mails e proteção contra robôs. Elas só tratam os dados para prestar esse serviço, e parte disso pode acontecer fora do Brasil. Se você entrar com o Google, recebemos dele só seu nome e seu e-mail, usados para criar e acessar a sua conta.',
          'The data is stored in a database in Brazil. To run the app, we use contracted companies for hosting, email delivery and protection against bots. They only process the data to provide that service, and part of this may happen outside Brazil. If you sign in with Google, we only receive your name and email from it, used to create and access your account.',
        )}
      </p>
      <h2>{tr('O que não fazemos', "What we don't do")}</h2>
      <ul>
        <li>
          {tr(
            'Não vendemos seus dados nem os passamos a terceiros para outros fins.',
            "We don't sell your data or pass it on to third parties for other purposes.",
          )}
        </li>
        <li>
          {tr(
            'Não mostramos anúncios e não usamos rastreadores de terceiros.',
            "We don't show ads and don't use third-party trackers.",
          )}
        </li>
        <li>
          {tr(
            'Ninguém além de você vê os seus lançamentos: cada conta só acessa os próprios dados.',
            'Nobody but you sees your transactions: each account can only access its own data.',
          )}
        </li>
      </ul>
      <h2>{tr('Por quanto tempo', 'For how long')}</h2>
      <p>
        {tr(
          'Enquanto sua conta existir. Ao excluir a conta, todos os seus dados são apagados na hora e de forma definitiva. Na demonstração ("Testar sem conta"), a conta e os dados fictícios são apagados automaticamente em até 25 horas.',
          'For as long as your account exists. When you delete your account, all your data is deleted immediately and permanently. In the demo ("Try without an account"), the account and the sample data are deleted automatically within 25 hours.',
        )}
      </p>
      <h2>{tr('Seus direitos', 'Your rights')}</h2>
      <p>
        {tr(
          'Em Configurações você pode corrigir seu nome, exportar seus dados (em CSV, que abre no Excel, ou tudo em JSON) e excluir a conta. Para qualquer pedido sobre seus dados, escreva para ',
          'In Settings you can correct your name, export your data (as CSV, which opens in Excel, or everything as JSON) and delete your account. For any request about your data, write to ',
        )}
        <a href={`mailto:${CONTACT}`} className="text-primary underline">
          {CONTACT}
        </a>
        .
      </p>
      <h2>{tr('Armazenamento no navegador', 'Browser storage')}</h2>
      <p>
        {tr(
          'Guardamos no seu navegador só o necessário para manter você conectado e lembrar suas preferências. Não há cookies de publicidade.',
          'We store in your browser only what is needed to keep you signed in and remember your preferences. There are no advertising cookies.',
        )}
      </p>
    </LegalPage>
  );
}
