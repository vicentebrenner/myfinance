import { CONTACT, LegalPage } from '../features/legal/LegalPage';

export function Terms() {
  return (
    <LegalPage title="Termos de Uso" version="17 de dezembro de 2026">
      <p>
        Ao criar uma conta no MyFinance, você concorda com estes termos. Eles são curtos de
        propósito.
      </p>
      <h2>O que é o serviço</h2>
      <p>
        O MyFinance é um projeto pessoal, gratuito e sem fins lucrativos, para organizar as próprias
        finanças. Ele não é um banco, não movimenta dinheiro e não dá recomendação de investimento.
      </p>
      <h2>Sua conta</h2>
      <ul>
        <li>Use um e-mail seu e guarde sua senha com cuidado.</li>
        <li>Você é responsável pelos dados que cadastra e pelas decisões que toma com eles.</li>
        <li>Você pode excluir sua conta a qualquer momento em Configurações.</li>
      </ul>
      <h2>Uso permitido</h2>
      <p>
        Não tente acessar dados de outras pessoas, sobrecarregar o serviço ou usá-lo para algo
        ilegal. Contas que fizerem isso podem ser encerradas.
      </p>
      <h2>Sem garantia</h2>
      <p>
        O serviço é oferecido como está. Fazemos o possível para que funcione bem e mantenha seus
        dados seguros, mas ele pode ficar fora do ar ou mudar. Se o serviço for encerrado,
        avisaremos com antecedência para você exportar seus dados.
      </p>
      <h2>Mudanças nestes termos</h2>
      <p>
        Se os termos mudarem, a data da versão no topo desta página muda junto. Mudanças importantes
        serão avisadas dentro do app.
      </p>
      <h2>Contato</h2>
      <p>
        Dúvidas:{' '}
        <a href={`mailto:${CONTACT}`} className="text-primary underline">
          {CONTACT}
        </a>
        . Estes termos seguem a lei brasileira.
      </p>
    </LegalPage>
  );
}
