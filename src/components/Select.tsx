import { useId, type SelectHTMLAttributes } from 'react';
import { inputClass } from './inputClass';

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
}

export function Select({ label, children, ...select }: SelectProps) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <select id={id} className={`${inputClass} pr-10!`} {...select}>
        {children}
      </select>
    </div>
  );
}
