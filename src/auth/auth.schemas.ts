import { z } from 'zod';

const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3)
  .max(320)
  .pipe(z.email());

const passwordSchema = (minimumLength: number) =>
  z
    .string()
    .min(minimumLength)
    .max(1024)
    .refine(
      (password) =>
        Buffer.byteLength(password.normalize('NFKC'), 'utf8') <= 4 * 1024,
      'Password must be 4 KiB or less after normalization',
    );

export const signUpSchema = z.strictObject({
  email: emailSchema,
  password: passwordSchema(12),
});

export const loginSchema = z.strictObject({
  email: emailSchema,
  password: passwordSchema(1),
});

export type SignUpInput = z.infer<typeof signUpSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
