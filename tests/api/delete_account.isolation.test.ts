import { describe, expect, it } from 'vitest';
import { createTestUser } from './helpers';

describe('delete_my_account through the API', () => {
  it('deletes only the caller account', async () => {
    const a = await createTestUser(`a-${crypto.randomUUID()}@test.local`);
    const b = await createTestUser(`b-${crypto.randomUUID()}@test.local`);
    const aId = (await a.auth.getUser()).data.user!.id;

    const { error } = await b.rpc('delete_my_account');
    expect(error).toBeNull();

    // B não existe mais: o token dele deixa de valer para o Auth.
    const { data: bUser } = await b.auth.getUser();
    expect(bUser.user).toBeNull();

    // A continua com conta e perfil.
    const { data: aUser } = await a.auth.getUser();
    expect(aUser.user?.id).toBe(aId);
    const { data: profile } = await a.from('profiles').select('user_id').single();
    expect(profile?.user_id).toBe(aId);
  });
});
