import { fireEvent, render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SessionContext } from '../../app/session';
import { fakeSession } from '../../app/test-utils';
import type { Session } from '../../lib/auth';
import { DemoNotice } from './DemoNotice';

const signOutAndLeave = vi.fn((_scope: string, _path: string) => Promise.resolve());
vi.mock('../auth/client', () => ({
  signOutAndLeave: (scope: string, path: string) => signOutAndLeave(scope, path),
}));

afterEach(() => {
  vi.clearAllMocks();
  localStorage.removeItem(`myfinance:demo-seen:${fakeSession.user.id}`);
});

// O jsdom não tem showModal.
HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
  this.open = true;
};

function renderWith(session: Session) {
  return render(
    <SessionContext.Provider value={{ session, loading: false }}>
      <RouterProvider router={createMemoryRouter([{ path: '/', element: <DemoNotice /> }])} />
    </SessionContext.Provider>,
  );
}

const anonymousSession = {
  ...fakeSession,
  user: { ...fakeSession.user, demo: true, createdAt: new Date().toISOString() },
} as Session;

describe('DemoNotice', () => {
  it('tells an anonymous visitor the data is fictional and offers a real account', () => {
    renderWith(anonymousSession);
    const welcome = screen.getByRole('dialog', { name: 'Esta é uma demonstração' });
    expect(welcome).toHaveTextContent('Os dados são de mentira e somem em 24 horas.');
    fireEvent.click(screen.getByRole('button', { name: 'Começar' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Criar conta' }));
    expect(signOutAndLeave).toHaveBeenCalledWith('local', '/criar-conta');
  });

  it('says an expired demo was deleted and offers to start again', () => {
    const created = new Date(Date.now() - 24.5 * 3600_000).toISOString();
    renderWith({
      ...anonymousSession,
      user: { ...anonymousSession.user, createdAt: created },
    } as Session);
    expect(screen.getByRole('dialog', { name: 'A demonstração acabou' })).toHaveTextContent(
      'Ela passou de 24 horas e os dados foram apagados.',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Começar de novo' }));
    expect(signOutAndLeave).toHaveBeenCalledWith('local', '/demonstracao');
  });

  it('is hidden for a real account', () => {
    const { container } = renderWith(fakeSession);
    expect(container).toBeEmptyDOMElement();
  });
});
