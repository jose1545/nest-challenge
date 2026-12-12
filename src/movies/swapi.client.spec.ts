import {
  BadGatewayException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SwapiClient } from './swapi.client.js';

describe('SwapiClient', () => {
  const config = {
    getOrThrow: vi.fn().mockReturnValue('https://www.swapi.tech/api/v2'),
  } as unknown as ConfigService;
  const client = new SwapiClient(config);

  afterEach(() => vi.unstubAllGlobals());

  it('maps v2 film properties and follows pagination', async () => {
    const pageTwoUrl = 'https://www.swapi.tech/api/v2/films?page=2&limit=10';
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            message: 'ok',
            next: pageTwoUrl,
            results: [
              {
                uid: '1',
                url: 'https://www.swapi.tech/api/v2/films/1',
                properties: {
                  title: 'A New Hope',
                  episode_id: 4,
                  opening_crawl: 'Once upon a time',
                  director: 'George Lucas',
                  producer: 'Gary Kurtz',
                  release_date: '1977-05-25',
                },
              },
            ],
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            message: 'ok',
            next: null,
            results: [
              {
                uid: '7',
                url: 'https://www.swapi.tech/api/v2/films/7',
                properties: { title: 'Rogue One: A Star Wars Story' },
              },
            ],
          }),
          { status: 200 },
        ),
      );
    vi.stubGlobal('fetch', fetchMock);

    await expect(client.getFilms()).resolves.toEqual([
      {
        title: 'A New Hope',
        episode_id: 4,
        opening_crawl: 'Once upon a time',
        director: 'George Lucas',
        producer: 'Gary Kurtz',
        release_date: '1977-05-25',
        url: 'https://www.swapi.tech/api/v2/films/1',
      },
      {
        title: 'Rogue One: A Star Wars Story',
        episode_id: null,
        opening_crawl: null,
        director: null,
        producer: null,
        release_date: null,
        url: 'https://www.swapi.tech/api/v2/films/7',
      },
    ]);
    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      'https://www.swapi.tech/api/v2/films',
      expect.any(Object),
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      pageTwoUrl,
      expect.any(Object),
    );
  });

  it('rejects malformed page payloads as a bad gateway', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{}')));
    await expect(client.getFilms()).rejects.toBeInstanceOf(BadGatewayException);
  });

  it('reports network failures as service unavailable', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network')));
    await expect(client.getFilms()).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('rejects pagination links that point to another endpoint', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            message: 'ok',
            next: 'https://example.com/films?page=2',
            results: [],
          }),
        ),
      ),
    );
    await expect(client.getFilms()).rejects.toBeInstanceOf(BadGatewayException);
  });
});
