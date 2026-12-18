import { useState } from 'react';
import { Button } from '../../components/Button';
import { Field } from '../../components/Field';
import { Icon } from '../../components/Icon';
import { MoneyField } from '../../components/MoneyField';
import { tr } from '../../lib/i18n';
import { CategoryBadge } from '../categories/CategoryBadge';
import { plain } from '../import/mapping';
import { pick, type Choice, type Picked } from './draft';

const card =
  'flex min-h-14 items-center gap-2.5 rounded-2xl border-2 p-2 pr-3 text-left text-sm font-medium transition';

/** Cartões para escolher; só quem foi escolhido ganha campo de valor. */
export function Choices({
  label,
  options,
  picked,
  errors,
  onChange,
}: {
  label: string;
  options: Choice[];
  picked: Picked[];
  errors: Record<string, string>;
  onChange: (picked: Picked[]) => void;
}) {
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const custom = picked.filter((p) => !options.some((o) => o.name === p.name));
  const cards: Choice[] = [
    ...options,
    ...custom.map((p) => ({ name: p.name, icon: 'tag' as const, color: 'gray' })),
  ];

  function add() {
    const typed = name.trim();
    if (!typed) return;
    const known = cards.find((c) => plain(c.name) === plain(typed))?.name ?? typed;
    if (!picked.some((p) => p.name === known)) onChange([...picked, pick(known)]);
    setName('');
    setAdding(false);
  }

  return (
    <div className="flex flex-col gap-5">
      <div role="group" aria-label={label} className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        {cards.map((c) => {
          const on = picked.some((p) => p.name === c.name);
          return (
            <button
              key={c.name}
              type="button"
              aria-pressed={on}
              onClick={() =>
                onChange(on ? picked.filter((p) => p.name !== c.name) : [...picked, pick(c.name)])
              }
              className={`${card} ${on ? 'border-primary bg-primary-soft' : 'border-transparent bg-fill/70 hover:bg-fill'}`}
            >
              <CategoryBadge color={c.color} icon={c.icon} />
              <span className="min-w-0 flex-1 break-words">{c.name}</span>
            </button>
          );
        })}
        <button
          type="button"
          aria-expanded={adding}
          onClick={() => setAdding(!adding)}
          className={`${card} border-dashed border-border text-primary hover:bg-fill`}
        >
          <span className="flex size-10 items-center justify-center">
            <Icon name="plus" />
          </span>
          {tr('Outra', 'Other')}
        </button>
      </div>
      {adding && (
        <div className="flex items-end gap-2 [&>div]:flex-1">
          <Field
            label={tr('Nome', 'Name')}
            name="other"
            autoFocus
            autoComplete="off"
            maxLength={40}
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== 'Enter') return;
              e.preventDefault();
              add();
            }}
          />
          <Button variant="soft" onClick={add}>
            {tr('Adicionar', 'Add')}
          </Button>
        </div>
      )}
      {picked.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2">
          {picked.map((p) => (
            <MoneyField
              key={p.id}
              label={tr(`${p.name} por mês`, `${p.name} per month`)}
              name={p.id}
              value={p.amount}
              error={errors[p.id]}
              onChange={(e) =>
                onChange(picked.map((q) => (q.id === p.id ? { ...q, amount: e.target.value } : q)))
              }
            />
          ))}
        </div>
      )}
    </div>
  );
}
