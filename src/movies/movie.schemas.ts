import { z } from 'zod';
import { MovieSource } from './movie-source.enum.js';

const movieFields = {
  title: z.string().trim().min(1).max(255),
  episodeId: z.number().int().positive().nullable().optional(),
  openingCrawl: z.string().max(20_000).nullable().optional(),
  director: z.string().max(255).nullable().optional(),
  producer: z.string().max(2_000).nullable().optional(),
  releaseDate: z.iso.date().nullable().optional(),
};

export const createMovieSchema = z.strictObject({
  title: movieFields.title,
  episodeId: movieFields.episodeId,
  openingCrawl: movieFields.openingCrawl,
  director: movieFields.director,
  producer: movieFields.producer,
  releaseDate: movieFields.releaseDate,
});

export const updateMovieSchema = z
  .strictObject(movieFields)
  .partial()
  .refine(
    (movie) => Object.keys(movie).length > 0,
    'At least one field is required',
  );

export const movieIdSchema = z.uuid();

export const listMoviesQuerySchema = z.strictObject({
  title: z.string().trim().min(1).max(255).optional(),
  director: z.string().trim().min(1).max(255).optional(),
  source: z.enum(MovieSource).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  cursor: z.uuid().optional(),
});

export type CreateMovieInput = z.infer<typeof createMovieSchema>;
export type UpdateMovieInput = z.infer<typeof updateMovieSchema>;
export type ListMoviesQuery = z.infer<typeof listMoviesQuerySchema>;
