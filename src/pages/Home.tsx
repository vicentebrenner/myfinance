import { Navigate } from 'react-router';
import { useSession } from '../app/session';
import { MonthPicker } from '../components/MonthPicker';
import { Page } from '../components/Page';
import { useMonthParam } from '../components/useMonthParam';
import { BudgetBars } from '../features/home/BudgetBars';
import { CloseSuggestion } from '../features/home/CloseSuggestion';
import { DueSoonList } from '../features/home/DueSoonList';
import { GoalsCard } from '../features/home/GoalsCard';
import { greeting } from '../features/home/greeting';
import { InOutChart } from '../features/home/InOutChart';
import { SpendingDonut } from '../features/home/SpendingDonut';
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
  const name = profile.data?.display_name ?? session?.user.name;
  const firstName = name?.trim().split(/\s+/)[0];
  const isCurrent = month === monthOf(todaySP());
  return (
    <Page
      title={firstName ? `${greeting()}, ${firstName}` : greeting()}
      tabTitle={tr('Início', 'Home')}
      actions={<MonthPicker month={month} onChange={setMonth} />}
    >
      {isCurrent && <CloseSuggestion />}
      {/* No celular, uma coluna só: a sobra e o que vence vêm primeiro (max-lg:order-first). */}
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="flex min-w-0 flex-col gap-5 max-lg:contents">
          <Summary month={month} />
          <BudgetBars month={month} />
          <InOutChart month={month} />
        </div>
        <div className="flex min-w-0 flex-col gap-5 max-lg:contents">
          {isCurrent && <DueSoonList />}
          <SpendingDonut month={month} />
          <GoalsCard />
        </div>
      </div>
    </Page>
  );
}
