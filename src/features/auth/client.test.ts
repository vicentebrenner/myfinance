import { afterEach, describe, expect, it, vi } from 'vitest';
import { signOutAndLeave } from './client';

const signOut = vi.fn();
vi.mock('../../lib/supabase', () => ({ supabase: { auth: { signOut } } }));

const replace = vi.fn();
vi.stubGlobal('location', { ...window.location, origin: 'http://localhost', replace });
afterEach(() => vi.clearAllMocks());

describe('signOutAndLeave', () => {
  it('leaves for the public page after signing out', async () => {
    signOut.mockResolvedValue({ error: null });
    await signOutAndLeave('global');
    expect(signOut).toHaveBeenCalledWith({ scope: 'global' });
    expect(replace).toHaveBeenCalledWith('http://localhost/myfinance/');
  });

  it('stays and throws when the global sign-out fails', async () => {
    const error = new TypeError('Failed to fetch');
    signOut.mockResolvedValue({ error });
    await expect(signOutAndLeave('global')).rejects.toBe(error);
    expect(replace).not.toHaveBeenCalled();
  });
});
