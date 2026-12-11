import { loginSchema, signUpSchema } from './auth.schemas.js';

describe('auth schemas', () => {
  it('normalizes email and validates the minimum sign-up password length', () => {
    expect(
      signUpSchema.parse({
        email: '  PERSON@EXAMPLE.COM ',
        password: 'a-long-password',
      }),
    ).toEqual({ email: 'person@example.com', password: 'a-long-password' });

    expect(
      signUpSchema.safeParse({ email: 'person@example.com', password: 'short' })
        .success,
    ).toBe(false);
  });

  it('rejects role assignment during public registration', () => {
    expect(
      signUpSchema.safeParse({
        email: 'person@example.com',
        password: 'a-long-password',
        role: 'admin',
      }).success,
    ).toBe(false);
  });

  it('requires a non-empty password for login', () => {
    expect(
      loginSchema.safeParse({ email: 'person@example.com', password: '' })
        .success,
    ).toBe(false);
  });

  it('rejects passwords that exceed the hasher byte limit after normalization', () => {
    expect(
      loginSchema.safeParse({
        email: 'person@example.com',
        password: '\uFDFA'.repeat(300),
      }).success,
    ).toBe(false);
  });
});
