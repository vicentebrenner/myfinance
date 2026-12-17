import { useNavigate } from 'react-router';
import { Button } from '../components/Button';
import { loadSupabase } from '../features/auth/client';

export function More() {
  const navigate = useNavigate();

  async function signOut() {
    const supabase = await loadSupabase();
    await supabase.auth.signOut();
    navigate('/', { replace: true });
  }

  return (
    <main className="mx-auto max-w-3xl px-5 py-8">
      <h1 className="text-2xl font-semibold">Mais</h1>
      <div className="mt-6">
        <Button variant="secondary" onClick={signOut}>
          Sair
        </Button>
      </div>
    </main>
  );
}
