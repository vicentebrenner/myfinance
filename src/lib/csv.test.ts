import { expect, it } from 'vitest';
import { decodeText, parseCsv } from './csv';

it('finds the separator and respects quotes and line breaks inside them', () => {
  expect(parseCsv('\uFEFFdata;valor\r\n01/02/2026;"1.234,56"\r\n')).toEqual([
    ['data', 'valor'],
    ['01/02/2026', '1.234,56'],
  ]);
  expect(parseCsv('a,b\n"x, ""y""","l1\nl2"')).toEqual([
    ['a', 'b'],
    ['x, "y"', 'l1\nl2'],
  ]);
});

it('reads old Excel files saved in Windows-1252', () => {
  expect(decodeText(new Uint8Array([0x63, 0x61, 0x66, 0xe9]))).toBe('café');
  expect(decodeText(new TextEncoder().encode('café'))).toBe('café');
});
