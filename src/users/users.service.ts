import { randomUUID } from 'node:crypto';
import { ConflictException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { API_ERROR_CODES } from '../errors/api-error-codes.js';
import { User } from './user.entity.js';
import { UserRole } from './user-role.enum.js';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
  ) {}

  /**
   * Busca un usuario por su identificador.
   *
   * @param id - UUID del usuario.
   * @returns El usuario encontrado o `null` si no existe o está eliminado.
   */
  findById(id: string): Promise<User | null> {
    return this.users.findOneBy({ id });
  }

  /**
   * Busca por email normalizado e incluye el hash para validar credenciales.
   *
   * @param email - Email que se normalizará antes de consultar.
   * @returns El usuario encontrado o `null` si no existe o está eliminado.
   */
  findByEmail(email: string): Promise<User | null> {
    return this.users
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .where('user.email = :email', { email: email.trim().toLowerCase() })
      .getOne();
  }

  /**
   * Crea una cuenta con rol regular y persiste el hash recibido.
   *
   * @param email - Email de la cuenta; se guarda normalizado.
   * @param passwordHash - Hash de contraseña calculado por el servicio de autenticación.
   * @returns La entidad de usuario creada.
   * @throws ConflictException Si el email ya está registrado.
   */
  create(email: string, passwordHash: string): Promise<User> {
    const user = this.users.create({
      id: randomUUID(),
      email: email.trim().toLowerCase(),
      passwordHash,
      role: UserRole.REGULAR,
    });
    return this.users.save(user).catch((error: unknown) => {
      const driverError =
        typeof error === 'object' && error !== null && 'driverError' in error
          ? (error as { driverError?: { code?: string; constraint?: string } })
              .driverError
          : undefined;

      if (
        driverError?.code === '23505' &&
        driverError.constraint === 'UQ_users_email'
      ) {
        throw new ConflictException('Email already registered', {
          errorCode: API_ERROR_CODES.EMAIL_ALREADY_REGISTERED,
        });
      }
      throw error;
    });
  }
}
