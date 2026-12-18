import { useState } from 'react';
import { Alert } from '../../components/Alert';
import { Dialog } from '../../components/Dialog';
import { Icon, type IconName } from '../../components/Icon';
import { todaySP } from '../../lib/dates';
import { errorMessage } from '../../lib/errors';
import { tr } from '../../lib/i18n';
import { download, exportAllJson, exportXlsx } from './exportData';

interface Format {
  id: 'xlsx' | 'json';
  icon: IconName;
  title: string;
  text: string;
  run: () => Promise<Blob>;
}

const FORMATS: Format[] = [
  {
    id: 'xlsx',
    icon: 'list',
    title: tr('Planilha do Excel (.xlsx)', 'Excel spreadsheet (.xlsx)'),
    text: tr(
      'Uma aba para cada assunto. Abre também no Google Planilhas.',
      'One tab per subject. It also opens in Google Sheets.',
    ),
    run: exportXlsx,
  },
  {
    id: 'json',
    icon: 'archive',
    title: 'Backup (JSON)',
    text: tr(
      'Tudo num arquivo só, para guardar e restaurar depois em Importar.',
      'Everything in a single file, to keep and restore later in Import.',
    ),
    run: exportAllJson,
  },
];

export function ExportDialog({ onClose }: { onClose: () => void }) {
  const [busy, setBusy] = useState<string>();
  const [failure, setFailure] = useState<string>();

  async function run(format: Format) {
    setFailure(undefined);
    setBusy(format.id);
    try {
      download(await format.run(), `myfinance-${todaySP()}.${format.id}`);
      onClose();
    } catch (e) {
      setFailure(errorMessage(e));
      setBusy(undefined);
    }
  }

  return (
    <Dialog title={tr('Exportar dados', 'Export data')} onClose={onClose}>
      <div className="flex flex-col gap-3">
        {failure && <Alert tone="error">{failure}</Alert>}
        {FORMATS.map((f) => (
          <button
            key={f.id}
            type="button"
            disabled={!!busy}
            aria-busy={busy === f.id || undefined}
            onClick={() => void run(f)}
            className="flex items-center gap-4 rounded-2xl bg-fill/60 p-4 text-left hover:bg-fill disabled:opacity-60"
          >
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
              <Icon name={f.icon} className="size-6" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">{f.title}</span>
              <span className="block text-sm text-muted">{f.text}</span>
            </span>
            <Icon name="download" className="size-5 text-muted" />
          </button>
        ))}
      </div>
    </Dialog>
  );
}
