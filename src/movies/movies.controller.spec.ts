import { Test } from '@nestjs/testing';
import request from 'supertest';
import { MoviesController } from './movies.controller.js';
import { MoviesService } from './movies.service.js';

describe('MoviesController DELETE /movies/:id', () => {
  const movies = {
    remove: vi.fn().mockResolvedValue(undefined),
  };

  it('returns 204 with an empty response body after deletion', async () => {
    const module = await Test.createTestingModule({
      controllers: [MoviesController],
      providers: [{ provide: MoviesService, useValue: movies }],
    }).compile();
    const app = module.createNestApplication();
    await app.init();

    try {
      const response = await request(app.getHttpServer()).delete(
        '/movies/550e8400-e29b-41d4-a716-446655440000',
      );

      expect(response.status).toBe(204);
      expect(response.text).toBe('');
      expect(movies.remove).toHaveBeenCalledWith(
        '550e8400-e29b-41d4-a716-446655440000',
      );
    } finally {
      await app.close();
    }
  });
});
