import { useState } from 'react';
import { applyTheme, readThemePref, type ThemePref } from './theme';

const OPTIONS: { value: ThemePref; label: string }[] = [
  { value: 'system', label: 'Sistema' },
  { value: 'light', label: 'Claro' },
  { value: 'dark', label: 'Escuro' },
];

export function ThemeToggle({ onChange }: { onChange?: (pref: ThemePref) => void }) {
  const [pref, setPref] = useState<ThemePref>(readThemePref);

  function choose(value: ThemePref) {
    applyTheme(value);
    setPref(value);
    onChange?.(value);
  }

  return (
    <div
      role="group"
      aria-label="Tema"
      className="inline-flex rounded-lg border border-border p-0.5"
    >
      {OPTIONS.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={pref === option.value}
          onClick={() => choose(option.value)}
          className="rounded-md px-3 py-1.5 text-sm text-muted aria-pressed:bg-primary-btn aria-pressed:text-on-primary"
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
