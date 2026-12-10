import { Injectable } from '@nestjs/common';
import {
  AuthenticationRegistry,
  JwtBearerProvider,
  type JwtClaims,
} from '@nestjs/authentication';
import { UsersService } from '../users/users.service.js';

@Injectable()
export class JwtBearerAuthProvider extends JwtBearerProvider<JwtClaims> {
  constructor(
    registry: AuthenticationRegistry,
    private readonly users: UsersService,
  ) {
    super();
    registry.registerProvider(this);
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
