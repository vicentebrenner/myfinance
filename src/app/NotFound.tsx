import { Link, useNavigate } from 'react-router';
import { Button } from '../components/Button';
import { buttonClass } from '../components/buttonClass';
import { Icon } from '../components/Icon';
import { Message } from '../components/Message';
import { tr } from '../lib/i18n';
import { useSession } from './session';

export function NotFound() {
  const signedIn = !!useSession().session;
  const navigate = useNavigate();
  return (
    <Message
      art={
        <span className="flex items-center text-[7rem] leading-none font-bold sm:text-[10rem]">
          4<Icon name="piggy" className="size-28 sm:size-40" />4
        </span>
      }
      title={tr('Página não encontrada', 'Page not found')}
      text={tr(
        'Essa página sumiu, mas seu dinheiro continua no lugar.',
        'This page is gone, but your money is right where you left it.',
      )}
    >
      <Link to={signedIn ? '/inicio' : '/'} className={buttonClass()}>
        {signedIn
          ? tr('Voltar para o Início', 'Back to Home')
          : tr('Ir para a página inicial', 'Go to the home page')}
      </Link>
      <Button variant="plain" onClick={() => void navigate(-1)}>
        {tr('Voltar para a página anterior', 'Back to the previous page')}
      </Button>
    </Message>
  );
}
