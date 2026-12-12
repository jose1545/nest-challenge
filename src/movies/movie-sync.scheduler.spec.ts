import { Logger } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { MovieSyncScheduler } from './movie-sync.scheduler.js';
import { MoviesService } from './movies.service.js';

describe('MovieSyncScheduler startup', () => {
  afterEach(() => vi.restoreAllMocks());

  it('loads the catalog during application initialization', async () => {
    const syncFromSwapi = vi.fn().mockResolvedValue({ syncedCount: 6 });
    const module = await Test.createTestingModule({
      providers: [
        MovieSyncScheduler,
        { provide: MoviesService, useValue: { syncFromSwapi } },
      ],
    }).compile();
    const app = module.createNestApplication();
    try {
      await app.init();
      expect(syncFromSwapi).toHaveBeenCalledTimes(1);
    } finally {
      await app.close();
    }
  });

  it('allows startup after a provider failure and can sync on the next scheduled turn', async () => {
    const syncFromSwapi = vi
      .fn()
      .mockRejectedValueOnce(new Error('SWAPI unavailable'))
      .mockResolvedValueOnce({ syncedCount: 6 });
    const log = vi
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => {});
    const module = await Test.createTestingModule({
      providers: [
        MovieSyncScheduler,
        { provide: MoviesService, useValue: { syncFromSwapi } },
      ],
    }).compile();
    const app = module.createNestApplication();
    try {
      await expect(app.init()).resolves.toBeDefined();
      expect(log).toHaveBeenCalled();
      await expect(
        app.get(MovieSyncScheduler).syncScheduled(),
      ).resolves.toEqual({ syncedCount: 6 });
      expect(syncFromSwapi).toHaveBeenCalledTimes(2);
    } finally {
      await app.close();
    }
  });
});
