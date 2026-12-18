import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { lang } from './i18n';

// O mínimo do formato .xlsx (um zip com XMLs) para exportar planilhas formatadas e ler.

export type Cell = string | number | Date | null;

export interface Sheet {
  name: string;
  columns: { header: string; width: number; type?: 'text' | 'money' | 'date' | 'number' }[];
  /** Na ordem das colunas. Dinheiro em centavos; data em 'YYYY-MM-DD'. */
  rows: (string | number | null)[][];
}

const DAY_MS = 86_400_000;
// O dia 0 do Excel, já contando o 29/02/1900 que ele inventou.
const EPOCH = Date.UTC(1899, 11, 30);
const STYLE = { text: 0, number: 0, money: 2, date: 3 };
const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';

const escape = (text: string) =>
  text
    // Caracteres de controle não existem em XML.
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

function columnName(index: number): string {
  const letter = String.fromCharCode(65 + (index % 26));
  return index < 26 ? letter : columnName(Math.floor(index / 26) - 1) + letter;
}

const textCell = (ref: string, text: string, style: number) =>
  `<c r="${ref}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${escape(text)}</t></is></c>`;

function sheetXml({ columns, rows }: Sheet): string {
  const last = columnName(columns.length - 1);
  const cols = columns
    .map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${c.width}" customWidth="1"/>`)
    .join('');
  const header = columns.map((c, i) => textCell(`${columnName(i)}1`, c.header, 1)).join('');
  const body = rows.map((row, r) => {
    const cells = row.map((value, i) => {
      const type = columns[i]!.type ?? 'text';
      const ref = `${columnName(i)}${r + 2}`;
      if (value === null || value === '') return '';
      if (type === 'text') return textCell(ref, String(value), 0);
      const number =
        type === 'date'
          ? (Date.parse(`${value}T00:00:00Z`) - EPOCH) / DAY_MS
          : type === 'money'
            ? Number(value) / 100
            : Number(value);
      return `<c r="${ref}" s="${STYLE[type]}"><v>${number}</v></c>`;
    });
    return `<row r="${r + 2}">${cells.join('')}</row>`;
  });
  return `${XML}<worksheet xmlns="${MAIN}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${cols}</cols><sheetData><row r="1">${header}</row>${body.join('')}</sheetData><autoFilter ref="A1:${last}${rows.length + 1}"/></worksheet>`;
}

const DATE_FORMAT = lang === 'en' ? 'yyyy\\-mm\\-dd' : 'dd/mm/yyyy';
const STYLES = `${XML}<styleSheet xmlns="${MAIN}"><numFmts count="1"><numFmt numFmtId="164" formatCode="${DATE_FORMAT}"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Arial"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Arial"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF12805C"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="4"><xf fontId="0"/><xf fontId="1" fillId="2" applyFont="1" applyFill="1"/><xf numFmtId="4" applyNumberFormat="1"/><xf numFmtId="164" applyNumberFormat="1"/></cellXfs></styleSheet>`;

export function writeXlsx(sheets: Sheet[]): Uint8Array<ArrayBuffer> {
  const files: Record<string, string> = {
    '[Content_Types].xml': `${XML}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`,
    '_rels/.rels': `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `${XML}<workbook xmlns="${MAIN}" xmlns:r="${REL}"><sheets>${sheets.map((s, i) => `<sheet name="${escape(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${REL}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="${REL}/styles" Target="styles.xml"/></Relationships>`,
    'xl/styles.xml': STYLES,
  };
  sheets.forEach((s, i) => (files[`xl/worksheets/sheet${i + 1}.xml`] = sheetXml(s)));
  return zipSync(Object.fromEntries(Object.entries(files).map(([n, c]) => [n, strToU8(c)])));
}

const BUILT_IN_DATES = new Set([14, 15, 16, 17, 18, 19, 20, 21, 22, 45, 46, 47]);

/** Estilos que mostram data: no arquivo, a data é só um número. */
function dateStyles(styles: Document | undefined): Set<number> {
  const found = new Set<number>();
  if (!styles) return found;
  const custom = new Set<number>();
  for (const f of styles.getElementsByTagNameNS('*', 'numFmt')) {
    const code = (f.getAttribute('formatCode') ?? '').replace(/"[^"]*"|\[[^\]]*\]|\\./g, '');
    if (/[dy]/i.test(code)) custom.add(Number(f.getAttribute('numFmtId')));
  }
  const xfs = styles.getElementsByTagNameNS('*', 'cellXfs')[0];
  [...(xfs?.children ?? [])].forEach((xf, i) => {
    const id = Number(xf.getAttribute('numFmtId'));
    if (BUILT_IN_DATES.has(id) || custom.has(id)) found.add(i);
  });
  return found;
}

function columnIndex(ref: string): number {
  return [.../^[A-Z]+/.exec(ref)![0]].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;
}

const textOf = (el: Element) =>
  [...el.getElementsByTagNameNS('*', 't')].map((t) => t.textContent).join('');

/** Todas as abas visíveis, na ordem do arquivo. */
export function readXlsx(bytes: Uint8Array): { name: string; rows: Cell[][] }[] {
  const files = unzipSync(bytes, { filter: (f) => /\.(xml|rels)$/.test(f.name) });
  const read = (path: string) => {
    const file = files[path];
    return file && new DOMParser().parseFromString(strFromU8(file), 'application/xml');
  };
  const targets = new Map(
    [
      ...(read('xl/_rels/workbook.xml.rels')?.getElementsByTagNameNS('*', 'Relationship') ?? []),
    ].map((r) => [r.getAttribute('Id'), r.getAttribute('Target')]),
  );
  const shared = [...(read('xl/sharedStrings.xml')?.getElementsByTagNameNS('*', 'si') ?? [])].map(
    textOf,
  );
  const dates = dateStyles(read('xl/styles.xml'));

  const sheets = [...(read('xl/workbook.xml')?.getElementsByTagNameNS('*', 'sheet') ?? [])].flatMap(
    (el) => {
      const target = targets.get(el.getAttributeNS(REL, 'id'));
      const sheet = target && read(target.startsWith('/') ? target.slice(1) : `xl/${target}`);
      if (!sheet || el.getAttribute('state')?.toLowerCase().includes('hidden')) return [];
      return [{ name: el.getAttribute('name') ?? '', rows: readRows(sheet, shared, dates) }];
    },
  );
  if (sheets.length === 0) throw new Error('not_xlsx');
  return sheets;
}

function readRows(sheet: Document, shared: string[], dates: Set<number>): Cell[][] {
  return [...sheet.getElementsByTagNameNS('*', 'row')].map((row) => {
    const cells: Cell[] = [];
    [...row.children].forEach((c, i) => {
      const ref = c.getAttribute('r');
      const index = ref ? columnIndex(ref) : i;
      while (cells.length < index) cells.push(null);
      const type = c.getAttribute('t');
      const value = c.getElementsByTagNameNS('*', 'v')[0]?.textContent ?? '';
      if (type === 'inlineStr') cells[index] = textOf(c);
      else if (type === 's') cells[index] = shared[Number(value)] ?? null;
      else if (type === 'str' || type === 'd') cells[index] = value;
      else if (value === '' || type === 'b' || type === 'e') cells[index] = null;
      else if (dates.has(Number(c.getAttribute('s'))))
        cells[index] = new Date(EPOCH + Math.floor(Number(value)) * DAY_MS);
      else cells[index] = Number(value);
    });
    return cells;
  });
}
