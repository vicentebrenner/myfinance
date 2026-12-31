import { describe, expect, it } from 'vitest';
import { notificationText, type Notification } from './notificationText';

const base = { key: 'k', ref_id: 'x', month: '2027-01-01', name: 'Mercado', amount_cents: 85000 };

function read(n: Notification) {
  const { title, detail, to } = notificationText(n);
  return [title, detail.replace(/\s/g, ' '), to];
}

describe('notificationText', () => {
  it('tells apart late and due soon', () => {
    const fixed = { ...base, name: 'Aluguel', due_on: '2027-01-10' };
    expect(read({ ...fixed, kind: 'late' })).toEqual([
      'Aluguel está atrasado',
      'R$ 850,00 · venceu em 10/01',
      '/fixos?mes=2027-01',
    ]);
    expect(read({ ...fixed, kind: 'due' })).toEqual([
      'Aluguel vence em breve',
      'R$ 850,00 · vence em 10/01',
      '/fixos?mes=2027-01',
    ]);
  });
  it('tells apart 80% and over the budget', () => {
    expect(read({ ...base, kind: 'budget_80' })[0]).toBe('Mercado já usou 80% do orçamento');
    expect(read({ ...base, kind: 'budget_over' })).toEqual([
      'Mercado passou do orçamento',
      'Gasto de R$ 850,00 em janeiro de 2027',
      '/orcamento?mes=2027-01',
    ]);
  });
  it('says when a yearly bill comes back', () => {
    expect(read({ ...base, name: 'IPVA', kind: 'yearly', due_on: '2027-01-20' })).toEqual([
      'IPVA volta em janeiro',
      'Estava em R$ 850,00. Confira o valor deste ano',
      '/fixos?mes=2027-01',
    ]);
  });
  it('reminds to check the price in its month', () => {
    expect(read({ ...base, name: 'Aluguel', kind: 'review' })).toEqual([
      'Aluguel pode ter reajuste em janeiro',
      'Está em R$ 850,00. Confira se mudou',
      '/fixos?mes=2027-01',
    ]);
  });
  it('says until when the warranty goes', () => {
    expect(read({ ...base, name: 'Fone', kind: 'warranty', due_on: '2028-01-10' })).toEqual([
      'A garantia de Fone está acabando',
      'Vale até 10/01/2028',
      '/lancamentos?mes=2027-01',
    ]);
  });
  it('links goals to their page', () => {
    expect(read({ ...base, kind: 'goal_behind' })).toEqual([
      'Mercado está atrás do ritmo',
      'Faltam R$ 850,00 para a meta',
      '/caixinhas/x',
    ]);
    expect(read({ ...base, kind: 'goal_reached' })[0]).toBe('Mercado atingiu a meta');
  });
  it('links the open month to its closing', () => {
    expect(read({ key: 'k', kind: 'closing', month: '2026-12-01' })).toEqual([
      'O resumo de dezembro de 2026 está pronto',
      'Veja o que mudou e feche o mês',
      '/fechamento?mes=2026-12',
    ]);
  });
});
