import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, Navigate } from 'react-router';
import { useSession } from '../app/session';
import { Alert } from '../components/Alert';
import { Button } from '../components/Button';
import { buttonClass } from '../components/buttonClass';
import { Donut } from '../components/charts';
import { Icon } from '../components/Icon';
import { IconButton } from '../components/IconButton';
import { Logo } from '../components/Logo';
import { MoneyField } from '../components/MoneyField';
import { useTitle } from '../components/useTitle';
import { Choices } from '../features/onboarding/Choices';
import {
  amountErrors,
  BILLS,
  newDraft,
  SPENDING,
  summary,
  type Draft,
} from '../features/onboarding/draft';
import { useFinishOnboarding } from '../features/onboarding/useFinishOnboarding';
import { useProfile } from '../features/profile/useProfile';
import { amountSchema } from '../features/recurring/schema';
import { errorMessage } from '../lib/errors';
import { tr } from '../lib/i18n';
import { formatMoney } from '../lib/money';

const STEPS = [
  {
    title: tr('Quanto você recebe por mês?', 'How much do you earn per month?'),
    text: tr(
      'Só você vê esse valor. Ele serve apenas para calcular quanto sobra no seu mês.',
      'Only you can see this amount. It is only used to work out how much is left each month.',
    ),
  },
  {
    title: tr('Quais contas você paga todo mês?', 'Which bills do you pay every month?'),
    text: tr(
      'Toque nas que você tem e diga o valor de cada uma.',
      'Tap the ones you have and tell us the amount of each.',
    ),
  },
  {
    title: tr(
      'Quais gastos você quer acompanhar?',
      'Which spending do you want to keep an eye on?',
    ),
    text: tr(
      'Escolha e diga quanto pretende gastar por mês. O app avisa quando estiver perto.',
      'Choose them and say how much you plan to spend per month. The app warns you when you get close.',
    ),
  },
];

function Left({ left }: { left: number }) {
  return (
    <span className={`font-bold tabular-nums ${left < 0 ? 'text-danger' : 'text-primary'}`}>
      {formatMoney(left)}
    </span>
  );
}

/** Primeiro acesso: 3 passos curtos e puláveis, com a sobra ao vivo. Só grava no fim. */
export function Onboarding() {
  useTitle(tr('Primeiro acesso', 'Getting started'));
  // Na aba: recarregar a página no meio não perde nem duplica nada.
  const key = `myfinance:onboarding:${useSession().session?.user.id}`;
  const [draft, setDraft] = useState<Draft>(() => {
    const saved = sessionStorage.getItem(key);
    return saved ? (JSON.parse(saved) as Draft) : newDraft();
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [finished, setFinished] = useState(false);
  const title = useRef<HTMLHeadingElement>(null);
  const finish = useFinishOnboarding();
  const profile = useProfile();
  const { step } = draft;
  const sums = summary(draft);

  useEffect(() => {
    if (!finished) sessionStorage.setItem(key, JSON.stringify(draft));
  }, [key, draft, finished]);

  function goTo(next: Draft) {
    setErrors({});
    setFailure(undefined);
    setDraft(next);
    title.current?.focus();
    window.scrollTo?.(0, 0);
  }

  async function advance(current: Draft) {
    if (step < 2) return goTo({ ...current, step: step + 1 });
    setDraft(current);
    setFailure(undefined);
    setBusy(true);
    try {
      await finish(current);
      sessionStorage.removeItem(key);
      setFinished(true);
    } catch (e) {
      setFailure(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    let found = amountErrors(step === 1 ? draft.bills : step === 2 ? draft.spending : []);
    if (step === 0 && draft.income.trim()) {
      const income = amountSchema(false).safeParse(draft.income);
      if (!income.success) found = { income: income.error.issues[0]!.message };
    }
    setErrors(found);
    if (Object.keys(found).length === 0) void advance(draft);
  }

  if (finished)
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-5 bg-bg px-4 py-10 text-center text-text">
        <span className="flex size-24 animate-pop items-center justify-center rounded-full bg-primary-btn text-on-primary">
          <Icon name="check" className="size-12" />
        </span>
        <h1 className="text-4xl font-bold">{tr('Tudo pronto!', 'All set!')}</h1>
        {sums.income > 0 && (
          <p className="text-xl">
            {sums.left >= 0
              ? tr('Devem sobrar ', 'You should have ')
              : tr('Devem faltar ', 'You may be short by ')}
            <strong className="tabular-nums">{formatMoney(Math.abs(sums.left))}</strong>
            {tr(' por mês.', sums.left >= 0 ? ' left each month.' : ' each month.')}
          </p>
        )}
        <Link to="/inicio" replace className={buttonClass()}>
          {tr('Ir para o Início', 'Go to Home')}
        </Link>
      </main>
    );

  // Já fez o primeiro acesso: refazer duplicaria a renda e os fixos.
  if (profile.data?.onboarding_done && !busy) return <Navigate to="/inicio" replace />;

  return (
    <div className="flex min-h-dvh flex-col bg-bg text-text">
      <header className="mx-auto flex w-full max-w-6xl items-center gap-4 px-4 py-4 sm:px-6">
        {step > 0 ? (
          <IconButton
            icon="back"
            label={tr('Voltar', 'Back')}
            onClick={() => goTo({ ...draft, step: step - 1 })}
          />
        ) : (
          <Logo />
        )}
        <div
          role="progressbar"
          aria-label={tr('Progresso', 'Progress')}
          aria-valuemin={1}
          aria-valuemax={3}
          aria-valuenow={step + 1}
          aria-valuetext={tr(`Passo ${step + 1} de 3`, `Step ${step + 1} of 3`)}
          className="flex flex-1 gap-1.5"
        >
          {STEPS.map((s, i) => (
            <span
              key={s.title}
              className={`h-1.5 flex-1 rounded-full ${i <= step ? 'bg-primary' : 'bg-track'}`}
            />
          ))}
        </div>
      </header>
      <main className="mx-auto grid w-full max-w-6xl flex-1 items-center gap-10 px-4 pt-4 pb-32 sm:px-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:pb-10">
        <form onSubmit={submit} noValidate className="flex max-w-2xl flex-col gap-6">
          <div className="flex flex-col gap-2">
            <h1
              ref={title}
              tabIndex={-1}
              className="text-3xl font-bold text-balance outline-none sm:text-4xl"
            >
              {STEPS[step]!.title}
            </h1>
            <p className="text-lg text-muted">{STEPS[step]!.text}</p>
          </div>
          {failure && <Alert tone="error">{failure}</Alert>}
          {step === 0 && (
            <div className="max-w-sm">
              <MoneyField
                label={tr('Renda mensal', 'Monthly income')}
                name="income"
                value={draft.income}
                error={errors.income}
                onChange={(e) => setDraft({ ...draft, income: e.target.value })}
              />
            </div>
          )}
          {step === 1 && (
            <Choices
              label={STEPS[1]!.title}
              options={BILLS}
              picked={draft.bills}
              errors={errors}
              onChange={(bills) => setDraft({ ...draft, bills })}
            />
          )}
          {step === 2 && (
            <Choices
              key="spending"
              label={STEPS[2]!.title}
              options={SPENDING}
              picked={draft.spending}
              errors={errors}
              onChange={(spending) => setDraft({ ...draft, spending })}
            />
          )}
          <div className="flex items-center gap-2">
            <Button type="submit" busy={busy} className="min-w-40">
              {step < 2 ? tr('Continuar', 'Continue') : tr('Concluir', 'Finish')}
            </Button>
            <Button
              variant="plain"
              disabled={busy}
              className="text-muted!"
              onClick={() =>
                void advance(
                  step === 0
                    ? { ...draft, income: '' }
                    : step === 1
                      ? { ...draft, bills: [] }
                      : { ...draft, spending: [] },
                )
              }
            >
              {tr('Pular', 'Skip')}
            </Button>
          </div>
        </form>
        <aside
          aria-label={tr('Sua sobra', 'What is left')}
          className="hidden flex-col items-center gap-5 rounded-[2rem] bg-surface p-6 shadow-card lg:flex"
        >
          <Donut
            slices={[
              { key: 'bills', value: sums.bills, className: 'stroke-cat-blue' },
              { key: 'spending', value: sums.spending, className: 'stroke-cat-orange' },
              { key: 'left', value: Math.max(0, sums.left), className: 'stroke-cat-green' },
            ]}
          >
            <span className="text-sm text-muted">{tr('Sobra no mês', 'Left each month')}</span>
            <span className="text-xl">
              <Left left={sums.left} />
            </span>
          </Donut>
          <dl className="w-full divide-y divide-border/70">
            {[
              { label: tr('Renda', 'Income'), cents: sums.income, dot: 'bg-cat-green' },
              { label: tr('Contas', 'Bills'), cents: sums.bills, dot: 'bg-cat-blue' },
              { label: tr('Gastos', 'Spending'), cents: sums.spending, dot: 'bg-cat-orange' },
            ].map((l) => (
              <div key={l.label} className="flex items-center gap-2.5 py-2.5">
                <span aria-hidden="true" className={`size-2.5 rounded-full ${l.dot}`} />
                <dt className="flex-1">{l.label}</dt>
                <dd className="font-medium tabular-nums">{formatMoney(l.cents)}</dd>
              </div>
            ))}
          </dl>
        </aside>
      </main>
      <aside
        aria-label={tr('Sua sobra', 'What is left')}
        className="fixed inset-x-0 bottom-0 flex items-center justify-between border-t border-border/70 bg-surface/85 px-5 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))] text-lg backdrop-blur-xl lg:hidden"
      >
        {tr('Sobra no mês', 'Left each month')}
        <Left left={sums.left} />
      </aside>
    </div>
  );
}
