import { useRef, useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { useSession } from '../app/session';
import { Alert } from '../components/Alert';
import { Button } from '../components/Button';
import { Field } from '../components/Field';
import { Logo } from '../components/Logo';
import { useSetBudget } from '../features/budget/api';
import { useCategories, type Category } from '../features/categories/api';
import { useProfile, useUpdateProfile } from '../features/profile/useProfile';
import { useCreateRecurring, useSetRecurringAmount } from '../features/recurring/api';
import { amountSchema } from '../features/recurring/schema';
import { monthOf, todaySP } from '../lib/dates';
import { errorMessage } from '../lib/errors';
import { tr } from '../lib/i18n';
import { AMOUNT_PLACEHOLDER } from '../lib/money';

/** Sugestões do passo 2, com a categoria padrão de cada uma. */
const SUGGESTIONS = [
  { name: 'Internet', category: tr('Contas', 'Bills') },
  { name: tr('Celular', 'Cell phone'), category: tr('Contas', 'Bills') },
  { name: 'Streaming', category: tr('Assinaturas', 'Subscriptions') },
  { name: tr('Aluguel', 'Rent'), category: tr('Moradia', 'Housing') },
];

const TITLES = [
  tr('Quanto você recebe por mês?', 'How much do you earn per month?'),
  tr('Quais contas fixas você tem?', 'Which fixed bills do you have?'),
  tr(
    'Quanto quer gastar no mercado por mês?',
    'How much do you want to spend on groceries per month?',
  ),
];

/** Categoria ativa pelo nome; se a pessoa renomeou ou arquivou, cai em Outros ou na primeira ativa. */
function findCategory(categories: Category[], name: string) {
  const active = categories.filter((c) => !c.archived_at);
  return (
    active.find((c) => c.name === name) ??
    active.find((c) => c.name === tr('Outros', 'Other')) ??
    active[0]
  );
}

interface Ids {
  income: string;
  fixed: string[];
}

/**
 * Ids gerados uma vez e guardados na aba: tentar de novo depois de uma falha ou
 * recarregar a página no meio não duplica a renda nem os fixos.
 */
function loadIds(key: string): Ids {
  const saved = sessionStorage.getItem(key);
  if (saved) return JSON.parse(saved) as Ids;
  const ids = { income: crypto.randomUUID(), fixed: SUGGESTIONS.map(() => crypto.randomUUID()) };
  sessionStorage.setItem(key, JSON.stringify(ids));
  return ids;
}

/** Primeiro acesso: 3 passos curtos e puláveis (renda, fixos, mercado). Depois, Início. */
export function Onboarding() {
  const [step, setStep] = useState(0);
  const idsKey = `myfinance:onboarding:${useSession().session?.user.id}`;
  const [ids] = useState(() => loadIds(idsKey));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState<string>();
  const [busy, setBusy] = useState(false);
  const sending = useRef(false);
  const navigate = useNavigate();
  const categories = useCategories();
  const createRecurring = useCreateRecurring();
  const setAmount = useSetRecurringAmount();
  const setBudget = useSetBudget();
  const updateProfile = useUpdateProfile();
  const profile = useProfile();
  const month = monthOf(todaySP());

  async function finishStep(save: () => Promise<void>) {
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    setFailure(undefined);
    try {
      await save();
      if (step < 2) setStep(step + 1);
      else {
        await updateProfile.mutateAsync({ onboarding_done: true });
        sessionStorage.removeItem(idsKey);
        navigate('/inicio', { replace: true });
      }
    } catch (e) {
      setFailure(errorMessage(e));
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }

  /**
   * Cria o item e grava o valor digitado: se o id já existia (nova tentativa ou página
   * recarregada), o create é ignorado no banco e o valor novo entra pelo set_recurring_amount.
   */
  async function saveRecurring(args: Parameters<typeof createRecurring.mutateAsync>[0]) {
    await createRecurring.mutateAsync(args);
    await setAmount.mutateAsync({
      p_item: args.p_id,
      p_month: args.p_start_month,
      p_amount_cents: args.p_amount_cents,
      p_scope: 'from_now',
    });
  }

  /** Lê os campos preenchidos do passo; devolve `null` se algum valor é inválido. */
  function readAmounts(form: HTMLFormElement, names: string[], allowZero = false) {
    const data = new FormData(form);
    const found: Record<string, number> = {};
    const next: Record<string, string> = {};
    for (const name of names) {
      const text = String(data.get(name) ?? '').trim();
      if (!text) continue;
      const cents = amountSchema(allowZero).safeParse(text);
      if (cents.success) found[name] = cents.data;
      else next[name] = cents.error.issues[0]!.message;
    }
    setErrors(next);
    return Object.keys(next).length > 0 ? null : found;
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    // Sem as categorias, os valores digitados seriam pulados sem aviso.
    if (step > 0 && !categories.data) {
      setFailure(
        tr(
          'Não deu para carregar as categorias. Tente de novo.',
          "The categories couldn't be loaded. Try again.",
        ),
      );
      void categories.refetch();
      return;
    }
    const all = categories.data ?? [];
    if (step === 0) {
      const amounts = readAmounts(form, ['income']);
      if (!amounts) return;
      void finishStep(async () => {
        if (amounts.income === undefined) return;
        await saveRecurring({
          p_id: ids.income,
          p_kind: 'income',
          p_schedule: 'open_ended',
          p_name: tr('Renda', 'Income'),
          p_start_month: month,
          p_amount_cents: amounts.income,
        });
      });
    } else if (step === 1) {
      const amounts = readAmounts(
        form,
        SUGGESTIONS.map((s) => s.name),
      );
      if (!amounts) return;
      void finishStep(async () => {
        for (const [i, s] of SUGGESTIONS.entries()) {
          const cents = amounts[s.name];
          const category = findCategory(all, s.category);
          if (cents === undefined || !category) continue;
          await saveRecurring({
            p_id: ids.fixed[i]!,
            p_kind: 'expense',
            p_schedule: 'open_ended',
            p_name: s.name,
            p_category_id: category.id,
            p_start_month: month,
            p_amount_cents: cents,
          });
        }
      });
    } else {
      const amounts = readAmounts(form, ['grocery'], true);
      if (!amounts) return;
      void finishStep(async () => {
        const category = findCategory(all, tr('Mercado', 'Groceries'));
        if (amounts.grocery === undefined || !category) return;
        await setBudget.mutateAsync({
          p_category_id: category.id,
          p_month: month,
          p_amount_cents: amounts.grocery,
        });
      });
    }
  }

  // Já fez o primeiro acesso: refazer duplicaria a renda e os fixos.
  if (profile.data?.onboarding_done && !updateProfile.isPending) {
    return <Navigate to="/inicio" replace />;
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-6 bg-bg px-5 py-10 text-text">
      <Logo />
      <div className="flex flex-col gap-1">
        <p className="text-sm text-muted">
          {tr(`Passo ${step + 1} de 3`, `Step ${step + 1} of 3`)}
        </p>
        <h1 className="text-2xl font-semibold">{TITLES[step]}</h1>
      </div>
      {failure && <Alert tone="error">{failure}</Alert>}
      <form key={step} onSubmit={submit} noValidate className="flex flex-col gap-4">
        {step === 0 && (
          <Field
            label={tr('Renda mensal', 'Monthly income')}
            name="income"
            inputMode="decimal"
            autoComplete="off"
            placeholder={AMOUNT_PLACEHOLDER}
            error={errors.income}
          />
        )}
        {step === 1 && (
          <>
            <p className="text-sm text-muted">
              {tr(
                'Preencha só as que você tem. Dá para mudar depois.',
                'Fill in only the ones you have. You can change them later.',
              )}
            </p>
            {SUGGESTIONS.map((s) => (
              <Field
                key={s.name}
                label={s.name}
                name={s.name}
                inputMode="decimal"
                autoComplete="off"
                placeholder={AMOUNT_PLACEHOLDER}
                error={errors[s.name]}
              />
            ))}
          </>
        )}
        {step === 2 && (
          <Field
            label={tr('Orçamento do mercado', 'Groceries budget')}
            name="grocery"
            inputMode="decimal"
            autoComplete="off"
            placeholder={AMOUNT_PLACEHOLDER}
            error={errors.grocery}
          />
        )}
        <div className="flex gap-2 [&>*]:flex-1">
          <Button
            variant="secondary"
            disabled={busy}
            onClick={() => void finishStep(async () => {})}
          >
            {tr('Pular', 'Skip')}
          </Button>
          <Button type="submit" busy={busy}>
            {tr('Continuar', 'Continue')}
          </Button>
        </div>
      </form>
    </main>
  );
}
