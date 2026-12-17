import { Link } from 'react-router';

export function NotFound() {
  return (
    <main>
      <h1>Página não encontrada</h1>
      <p>
        <Link to="/">Voltar para o início</Link>
      </p>
    </main>
  );
}
