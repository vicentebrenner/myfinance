import { useEffect } from 'react';
import { applyTheme, readThemePref } from '../../app/theme';
import { useProfile } from './useProfile';

/** Logado, o tema salvo na conta vale em qualquer navegador. */
export function ProfileThemeSync() {
  const theme = useProfile().data?.theme;
  useEffect(() => {
    if (theme && theme !== readThemePref()) applyTheme(theme);
  }, [theme]);
  return null;
}
