import { useState } from 'react';
import { Field } from '../../components/Field';
import { tr } from '../../lib/i18n';
import { emailSuggestions, emailTypo } from './emailSuggestions';

/** E-mail com sugestão do final (@gmail.com) e aviso de erro comum. */
export function EmailField({ error }: { error?: string | undefined }) {
  const [value, setValue] = useState('');
  const suggestions = emailSuggestions(value);
  const typo = emailTypo(value);
  return (
    <div className="flex flex-col gap-2">
      <Field
        label={tr('E-mail', 'Email')}
        name="email"
        type="email"
        autoComplete="email"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        error={error}
      />
      {typo && (
        <button
          type="button"
          onClick={() => setValue(typo)}
          className="self-start text-left text-sm text-muted"
        >
          {tr('Quis dizer ', 'Did you mean ')}
          <span className="font-medium text-primary underline">{typo}</span>?
        </button>
      )}
      {!typo && suggestions.length > 0 && (
        <div
          role="group"
          aria-label={tr('Completar o e-mail', 'Complete the email')}
          className="flex flex-wrap gap-1.5"
        >
          {suggestions.map((s) => (
            <button
              key={s}
              type="button"
              aria-label={s}
              onClick={() => setValue(s)}
              className="min-h-9 rounded-full bg-fill px-3 text-sm font-medium hover:bg-primary-soft hover:text-primary"
            >
              @{s.split('@')[1]}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
