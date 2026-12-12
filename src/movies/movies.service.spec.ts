import { NotFoundException } from '@nestjs/common';
import type { Repository } from 'typeorm';
import { Movie } from './movie.entity.js';
import { MovieSource } from './movie-source.enum.js';
import { MoviesService } from './movies.service.js';
import { SwapiClient } from './swapi.client.js';

describe('MoviesService', () => {
  const repository = {
    find: vi.fn(),
    findOneBy: vi.fn(),
    create: vi.fn((data) => data),
    save: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    upsert: vi.fn(),
  };
  const swapi = { getFilms: vi.fn(), externalIdFromUrl: vi.fn() };
  const service = new MoviesService(
    repository as unknown as Repository<Movie>,
    swapi as unknown as SwapiClient,
  );

  beforeEach(() => vi.clearAllMocks());

  it('paginates with one extra row to determine the next cursor', async () => {
    const rows = [
      { id: 'a', title: 'A' },
      { id: 'b', title: 'B' },
      { id: 'c', title: 'C' },
    ] as Movie[];
    repository.find.mockResolvedValue(rows);

    const result = await service.list({ limit: 2 });

    expect(repository.find).toHaveBeenCalledWith({
      where: {},
      order: { id: 'ASC' },
      take: 3,
    });
    expect(result.items.map((movie) => movie.id)).toEqual(['a', 'b']);
    expect(result.nextCursor).toBe('b');
  });

  it('returns not found for a missing movie', async () => {
    repository.findOneBy.mockResolvedValue(null);
    await expect(service.findOne('missing')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('upserts SWAPI movies by external id', async () => {
    swapi.getFilms.mockResolvedValue([
      {
        title: 'A New Hope',
        episode_id: 4,
        opening_crawl: 'Once upon a time',
        director: 'George Lucas',
        producer: 'Gary Kurtz',
        release_date: '1977-05-25',
        url: 'https://www.swapi.tech/api/films/1',
      },
    ]);
    swapi.externalIdFromUrl.mockReturnValue('1');

    await expect(service.syncFromSwapi()).resolves.toEqual({ syncedCount: 1 });
    expect(repository.upsert).toHaveBeenCalledWith(
      [
        expect.objectContaining({
          title: 'A New Hope',
          source: MovieSource.SWAPI,
          externalId: '1',
        }),
      ],
      { conflictPaths: ['externalId'], skipUpdateIfNoValuesChanged: true },
    );
  });
});
