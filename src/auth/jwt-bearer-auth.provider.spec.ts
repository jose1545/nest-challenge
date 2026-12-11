import {
  AuthenticationError,
  JwtBearerProvider,
} from '@nestjs/authentication';
import type { AuthenticationRegistry } from '@nestjs/authentication';
import type { ExecutionContext } from '@nestjs/common';
import { JwtBearerAuthProvider } from './jwt-bearer-auth.provider.js';
import type { UsersService } from '../users/users.service.js';

describe('JwtBearerAuthProvider', () => {
  it('assigns a stable invalid-token code while preserving the challenge', async () => {
    const baseAuthenticate = vi
      .spyOn(JwtBearerProvider.prototype, 'authenticate')
      .mockRejectedValue(
        new AuthenticationError('invalid signature', {
          challenge: 'Bearer error="invalid_token"',
        }),
      );
    const provider = new JwtBearerAuthProvider(
      { registerProvider: vi.fn() } as unknown as AuthenticationRegistry,
      {} as UsersService,
    );

    const error = await provider
      .authenticate({} as ExecutionContext)
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(AuthenticationError);
    expect(error).toMatchObject({
      code: 'invalid_token',
      challenge: 'Bearer error="invalid_token"',
    });
    baseAuthenticate.mockRestore();
  });
});
