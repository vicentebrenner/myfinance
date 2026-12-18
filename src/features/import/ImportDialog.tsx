import { useState } from 'react';
import { Alert } from '../../components/Alert';
import { Button } from '../../components/Button';
import { Dialog } from '../../components/Dialog';
import { Icon } from '../../components/Icon';
import { Select } from '../../components/Select';
import { formatDate } from '../../lib/dates';
import { errorMessage } from '../../lib/errors';
import { tr } from '../../lib/i18n';
import { formatMoney } from '../../lib/money';
import type { Cell } from '../../lib/xlsx';
import { useCategories } from '../categories/api';
import { fetchExisting, missingCategories, readFile, useImport, useUndoImport } from './api';
import {
  buildRows,
  FIELDS,
  findDuplicates,
  guessMapping,
  type ImportField,
  type ImportRow,
  type Mapping,
} from './mapping';

const MAX_BYTES = 5_000_000;
const MAX_ROWS = 10_000;
const PREVIEW = 50;

const LABELS: Record<ImportField, string> = {
  date: tr('Data', 'Date'),
  amount: tr('Valor', 'Amount'),
  description: tr('Descrição', 'Description'),
  category: tr('Categoria', 'Category'),
  kind: tr('Tipo (gasto ou entrada)', 'Type (expense or income)'),
};

interface Loaded {
  name: string;
  rows: Cell[][];
  headerRow: number;
  mapping: Mapping;
}

interface Checked {
  rows: ImportRow[];
  bad: { line: number; reason: string }[];
  duplicates: Set<number>;
}

const cellText = (cell: Cell) =>
  cell instanceof Date ? formatDate(cell.toISOString().slice(0, 10)) : String(cell ?? '');

/** Importar em 3 passos: enviar o arquivo, dizer as colunas e conferir antes de gravar. */
export function ImportDialog({ onClose }: { onClose: () => void }) {
  const [file, setFile] = useState<Loaded>();
  const [checked, setChecked] = useState<Checked>();
  const [failure, setFailure] = useState<string>();
  const [done, setDone] = useState<{ importId: string; count: number }>();
  const step = done ? 4 : checked ? 3 : file ? 2 : 1;

  return (
    <Dialog
      wide
      title={tr('Importar planilha', 'Import a spreadsheet')}
      onBack={
        step === 2 || step === 3
          ? () => {
              setFailure(undefined);
              if (step === 3) setChecked(undefined);
              else setFile(undefined);
            }
          : undefined
      }
      onClose={onClose}
    >
      <div className="flex flex-col gap-4">
        {step < 4 && (
          <p className="text-sm font-medium text-muted">
            {tr(`Passo ${step} de 3`, `Step ${step} of 3`)}
          </p>
        )}
        {failure && <Alert tone="error">{failure}</Alert>}
        {done ? (
          <Done {...done} onFailure={setFailure} onClose={onClose} />
        ) : checked ? (
          <Review checked={checked} onFailure={setFailure} onDone={setDone} />
        ) : file ? (
          <Columns
            file={file}
            onChange={(mapping) => setFile({ ...file, mapping })}
            onFailure={setFailure}
            onChecked={setChecked}
          />
        ) : (
          <Upload onFailure={setFailure} onLoaded={setFile} />
        )}
      </div>
    </Dialog>
  );
}

type OnFailure = (message: string | undefined) => void;

function Upload({
  onFailure,
  onLoaded,
}: {
  onFailure: OnFailure;
  onLoaded: (file: Loaded) => void;
}) {
  const [busy, setBusy] = useState(false);

  async function open(file: File | undefined) {
    if (!file) return;
    onFailure(undefined);
    if (file.size > MAX_BYTES)
      return onFailure(tr('O arquivo passa de 5 MB.', 'The file is larger than 5 MB.'));
    setBusy(true);
    try {
      const rows = await readFile(file);
      if (rows.length < 2) onFailure(tr('A planilha está vazia.', 'The spreadsheet is empty.'));
      else if (rows.length > MAX_ROWS)
        onFailure(
          tr('Use no máximo 10 mil linhas por arquivo.', 'Use at most 10,000 rows per file.'),
        );
      else onLoaded({ name: file.name, rows, ...guessMapping(rows) });
    } catch {
      onFailure(
        tr(
          'Não deu para ler esse arquivo. Use CSV ou Excel (.xlsx).',
          "We couldn't read this file. Use CSV or Excel (.xlsx).",
        ),
      );
    } finally {
      setBusy(false);
    }
  }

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
          'CSV ou Excel (.xlsx), com uma linha para cada gasto ou entrada. Você confere tudo antes de salvar.',
          'CSV or Excel (.xlsx), with one row for each expense or income. You check everything before saving.',
        )}
      </span>
      <input
        type="file"
        accept=".csv,.txt,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        className="sr-only"
        aria-label={tr('Arquivo da planilha', 'Spreadsheet file')}
        onChange={(e) => void open(e.target.files?.[0])}
      />
    </label>
  );
}

function Columns({
  file,
  onChange,
  onFailure,
  onChecked,
}: {
  file: Loaded;
  onChange: (mapping: Mapping) => void;
  onFailure: OnFailure;
  onChecked: (checked: Checked) => void;
}) {
  const [busy, setBusy] = useState(false);
  const header = file.rows[file.headerRow]!;

  async function check() {
    onFailure(undefined);
    if (file.mapping.date < 0 || file.mapping.amount < 0)
      return onFailure(
        tr(
          'Diga qual coluna tem a data e qual tem o valor.',
          'Tell us which column has the date and which has the amount.',
        ),
      );
    const { good, bad } = buildRows(file.rows, file.headerRow, file.mapping);
    if (good.length === 0)
      return onFailure(
        tr(
          'Nenhuma linha tem data e valor válidos. Confira as colunas.',
          'No row has a valid date and amount. Check the columns.',
        ),
      );
    setBusy(true);
    try {
      const duplicates = findDuplicates(good, await fetchExisting(good));
      onChecked({ rows: good, bad, duplicates });
    } catch (e) {
      onFailure(errorMessage(e));
      setBusy(false);
    }
  }

  return (
    <>
      <p>
        {tr('Que coluna de ', 'Which column of ')}
        <strong>{file.name}</strong>
        {tr(' tem cada informação?', ' has each piece of information?')}
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        {FIELDS.map((field) => (
          <Select
            key={field}
            label={LABELS[field]}
            value={file.mapping[field]}
            onChange={(e) => onChange({ ...file.mapping, [field]: Number(e.target.value) })}
          >
            <option value={-1}>{tr('Não tem', 'None')}</option>
            {header.map((cell, i) => (
              <option key={i} value={i}>
                {cellText(cell) || tr(`Coluna ${i + 1}`, `Column ${i + 1}`)}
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
            {file.rows.slice(file.headerRow, file.headerRow + 4).map((row, r) => (
              <tr key={r} className={r === 0 ? 'font-semibold' : 'text-muted'}>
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
      <Button busy={busy} onClick={() => void check()}>
        {tr('Continuar', 'Continue')}
      </Button>
    </>
  );
}

function Review({
  checked: { rows, bad, duplicates },
  onFailure,
  onDone,
}: {
  checked: Checked;
  onFailure: OnFailure;
  onDone: (result: { importId: string; count: number }) => void;
}) {
  const [withDuplicates, setWithDuplicates] = useState(false);
  const [chosen, setChosen] = useState('');
  const run = useImport();
  const categories = useCategories().data ?? [];
  const active = categories.filter((c) => !c.archived_at);
  const fallbackId = chosen || active.at(-1)?.id || '';
  const selected = rows.filter((_, i) => withDuplicates || !duplicates.has(i));
  const needsFallback = selected.some((r) => r.kind === 'expense' && !r.categoryName);
  const created = missingCategories(selected, categories);

  return (
    <>
      <p className="text-lg font-semibold">
        {tr(
          `Lançamentos prontos para entrar: ${selected.length}`,
          `Transactions ready to import: ${selected.length}`,
        )}
      </p>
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
      {created.length > 0 && (
        <p className="text-sm text-muted">
          {tr('Categorias novas: ', 'New categories: ')}
          {created.join(', ')}.
        </p>
      )}
      {needsFallback && (
        <Select
          label={tr('Gastos sem categoria vão para', 'Expenses without a category go to')}
          value={fallbackId}
          onChange={(e) => setChosen(e.target.value)}
        >
          {active.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Select>
      )}
      <ul
        aria-label={tr('Prévia', 'Preview')}
        tabIndex={0}
        className="max-h-72 divide-y divide-border/70 overflow-y-auto rounded-2xl bg-fill/60 px-4"
      >
        {rows.slice(0, PREVIEW).map((r, i) => {
          const skipped = duplicates.has(i) && !withDuplicates;
          return (
            <li key={r.line} className="flex items-center justify-between gap-3 py-2 text-sm">
              <span className="min-w-0">
                <span className={`block truncate font-medium ${skipped ? 'line-through' : ''}`}>
                  {r.description ?? r.categoryName ?? tr('Sem descrição', 'No description')}
                </span>
                <span className="block text-muted">
                  {formatDate(r.occurred_on)}
                  {r.categoryName && ` · ${r.categoryName}`}
                  {duplicates.has(i) && tr(' · já existe', ' · already there')}
                </span>
              </span>
              <span
                className={`font-semibold tabular-nums ${r.kind === 'income' ? 'text-primary' : ''}`}
              >
                {r.kind === 'income' ? '+' : '−'}
                {formatMoney(r.amount_cents)}
              </span>
            </li>
          );
        })}
      </ul>
      {rows.length > PREVIEW && (
        <p className="text-sm text-muted">
          {tr(
            `Mostrando as primeiras ${PREVIEW} linhas de ${rows.length}.`,
            `Showing the first ${PREVIEW} rows of ${rows.length}.`,
          )}
        </p>
      )}
      <Button
        busy={run.isPending}
        disabled={selected.length === 0 || (needsFallback && !fallbackId)}
        onClick={() => {
          onFailure(undefined);
          run.mutate(
            { rows: selected, fallbackId },
            { onSuccess: onDone, onError: (e) => onFailure(errorMessage(e)) },
          );
        }}
      >
        {tr('Importar', 'Import')}
      </Button>
    </>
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
    <div className="flex flex-col items-center gap-3 py-4 text-center">
      <span className="flex size-16 items-center justify-center rounded-full bg-primary-soft text-primary">
        <Icon name="check" className="size-8" />
      </span>
      <p role="status" className="text-lg font-semibold">
        {tr(`Importação concluída: ${count}`, `Import finished: ${count}`)}
      </p>
      <p className="text-sm text-muted">
        {tr(
          'Dá para desfazer depois também, em Configurações.',
          'You can also undo it later, in Settings.',
        )}
      </p>
      <div className="flex flex-wrap justify-center gap-2">
        <Button
          variant="secondary"
          busy={undo.isPending}
          onClick={() =>
            undo.mutate(importId, {
              onSuccess: onClose,
              onError: (e) => onFailure(errorMessage(e)),
            })
          }
        >
          {tr('Desfazer importação', 'Undo import')}
        </Button>
        <Button onClick={onClose}>{tr('Pronto', 'Done')}</Button>
      </div>
    </div>
  );
}
