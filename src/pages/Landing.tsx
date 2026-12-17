import { Navigate } from 'react-router';
import { useSession } from '../app/session';
import { Logo } from '../components/Logo';

export function Landing() {
  const { session, loading } = useSession();
  if (!loading && session) return <Navigate to="/inicio" replace />;
  return (
    <main className="mx-auto max-w-3xl px-5 py-12">
      <h1 aria-label="MyFinance" className="m-0">
        <Logo />
      </h1>
      <p className="mt-4 text-muted">Em construção.</p>
    </main>
  );
}
