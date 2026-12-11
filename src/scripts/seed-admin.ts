import { PasswordHasher } from '@nestjs/authentication';
import { signUpSchema } from '../auth/auth.schemas.js';
import dataSource from '../database/data-source.js';
import { AdminSeedService } from '../users/admin-seed.service.js';
import { User } from '../users/user.entity.js';

async function seedAdmin(): Promise<void> {
  const credentials = signUpSchema.safeParse({
    email: process.env.INITIAL_ADMIN_EMAIL,
    password: process.env.INITIAL_ADMIN_PASSWORD,
  });
  if (!credentials.success) {
    throw new Error(
      'Set INITIAL_ADMIN_EMAIL and INITIAL_ADMIN_PASSWORD (at least 12 characters) before running the seed',
    );
  }

  await dataSource.initialize();
  try {
    const seed = new AdminSeedService(
      dataSource.getRepository(User),
      new PasswordHasher(),
    );
    const admin = await seed.ensureAdmin(
      credentials.data.email,
      credentials.data.password,
    );
    console.log(`Admin account ensured for ${admin.email}`);
  } finally {
    await dataSource.destroy();
  }
}

seedAdmin().catch((error: unknown) => {
  console.error(
    'Admin seed failed:',
    error instanceof Error ? error.message : String(error),
  );
  process.exitCode = 1;
});
