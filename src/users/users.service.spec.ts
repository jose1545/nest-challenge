import { UsersService } from './users.service.js';
import { User } from './user.entity.js';
import { UserRole } from './user-role.enum.js';
import { ConflictException } from '@nestjs/common';

describe('UsersService', () => {
  let service: UsersService;
  const repository = {
    findOneBy: vi.fn(),
    createQueryBuilder: vi.fn(),
    create: vi.fn(),
    save: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    service = new UsersService(repository as never);
  });

  it('finds a user by id', async () => {
    const user = { id: 'user-id' } as User;
    repository.findOneBy.mockResolvedValue(user);

    await expect(service.findById('user-id')).resolves.toBe(user);
    expect(repository.findOneBy).toHaveBeenCalledWith({ id: 'user-id' });
  });

  it('normalizes email and explicitly selects the password hash for sign-in', async () => {
    const query = {
      addSelect: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
      getOne: vi.fn().mockResolvedValue(null),
    };
    repository.createQueryBuilder.mockReturnValue(query);

    await service.findByEmail('  PERSON@EXAMPLE.COM  ');

    expect(query.addSelect).toHaveBeenCalledWith('user.passwordHash');
    expect(query.where).toHaveBeenCalledWith('user.email = :email', {
      email: 'person@example.com',
    });
  });

  it('creates a user with a normalized email and generated UUID', async () => {
    const user = { id: 'generated-id' } as User;
    repository.create.mockImplementation((data) => data);
    repository.save.mockResolvedValue(user);

    await service.create(' PERSON@EXAMPLE.COM ', 'password-hash');

    expect(repository.create).toHaveBeenCalledWith({
      id: expect.stringMatching(/^[0-9a-f-]{36}$/),
      email: 'person@example.com',
      passwordHash: 'password-hash',
      role: UserRole.REGULAR,
    });
    expect(repository.save).toHaveBeenCalled();
  });

  it('maps a duplicate email constraint to a conflict', async () => {
    repository.create.mockImplementation((data) => data);
    repository.save.mockRejectedValue({
      driverError: { code: '23505', constraint: 'UQ_users_email' },
    });

    const error = await service
      .create('person@example.com', 'password-hash')
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ConflictException);
    expect((error as ConflictException).getResponse()).toMatchObject({
      statusCode: 409,
      errorCode: 'email_already_registered',
    });
  });
});
