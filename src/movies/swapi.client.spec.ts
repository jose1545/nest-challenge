import {
  BadGatewayException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { SwapiClient } from './swapi.client.js';

describe('SwapiClient', () => {
  const client = new SwapiClient();

  afterEach(() => vi.unstubAllGlobals());

  it('parses the SWAPI film list', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify([
            {
              title: 'A New Hope',
              episode_id: 4,
              opening_crawl: 'Once upon a time',
              director: 'George Lucas',
              producer: 'Gary Kurtz',
              release_date: '1977-05-25',
              url: 'https://swapi.info/api/films/1/',
            },
          ]),
          { status: 200 },
        ),
      ),
    );

    await expect(client.getFilms()).resolves.toHaveLength(1);
  });

  it('reports invalid upstream payloads as a bad gateway', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{}')));
    await expect(client.getFilms()).rejects.toBeInstanceOf(BadGatewayException);
  });

  it('reports network failures as service unavailable', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network')));
    await expect(client.getFilms()).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });
});
