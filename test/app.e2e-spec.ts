import { Test } from '@nestjs/testing';
import { INestApplication, StandardSchemaValidationPipe } from '@nestjs/common';
import {
  AuthenticationModule,
  TokenService,
  PasswordHasher,
} from '@nestjs/authentication';
import { AuthorizationModule } from '@nestjs/authorization';
import request from 'supertest';
import { AppController } from '../src/app.controller.js';
import { AppService } from '../src/app.service.js';
import { AuthController } from '../src/auth/auth.controller.js';
import { AuthService } from '../src/auth/auth.service.js';
import { JwtBearerAuthProvider } from '../src/auth/jwt-bearer-auth.provider.js';
import { UsersService } from '../src/users/users.service.js';
import { UserRole } from '../src/users/user-role.enum.js';
import {
  MoviesController,
  MovieSyncController,
} from '../src/movies/movies.controller.js';
import { MoviesService } from '../src/movies/movies.service.js';
import { MoviePolicy } from '../src/movies/movie-policy.js';
import { ApiExceptionFilter } from '../src/errors/api-exception.filter.js';
import { validationExceptionFactory } from '../src/errors/validation-exception.factory.js';

describe('HTTP integration (in-memory persistence)', () => {
  let app: INestApplication;
  const movies = {
    list: vi.fn(),
    create: vi.fn(),
    findOne: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
    syncFromSwapi: vi.fn(),
  };
  const users = new Map<string, any>();
  let regularToken: string;
  let adminToken: string;
  const id = '550e8400-e29b-41d4-a716-446655440000';

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [
        AuthenticationModule.forRoot({
          accessToken: {
            key: 'integration-test-secret-at-least-32-bytes',
            issuer: 'test',
            audience: 'test',
            ttl: '15m',
          },
          refreshToken: false,
        }),
        AuthorizationModule.forRoot(),
      ],
      controllers: [
        AppController,
        AuthController,
        MoviesController,
        MovieSyncController,
      ],
      providers: [
        AppService,
        AuthService,
        JwtBearerAuthProvider,
        MoviePolicy,
        { provide: MoviesService, useValue: movies },
        {
          provide: UsersService,
          useValue: {
            findById: async (id: string) => users.get(id) ?? null,
            findByEmail: async (email: string) =>
              [...users.values()].find((user) => user.email === email) ?? null,
            create: async (email: string, passwordHash: string) => {
              const user = {
                id,
                email,
                passwordHash,
                role: UserRole.REGULAR,
                createdAt: new Date(),
                updatedAt: new Date(),
              };
              users.set(id, user);
              return user;
            },
          },
        },
      ],
    })
      .overrideProvider(PasswordHasher)
      .useValue(new PasswordHasher({ logN: 10 }))
      .compile();
    app = module.createNestApplication();
    app.useGlobalPipes(
      new StandardSchemaValidationPipe({
        exceptionFactory: validationExceptionFactory,
      }),
    );
    app.useGlobalFilters(new ApiExceptionFilter());
    await app.init();
    users.set('regular', { id: 'regular', role: UserRole.REGULAR });
    users.set('admin', { id: 'admin', role: UserRole.ADMIN });
    regularToken = (await app.get(TokenService).issue('regular')).accessToken;
    adminToken = (await app.get(TokenService).issue('admin')).accessToken;
  });
  beforeEach(() => vi.clearAllMocks());
  afterAll(async () => {
    await app?.close();
  });

  it('serves the public root without credentials', async () => {
    await request(app.getHttpServer())
      .get('/')
      .expect(200)
      .expect('Hello World!');
  });
  it('registers, normalizes email and signs in with a real password hash', async () => {
    const registration = await request(app.getHttpServer())
      .post('/auth/sign-up')
      .send({
        email: ' PERSON@EXAMPLE.COM ',
        password: 'correct-horse-battery',
      })
      .expect(201);
    expect(registration.body).toMatchObject({
      email: 'person@example.com',
      role: 'regular',
    });
    expect(registration.body).not.toHaveProperty('passwordHash');
    const login = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'person@example.com', password: 'correct-horse-battery' })
      .expect(200);
    expect(login.body).toMatchObject({
      tokenType: 'Bearer',
      accessToken: expect.any(String),
    });
    expect(login.body.user).not.toHaveProperty('passwordHash');
    movies.list.mockResolvedValue({ items: [], nextCursor: null });
    await request(app.getHttpServer())
      .get('/movies')
      .auth(login.body.accessToken, { type: 'bearer' })
      .expect(200);
  });
  it('rejects role injection during registration', async () => {
    const response = await request(app.getHttpServer())
      .post('/auth/sign-up')
      .send({
        email: 'user@example.com',
        password: 'correct-horse-battery',
        role: 'admin',
      })
      .expect(400);
    expect(response.body.errorCode).toBe('validation_failed');
  });
  it('returns generic errors for unknown login credentials', async () => {
    const response = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'missing@example.com', password: 'wrong' })
      .expect(401);
    expect(response.body.errorCode).toBe('invalid_credentials');
  });
  it('requires authentication for movies', async () => {
    await request(app.getHttpServer()).get('/movies').expect(401);
    expect(movies.list).not.toHaveBeenCalled();
  });
  it('rejects invalid bearer tokens', async () => {
    await request(app.getHttpServer())
      .get('/movies')
      .auth('invalid', { type: 'bearer' })
      .expect(401);
    expect(movies.list).not.toHaveBeenCalled();
  });
  it('parses pagination and rejects an invalid limit', async () => {
    movies.list.mockResolvedValue({ items: [], nextCursor: null });
    await request(app.getHttpServer())
      .get('/movies?limit=2')
      .auth(regularToken, { type: 'bearer' })
      .expect(200);
    expect(movies.list).toHaveBeenCalledWith({ limit: 2 });
    movies.list.mockClear();
    await request(app.getHttpServer())
      .get('/movies?limit=0')
      .auth(regularToken, { type: 'bearer' })
      .expect(400);
    expect(movies.list).not.toHaveBeenCalled();
  });
  it.each(['regular', 'admin'])(
    'accepts normalized combined filters for %s',
    async (role) => {
      movies.list.mockResolvedValue({ items: [], nextCursor: null });
      await request(app.getHttpServer())
        .get('/movies')
        .query({
          title: ' Hope ',
          director: ' Lucas ',
          source: 'swapi',
          cursor: id,
          limit: 2,
        })
        .auth(role === 'regular' ? regularToken : adminToken, {
          type: 'bearer',
        })
        .expect(200)
        .expect({ items: [], nextCursor: null });
      expect(movies.list).toHaveBeenCalledWith({
        title: 'Hope',
        director: 'Lucas',
        source: 'swapi',
        cursor: id,
        limit: 2,
      });
    },
  );

  it.each([
    'title=',
    'director=%20',
    'source=other',
    'title=a&title=b',
    'director=a&director=b',
    'source=manual&source=swapi',
    `title=${'a'.repeat(256)}`,
  ])('rejects invalid filters: %s', async (query) => {
    const response = await request(app.getHttpServer())
      .get(`/movies?${query}`)
      .auth(regularToken, { type: 'bearer' })
      .expect(400);
    expect(response.body.errorCode).toBe('validation_failed');
    expect(movies.list).not.toHaveBeenCalled();
  });

  it('forbids regular users from creating movies', async () => {
    await request(app.getHttpServer())
      .post('/movies')
      .auth(regularToken, { type: 'bearer' })
      .send({ title: 'Film' })
      .expect(403);
    expect(movies.create).not.toHaveBeenCalled();
  });
  it('allows admins to create and delete movies with the correct statuses', async () => {
    movies.create.mockResolvedValue({ id, title: 'Film' });
    await request(app.getHttpServer())
      .post('/movies')
      .auth(adminToken, { type: 'bearer' })
      .send({ title: 'Film' })
      .expect(201);
    expect(movies.create).toHaveBeenCalledWith({ title: 'Film' });
    await request(app.getHttpServer())
      .delete(`/movies/${id}`)
      .auth(adminToken, { type: 'bearer' })
      .expect(204)
      .expect('');
    expect(movies.remove).toHaveBeenCalledWith(id);
  });
  it('forbids admins from reading movie details', async () => {
    await request(app.getHttpServer())
      .get(`/movies/${id}`)
      .auth(adminToken, { type: 'bearer' })
      .expect(403);
    expect(movies.findOne).not.toHaveBeenCalled();
  });
});
