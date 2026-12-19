import { describe, expect, it } from 'vitest';
import { parseRates, yearYield } from './goalYield';

describe('yearYield', () => {
  it('applies the yearly CDI and takes the income tax off', () => {
    expect(yearYield(100_000, 13.65)).toBe(11_261);
    expect(yearYield(0, 13.65)).toBe(0);
  });
});

describe('parseRates', () => {
  it('reads CDI and IPCA', () => {
    const answer = [
      { nome: 'Selic', valor: 13.75 },
      { nome: 'CDI', valor: 13.65 },
      { nome: 'IPCA', valor: 4.82 },
    ];
    expect(parseRates(answer)).toEqual({ cdi: 13.65, ipca: 4.82 });
  });

  it('refuses an answer without the rates or with absurd values', () => {
    expect(() => parseRates([{ nome: 'CDI', valor: 13.65 }])).toThrow();
    expect(() => parseRates({ error: 'x' })).toThrow();
    const absurd = [
      { nome: 'CDI', valor: 1365 },
      { nome: 'IPCA', valor: 4.82 },
    ];
    expect(() => parseRates(absurd)).toThrow();
  });
});
