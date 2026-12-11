import type { User } from '../users/user.entity.js';

export interface PublicUser {
  id: string;
  email: string;
  role: User['role'];
  createdAt: Date;
  updatedAt: Date;
}
