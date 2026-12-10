import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from './user.entity.js';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
  ) {}

  /**
  * Encuentra un user por id.
  *
  * @param id - El id del usuario.
  * @returns El user solicitado.
  */
  findById(id: string): Promise<User | null> {
    return this.users.findOneBy({ id });
  }

  
  /**
   * Encuentra un user por email.
   * 
   * @param email - El email del user
   * @returns El user solicitado
  */
  findByEmail(email: string): Promise<User | null> {
    return this.users
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .where('user.email = :email', { email: email.trim().toLowerCase() })
      .getOne();
  }
  /**
   * Crea un nuevo user.
   * 
   * @param email - El email del user
   * @param passwordHash - El hash de la contraseña del user
   * @returns El user creado
   */
  create(email: string, passwordHash: string): Promise<User> {
    const user = this.users.create({
      id: randomUUID(),
      email: email.trim().toLowerCase(),
      passwordHash,
    });
    return this.users.save(user);
  }
}
