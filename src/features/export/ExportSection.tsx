import { useState, type FormEvent } from 'react';
import { Alert } from '../../components/Alert';
import { Button } from '../../components/Button';
import { Field } from '../../components/Field';
import { errorMessage } from '../../lib/errors';
import { monthOf, todaySP } from '../../lib/dates';
import { download, exportAllJson, exportAllZip, exportTransactionsCsv } from './exportData';
import { tr } from '../../lib/i18n';

type Job = 'csv' | 'zip' | 'json';

/** "Exportar lançamentos (CSV)" do período e "Exportar tudo (ZIP)" (seção 7.14). */
export function ExportSection() {
  const today = todaySP();
  const [busy, setBusy] = useState<Job>();
  const [failed, setFailed] = useState<{ job: Job; text: string }>();
  const [rangeError, setRangeError] = useState<string>();
  const [range, setRange] = useState({ from: monthOf(today), to: today });

  async function run(job: Job) {
    setFailed(undefined);
    setBusy(job);
    try {
      if (job === 'csv') {
        const blob = await exportTransactionsCsv(range.from, range.to);
        download(
          blob,
          tr(
            `myfinance-lancamentos-${range.from}-a-${range.to}.csv`,
            `myfinance-transactions-${range.from}-to-${range.to}.csv`,
          ),
        );
      } else if (job === 'json') {
        download(await exportAllJson(), `myfinance-backup-${todaySP()}.json`);
      } else {
        download(await exportAllZip(), `myfinance-${todaySP()}.zip`);
      }
    } catch (e) {
      setFailed({ job, text: errorMessage(e) });
    } finally {
      setBusy(undefined);
    }
  }

  function exportCsv(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!range.from || !range.to || range.from > range.to) {
      setRangeError(
        tr(
          'A data inicial precisa vir antes da final.',
          'The start date must come before the end date.',
        ),
      );
      return;
    }
    setRangeError(undefined);
    void run('csv');
  }

  return (
    <>
      <p className="text-sm text-muted">
        {tr(
          'Arquivos CSV que abrem no Excel e no Google Planilhas. O ZIP traz um arquivo para cada tipo de dado. O backup em JSON traz tudo num arquivo só, para guardar ou levar a outro sistema.',
          'CSV files that open in Excel and Google Sheets. The ZIP has one file for each type of data. The JSON backup has everything in a single file, to keep or to take to another system.',
        )}
      </p>
      {failed && (
        <Alert tone="error">
          {failed.text}{' '}
          <button type="button" className="underline" onClick={() => void run(failed.job)}>
            {tr('Tentar de novo', 'Try again')}
          </button>
        </Alert>
      )}
      <form noValidate onSubmit={exportCsv} className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-3">
          <Field
            label={tr('De', 'From')}
            name="from"
            type="date"
            value={range.from}
            onChange={(e) => setRange({ ...range, from: e.target.value })}
            error={rangeError}
          />
          <Field
            label={tr('Até', 'To')}
            name="to"
            type="date"
            value={range.to}
            onChange={(e) => setRange({ ...range, to: e.target.value })}
          />
        </div>
        <div className="flex flex-wrap gap-3">
          <Button type="submit" busy={busy === 'csv'} disabled={busy !== undefined}>
            {tr('Exportar lançamentos (CSV)', 'Export transactions (CSV)')}
          </Button>
          <Button
            variant="secondary"
            busy={busy === 'zip'}
            disabled={busy !== undefined}
            onClick={() => void run('zip')}
          >
            {tr('Exportar tudo (ZIP)', 'Export everything (ZIP)')}
          </Button>
          <Button
            variant="secondary"
            busy={busy === 'json'}
            disabled={busy !== undefined}
            onClick={() => void run('json')}
          >
            {tr('Backup completo (JSON)', 'Full backup (JSON)')}
          </Button>
        </div>
      </form>
    </>
  );
}
