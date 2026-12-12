import { listMoviesQuerySchema } from './movie.schemas.js';

describe('listMoviesQuerySchema', () => {
  it('normalizes text and preserves defaults', () => {
    expect(
      listMoviesQuerySchema.parse({
        title: ' Hope ',
        director: ' Lucas ',
        source: 'swapi',
      }),
    ).toEqual({ title: 'Hope', director: 'Lucas', source: 'swapi', limit: 20 });
    expect(listMoviesQuerySchema.parse({})).toEqual({ limit: 20 });
  });

  it.each(['title', 'director'])('validates %s text', (field) => {
    for (const value of ['', '  ', 'a'.repeat(256), ['a', 'b'], 42, null]) {
      expect(listMoviesQuerySchema.safeParse({ [field]: value }).success).toBe(
        false,
      );
    }
    expect(
      listMoviesQuerySchema.safeParse({ [field]: 'a'.repeat(255) }).success,
    ).toBe(true);
  });

  it.each(['manual', 'swapi'])('accepts source %s', (source) => {
    expect(listMoviesQuerySchema.safeParse({ source }).success).toBe(true);
  });

  it.each(['other', 'SWAPI', '', ['manual', 'swapi']])(
    'rejects invalid source %j',
    (source) => {
      expect(listMoviesQuerySchema.safeParse({ source }).success).toBe(false);
    },
  );
});
