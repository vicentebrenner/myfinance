import type { Session } from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';
import { fakeSession } from '../../app/test-utils';
import { needsMfaCode } from './mfa';

const token = (claims: object) =>
  `h.${btoa(JSON.stringify(claims)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}.s`;

function session(aal: string, status?: 'verified' | 'unverified'): Session {
  const factors = status
    ? [{ id: 'f', factor_type: 'totp' as const, status, created_at: '', updated_at: '' }]
    : [];
  return {
    ...fakeSession,
    access_token: token({ aal, name: 'Zoë ~~ÿÿ?>' }),
    user: { ...fakeSession.user, factors },
  } as Session;
}

describe('needsMfaCode', () => {
  it('asks only when the app is confirmed and the code was not typed yet', () => {
    expect(needsMfaCode(session('aal1', 'verified'))).toBe(true);
    expect(needsMfaCode(session('aal2', 'verified'))).toBe(false);
    expect(needsMfaCode(session('aal1', 'unverified'))).toBe(false);
    expect(needsMfaCode(session('aal1'))).toBe(false);
  });

  it('asks when the token cannot be read', () => {
    expect(needsMfaCode({ ...session('aal2', 'verified'), access_token: 't' })).toBe(true);
  });
});
