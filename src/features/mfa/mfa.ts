import type { Session } from '@supabase/supabase-js';
import { loadSupabase } from '../auth/client';
import { tr } from '../../lib/i18n';

/** O app autenticador já confirmado na conta, se houver. */
export function verifiedFactor(session: Session) {
  return session.user.factors?.find((f) => f.factor_type === 'totp' && f.status === 'verified');
}

/** `aal2` no token quer dizer que a pessoa já digitou o código nesta sessão. */
function assuranceLevel(token: string): unknown {
  try {
    const payload = token.split('.')[1]!.replace(/-/g, '+').replace(/_/g, '/');
    return (JSON.parse(atob(payload)) as { aal?: unknown }).aal;
  } catch {
    return undefined;
  }
}

/** Só escolhe a tela: quem bloqueia os dados é o banco (`private.require_mfa`). */
export function needsMfaCode(session: Session): boolean {
  return !!verifiedFactor(session) && assuranceLevel(session.access_token) !== 'aal2';
}

export async function verifyCode(factorId: string, code: string) {
  const supabase = await loadSupabase();
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
  if (error) throw error;
}

export interface Enrollment {
  factorId: string;
  qrCode: string;
  secret: string;
  uri: string;
}

/** Começa o cadastro. Tentativas anteriores abandonadas são apagadas antes. */
export async function startEnrollment(): Promise<Enrollment> {
  const { mfa } = (await loadSupabase()).auth;
  const factors = await mfa.listFactors();
  if (factors.error) throw factors.error;
  for (const { id, status } of factors.data.all) {
    if (status === 'verified') continue;
    const { error } = await mfa.unenroll({ factorId: id });
    if (error) throw error;
  }
  const { data, error } = await mfa.enroll({
    factorType: 'totp',
    issuer: 'MyFinance',
    friendlyName: tr('App autenticador', 'Authenticator app'),
  });
  if (error) throw error;
  return {
    factorId: data.id,
    qrCode: data.totp.qr_code,
    secret: data.totp.secret,
    uri: data.totp.uri,
  };
}

export async function disableMfa(factorId: string) {
  const { auth } = await loadSupabase();
  const { error } = await auth.mfa.unenroll({ factorId });
  if (error) throw error;
  // A sessão guardada ainda traz o fator apagado: renovar atualiza a tela.
  const refreshed = await auth.refreshSession();
  if (refreshed.error) throw refreshed.error;
}
