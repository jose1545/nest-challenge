import { UserRole } from '../users/user-role.enum.js';
import { MoviePolicy, type MoviePolicyUser } from './movie-policy.js';

describe('MoviePolicy', () => {
  const policy = new MoviePolicy();
  const regular: MoviePolicyUser = {
    sub: 'regular-id',
    role: UserRole.REGULAR,
  };
  const admin: MoviePolicyUser = { sub: 'admin-id', role: UserRole.ADMIN };

  it('allows both roles to list movies', () => {
    expect(policy.viewList(regular)).toBe(true);
    expect(policy.viewList(admin)).toBe(true);
    expect(policy.viewList(null)).toBe(false);
  });

  it('allows only Regular users to view a movie detail', () => {
    expect(policy.viewDetails(regular)).toBe(true);
    expect(policy.viewDetails(admin)).toBe(false);
  });

  it('allows only Admin users to write or sync movies', () => {
    const abilities = [
      (user: MoviePolicyUser | null) => policy.create(user),
      (user: MoviePolicyUser | null) => policy.update(user),
      (user: MoviePolicyUser | null) => policy.delete(user),
      (user: MoviePolicyUser | null) => policy.sync(user),
    ];

    for (const ability of abilities) {
      expect(ability(admin)).toBe(true);
      expect(ability(regular)).toBe(false);
      expect(ability(null)).toBe(false);
    }
  });
});
