import { Injectable } from '@nestjs/common';
import {
  AuthenticationError,
  AuthenticationRegistry,
  JwtBearerProvider,
  type JwtClaims,
} from '@nestjs/authentication';
import type { ExecutionContext } from '@nestjs/common';
import { UsersService } from '../users/users.service.js';
import { API_ERROR_CODES } from '../errors/api-error-codes.js';

@Injectable()
export class JwtBearerAuthProvider extends JwtBearerProvider<JwtClaims> {
  constructor(
    registry: AuthenticationRegistry,
    private readonly users: UsersService,
  ) {
    super();
    registry.registerProvider(this);
  }

  async authenticate(context: ExecutionContext) {
    try {
      return await super.authenticate(context);
    } catch (error) {
      if (!(error instanceof AuthenticationError)) throw error;

      throw new AuthenticationError(error.message, {
        challenge: error.challenge,
        code: error.code ?? API_ERROR_CODES.INVALID_TOKEN,
        details: error.details,
        cause: error,
      });
    }
  }

  async validate(claims: JwtClaims): Promise<JwtClaims | null> {
    if (typeof claims.sub !== 'string' || claims.sub.length === 0) {
      return null;
    }

    const user = await this.users.findById(claims.sub);
    if (!user) return null;

    return {
      sub: user.id,
      email: user.email,
      role: user.role,
    };
  }
}
