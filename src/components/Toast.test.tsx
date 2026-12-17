import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from './Toast';
import { TOAST_MS, useToast } from './useToast';

function Trigger({ onAction }: { onAction?: () => void }) {
  const toast = useToast();
  return (
    <button
      type="button"
      onClick={() => toast.show('Lançamento apagado.', onAction && { label: 'Desfazer', onAction })}
    >
      apagar
    </button>
  );
}

afterEach(() => vi.useRealTimers());

describe('Toast', () => {
  it('shows the message and hides it after 6 seconds', () => {
    vi.useFakeTimers();
    render(
      <ToastProvider>
        <Trigger />
      </ToastProvider>,
    );
    fireEvent.click(screen.getByText('apagar'));
    expect(screen.getByRole('status')).toHaveTextContent('Lançamento apagado.');
    expect(TOAST_MS).toBe(6000);
    act(() => vi.advanceTimersByTime(5999));
    expect(screen.getByRole('status')).toHaveTextContent('Lançamento apagado.');
    act(() => vi.advanceTimersByTime(1));
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });

  it('the action runs once and closes the toast', () => {
    const onAction = vi.fn();
    render(
      <ToastProvider>
        <Trigger onAction={onAction} />
      </ToastProvider>,
    );
    fireEvent.click(screen.getByText('apagar'));
    fireEvent.click(screen.getByRole('button', { name: 'Desfazer' }));
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });
});
