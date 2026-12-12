import { randomUUID } from 'node:crypto';
import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ILike, MoreThan, Repository } from 'typeorm';
import { Movie } from './movie.entity.js';
import { MovieSource } from './movie-source.enum.js';
import type {
  CreateMovieInput,
  ListMoviesQuery,
  UpdateMovieInput,
} from './movie.schemas.js';
import { MovieResponseDto } from './movie-response.dto.js';
import { SwapiClient } from './swapi.client.js';

@Injectable()
export class MoviesService {
  constructor(
    @InjectRepository(Movie) private readonly movies: Repository<Movie>,
    private readonly swapi: SwapiClient,
  ) {}

  /**
   * Lista películas en orden de UUID con paginación por cursor.
   *
   * @param query - Límite de resultados y cursor opcional de continuación.
   * @returns La página de películas y el cursor siguiente, si hay más resultados.
   */
  async list(query: ListMoviesQuery) {
    const rows = await this.movies.find({
      where: {
        ...(query.cursor ? { id: MoreThan(query.cursor) } : {}),
        ...(query.title
          ? { title: ILike(this.containsPattern(query.title)) }
          : {}),
        ...(query.director
          ? { director: ILike(this.containsPattern(query.director)) }
          : {}),
        ...(query.source ? { source: query.source } : {}),
      },
      order: { id: 'ASC' },
      take: query.limit + 1,
    });
    const hasMore = rows.length > query.limit;
    const items = rows.slice(0, query.limit);
    return {
      items: items.map((movie) => this.toResponse(movie)),
      nextCursor: hasMore ? items.at(-1)!.id : null,
    };
  }

  // PostgreSQL usa la barra inversa como escape predeterminado de LIKE/ILIKE.
  private containsPattern(value: string): string {
    return `%${value.replace(/[\\%_]/g, '\\$&')}%`;
  }

  /**
   * Busca una película por UUID.
   *
   * @param id - UUID de la película.
   * @returns Los datos públicos de la película.
   * @throws NotFoundException Si no existe una película con ese UUID.
   */
  async findOne(id: string): Promise<MovieResponseDto> {
    const movie = await this.movies.findOneBy({ id });
    if (!movie) throw new NotFoundException('Movie not found');
    return this.toResponse(movie);
  }

  /**
   * Crea una película de origen manual.
   *
   * @param input - Campos validados de la película.
   * @returns La película creada.
   */
  async create(input: CreateMovieInput): Promise<MovieResponseDto> {
    const movie = this.movies.create({
      id: randomUUID(),
      title: input.title,
      episodeId: input.episodeId ?? null,
      openingCrawl: input.openingCrawl ?? null,
      director: input.director ?? null,
      producer: input.producer ?? null,
      releaseDate: input.releaseDate ?? null,
      source: MovieSource.MANUAL,
      externalId: null,
    });
    return this.toResponse(await this.movies.save(movie));
  }

  /**
   * Actualiza los campos indicados de una película existente.
   *
   * @param id - UUID de la película.
   * @param changes - Campos validados que se modificarán.
   * @returns La película actualizada.
   * @throws NotFoundException Si la película no existe.
   */
  async update(
    id: string,
    changes: UpdateMovieInput,
  ): Promise<MovieResponseDto> {
    const result = await this.movies.update({ id }, changes);
    if (!result.affected) throw new NotFoundException('Movie not found');
    return this.findOne(id);
  }

  /**
   * Elimina una película por UUID.
   *
   * @param id - UUID de la película que se eliminará.
   * @returns Una promesa que se resuelve cuando termina la eliminación.
   * @throws NotFoundException Si la película no existe.
   */
  async remove(id: string): Promise<void> {
    const result = await this.movies.delete({ id });
    if (!result.affected) throw new NotFoundException('Movie not found');
  }

  /**
   * Sincroniza las películas del proveedor externo usando su identificador como clave idempotente.
   *
   * @returns La cantidad de registros recibidos y sincronizados.
   */
  async syncFromSwapi(): Promise<{ syncedCount: number }> {
    console.log('Syncing movies from SWAPI...');
    const films = await this.swapi.getFilms();
    const entities = films.map((film) => ({
      id: randomUUID(),
      title: film.title,
      episodeId: film.episode_id,
      openingCrawl: film.opening_crawl,
      director: film.director,
      producer: film.producer,
      releaseDate: film.release_date,
      source: MovieSource.SWAPI,
      externalId: this.swapi.externalIdFromUrl(film.url),
    }));

    if (entities.length > 0) {
      await this.movies.upsert(entities, {
        conflictPaths: ['externalId'],
        skipUpdateIfNoValuesChanged: true,
      });
    }

    return { syncedCount: entities.length };
  }

  /**
   * Convierte la entidad de persistencia al contrato de respuesta de la API.
   *
   * @param movie - Entidad de película persistida.
   * @returns DTO público de la película.
   */
  private toResponse(movie: Movie): MovieResponseDto {
    return {
      id: movie.id,
      title: movie.title,
      episodeId: movie.episodeId,
      openingCrawl: movie.openingCrawl,
      director: movie.director,
      producer: movie.producer,
      releaseDate: movie.releaseDate,
      source: movie.source,
      externalId: movie.externalId,
      createdAt: movie.createdAt,
      updatedAt: movie.updatedAt,
    };
  }
}
