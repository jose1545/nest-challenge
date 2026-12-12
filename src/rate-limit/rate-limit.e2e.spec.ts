import { Controller, Get, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import request from 'supertest';
import { AuthController } from '../auth/auth.controller.js';
import { AuthService } from '../auth/auth.service.js';
import { ApiExceptionFilter } from '../errors/api-exception.filter.js';
import { RateLimitModule } from './rate-limit.module.js';

@Controller('probe')
class ProbeController {
  @Get('one')
  one() {
    return { ok: true };
  }

  @Get('two')
  two() {
    return { ok: true };
  }
}

describe('RateLimitModule', () => {
  const auth = {
    login: vi.fn().mockResolvedValue({ ok: true }),
    signUp: vi.fn().mockResolvedValue({ ok: true }),
  };
  let app: INestApplication;

  beforeAll(async () => {
    vi.stubEnv('TRUST_PROXY_HOPS', '1');
    const testingModule = await Test.createTestingModule({
      imports: [RateLimitModule],
      controllers: [AuthController, ProbeController],
      providers: [{ provide: AuthService, useValue: auth }],
    }).compile();
    app = testingModule.createNestApplication();
    app.useGlobalFilters(new ApiExceptionFilter());
    await app.init();
  });

  afterAll(async () => {
    await app.close();
    vi.unstubAllEnvs();
  });

  it('rate limits public login and returns the standardized 429 body', async () => {
    for (let attempt = 0; attempt < 5; attempt++) {
      await request(app.getHttpServer())
        .post('/auth/login')
        .set('x-forwarded-for', '198.51.100.11')
        .send({})
        .expect(200);
    }

    const response = await request(app.getHttpServer())
      .post('/auth/login')
      .set('x-forwarded-for', '198.51.100.11')
      .send({});

    expect(response.status).toBe(429);
    expect(response.body).toEqual(
      expect.objectContaining({
        statusCode: 429,
        errorCode: 'too_many_requests',
      }),
    );
  });

  it('applies a separate registration limit per client IP', async () => {
    for (let attempt = 0; attempt < 3; attempt++) {
      await request(app.getHttpServer())
        .post('/auth/sign-up')
        .set('x-forwarded-for', '198.51.100.12')
        .send({})
        .expect(201);
    }

    const blockedResponse = await request(app.getHttpServer())
      .post('/auth/sign-up')
      .set('x-forwarded-for', '198.51.100.12')
      .send({});
    const otherIpResponse = await request(app.getHttpServer())
      .post('/auth/sign-up')
      .set('x-forwarded-for', '198.51.100.13')
      .send({});

    expect(blockedResponse.status).toBe(429);
    expect(otherIpResponse.status).toBe(201);
  });

  it('shares the global limit across routes for the same client IP', async () => {
    for (let attempt = 0; attempt < 120; attempt++) {
      const path = attempt % 2 === 0 ? '/probe/one' : '/probe/two';
      await request(app.getHttpServer())
        .get(path)
        .set('x-forwarded-for', '198.51.100.14')
        .expect(200);
    }

    const response = await request(app.getHttpServer())
      .get('/probe/two')
      .set('x-forwarded-for', '198.51.100.14');
    expect(response.status).toBe(429);
  });

  it('does not apply authentication limits to other routes or to each other', async () => {
    const server = app.getHttpServer();
    const ip = '198.51.100.15';
    for (let attempt = 0; attempt < 3; attempt++) {
      await request(server)
        .post('/auth/sign-up')
        .set('x-forwarded-for', ip)
        .send({})
        .expect(201);
    }
    await request(server)
      .post('/auth/sign-up')
      .set('x-forwarded-for', ip)
      .send({})
      .expect(429);
    for (let attempt = 0; attempt < 5; attempt++) {
      await request(server)
        .post('/auth/login')
        .set('x-forwarded-for', ip)
        .send({})
        .expect(200);
    }
    await request(server)
      .post('/auth/login')
      .set('x-forwarded-for', ip)
      .send({})
      .expect(429);
    await request(server)
      .get('/probe/one')
      .set('x-forwarded-for', ip)
      .expect(200);
  });

  it('documents 429 responses for the public authentication routes', () => {
    const document = SwaggerModule.createDocument(
      app,
      new DocumentBuilder().setTitle('Test API').setVersion('1').build(),
    );

    expect(document.paths['/auth/login']?.post?.responses['429']).toBeDefined();
    expect(
      document.paths['/auth/sign-up']?.post?.responses['429'],
    ).toBeDefined();
  });
});
