import { monthOf, todaySP } from '../../lib/dates';
import { tr } from '../../lib/i18n';
import { useSetBudget } from '../budget/api';
import { useCategories, useCreateCategory, type Category } from '../categories/api';
import { plain } from '../import/mapping';
import { forgetSimulation } from '../landing/simulation';
import { useUpdateProfile } from '../profile/useProfile';
import { useCreateRecurring, useSetRecurringAmount } from '../recurring/api';
import { BILLS, cents, type Draft } from './draft';

const OTHER = tr('Outros', 'Other');

function findCategory(categories: Category[], name: string | undefined) {
  return categories.find((c) => !c.archived_at && plain(c.name) === plain(name ?? ''));
}

/** Grava tudo de uma vez no fim. Se falhar no meio, repetir não duplica nada. */
export function useFinishOnboarding() {
  const categories = useCategories();
  const createCategory = useCreateCategory();
  const createRecurring = useCreateRecurring();
  const setAmount = useSetRecurringAmount();
  const setBudget = useSetBudget();
  const updateProfile = useUpdateProfile();

  async function load(): Promise<Category[]> {
    const { data, error } = await categories.refetch();
    if (error || !data) throw error ?? new Error('categories');
    return data;
  }

  return async (draft: Draft) => {
    const month = monthOf(todaySP());

    async function saveRecurring(args: Parameters<typeof createRecurring.mutateAsync>[0]) {
      await createRecurring.mutateAsync(args);
      // Id repetido é ignorado no banco: se o valor mudou desde a última tentativa, entra por aqui.
      await setAmount.mutateAsync({
        p_item: args.p_id,
        p_month: month,
        p_amount_cents: args.p_amount_cents,
        p_scope: 'from_now',
      });
    }

    let all = await load();
    if (cents(draft.income) > 0)
      await saveRecurring({
        p_id: draft.incomeId,
        p_kind: 'income',
        p_schedule: 'open_ended',
        p_name: tr('Renda', 'Income'),
        p_start_month: month,
        p_amount_cents: cents(draft.income),
      });
    for (const bill of draft.bills) {
      const category =
        findCategory(all, BILLS.find((b) => b.name === bill.name)?.category) ??
        findCategory(all, OTHER) ??
        all.find((c) => !c.archived_at);
      if (!category) continue;
      await saveRecurring({
        p_id: bill.id,
        p_kind: 'expense',
        p_schedule: 'open_ended',
        p_name: bill.name,
        p_category_id: category.id,
        p_start_month: month,
        p_amount_cents: cents(bill.amount),
      });
    }
    for (const item of draft.spending) {
      if (!findCategory(all, item.name)) {
        const last = Math.max(0, ...all.map((c) => c.sort_order));
        await createCategory.mutateAsync({ name: item.name, sort_order: last + 1 });
        all = await load();
      }
      await setBudget.mutateAsync({
        p_category_id: findCategory(all, item.name)!.id,
        p_month: month,
        p_amount_cents: cents(item.amount),
      });
    }
    await updateProfile.mutateAsync({ onboarding_done: true });
    forgetSimulation();
  };
}
