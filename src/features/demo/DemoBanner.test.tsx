import type { Session } from '@supabase/supabase-js';
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SessionContext } from '../../app/session';
import { fakeSession } from '../../app/test-utils';
import { DemoBanner } from './DemoBanner';

const signOutAndLeave = vi.fn((_scope: string, _path: string) => Promise.resolve());
vi.mock('../auth/client', () => ({
  signOutAndLeave: (scope: string, path: string) => signOutAndLeave(scope, path),
}));

afterEach(() => vi.clearAllMocks());

function renderWith(session: Session) {
  return render(
    <SessionContext.Provider value={{ session, loading: false }}>
      <DemoBanner />
    </SessionContext.Provider>,
  );
}

const anonymousSession = {
  ...fakeSession,
  user: { ...fakeSession.user, is_anonymous: true },
} as Session;

describe('DemoBanner', () => {
  it('tells an anonymous visitor the data is fictional and offers a real account', () => {
    renderWith(anonymousSession);
    expect(
      screen.getByText(
        'Você está numa demonstração. Os dados são fictícios e serão apagados em 24 horas.',
      ),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Criar minha conta' }));
    expect(signOutAndLeave).toHaveBeenCalledWith('local', '/criar-conta');
  });

  it('is hidden for a real account', () => {
    const { container } = renderWith(fakeSession);
    expect(container).toBeEmptyDOMElement();
  });
});
