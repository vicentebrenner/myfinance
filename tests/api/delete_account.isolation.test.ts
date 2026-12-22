import { describe, expect, it } from 'vitest';
import { createTestUser, signIn } from './helpers';

describe('delete_my_account through the API', () => {
  it('deletes only the caller account', async () => {
    const a = await createTestUser(`a-${crypto.randomUUID()}@test.local`);
    const email = `b-${crypto.randomUUID()}@test.local`;
    const b = await createTestUser(email, 'senha1234');

    expect((await b.rpc('delete_my_account')).error).toBeNull();

    // B não existe mais.
    await expect(signIn(email, 'senha1234')).rejects.toThrow('401');

    // A continua com conta e perfil.
    const { data: profile } = await a.from('profiles').select('user_id').single();
    expect(profile?.user_id).toBe(a.userId);
  });
});
