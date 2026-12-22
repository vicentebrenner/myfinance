import { afterEach, describe, expect, it, vi } from 'vitest';
import { signOutAndLeave } from './client';

const signOut = vi.fn();
vi.mock('../../lib/auth', async (original) => ({
  ...(await original<object>()),
  signOut: (everywhere: boolean) => signOut(everywhere),
}));
vi.mock('../../lib/db', () => ({ db: { rpc: async () => ({ error: null }) } }));

const replace = vi.fn();
vi.stubGlobal('location', { ...window.location, origin: 'http://localhost', replace });
afterEach(() => vi.clearAllMocks());

describe('signOutAndLeave', () => {
  it('leaves for the public page after signing out', async () => {
    await signOutAndLeave('global');
    expect(signOut).toHaveBeenCalledWith(true);
    expect(replace).toHaveBeenCalledWith('http://localhost/myfinance/');
  });

  it('stays and throws when the sign-out fails', async () => {
    const error = new TypeError('Failed to fetch');
    signOut.mockRejectedValueOnce(error);
    await expect(signOutAndLeave()).rejects.toBe(error);
    expect(replace).not.toHaveBeenCalled();
  });
});
