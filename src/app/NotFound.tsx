import { Link } from 'react-router';
import { tr } from '../lib/i18n';

export function NotFound() {
  return (
    <main>
      <h1>{tr('Página não encontrada', 'Page not found')}</h1>
      <p>
        <Link to="/">{tr('Voltar para o início', 'Back to the home page')}</Link>
      </p>
    </main>
  );
}
