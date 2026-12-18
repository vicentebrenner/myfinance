import { z } from 'zod';
import { tr } from '../../lib/i18n';
import { codeSchema } from '../mfa/codeSchema';

const email = z.string().trim().email(tr('Digite um e-mail válido.', 'Enter a valid email.'));

const PASSWORD = tr(
  'Use 8 caracteres ou mais, com letras e números.',
  'Use 8 or more characters, with letters and numbers.',
);
const password = z
  .string()
  .min(8, PASSWORD)
  .regex(/[A-Za-z]/, PASSWORD)
  .regex(/\d/, PASSWORD);

const displayName = z
  .string()
  .trim()
  .min(1, tr('Digite seu nome.', 'Enter your name.'))
  .max(60, tr('Use até 60 caracteres.', 'Use up to 60 characters.'));

export const emailSchema = z.object({ email });

export const profileSchema = z.object({ displayName, email });

export const signInSchema = z.object({
  email,
  password: z.string().min(1, tr('Digite sua senha.', 'Enter your password.')),
});

export const signUpSchema = z.object({
  displayName,
  email,
  password,
  acceptTerms: z.literal(true, {
    error: tr('Aceite os Termos para continuar.', 'Accept the Terms to continue.'),
  }),
});

export const newPasswordSchema = z
  .object({ password, confirmPassword: z.string() })
  .refine((v) => v.password === v.confirmPassword, {
    message: tr('As senhas não são iguais.', "The passwords don't match."),
    path: ['confirmPassword'],
  });

/** Trocar a senha: a atual só para quem já tem, o código só com duas etapas. */
export const changePasswordSchema = (ask: { current: boolean; code: boolean }) =>
  z.object({
    current: ask.current
      ? z.string().min(1, tr('Digite a senha atual.', 'Enter your current password.'))
      : z.string().default(''),
    password,
    code: ask.code ? codeSchema : z.string().default(''),
  });
