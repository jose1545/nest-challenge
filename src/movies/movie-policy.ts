import { Policy } from '@nestjs/authorization';
import { UserRole } from '../users/user-role.enum.js';

export interface MoviePolicyUser {
  sub: string;
  role: UserRole;
}

@Policy()
export class MoviePolicy {
  viewList(user: MoviePolicyUser | null): boolean {
    return user?.role === UserRole.REGULAR || user?.role === UserRole.ADMIN;
  }

  viewDetails(user: MoviePolicyUser | null): boolean {
    return user?.role === UserRole.REGULAR;
  }

  create(user: MoviePolicyUser | null): boolean {
    return user?.role === UserRole.ADMIN;
  }

  update(user: MoviePolicyUser | null): boolean {
    return user?.role === UserRole.ADMIN;
  }

  delete(user: MoviePolicyUser | null): boolean {
    return user?.role === UserRole.ADMIN;
  }

  sync(user: MoviePolicyUser | null): boolean {
    return user?.role === UserRole.ADMIN;
  }
}
