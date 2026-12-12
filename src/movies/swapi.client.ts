import {
  BadGatewayException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { z } from 'zod';
import { API_ERROR_CODES } from '../errors/api-error-codes.js';

const swapiFilmPropertiesSchema = z.object({
  title: z.string().trim().min(1),
  episode_id: z.number().int().positive().nullable().optional(),
  opening_crawl: z.string().nullable().optional(),
  director: z.string().nullable().optional(),
  producer: z.string().nullable().optional(),
  release_date: z.iso.date().nullable().optional(),
});

const swapiFilmsPageSchema = z.object({
  message: z.literal('ok'),
  next: z.url().nullable(),
  results: z.array(
    z.object({
      url: z.url(),
      properties: swapiFilmPropertiesSchema,
    }),
  ),
});

export interface SwapiFilm {
  title: string;
  episode_id: number | null;
  opening_crawl: string | null;
  director: string | null;
  producer: string | null;
  release_date: string | null;
  url: string;
}

@Injectable()
export class SwapiClient {
  constructor(private readonly config: ConfigService) {}

  /**
   * Descarga y valida todas las páginas del catálogo de Swapi.
   *
   * @returns Películas normalizadas al formato interno de sincronización.
   * @throws ServiceUnavailableException Si una solicitud falla o el proveedor responde con error.
   * @throws BadGatewayException Si una página no cumple el esquema esperado.
   */
  async getFilms(): Promise<SwapiFilm[]> {
    // Normaliza la URL base para construir el endpoint de películas sin barras duplicadas.
    const baseUrl = this.config
      .getOrThrow<string>('SWAPI_BASE_URL')
      .replace(/\/+$/, '');
    const films: SwapiFilm[] = [];
    // Evita ciclos si el proveedor repite una URL de paginación.
    const visitedPages = new Set<string>();
    let nextUrl: string | null = `${baseUrl}/films`;

    // Descarga todas las páginas antes de devolver el catálogo.
    while (nextUrl) {
      if (visitedPages.has(nextUrl)) {
        throw this.invalidResponse('SWAPI returned a repeated pagination URL');
      }
      visitedPages.add(nextUrl);

      const page = await this.fetchFilmsPage(nextUrl);
      // Convierte las propiedades de SWAPI al formato interno y completa con null los campos opcionales.
      films.push(
        ...page.results.map(({ url, properties }) => ({
          title: properties.title,
          episode_id: properties.episode_id ?? null,
          opening_crawl: properties.opening_crawl ?? null,
          director: properties.director ?? null,
          producer: properties.producer ?? null,
          release_date: properties.release_date ?? null,
          url,
        })),
      );

      if (page.next) {
        // Solo se siguen enlaces que apuntan al mismo endpoint; así evitamos consultar otra ruta u host.
        const next = new URL(page.next);
        const current = new URL(page.responseUrl);
        if (
          next.origin !== current.origin ||
          next.pathname !== current.pathname
        ) {
          throw this.invalidResponse(
            'SWAPI returned an invalid pagination URL',
          );
        }
        nextUrl = next.toString();
      } else {
        nextUrl = null;
      }
    }

    // Comprueba que cada película tenga un ID externo válido y único en todo el catálogo recibido.
    const ids = films.map((film) => this.externalIdFromUrl(film.url));
    if (new Set(ids).size !== ids.length) {
      throw this.invalidResponse('SWAPI returned duplicate films');
    }

    return films;
  }

  /**
   * Extrae el id de la ruta de una película de SWAPI.
   *
   * @param url - URL externa de la película.
   * @returns Identificador externo que se persiste para evitar duplicados.
   * @throws BadGatewayException Si la URL no contiene un id.
   */
  externalIdFromUrl(url: string): string {
    let parsedUrl: URL;
    try {
      parsedUrl = new URL(url);
    } catch {
      throw this.invalidResponse('SWAPI returned an invalid film URL');
    }

    const segments = parsedUrl.pathname.split('/').filter(Boolean);
    const id = segments.at(-1);
    if (!id || !/^\d+$/.test(id)) {
      throw this.invalidResponse('SWAPI returned an invalid film URL');
    }
    return id;
  }

  private async fetchFilmsPage(
    url: string,
  ): Promise<z.infer<typeof swapiFilmsPageSchema> & { responseUrl: string }> {
    let response: Response;
    try {
      response = await fetch(url, {
        signal: AbortSignal.timeout(10_000),
        headers: { accept: 'application/json' },
      });
    } catch (cause) {
      throw new ServiceUnavailableException('SWAPI is unavailable', {
        cause,
        errorCode: API_ERROR_CODES.SWAPI_UNAVAILABLE,
      });
    }

    if (!response.ok) {
      throw new ServiceUnavailableException('SWAPI is unavailable', {
        errorCode: API_ERROR_CODES.SWAPI_UNAVAILABLE,
      });
    }

    let payload: unknown;
    try {
      payload = await response.json();
    } catch (cause) {
      throw new BadGatewayException('SWAPI returned invalid data', {
        cause,
        errorCode: API_ERROR_CODES.SWAPI_INVALID_RESPONSE,
      });
    }

    const parsed = swapiFilmsPageSchema.safeParse(payload);
    if (!parsed.success) throw this.invalidResponse();
    return { ...parsed.data, responseUrl: response.url || url };
  }

  private invalidResponse(message = 'SWAPI returned invalid data') {
    return new BadGatewayException(message, {
      errorCode: API_ERROR_CODES.SWAPI_INVALID_RESPONSE,
    });
  }
}
