import { z } from 'zod';
import { tr } from '../../lib/i18n';

export const codeSchema = z
  .string()
  .transform((v) => v.replace(/\s/g, ''))
  .pipe(
    z
      .string()
      .regex(/^\d{6}$/, tr('Digite os 6 números do código.', 'Type the 6 digits of the code.')),
  );
