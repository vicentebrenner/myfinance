import { ContactLink, LegalPage, type LegalSection } from '../features/legal/LegalPage';
import { tr } from '../lib/i18n';

const SECTIONS: LegalSection[] = [
  {
    id: 'dados',
    title: tr('Quais dados guardamos', 'What data we store'),
    content: (
      <>
        <ul>
          <li>
            {tr(
              'Nome, e-mail e senha (a senha é guardada só de forma criptografada).',
              'Name, email and password (the password is stored only in encrypted form).',
            )}
          </li>
          <li>
            {tr(
              'O que você cadastra: entradas, gastos, fixos, orçamentos, caixinhas e categorias. Ao importar uma planilha, o arquivo é lido no seu navegador e só os lançamentos que você confirma são salvos.',
              'What you enter: income, expenses, fixed expenses, budgets, goals and categories. When you import a spreadsheet, the file is read in your browser and only the transactions you confirm are saved.',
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
              'Suas preferências, como o tema, o idioma e a moeda.',
              'Your preferences, such as the theme, language and currency.',
            )}
          </li>
          <li>
            {tr(
              'Se você ativar os avisos no aparelho, o endereço que o navegador cria para recebê-los. O aviso vai criptografado, com o nome da conta ou categoria e sem valores.',
              'If you turn on alerts on your device, the address your browser creates to receive them. The alert is sent encrypted, with the name of the bill or category and no amounts.',
            )}
          </li>
          <li>
            {tr(
              'Quando uma tela quebra, o erro técnico, a tela e a versão do navegador, sem seu nome, e-mail ou valores. Serve só para corrigir o problema.',
              'When a screen breaks, the technical error, the screen and the browser version, without your name, email or amounts. It is only used to fix the problem.',
            )}
          </li>
        </ul>
      </>
    ),
  },
  {
    id: 'onde',
    title: tr('Onde ficam', 'Where it is stored'),
    content: (
      <>
        <p>
          {tr(
            'Os dados ficam num banco de dados no Brasil. Para o app funcionar, usamos empresas contratadas de hospedagem, envio de e-mails, proteção contra robôs e registro de erros. Elas só tratam os dados para prestar esse serviço, e parte disso pode acontecer fora do Brasil. O rendimento das caixinhas usa as taxas do dia da BrasilAPI, e nada da sua conta vai nesse pedido. Se você entrar com o Google, recebemos dele só seu nome e seu e-mail, usados para criar e acessar a sua conta.',
            "The data is stored in a database in Brazil. To run the app, we use contracted companies for hosting, email delivery, protection against bots and error tracking. They only process the data to provide that service, and part of this may happen outside Brazil. The goals page gets the day's rates from BrasilAPI, and nothing from your account is sent in that request. If you sign in with Google, we only receive your name and email from it, used to create and access your account.",
          )}
        </p>
      </>
    ),
  },
  {
    id: 'nao-fazemos',
    title: tr('O que não fazemos', "What we don't do"),
    content: (
      <>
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
      </>
    ),
  },
  {
    id: 'prazo',
    title: tr('Por quanto tempo', 'For how long'),
    content: (
      <>
        <p>
          {tr(
            'Enquanto sua conta existir. Ao excluir a conta, todos os seus dados são apagados na hora e de forma definitiva. Na demonstração ("Testar sem conta"), a conta e os dados fictícios são apagados automaticamente em até 25 horas.',
            'For as long as your account exists. When you delete your account, all your data is deleted immediately and permanently. In the demo ("Try without an account"), the account and the sample data are deleted automatically within 25 hours.',
          )}
        </p>
      </>
    ),
  },
  {
    id: 'direitos',
    title: tr('Seus direitos', 'Your rights'),
    content: (
      <>
        <p>
          {tr(
            'Em Configurações você pode corrigir seu nome e seu e-mail, trocar a senha, exportar seus dados (em Excel ou tudo em JSON) e excluir a conta. Para qualquer pedido sobre seus dados, escreva para ',
            'In Settings you can correct your name and email, change your password, export your data (as Excel or everything as JSON) and delete your account. For any request about your data, write to ',
          )}
          <ContactLink />.
        </p>
      </>
    ),
  },
  {
    id: 'navegador',
    title: tr('Armazenamento no navegador', 'Browser storage'),
    content: (
      <>
        <p>
          {tr(
            'Guardamos no seu navegador só o necessário para manter você conectado e lembrar suas preferências. Não há cookies de publicidade.',
            'We store in your browser only what is needed to keep you signed in and remember your preferences. There are no advertising cookies.',
          )}
        </p>
      </>
    ),
  },
];

export function Privacy() {
  return (
    <LegalPage
      title={tr('Política de Privacidade', 'Privacy Policy')}
      date={tr('18/12/2026', '12/18/2026')}
      intro={
        <>
          <p>
            {tr(
              'O MyFinance é um projeto pessoal e gratuito de controle de finanças. Esta página explica, em linguagem simples, quais dados ele guarda e o que você pode fazer com eles, conforme a Lei Geral de Proteção de Dados (LGPD).',
              'MyFinance is a free personal project for keeping track of your finances. This page explains, in plain language, what data it stores and what you can do with it, in line with the Brazilian General Data Protection Law (LGPD).',
            )}
          </p>
        </>
      }
      sections={SECTIONS}
    />
  );
}
