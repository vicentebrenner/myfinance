import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeSession, renderAt } from '../app/test-utils';

const signIn = vi.fn();
const createDemoUser = vi.fn(async () => ({ email: 'demo-1@demo.invalid', password: 'x' }));
const rpc = vi.fn();
const from = vi.fn(() => ({
  select: () => ({ maybeSingle: () => new Promise(() => {}), single: () => new Promise(() => {}) }),
}));
vi.mock('../lib/db', () => ({ db: { rpc, from } }));
vi.mock('../lib/auth', async (original) => ({
  ...(await original<object>()),
  signIn: (...args: unknown[]) => signIn(...args),
  createDemoUser: () => createDemoUser(),
}));

afterEach(() => {
  vi.clearAllMocks();
});

const demoSession = {
  user: { ...fakeSession.user, email: 'demo-1@demo.invalid', demo: true },
};

describe('Demo', () => {
  it('creates a visitor account, seeds the fictional data and opens Início', async () => {
    rpc.mockResolvedValue({ error: null });
    renderAt('/demonstracao');

    await waitFor(() => expect(window.location.pathname).toBe('/myfinance/inicio'));
    expect(signIn).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith('seed_demo_data');
    expect(signIn.mock.invocationCallOrder[0]).toBeLessThan(rpc.mock.invocationCallOrder[0]!);
  });

  it('retries only the seed when it fails', async () => {
    rpc.mockResolvedValueOnce({ error: { code: '42501', message: 'x' } });
    rpc.mockResolvedValueOnce({ error: null });
    renderAt('/demonstracao');

    fireEvent.click(await screen.findByRole('button', { name: 'Tentar de novo' }));
    await waitFor(() => expect(window.location.pathname).toBe('/myfinance/inicio'));
    expect(signIn).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledTimes(2);
  });

  it('skips the sign in when the demo session already exists', async () => {
    rpc.mockResolvedValue({ error: null });
    renderAt('/demonstracao', demoSession);

    await waitFor(() => expect(rpc).toHaveBeenCalledWith('seed_demo_data'));
    expect(signIn).not.toHaveBeenCalled();
  });

  it('a real account goes straight to Início without demo data', async () => {
    renderAt('/demonstracao', fakeSession);

    await waitFor(() => expect(window.location.pathname).toBe('/myfinance/inicio'));
    expect(signIn).not.toHaveBeenCalled();
    expect(rpc).not.toHaveBeenCalledWith('seed_demo_data');
  });
});
