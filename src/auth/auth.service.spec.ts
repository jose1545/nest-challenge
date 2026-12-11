import { UnauthorizedException } from '@nestjs/common';
import { AuthService } from './auth.service.js';
import { User } from '../users/user.entity.js';
import { UserRole } from '../users/user-role.enum.js';

describe('AuthService', () => {
  const users = {
    create: vi.fn(),
    findByEmail: vi.fn(),
  };
  const passwordHasher = {
    hash: vi.fn(),
    verify: vi.fn(),
  };
  const tokens = {
    issue: vi.fn(),
  };
  let service: AuthService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new AuthService(
      users as never,
      passwordHasher as never,
      tokens as never,
    );
  });

  it('hashes the password and returns only public user data on sign-up', async () => {
    const user = {
      id: 'user-id',
      email: 'person@example.com',
      role: UserRole.REGULAR,
      passwordHash: 'secret-hash',
      createdAt: new Date('2026-01-01T00:00:00Z'),
      updatedAt: new Date('2026-01-01T00:00:00Z'),
    } as User;
    passwordHasher.hash.mockResolvedValue('secret-hash');
    users.create.mockResolvedValue(user);

    const result = await service.signUp({
      email: 'person@example.com',
      password: 'a-long-password',
    });

    expect(passwordHasher.hash).toHaveBeenCalledWith('a-long-password');
    expect(users.create).toHaveBeenCalledWith('person@example.com', 'secret-hash');
    expect(result).toEqual({
      id: 'user-id',
      email: 'person@example.com',
      role: UserRole.REGULAR,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    });
    expect(result).not.toHaveProperty('passwordHash');
  });

  it('verifies a dummy hash for an unknown email and returns a generic error', async () => {
    users.findByEmail.mockResolvedValue(null);
    passwordHasher.verify.mockResolvedValue(false);

    const error = await service
      .login({ email: 'missing@example.com', password: 'wrong-password' })
      .catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(UnauthorizedException);
    expect((error as UnauthorizedException).getResponse()).toMatchObject({
      statusCode: 401,
      errorCode: 'invalid_credentials',
    });
    expect(passwordHasher.verify).toHaveBeenCalledWith('wrong-password', undefined);
    expect(tokens.issue).not.toHaveBeenCalled();
  });

  it('returns a bearer access token after valid credentials', async () => {
    const user = {
      id: 'user-id',
      email: 'person@example.com',
      role: UserRole.REGULAR,
      passwordHash: 'secret-hash',
      createdAt: new Date('2026-01-01T00:00:00Z'),
      updatedAt: new Date('2026-01-01T00:00:00Z'),
    } as User;
    users.findByEmail.mockResolvedValue(user);
    passwordHasher.verify.mockResolvedValue(true);
    tokens.issue.mockResolvedValue({ accessToken: 'jwt-value', expiresIn: 900 });

    const result = await service.login({
      email: 'person@example.com',
      password: 'a-long-password',
    });

    expect(tokens.issue).toHaveBeenCalledWith('user-id', { method: 'password' });
    expect(result).toMatchObject({
      accessToken: 'jwt-value',
      tokenType: 'Bearer',
      expiresIn: 900,
      user: { id: 'user-id', email: 'person@example.com', role: UserRole.REGULAR },
    });
    expect(result.user).not.toHaveProperty('passwordHash');
  });
});
