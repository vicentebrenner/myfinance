import { expect, it } from 'vitest';
import { readXlsx, writeXlsx } from './xlsx';

it('writes a workbook and reads the sheets back, with dates and money', () => {
  const file = writeXlsx([
    {
      name: 'Lançamentos',
      columns: [
        { header: 'Data', width: 12, type: 'date' },
        { header: 'Descrição', width: 30 },
        { header: 'Vazia', width: 10 },
        { header: 'Valor', width: 12, type: 'money' },
      ],
      rows: [['2026-12-18', '=A1 & <"café">', null, 123456]],
    },
    { name: 'Outra', columns: [{ header: 'x', width: 5 }], rows: [] },
  ]);
  expect(readXlsx(file)).toEqual([
    {
      name: 'Lançamentos',
      rows: [
        ['Data', 'Descrição', 'Vazia', 'Valor'],
        [new Date('2026-12-18T00:00:00Z'), '=A1 & <"café">', null, 1234.56],
      ],
    },
    { name: 'Outra', rows: [['x']] },
  ]);
});

it('refuses a file that is not a workbook', () => {
  expect(() => readXlsx(new Uint8Array([1, 2, 3]))).toThrow();
});
