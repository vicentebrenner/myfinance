import { tr } from '../../lib/i18n';

export type OnFailure = (message: string | undefined) => void;

export const ALREADY = tr('já existe', 'already there');

export const joined = (...parts: (string | null | false)[]) => parts.filter(Boolean).join(' · ');

export const countOf = (rows: { kind: string }[], kind: string) =>
  rows.filter((r) => r.kind === kind).length;
