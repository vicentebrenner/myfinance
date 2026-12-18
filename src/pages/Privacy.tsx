import { CONTACT, LegalPage } from '../features/legal/LegalPage';

export function Privacy() {
  return (
    <LegalPage title="Política de Privacidade" version="18 de dezembro de 2026">
      <p>
        O MyFinance é um projeto pessoal e gratuito de controle de finanças. Esta página explica, em
        linguagem simples, quais dados ele guarda e o que você pode fazer com eles, conforme a Lei
        Geral de Proteção de Dados (LGPD).
      </p>
      <h2>Quais dados guardamos</h2>
      <ul>
        <li>Nome, e-mail e senha (a senha é guardada só de forma criptografada).</li>
        <li>O que você cadastra: entradas, gastos, fixos, orçamentos, caixinhas e categorias.</li>
        <li>
          Se você ligar a verificação em duas etapas, a chave que confere os códigos do seu app
          autenticador.
        </li>
        <li>Suas preferências, como o tema claro ou escuro.</li>
      </ul>
      <h2>Onde ficam</h2>
      <p>
        Os dados ficam num banco de dados no Brasil. Para o app funcionar, usamos empresas
        contratadas de hospedagem, envio de e-mails e proteção contra robôs. Elas só tratam os dados
        para prestar esse serviço, e parte disso pode acontecer fora do Brasil. Se você entrar com o
        Google, recebemos dele só seu nome e seu e-mail, usados para criar e acessar a sua conta.
      </p>
      <h2>O que não fazemos</h2>
      <ul>
        <li>Não vendemos seus dados nem os passamos a terceiros para outros fins.</li>
        <li>Não mostramos anúncios e não usamos rastreadores de terceiros.</li>
        <li>
          Ninguém além de você vê os seus lançamentos: cada conta só acessa os próprios dados.
        </li>
      </ul>
      <h2>Por quanto tempo</h2>
      <p>
        Enquanto sua conta existir. Ao excluir a conta, todos os seus dados são apagados na hora e
        de forma definitiva. Na demonstração (&quot;Testar sem conta&quot;), a conta e os dados
        fictícios são apagados automaticamente em até 25 horas.
      </p>
      <h2>Seus direitos</h2>
      <p>
        Em Configurações você pode corrigir seu nome, exportar seus dados (em CSV, que abre no
        Excel, ou tudo em JSON) e excluir a conta. Para qualquer pedido sobre seus dados, escreva
        para{' '}
        <a href={`mailto:${CONTACT}`} className="text-primary underline">
          {CONTACT}
        </a>
        .
      </p>
      <h2>Armazenamento no navegador</h2>
      <p>
        Guardamos no seu navegador só o necessário para manter você conectado e lembrar suas
        preferências. Não há cookies de publicidade.
      </p>
    </LegalPage>
  );
}
