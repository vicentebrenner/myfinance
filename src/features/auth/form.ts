import type { z } from 'zod';

export type FieldErrors = Partial<Record<string, string>>;

/** Lê o formulário e valida; devolve os dados ou o primeiro erro de cada campo. */
export function parseForm<T extends z.ZodType>(
  schema: T,
  form: HTMLFormElement,
): { data: z.infer<T>; errors?: undefined } | { data?: undefined; errors: FieldErrors } {
  const raw: Record<string, unknown> = Object.fromEntries(new FormData(form));
  for (const el of Array.from(form.elements)) {
    if (el instanceof HTMLInputElement && el.type === 'checkbox') raw[el.name] = el.checked;
  }
  const result = schema.safeParse(raw);
  if (result.success) return { data: result.data };
  const errors: FieldErrors = {};
  for (const issue of result.error.issues) {
    const key = String(issue.path[0] ?? 'form');
    errors[key] ??= issue.message;
  }
  return { errors };
}

/** Depois de um erro, apaga só as senhas; o resto do que foi digitado fica. */
export function clearPasswords(form: HTMLFormElement) {
  for (const el of Array.from(form.elements)) {
    if (el instanceof HTMLInputElement && el.type === 'password') el.value = '';
  }
}
