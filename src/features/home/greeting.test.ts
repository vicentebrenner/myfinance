import { expect, test } from 'vitest';
import { greeting } from './greeting';

// São Paulo fica 3 horas atrás do UTC.
test.each([
  ['07:59', 'Boa noite'],
  ['08:00', 'Bom dia'],
  ['14:59', 'Bom dia'],
  ['15:00', 'Boa tarde'],
  ['20:59', 'Boa tarde'],
  ['21:00', 'Boa noite'],
  ['03:00', 'Boa noite'],
])('at %s UTC it says %s', (time, expected) => {
  expect(greeting(new Date(`2026-12-18T${time}:00Z`))).toBe(expected);
});
