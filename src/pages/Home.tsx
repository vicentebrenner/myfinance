import { Navigate } from 'react-router';
import { useSession } from '../app/session';
import { MonthPicker } from '../components/MonthPicker';
import { useMonthParam } from '../components/useMonthParam';
import { CloseSuggestion } from '../features/home/CloseSuggestion';
import { BudgetBars } from '../features/home/BudgetBars';
import { DueSoonList } from '../features/home/DueSoonList';
import { GoalsCard } from '../features/home/GoalsCard';
import { Summary } from '../features/home/Summary';
import { useProfile } from '../features/profile/useProfile';
import { monthOf, todaySP } from '../lib/dates';
import { tr } from '../lib/i18n';

export function Home() {
  const { session } = useSession();
  const profile = useProfile();
  const [month, setMonth] = useMonthParam();
  // Espera o perfil para não mostrar o Início por um instante antes de ir ao primeiro acesso.
  if (profile.isPending && profile.fetchStatus === 'fetching') return null;
  // Conta que ainda não passou pelo primeiro acesso (nova ou de antes dele existir).
  if (profile.data && !profile.data.onboarding_done)
    return <Navigate to="/primeiro-acesso" replace />;
  const name =
    profile.data?.display_name ?? (session?.user.user_metadata.display_name as string | undefined);
  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-6 px-5 py-8">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold">
          {name ? tr(`Olá, ${name}`, `Hello, ${name}`) : tr('Olá', 'Hello')}
        </h1>
        <MonthPicker month={month} onChange={setMonth} />
      </div>
      {month === monthOf(todaySP()) && <CloseSuggestion />}
      <Summary month={month} />
      <BudgetBars month={month} />
      {month === monthOf(todaySP()) && <DueSoonList />}
      <GoalsCard />
    </main>
  );
}
