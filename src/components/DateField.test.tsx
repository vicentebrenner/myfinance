import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DateField, MonthField } from './DateField';

beforeEach(() => vi.useFakeTimers({ now: new Date('2026-12-19T15:00:00Z') }));
afterEach(() => vi.useRealTimers());

describe('pickers with a minimum', () => {
  it('MonthField does not go to a year before it', () => {
    render(<MonthField label="Prazo" name="deadline" min="2026-12-01" />);
    fireEvent.click(screen.getByRole('button', { name: /Prazo/ }));
    expect(screen.getByRole('button', { name: 'Ano anterior' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Novembro de 2026' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Dezembro de 2026' })).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: 'Próximo ano' }));
    expect(screen.getByRole('button', { name: 'Ano anterior' })).toBeEnabled();
  });

  it('DateField does not go to a month before it', () => {
    render(<DateField label="Data" name="date" defaultValue="2026-01-10" min="2025-12-01" />);
    fireEvent.click(screen.getByRole('button', { name: /Data/ }));
    const previous = screen.getByRole('button', { name: 'Mês anterior' });
    fireEvent.click(previous);
    expect(screen.getByText('Dezembro de 2025')).toBeInTheDocument();
    expect(previous).toBeDisabled();
  });

  it('keeps an old value that is already saved', () => {
    const { container } = render(
      <MonthField label="Prazo" name="deadline" defaultValue="2024-05-01" min="2026-12-01" />,
    );
    expect(container.querySelector('input[name=deadline]')).toHaveValue('2024-05-01');
  });
});
