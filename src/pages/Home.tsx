import { useSession } from '../app/session';
import { useProfile } from '../features/profile/useProfile';

export function Home() {
  const { session } = useSession();
  const profile = useProfile();
  const name =
    profile.data?.display_name ?? (session?.user.user_metadata.display_name as string | undefined);
  return (
    <main className="mx-auto max-w-3xl px-5 py-8">
      <h1 className="text-2xl font-semibold">{name ? `Olá, ${name}` : 'Olá'}</h1>
      <p className="mt-2 text-muted">Em construção.</p>
    </main>
  );
}
