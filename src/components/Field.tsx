import { useId, useState, type InputHTMLAttributes, type ReactNode } from 'react';
import { tr } from '../lib/i18n';
import { IconButton } from './IconButton';
import { inputClass } from './inputClass';

export interface FieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  name: string;
  error?: string | undefined;
  hint?: string | undefined;
  /** Ao lado do rótulo (ex.: "Esqueci minha senha"). */
  aside?: ReactNode;
  prefix?: string | undefined;
}

export function Field({ label, error, hint, aside, prefix, className = '', ...input }: FieldProps) {
  const id = useId();
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const [shown, setShown] = useState(false);
  const password = input.type === 'password';
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-sm font-medium">
          {label}
        </label>
        {aside}
      </div>
      <div className="relative">
        {prefix && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-4 flex items-center text-muted"
          >
            {prefix}
          </span>
        )}
        <input
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : hint ? hintId : undefined}
          className={`${inputClass} ${password ? 'pr-13' : ''} ${prefix ? (prefix.length > 2 ? 'pl-14' : prefix.length > 1 ? 'pl-12' : 'pl-9') : ''} ${className}`}
          {...input}
          type={password && shown ? 'text' : input.type}
        />
        {password && (
          <IconButton
            icon={shown ? 'eye-off' : 'eye'}
            label={
              shown ? tr('Esconder senha', 'Hide password') : tr('Mostrar senha', 'Show password')
            }
            onClick={() => setShown(!shown)}
            className="absolute top-0.5 right-1"
          />
        )}
      </div>
      {hint && !error && (
        <p id={hintId} className="text-sm text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
