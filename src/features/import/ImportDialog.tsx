import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { Alert } from '../../components/Alert';
import { Button } from '../../components/Button';
import { buttonClass } from '../../components/buttonClass';
import { Dialog } from '../../components/Dialog';
import { Icon } from '../../components/Icon';
import { QueryStatus } from '../../components/QueryStatus';
import { Select } from '../../components/Select';
import { formatDate } from '../../lib/dates';
import { errorMessage } from '../../lib/errors';
import { tr } from '../../lib/i18n';
import { formatMoney } from '../../lib/money';
import type { Cell } from '../../lib/xlsx';
import { useCards, type CreditCard } from '../cards/api';
import { findLaunched } from '../cards/installments';
import { fetchBills } from '../subscriptions/api';
import { findFixedRows } from '../subscriptions/find';
import { fetchExisting, fetchKnown, readFile, useImport, useUndoImport } from './api';
import { parseBackup, type Backup } from './backup';
import { detect, type Fixed, type Transactions } from './detect';
import { FixedDone, FixedReview } from './FixedImport';
import { ALREADY, countOf, joined, type OnFailure } from './helpers';
import {
  buildRows,
  FIELDS,
  findDuplicates,
  type ImportField,
  type ImportRow,
  type Mapping,
  type Positive,
} from './mapping';
import { ownMoney } from './ownMoney';
import { Finished, Preview } from './parts';
import { RestoreDone, RestoreReview } from './RestoreBackup';
import { takeShared } from './shared';
import { useCategoryGuess } from './useCategoryGuess';

const MAX_BYTES = 5_000_000;
const MAX_BACKUP_BYTES = 30_000_000;
const MAX_ROWS = 10_000;

const LABELS: Record<ImportField, string> = {
  date: tr('Data', 'Date'),
  amount: tr('Valor', 'Amount'),
  description: tr('Descrição', 'Description'),
  category: tr('Categoria', 'Category'),
  kind: tr('Tipo (gasto ou entrada)', 'Type (expense or income)'),
};

interface Loaded extends Transactions {
  /** A resposta da pessoa, quando o sinal dos valores deixa dúvida. */
  positive?: Positive;
}

const IN_FIXED = tr('já está nos fixos', 'already in fixed expenses');

const OWN = {
  bill: tr('pagamento de fatura', 'card bill payment'),
  savings: tr('aplicação ou resgate', 'savings transfer'),
};

const cellText = (cell: Cell | undefined) =>
  cell instanceof Date ? formatDate(cell.toISOString().slice(0, 10)) : String(cell ?? '');

export function ImportDialog({
  shared = false,
  onClose,
}: {
  /** Aberto pelo Compartilhar de outro app. */
  shared?: boolean;
  onClose: () => void;
}) {
  const [file, setFile] = useState<Loaded>();
  const [fixed, setFixed] = useState<Fixed>();
  const [backup, setBackup] = useState<Backup>();
  const [adjusting, setAdjusting] = useState(false);
  const [failure, setFailure] = useState<string>();
  const [done, setDone] = useState<ReactNode>();

  function back() {
    setFailure(undefined);
    if (adjusting) return setAdjusting(false);
    setFile(undefined);
    setFixed(undefined);
    setBackup(undefined);
  }

  return (
    <Dialog
      wide
      title={tr('Importar planilha', 'Import a spreadsheet')}
      onBack={(file || fixed || backup) && !done ? back : undefined}
      onClose={onClose}
    >
      <div className="flex flex-col gap-4">
        {failure && <Alert tone="error">{failure}</Alert>}
        {done ??
          (backup ? (
            <RestoreReview
              backup={backup}
              onFailure={setFailure}
              onDone={(restored) => setDone(<RestoreDone restored={restored} onClose={onClose} />)}
            />
          ) : fixed ? (
            <FixedReview
              fixed={fixed}
              onFailure={setFailure}
              onDone={(ids, month) =>
                setDone(
                  <FixedDone ids={ids} month={month} onFailure={setFailure} onClose={onClose} />,
                )
              }
            />
          ) : !file ? (
            <Upload
              shared={shared}
              onFailure={setFailure}
              onBackup={setBackup}
              onLoaded={(found) => (found.type === 'fixed' ? setFixed(found) : setFile(found))}
            />
          ) : adjusting ? (
            <Columns
              file={file}
              onFailure={setFailure}
              onChange={(mapping) => {
                setFailure(undefined);
                setAdjusting(false);
                setFile({ ...file, mapping });
              }}
            />
          ) : (
            <Check
              file={file}
              onChange={setFile}
              onAdjust={() => setAdjusting(true)}
              onFailure={setFailure}
              onDone={(result) =>
                setDone(<Done {...result} onFailure={setFailure} onClose={onClose} />)
              }
            />
          ))}
      </div>
    </Dialog>
  );
}

function Upload({
  shared,
  onFailure,
  onBackup,
  onLoaded,
}: {
  shared: boolean;
  onFailure: OnFailure;
  onBackup: (backup: Backup) => void;
  onLoaded: (found: Transactions | Fixed) => void;
}) {
  const [busy, setBusy] = useState(false);

  async function open(file: File | undefined) {
    if (!file) return;
    onFailure(undefined);
    const json = /\.json$/i.test(file.name);
    const max = json ? MAX_BACKUP_BYTES : MAX_BYTES;
    if (file.size > max)
      return onFailure(
        tr(`O arquivo passa de ${max / 1e6} MB.`, `The file is larger than ${max / 1e6} MB.`),
      );
    setBusy(true);
    try {
      if (json) {
        const backup = parseBackup(await file.text());
        if (backup) return onBackup(backup);
        return onFailure(
          tr('Esse arquivo não é um backup do MyFinance.', 'This file is not a MyFinance backup.'),
        );
      }
      const sheets = await readFile(file);
      if (sheets.some((s) => s.rows.length > MAX_ROWS))
        return onFailure(
          tr('Use no máximo 10 mil linhas por arquivo.', 'Use at most 10,000 rows per file.'),
        );
      const found = detect(sheets);
      if (found) onLoaded(found);
      else
        onFailure(
          tr(
            'Não achamos lançamentos nesse arquivo. Cada linha precisa ter data e valor. Uma lista de contas do mês também serve, com nome e valor mensal.',
            "We couldn't find transactions in this file. Each row needs a date and an amount. A list of monthly bills also works, with name and monthly amount.",
          ),
        );
    } catch {
      onFailure(
        tr(
          'Não deu para ler esse arquivo. Use OFX, CSV ou Excel (.xlsx).',
          "We couldn't read this file. Use OFX, CSV or Excel (.xlsx).",
        ),
      );
    } finally {
      setBusy(false);
    }
  }

  const taken = useRef(false);
  useEffect(() => {
    if (!shared || taken.current) return;
    taken.current = true;
    void takeShared().then(open, () => undefined);
  });

  return (
    <label
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        void open(e.dataTransfer.files[0]);
      }}
      aria-busy={busy || undefined}
      className="flex cursor-pointer flex-col items-center gap-3 rounded-3xl border-2 border-dashed border-border p-8 text-center hover:bg-fill/60 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary"
    >
      <Icon name="upload" className="size-10 text-primary" />
      <span className="text-lg font-semibold">
        {tr('Escolha ou arraste o arquivo', 'Choose or drop the file')}
      </span>
      <span className="max-w-md text-sm text-muted">
        {tr(
          'Extrato, fatura ou planilha sua, em OFX, CSV ou Excel (.xlsx). O app entende as colunas sozinho, e você confere antes de salvar. O backup do MyFinance também entra por aqui.',
          'A bank statement, card bill or your own spreadsheet, in OFX, CSV or Excel (.xlsx). The app figures out the columns, and you check before saving. Your MyFinance backup goes in here too.',
        )}
      </span>
      <input
        type="file"
        accept=".ofx,.csv,.txt,.xlsx,.json,application/x-ofx,application/json,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        className="sr-only"
        aria-label={tr('Arquivo da planilha', 'Spreadsheet file')}
        onChange={(e) => {
          void open(e.target.files?.[0]);
          // Deixa escolher o mesmo arquivo de novo depois de corrigir.
          e.target.value = '';
        }}
      />
    </label>
  );
}

/** Pergunta só o que o arquivo deixa em dúvida; sem dúvida, vai direto para a conferência. */
function Check({
  file,
  onChange,
  onAdjust,
  onFailure,
  onDone,
}: {
  file: Loaded;
  onChange: (file: Loaded) => void;
  onAdjust: () => void;
  onFailure: OnFailure;
  onDone: (result: { importId: string; count: number }) => void;
}) {
  const { options, mapping, tables, positive } = file;
  const field = options.date.length > 1 ? 'date' : options.amount.length > 1 ? 'amount' : null;
  if (field) {
    const { rows, headerRow } = tables[0]!;
    return (
      <Question
        title={
          field === 'date'
            ? tr('Qual destas é a data do lançamento?', 'Which of these is the transaction date?')
            : tr('Qual destes é o valor do lançamento?', 'Which of these is the amount?')
        }
        options={options[field].map((column) => ({
          label:
            cellText(rows[headerRow]?.[column]) ||
            tr(`Coluna ${column + 1}`, `Column ${column + 1}`),
          hint: rows
            .slice(headerRow + 1, headerRow + 4)
            .map((r) => cellText(r[column]))
            .filter(Boolean)
            .join(' · '),
          onSelect: () =>
            onChange({
              ...file,
              mapping: { ...mapping, [field]: column },
              options: { ...options, [field]: [column] },
            }),
        }))}
      />
    );
  }

  const built = buildRows(tables, mapping, positive);
  if (built.unsureSign && !positive) {
    const sample = built.good.find((r) => r.kind === 'income')!;
    const name = sample.description ?? formatDate(sample.occurred_on);
    return (
      <Question
        title={tr(
          `"${name}", de ${formatMoney(sample.amount_cents)}, foi um gasto ou uma entrada?`,
          `Was "${name}", ${formatMoney(sample.amount_cents)}, an expense or income?`,
        )}
        options={[
          {
            label: tr('Gasto', 'Expense'),
            hint: tr('Como numa fatura de cartão', 'Like in a card bill'),
            onSelect: () => onChange({ ...file, positive: 'expense' }),
          },
          {
            label: tr('Entrada', 'Income'),
            hint: tr('Como num extrato da conta', 'Like in an account statement'),
            onSelect: () => onChange({ ...file, positive: 'income' }),
          },
        ]}
      />
    );
  }
  return (
    <Review
      {...built}
      cardBill={file.cardBill || positive === 'expense'}
      onAdjust={onAdjust}
      onFailure={onFailure}
      onDone={onDone}
    />
  );
}

function Question({
  title,
  options,
}: {
  title: string;
  options: { label: string; hint: string; onSelect: () => void }[];
}) {
  return (
    <>
      <h3 className="text-lg font-semibold">{title}</h3>
      <div className="flex flex-col gap-2">
        {options.map((o, i) => (
          <button
            key={i}
            type="button"
            onClick={o.onSelect}
            className="flex min-h-14 flex-col justify-center rounded-2xl bg-fill/60 px-4 py-3 text-left hover:bg-fill"
          >
            <span className="font-semibold">{o.label}</span>
            <span className="text-sm text-muted">{o.hint}</span>
          </button>
        ))}
      </div>
    </>
  );
}

/** Para corrigir na mão o que o app entendeu errado. */
function Columns({
  file,
  onChange,
  onFailure,
}: {
  file: Loaded;
  onChange: (mapping: Mapping) => void;
  onFailure: OnFailure;
}) {
  const [mapping, setMapping] = useState(file.mapping);
  const { rows, headerRow } = file.tables[0]!;
  const width = Math.max(...rows.slice(0, 50).map((r) => r.length));

  function save() {
    const next = { ...mapping };
    // Trocar o valor na mão desfaz a leitura em duas colunas (entrada e saída).
    if (next.amount !== file.mapping.amount) delete next.credit;
    if (buildRows(file.tables, next).good.length === 0)
      return onFailure(
        tr(
          'Nenhuma linha tem data e valor válidos. Confira as colunas.',
          'No row has a valid date and amount. Check the columns.',
        ),
      );
    onChange(next);
  }

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        {FIELDS.map((field) => (
          <Select
            key={field}
            label={LABELS[field]}
            value={mapping[field]}
            onChange={(e) => setMapping({ ...mapping, [field]: Number(e.target.value) })}
          >
            <option value={-1}>{tr('Não tem', 'None')}</option>
            {Array.from({ length: width }, (_, i) => (
              <option key={i} value={i}>
                {cellText(rows[headerRow]?.[i]) || tr(`Coluna ${i + 1}`, `Column ${i + 1}`)}
              </option>
            ))}
          </Select>
        ))}
      </div>
      <div
        role="region"
        aria-label={tr('Começo do arquivo', 'Start of the file')}
        tabIndex={0}
        className="overflow-x-auto rounded-2xl bg-fill/60 p-3"
      >
        <table className="w-full text-left text-sm whitespace-nowrap">
          <tbody>
            {rows.slice(Math.max(0, headerRow), headerRow + 4).map((row, r) => (
              <tr key={r} className={r === 0 && headerRow >= 0 ? 'font-semibold' : 'text-muted'}>
                {row.map((cell, i) => (
                  <td key={i} className="px-2 py-1">
                    {cellText(cell)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Button onClick={save}>{tr('Salvar', 'Save')}</Button>
    </>
  );
}

/** Espera os cartões da conta, que mudam o que entra por padrão. */
function Review(props: Omit<Parameters<typeof ReviewRows>[0], 'cards'>) {
  const cards = useCards();
  return (
    <QueryStatus query={cards}>
      <ReviewRows {...props} cards={cards.data ?? []} />
    </QueryStatus>
  );
}

function ReviewRows({
  good: rows,
  bad,
  cardBill,
  cards,
  onAdjust,
  onFailure,
  onDone,
}: {
  good: ImportRow[];
  bad: { line: string; reason: string }[];
  cardBill: boolean;
  cards: CreditCard[];
  onAdjust: () => void;
  onFailure: OnFailure;
  onDone: (result: { importId: string; count: number }) => void;
}) {
  const [withDuplicates, setWithDuplicates] = useState(false);
  const [cardId, setCardId] = useState(cardBill && cards.length === 1 ? cards[0]!.id : '');
  // Sem cartão cadastrado, o pagamento da fatura no extrato pode ser o único registro dele.
  const [withBill, setWithBill] = useState(!cardBill && cards.length === 0);
  const [withSavings, setWithSavings] = useState(false);
  const run = useImport();
  const [id] = useState(() => crypto.randomUUID());
  const existing = useQuery({
    queryKey: ['import-check', id],
    queryFn: () => Promise.all([fetchExisting(rows), fetchBills(), fetchKnown()]),
    gcTime: 0,
  });
  const [saved = [], bills = [], known = []] = existing.data ?? [];
  // O mês já soma os gastos fixos: a mesma conta no extrato entraria duas vezes.
  const inFixed = findFixedRows(rows, bills);
  const launched = findLaunched(
    rows,
    saved.filter((s) => cardId && s.card_id === cardId && s.purchase_id),
  );
  const duplicates = new Set([...findDuplicates(rows, saved), ...inFixed, ...launched]);
  const own = rows.map((r) => ownMoney(r.description, cardBill || !!cardId));
  const include = { bill: withBill, savings: withSavings };
  const count = (kind: 'bill' | 'savings') =>
    own.filter((o, i) => o === kind && !duplicates.has(i)).length;
  const skipped = (i: number) =>
    (duplicates.has(i) && !withDuplicates) || (!!own[i] && !include[own[i]]);
  const selected = rows.filter((_, i) => !skipped(i));
  const category = useCategoryGuess(selected, known, (r) => r.description);
  const expenses = countOf(selected, 'expense');
  const incomes = countOf(selected, 'income');

  return (
    <QueryStatus query={existing}>
      <div>
        <p className="text-lg font-semibold">
          {tr(
            `Lançamentos prontos para entrar: ${selected.length}`,
            `Transactions ready to import: ${selected.length}`,
          )}
        </p>
        <p className="text-sm text-muted">
          {tr(
            `Gastos: ${expenses} · Entradas: ${incomes}`,
            `Expenses: ${expenses} · Income: ${incomes}`,
          )}
        </p>
      </div>
      {cards.length > 0 && (
        <Select
          label={tr('Esses gastos foram pagos com', 'These expenses were paid with')}
          value={cardId}
          onChange={(e) => setCardId(e.target.value)}
        >
          <option value="">{tr('Conta do banco', 'Bank account')}</option>
          {cards.map((c) => (
            <option key={c.id} value={c.id}>
              {tr(`Cartão ${c.name}`, `${c.name} card`)}
            </option>
          ))}
        </Select>
      )}
      {duplicates.size > 0 && (
        <label className="flex items-center gap-3 rounded-2xl bg-alert-soft p-3 text-sm">
          <input
            type="checkbox"
            checked={withDuplicates}
            onChange={(e) => setWithDuplicates(e.target.checked)}
            className="size-5 accent-primary-btn"
          />
          {tr(
            `Importar também os que já existem na conta (${duplicates.size})`,
            `Also import the ones already in your account (${duplicates.size})`,
          )}
        </label>
      )}
      {count('bill') > 0 && (
        <IncludeBox
          checked={withBill}
          onChange={setWithBill}
          label={tr(
            `Incluir pagamento de fatura (${count('bill')})`,
            `Include card bill payments (${count('bill')})`,
          )}
          hint={
            cardBill || cardId
              ? tr(
                  'É o pagamento desta fatura, não uma entrada.',
                  'It is the payment of this bill, not income.',
                )
              : cards.length > 0
                ? tr(
                    'As compras do cartão já contam. Marque só se elas não estiverem no app.',
                    'Your card purchases already count. Check it only if they are not in the app.',
                  )
                : tr(
                    'Desmarque se você também importa a fatura do cartão, para não contar duas vezes.',
                    'Uncheck it if you also import the card bill, so it does not count twice.',
                  )
          }
        />
      )}
      {count('savings') > 0 && (
        <IncludeBox
          checked={withSavings}
          onChange={setWithSavings}
          label={tr(
            `Incluir aplicações e resgates (${count('savings')})`,
            `Include savings transfers (${count('savings')})`,
          )}
          hint={tr('É dinheiro seu que só mudou de lugar.', 'It is your own money, just moved.')}
        />
      )}
      {bad.length > 0 && (
        <details className="text-sm">
          <summary className="cursor-pointer text-muted">
            {tr(`Linhas que ficam de fora: ${bad.length}`, `Skipped rows: ${bad.length}`)}
          </summary>
          <ul className="mt-1 max-h-32 overflow-y-auto text-muted">
            {bad.map((b) => (
              <li key={b.line}>
                {tr(`Linha ${b.line}: ${b.reason}`, `Row ${b.line}: ${b.reason}`)}
              </li>
            ))}
          </ul>
        </details>
      )}
      {category.fields}
      <Preview
        items={rows.map((r, i) => ({
          key: r.line,
          title: r.description ?? r.categoryName ?? tr('Sem descrição', 'No description'),
          detail: joined(
            formatDate(r.occurred_on),
            category.labelOf(r),
            inFixed.has(i) ? IN_FIXED : duplicates.has(i) && ALREADY,
            !!own[i] && OWN[own[i]],
          ),
          kind: r.kind,
          cents: r.amount_cents,
          skipped: skipped(i),
        }))}
      />
      <Button
        busy={run.isPending}
        disabled={selected.length === 0 || category.blocked}
        onClick={() => {
          onFailure(undefined);
          run.mutate(
            {
              rows: selected.map((r) => category.withCategory(r)),
              cardId: cardId || null,
              importId: id,
              retry: run.isError,
            },
            { onSuccess: onDone, onError: (e) => onFailure(errorMessage(e)) },
          );
        }}
      >
        {tr('Importar', 'Import')}
      </Button>
      <Button variant="plain" onClick={onAdjust}>
        {tr('Algo errado? Ajustar colunas', 'Something wrong? Adjust the columns')}
      </Button>
    </QueryStatus>
  );
}

function IncludeBox({
  checked,
  onChange,
  label,
  hint,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  hint: string;
}) {
  return (
    <label className="flex items-center gap-3 rounded-2xl bg-alert-soft p-3 text-sm">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="size-5 shrink-0 accent-primary-btn"
      />
      <span>
        {label}
        <span className="block text-muted">{hint}</span>
      </span>
    </label>
  );
}

function Done({
  importId,
  count,
  onFailure,
  onClose,
}: {
  importId: string;
  count: number;
  onFailure: OnFailure;
  onClose: () => void;
}) {
  const undo = useUndoImport();
  return (
    <Finished
      count={count}
      text={tr(
        'Dá para desfazer depois também, em Configurações.',
        'You can also undo it later, in Settings.',
      )}
      busy={undo.isPending}
      onUndo={() =>
        undo.mutate(importId, { onSuccess: onClose, onError: (e) => onFailure(errorMessage(e)) })
      }
    >
      <Link to="/assinaturas" className={buttonClass('soft')} onClick={onClose}>
        {tr('Ver assinaturas', 'See subscriptions')}
      </Link>
      <Button onClick={onClose}>{tr('Pronto', 'Done')}</Button>
    </Finished>
  );
}
