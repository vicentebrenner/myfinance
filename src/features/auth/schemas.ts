import { z } from 'zod';

const email = z.string().trim().email('Digite um e-mail válido.');

const password = z
  .string()
  .min(8, 'Use 8 caracteres ou mais, com letras e números.')
  .regex(/[A-Za-z]/, 'Use 8 caracteres ou mais, com letras e números.')
  .regex(/\d/, 'Use 8 caracteres ou mais, com letras e números.');

const samePassword = (v: { password: string; confirmPassword: string }) =>
  v.password === v.confirmPassword;
const mismatch = { message: 'As senhas não são iguais.', path: ['confirmPassword'] };

export const emailSchema = z.object({ email });

export const signInSchema = z.object({
  email,
  password: z.string().min(1, 'Digite sua senha.'),
});

export const signUpSchema = z
  .object({
    displayName: z.string().trim().min(1, 'Digite seu nome.').max(60, 'Use até 60 caracteres.'),
    email,
    password,
    confirmPassword: z.string(),
    acceptTerms: z.literal(true, { error: 'Aceite os Termos de Uso para continuar.' }),
  })
  .refine(samePassword, mismatch);

export const newPasswordSchema = z
  .object({ password, confirmPassword: z.string() })
  .refine(samePassword, mismatch);
