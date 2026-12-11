import { PasswordHasher } from '@nestjs/authentication';
import { User } from './user.entity.js';
import { UserRole } from './user-role.enum.js';
import { AdminSeedService } from './admin-seed.service.js';

describe('AdminSeedService', () => {
  const users = {
    findOne: vi.fn(),
    create: vi.fn(),
    save: vi.fn(),
  };
  const passwordHasher = { hash: vi.fn() };
  let service: AdminSeedService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new AdminSeedService(
      users as never,
      passwordHasher as unknown as PasswordHasher,
    );
    passwordHasher.hash.mockResolvedValue('hashed-password');
    users.save.mockImplementation(async (user) => user);
  });

  it('creates a normalized admin account with a hashed password', async () => {
    users.findOne.mockResolvedValue(null);
    users.create.mockImplementation((user) => user);

    const admin = await service.ensureAdmin(' ADMIN@EXAMPLE.COM ', 'secret');

    expect(passwordHasher.hash).toHaveBeenCalledWith('secret');
    expect(users.create).toHaveBeenCalledWith({
      id: expect.stringMatching(/^[0-9a-f-]{36}$/),
      email: 'admin@example.com',
      passwordHash: 'hashed-password',
      role: UserRole.ADMIN,
    });
    expect(admin.role).toBe(UserRole.ADMIN);
  });

  it('promotes and restores an existing soft-deleted account', async () => {
    const existing = {
      id: 'existing-id',
      role: UserRole.REGULAR,
      deletedAt: new Date(),
    } as User;
    users.findOne.mockResolvedValue(existing);

    const admin = await service.ensureAdmin('admin@example.com', 'secret');

    expect(users.findOne).toHaveBeenCalledWith({
      where: { email: 'admin@example.com' },
      withDeleted: true,
    });
    expect(admin).toMatchObject({
      id: 'existing-id',
      role: UserRole.ADMIN,
      passwordHash: 'hashed-password',
      deletedAt: null,
    });
    expect(users.create).not.toHaveBeenCalled();
  });
});
