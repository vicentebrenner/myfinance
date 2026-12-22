import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { renderAt } from '../../app/test-utils';
import { AuthError } from '../../lib/auth';

const signIn = vi.fn();
const resendConfirmation = vi.fn(async () => {});
vi.mock('../../lib/auth', async (original) => ({
  ...(await original<object>()),
  signIn: (...args: unknown[]) => signIn(...args),
  resendConfirmation: (...args: []) => resendConfirmation(...args),
}));
afterEach(() => vi.clearAllMocks());

it('offers to resend the confirmation e-mail to who has not confirmed yet', async () => {
  signIn.mockRejectedValue(new AuthError('EMAIL_NOT_VERIFIED'));
  renderAt('/entrar');
  fireEvent.change(await screen.findByLabelText('E-mail'), {
    target: { value: 'ana@exemplo.com' },
  });
  fireEvent.change(screen.getByLabelText('Senha'), { target: { value: 'senha1234' } });
  fireEvent.click(screen.getByRole('button', { name: 'Entrar' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Reenviar e-mail' }));
  await waitFor(() => expect(resendConfirmation).toHaveBeenCalledWith('ana@exemplo.com', 'pt'));
  expect(
    await screen.findByText('Enviamos um novo link para ana@exemplo.com.'),
  ).toBeInTheDocument();
});
