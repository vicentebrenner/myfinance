import { useState } from 'react';
import { Icon } from '../components/Icon';
import { Segmented } from '../components/Segmented';
import { tr } from '../lib/i18n';
import { applyTheme, readThemePref, type ThemePref } from './theme';

export function ThemeToggle({ onChange }: { onChange: (pref: ThemePref) => void }) {
  const [pref, setPref] = useState<ThemePref>(readThemePref);
  return (
    <Segmented
      label={tr('Tema', 'Theme')}
      value={pref}
      options={[
        { value: 'light', label: tr('Claro', 'Light'), content: <Icon name="sun" /> },
        { value: 'dark', label: tr('Escuro', 'Dark'), content: <Icon name="moon" /> },
      ]}
      onChange={(value) => {
        applyTheme(value);
        setPref(value);
        onChange(value);
      }}
    />
  );
}
