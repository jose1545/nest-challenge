import { NotFoundException } from '@nestjs/common';
import type { Repository } from 'typeorm';
import { ILike, MoreThan } from 'typeorm';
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

  it.each([
    { title: 'Hope' },
    { director: 'Lucas' },
    { source: MovieSource.MANUAL },
    {
      title: 'Hope',
      director: 'Lucas',
      source: MovieSource.SWAPI,
      cursor: 'cursor-id',
    },
  ])('combines filters with pagination: %j', async (filters) => {
    repository.find.mockResolvedValue([]);
    await expect(service.list({ limit: 2, ...filters })).resolves.toEqual({
      items: [],
      nextCursor: null,
    });
    expect(repository.find).toHaveBeenCalledWith({
      where: {
        ...(filters.title ? { title: ILike(`%${filters.title}%`) } : {}),
        ...(filters.director
          ? { director: ILike(`%${filters.director}%`) }
          : {}),
        ...(filters.source ? { source: filters.source } : {}),
        ...(filters.cursor ? { id: MoreThan(filters.cursor) } : {}),
      },
      order: { id: 'ASC' },
      take: 3,
    });
  });

  it('escapes SQL wildcards and backslashes in both text filters', async () => {
    repository.find.mockResolvedValue([]);
    await service.list({ limit: 2, title: '50%_\\', director: '50%_\\' });
    expect(repository.find).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          title: ILike('%50\\%\\_\\\\%'),
          director: ILike('%50\\%\\_\\\\%'),
        },
      }),
    );
  });

  it('ends pagination when the filtered result fits in one page', async () => {
    repository.find.mockResolvedValue([{ id: 'a', title: 'Hope' }]);
    const result = await service.list({ limit: 2, title: 'Hope' });
    expect(result.items).toHaveLength(1);
    expect(result.nextCursor).toBeNull();
  });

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
