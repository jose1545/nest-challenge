import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import { Throttle } from '@nestjs/throttler';
import { AuthService } from './auth.service.js';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { PublicUser } from './public-user.interface.js';
import type { LoginResponse } from './login-response.interface.js';
import { RATE_LIMIT_POLICIES } from '../rate-limit/rate-limit.constants.js';
import {
  loginSchema,
  signUpSchema,
  type LoginInput,
  type SignUpInput,
} from './auth.schemas.js';

@Controller('auth')
@ApiTags('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Post('sign-up')
  @Throttle({ signup: RATE_LIMIT_POLICIES.signup })
  @ApiTooManyRequestsResponse({ description: 'Límite de registros excedido' })
  @ApiOperation({ summary: 'Registrar un usuario Regular' })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['email', 'password'],
      additionalProperties: false,
      properties: {
        email: { type: 'string', format: 'email', example: 'user@example.com' },
        password: {
          type: 'string',
          minLength: 12,
          maxLength: 1024,
          example: 'correct-horse-battery-staple',
        },
      },
    },
  })
  @ApiCreatedResponse({
    description: 'Usuario registrado',
    schema: {
      example: {
        id: '550e8400-e29b-41d4-a716-446655440000',
        email: 'user@example.com',
        role: 'regular',
        createdAt: '2026-12-11T12:00:00.000Z',
        updatedAt: '2026-12-11T12:00:00.000Z',
      },
    },
  })
  @ApiBadRequestResponse({ description: 'Datos de registro inválidos' })
  @ApiConflictResponse({ description: 'El email ya está registrado' })
  signUp(
    @Body({ schema: signUpSchema }) body: SignUpInput,
  ): Promise<PublicUser> {
    return this.auth.signUp(body);
  }

  @Public()
  @Post('login')
  @Throttle({ login: RATE_LIMIT_POLICIES.login })
  @ApiTooManyRequestsResponse({ description: 'Límite de intentos excedido' })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Iniciar sesión y obtener un access token' })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['email', 'password'],
      additionalProperties: false,
      properties: {
        email: { type: 'string', format: 'email', example: 'user@example.com' },
        password: {
          type: 'string',
          minLength: 1,
          maxLength: 1024,
          example: 'correct-horse-battery-staple',
        },
      },
    },
  })
  @ApiOkResponse({
    description: 'Token de acceso emitido',
    schema: {
      type: 'object',
      required: ['accessToken', 'tokenType', 'expiresIn', 'user'],
      properties: {
        accessToken: { type: 'string' },
        tokenType: { type: 'string', enum: ['Bearer'] },
        expiresIn: {
          type: 'integer',
          description: 'Duración del token en segundos',
        },
        user: {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid' },
            email: { type: 'string', format: 'email' },
            role: { type: 'string', enum: ['regular', 'admin'] },
            createdAt: { type: 'string', format: 'date-time' },
            updatedAt: { type: 'string', format: 'date-time' },
          },
        },
      },
    },
  })
  @ApiBadRequestResponse({ description: 'Datos de login inválidos' })
  @ApiUnauthorizedResponse({ description: 'Credenciales inválidas' })
  login(
    @Body({ schema: loginSchema }) body: LoginInput,
  ): Promise<LoginResponse> {
    return this.auth.login(body);
  }
}
