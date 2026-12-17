import { Button } from '../components/Button';
import { signOutAndLeave } from '../features/auth/client';

export function More() {
  return (
    <main className="mx-auto max-w-3xl px-5 py-8">
      <h1 className="text-2xl font-semibold">Mais</h1>
      <div className="mt-6">
        <Button variant="secondary" onClick={() => signOutAndLeave()}>
          Sair
        </Button>
      </div>
    </main>
  );
}
