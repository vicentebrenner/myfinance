import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import { switchLang } from '../../lib/i18n';
import { LangToggle } from './LangToggle';
import { saveLanguage } from './saveLanguage';

vi.mock('./saveLanguage', () => ({ saveLanguage: vi.fn() }));
vi.mock('../../lib/i18n', async (original) => ({
  ...(await original<typeof import('../../lib/i18n')>()),
  switchLang: vi.fn(),
}));

beforeEach(() => vi.clearAllMocks());

it('on a public page, only changes this browser', async () => {
  render(<LangToggle />);
  expect(screen.getByRole('button', { name: 'Português' })).toHaveAttribute('aria-pressed', 'true');
  await userEvent.click(screen.getByRole('button', { name: 'English' }));
  expect(saveLanguage).not.toHaveBeenCalled();
  expect(switchLang).toHaveBeenCalledWith('en');
});

it('in Settings, does not switch if the account could not be saved', async () => {
  vi.mocked(saveLanguage).mockRejectedValueOnce(new TypeError('Failed to fetch'));
  render(<LangToggle save />);
  await userEvent.click(screen.getByRole('button', { name: 'English' }));
  expect(await screen.findByText('Sem conexão. Tente de novo.')).toBeInTheDocument();
  expect(switchLang).not.toHaveBeenCalled();
});
