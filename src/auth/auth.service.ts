import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PasswordHasher, TokenService } from '@nestjs/authentication';
import { API_ERROR_CODES } from '../errors/api-error-codes.js';
import { User } from '../users/user.entity.js';
import { UsersService } from '../users/users.service.js';
import type { LoginInput, SignUpInput } from './auth.schemas.js';
import type { LoginResponse } from './login-response.interface.js';
import type { PublicUser } from './public-user.interface.js';

@Injectable()
export class AuthService {
  constructor(
    private readonly users: UsersService,
    private readonly passwordHasher: PasswordHasher,
    private readonly tokens: TokenService,
  ) {}

  /**
   * Registra un usuario regular y devuelve únicamente sus datos públicos.
   *
   * @param input - Email y contraseña validados para el registro.
   * @returns Los datos públicos de la cuenta recién creada.
   */
  async signUp(input: SignUpInput): Promise<PublicUser> {
    const passwordHash = await this.passwordHasher.hash(input.password);
    const user = await this.users.create(input.email, passwordHash);
    return this.toPublicUser(user);
  }

  /**
   * Valida las credenciales y emite un token de acceso.
   *
   * @param input - Email y contraseña proporcionados para iniciar sesión.
   * @returns El token de acceso y los datos públicos del usuario.
   * @throws UnauthorizedException Si el email o la contraseña no son válidos.
   */
  async login(input: LoginInput): Promise<LoginResponse> {
    const user = await this.users.findByEmail(input.email);
    const passwordMatches = await this.passwordHasher.verify(
      input.password,
      user?.passwordHash,
    );

    // Se lanza un error genérico para evitar revelar si el email existe o no en la base de datos.
    if (!user || !passwordMatches) {
      throw new UnauthorizedException('Invalid email or password', {
        errorCode: API_ERROR_CODES.INVALID_CREDENTIALS,
      });
    }

    //se emite un token de acceso para el usuario autenticado
    const token = await this.tokens.issue(user.id, { method: 'password' });
    return {
      accessToken: token.accessToken,
      tokenType: 'Bearer',
      expiresIn: token.expiresIn,
      user: this.toPublicUser(user),
    };
  }

  /**
   * Convierte el objeto user a uno que sea válido para exponer públicamente, evitando revelar datos sensibles
   *
   * @param user - Entidad persistida del usuario.
   * @returns Los campos públicos del usuario.
   */
  private toPublicUser(user: User): PublicUser {
    return {
      id: user.id,
      email: user.email,
      role: user.role,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }
}
