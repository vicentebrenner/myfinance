import { describe, expect, it } from 'vitest';
import { centsToCsv, toCsv } from './csv';

describe('toCsv', () => {
  it('starts with a BOM and uses semicolons and CRLF', () => {
    expect(toCsv(['a', 'b'], [[1, 'x']])).toBe('\uFEFFa;b\r\n1;x\r\n');
  });

  it('quotes fields with separator, quotes or line breaks', () => {
    expect(toCsv(['t'], [['a;b'], ['diz "oi"'], ['l1\nl2']])).toBe(
      '\uFEFFt\r\n"a;b"\r\n"diz ""oi"""\r\n"l1\nl2"\r\n',
    );
  });

  it('keeps text that looks like a formula as text', () => {
    const csv = toCsv(['t'], [['=1+1'], ['+55'], ['-x'], ['@SOMA'], ['\tA'], ['\rB']]);
    expect(csv.split('\r\n').slice(1, 7)).toEqual([
      "'=1+1",
      "'+55",
      "'-x",
      "'@SOMA",
      "'\tA",
      `"'\rB"`,
    ]);
  });

  it('leaves numbers and empty values alone', () => {
    expect(toCsv(['n', 'v'], [[-5, null]])).toBe('\uFEFFn;v\r\n-5;\r\n');
  });
});

describe('centsToCsv', () => {
  it('uses a decimal comma and no thousands separator', () => {
    expect(centsToCsv(123456)).toBe('1234,56');
    expect(centsToCsv(5)).toBe('0,05');
    expect(centsToCsv(100000000)).toBe('1000000,00');
  });
});
