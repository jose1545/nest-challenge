import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { Can } from '@nestjs/authorization';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiResponse,
  ApiTags,
  ApiTooManyRequestsResponse,
} from '@nestjs/swagger';
import { MovieSource } from './movie-source.enum.js';
import { MoviePolicy } from './movie-policy.js';
import { MoviesService } from './movies.service.js';
import {
  createMovieSchema,
  listMoviesQuerySchema,
  movieIdSchema,
  updateMovieSchema,
  type CreateMovieInput,
  type ListMoviesQuery,
  type UpdateMovieInput,
} from './movie.schemas.js';
import {
  MoviePageResponseDto,
  MovieResponseDto,
  MovieSyncResponseDto,
} from './movie-response.dto.js';

@ApiTags('movies')
@ApiBearerAuth('bearer')
@Controller('movies')
export class MoviesController {
  constructor(private readonly movies: MoviesService) {}

  @Get()
  @Can(MoviePolicy, 'viewList')
  @ApiOperation({ summary: 'List movies (Regular or Admin)' })
  @ApiTooManyRequestsResponse({ description: 'Límite de solicitudes excedido' })
  @ApiOkResponse({ type: MoviePageResponseDto })
  @ApiQuery({
    name: 'limit',
    required: false,
    type: Number,
    minimum: 1,
    maximum: 100,
    example: 20,
  })
  @ApiQuery({ name: 'cursor', required: false, type: String, format: 'uuid' })
  @ApiQuery({
    name: 'title',
    required: false,
    type: String,
    minLength: 1,
    maxLength: 255,
    description:
      'Título parcial, sin distinguir mayúsculas. Se recortan espacios exteriores; %, _ y barra inversa son literales.',
  })
  @ApiQuery({
    name: 'director',
    required: false,
    type: String,
    minLength: 1,
    maxLength: 255,
    description:
      'Director parcial, sin distinguir mayúsculas. Se combina con los demás filtros mediante AND.',
  })
  @ApiQuery({
    name: 'source',
    required: false,
    enum: MovieSource,
    description:
      'Origen exacto. Reenviar los mismos filtros al continuar con cursor.',
  })
  @ApiBadRequestResponse({
    description: 'Filtros o paginación inválidos (validation_failed).',
  })
  list(@Query({ schema: listMoviesQuerySchema }) query: ListMoviesQuery) {
    return this.movies.list(query);
  }

  @Get(':id')
  @Can(MoviePolicy, 'viewDetails')
  @ApiOperation({ summary: 'Get a movie detail (Regular only)' })
  @ApiTooManyRequestsResponse({ description: 'Límite de solicitudes excedido' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: MovieResponseDto })
  @ApiNotFoundResponse({ description: 'Movie not found' })
  findOne(@Param('id', { schema: movieIdSchema }) id: string) {
    return this.movies.findOne(id);
  }

  @Post()
  @Can(MoviePolicy, 'create')
  @ApiOperation({ summary: 'Create a movie (Admin only)' })
  @ApiTooManyRequestsResponse({ description: 'Límite de solicitudes excedido' })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['title'],
      additionalProperties: false,
      properties: {
        title: { type: 'string', minLength: 1, maxLength: 255 },
        episodeId: { type: 'integer', minimum: 1, nullable: true },
        openingCrawl: { type: 'string', maxLength: 20000, nullable: true },
        director: { type: 'string', maxLength: 255, nullable: true },
        producer: { type: 'string', maxLength: 2000, nullable: true },
        releaseDate: { type: 'string', format: 'date', nullable: true },
      },
    },
  })
  @ApiCreatedResponse({ type: MovieResponseDto })
  create(@Body({ schema: createMovieSchema }) body: CreateMovieInput) {
    return this.movies.create(body);
  }

  @Patch(':id')
  @Can(MoviePolicy, 'update')
  @ApiOperation({ summary: 'Update a movie (Admin only)' })
  @ApiTooManyRequestsResponse({ description: 'Límite de solicitudes excedido' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiBody({
    schema: {
      type: 'object',
      minProperties: 1,
      additionalProperties: false,
      properties: {
        title: { type: 'string', minLength: 1, maxLength: 255 },
        episodeId: { type: 'integer', minimum: 1, nullable: true },
        openingCrawl: { type: 'string', maxLength: 20000, nullable: true },
        director: { type: 'string', maxLength: 255, nullable: true },
        producer: { type: 'string', maxLength: 2000, nullable: true },
        releaseDate: { type: 'string', format: 'date', nullable: true },
      },
    },
  })
  @ApiOkResponse({ type: MovieResponseDto })
  @ApiNotFoundResponse({ description: 'Movie not found' })
  update(
    @Param('id', { schema: movieIdSchema }) id: string,
    @Body({ schema: updateMovieSchema }) body: UpdateMovieInput,
  ) {
    return this.movies.update(id, body);
  }

  @Delete(':id')
  @Can(MoviePolicy, 'delete')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a movie (Admin only)' })
  @ApiTooManyRequestsResponse({ description: 'Límite de solicitudes excedido' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiNoContentResponse({ description: 'Movie deleted' })
  @ApiNotFoundResponse({ description: 'Movie not found' })
  remove(@Param('id', { schema: movieIdSchema }) id: string) {
    return this.movies.remove(id);
  }
}

@ApiTags('movie administration')
@ApiBearerAuth('bearer')
@Controller('admin/movies')
export class MovieSyncController {
  constructor(private readonly movies: MoviesService) {}

  @Post('sync')
  @Can(MoviePolicy, 'sync')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Synchronize films from SWAPI (Admin only)' })
  @ApiTooManyRequestsResponse({ description: 'Límite de solicitudes excedido' })
  @ApiOkResponse({ type: MovieSyncResponseDto })
  @ApiResponse({ status: 502, description: 'SWAPI returned invalid data' })
  @ApiResponse({ status: 503, description: 'SWAPI is unavailable' })
  sync() {
    return this.movies.syncFromSwapi();
  }
}
