import { z } from 'zod';
import { tr } from '../../lib/i18n';

const email = z.string().trim().email(tr('Digite um e-mail válido.', 'Enter a valid email.'));

const password = z
  .string()
  .min(
    8,
    tr(
      'Use 8 caracteres ou mais, com letras e números.',
      'Use 8 or more characters, with letters and numbers.',
    ),
  )
  .regex(
    /[A-Za-z]/,
    tr(
      'Use 8 caracteres ou mais, com letras e números.',
      'Use 8 or more characters, with letters and numbers.',
    ),
  )
  .regex(
    /\d/,
    tr(
      'Use 8 caracteres ou mais, com letras e números.',
      'Use 8 or more characters, with letters and numbers.',
    ),
  );

const samePassword = (v: { password: string; confirmPassword: string }) =>
  v.password === v.confirmPassword;
const mismatch = {
  message: tr('As senhas não são iguais.', "The passwords don't match."),
  path: ['confirmPassword'],
};

export const emailSchema = z.object({ email });

export const signInSchema = z.object({
  email,
  password: z.string().min(1, tr('Digite sua senha.', 'Enter your password.')),
});

export const signUpSchema = z
  .object({
    displayName: z
      .string()
      .trim()
      .min(1, tr('Digite seu nome.', 'Enter your name.'))
      .max(60, tr('Use até 60 caracteres.', 'Use up to 60 characters.')),
    email,
    password,
    confirmPassword: z.string(),
    acceptTerms: z.literal(true, {
      error: tr('Aceite os Termos de Uso para continuar.', 'Accept the Terms of Use to continue.'),
    }),
  })
  .refine(samePassword, mismatch);

export const newPasswordSchema = z
  .object({ password, confirmPassword: z.string() })
  .refine(samePassword, mismatch);
