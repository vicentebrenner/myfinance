import { Link, useNavigate } from 'react-router';
import { Donut } from '../../components/charts';
import { tr } from '../../lib/i18n';
import { formatMoney } from '../../lib/money';
import { useCategoryMap } from './api';
import { colorLook } from './look';

/** Rosca por categoria com a lista embaixo; tocar numa categoria abre os lançamentos dela. */
export function CategoryDonut({
  rows,
  link,
}: {
  rows: { id: string; cents: number }[];
  link: (id: string) => string;
}) {
  const categories = useCategoryMap();
  const navigate = useNavigate();
  const total = rows.reduce((sum, r) => sum + r.cents, 0);
  return (
    <div className="flex flex-col gap-5">
      <Donut
        slices={rows.map((r) => ({
          key: r.id,
          value: r.cents,
          className: colorLook(categories.get(r.id)?.color).stroke,
          onClick: () => void navigate(link(r.id)),
        }))}
      >
        <span className="text-xs text-muted">Total</span>
        <span className="text-lg font-semibold tabular-nums">{formatMoney(total)}</span>
      </Donut>
      <ul
        aria-label={tr('Gastos por categoria', 'Spending by category')}
        className="flex flex-col gap-0.5"
      >
        {rows.map((r) => {
          const category = categories.get(r.id);
          return (
            <li key={r.id}>
              <Link
                to={link(r.id)}
                className="-mx-2 flex min-h-11 items-center gap-2.5 rounded-xl px-2 text-sm hover:bg-fill"
              >
                <span
                  aria-hidden="true"
                  className={`size-3 rounded-full ${colorLook(category?.color).bg}`}
                />
                <span className="min-w-0 flex-1 truncate">{category?.name}</span>
                <span className="text-muted tabular-nums">
                  {Math.round((r.cents / total) * 100)}%
                </span>
                <span className="font-medium tabular-nums">{formatMoney(r.cents)}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
