import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import type { Session } from '@supabase/supabase-js';
import { SessionContext } from '../../app/session';
import { switchLang } from '../../lib/i18n';
import { LangToggle } from './LangToggle';
import { saveLanguage } from './saveLanguage';

vi.mock('./saveLanguage', () => ({ saveLanguage: vi.fn() }));
vi.mock('../../lib/i18n', async (original) => ({
  ...(await original<typeof import('../../lib/i18n')>()),
  switchLang: vi.fn(),
}));

function open(session: Session | null) {
  render(
    <SessionContext.Provider value={{ session, loading: false }}>
      <LangToggle />
    </SessionContext.Provider>,
  );
}

beforeEach(() => vi.clearAllMocks());

it('signed out, only changes this browser', async () => {
  open(null);
  expect(screen.getByRole('button', { name: 'Português' })).toHaveAttribute('aria-pressed', 'true');
  await userEvent.click(screen.getByRole('button', { name: 'English' }));
  expect(saveLanguage).not.toHaveBeenCalled();
  expect(switchLang).toHaveBeenCalledWith('en');
});

it('signed in, does not switch if the account could not be saved', async () => {
  vi.mocked(saveLanguage).mockRejectedValueOnce(new TypeError('Failed to fetch'));
  open({ user: { id: 'u1' } } as Session);
  await userEvent.click(screen.getByRole('button', { name: 'English' }));
  expect(await screen.findByText('Sem conexão. Tente de novo.')).toBeInTheDocument();
  expect(switchLang).not.toHaveBeenCalled();
});
