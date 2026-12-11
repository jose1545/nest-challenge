import {
  CreateDateColumn,
  Column,
  Entity,
  PrimaryColumn,
  Unique,
  UpdateDateColumn,
  DeleteDateColumn,
} from 'typeorm';
import { UserRole } from './user-role.enum.js';

@Entity({ name: 'users' })
@Unique('UQ_users_email', ['email'])  //no puede haber dos usuarios con el mismo email
export class User {
  @PrimaryColumn({ type: 'uuid' })
  id: string;

  @Column({ type: 'varchar', length: 320 })
  email: string;

  //guardar password como hash, no en texto plano
  @Column({ name: 'password_hash', type: 'text', select: false })
  passwordHash: string;

  //definir rol del usuario, por defecto es regular, pero puede ser admin
  @Column({
    type: 'enum',
    enum: UserRole,
    enumName: 'users_role_enum',
    default: UserRole.REGULAR,
  })
  role: UserRole;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt: Date | null;
}
