import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { MonthPicker } from './MonthPicker';

describe('MonthPicker', () => {
  it('shows the month and moves across the year boundary', () => {
    const onChange = vi.fn();
    render(<MonthPicker month="2026-12-01" onChange={onChange} />);
    expect(screen.getByText('Dezembro de 2026')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Próximo mês' }));
    expect(onChange).toHaveBeenLastCalledWith('2027-01-01');
    fireEvent.click(screen.getByRole('button', { name: 'Mês anterior' }));
    expect(onChange).toHaveBeenLastCalledWith('2026-11-01');
  });
});
