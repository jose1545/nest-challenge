import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { PasswordHasher } from '@nestjs/authentication';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UserRole } from './user-role.enum.js';
import { User } from './user.entity.js';

@Injectable()
export class AdminSeedService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly passwordHasher: PasswordHasher,
  ) {}

  /**
   * Crea la cuenta administradora inicial o actualiza una existente.
   *
   * @param email - Email que identificará la cuenta administradora.
   * @param password - Contraseña inicial en texto claro, que se almacena como hash.
   * @returns La cuenta persistida con rol Admin y habilitada.
   */
  async ensureAdmin(email: string, password: string): Promise<User> {
    const normalizedEmail = email.trim().toLowerCase();
    const passwordHash = await this.passwordHasher.hash(password);
    const existing = await this.users.findOne({
      where: { email: normalizedEmail },
      withDeleted: true,
    });

    if (existing) {
      existing.role = UserRole.ADMIN;
      existing.passwordHash = passwordHash;
      existing.deletedAt = null;
      return this.users.save(existing);
    }

    const user = this.users.create({
      id: randomUUID(),
      email: normalizedEmail,
      passwordHash,
      role: UserRole.ADMIN,
    });
    return this.users.save(user);
  }
}
