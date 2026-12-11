import {
  BadGatewayException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { z } from 'zod';
import { API_ERROR_CODES } from '../errors/api-error-codes.js';

const swapiFilmSchema = z.object({
  title: z.string().min(1),
  episode_id: z.number().int().positive(),
  opening_crawl: z.string(),
  director: z.string(),
  producer: z.string(),
  release_date: z.iso.date(),
  url: z.url(),
});

const swapiFilmsSchema = z.array(swapiFilmSchema);

export type SwapiFilm = z.infer<typeof swapiFilmSchema>;

@Injectable()
export class SwapiClient {
  /**
   * Descarga y valida el catálogo de películas del proveedor SWAPI.
   *
   * @returns Películas con la forma validada del contrato externo.
   * @throws ServiceUnavailableException Si la solicitud falla o el proveedor responde con error.
   * @throws BadGatewayException Si el cuerpo recibido no cumple el esquema esperado.
   */
  async getFilms(): Promise<SwapiFilm[]> {
    let response: Response;
    try {
      response = await fetch('https://swapi.info/api/films', {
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

    const parsed = swapiFilmsSchema.safeParse(payload);
    if (!parsed.success) {
      throw new BadGatewayException('SWAPI returned invalid data', {
        errorCode: API_ERROR_CODES.SWAPI_INVALID_RESPONSE,
      });
    }

    const ids = parsed.data.map((film) => this.externalIdFromUrl(film.url));
    if (new Set(ids).size !== ids.length) {
      throw new BadGatewayException('SWAPI returned duplicate films', {
        errorCode: API_ERROR_CODES.SWAPI_INVALID_RESPONSE,
      });
    }

    return parsed.data;
  }

  /**
   * Extrae el identificador numérico de la ruta de una película de SWAPI.
   *
   * @param url - URL externa de la película.
   * @returns Identificador externo que se persiste para evitar duplicados.
   * @throws BadGatewayException Si la URL no contiene un identificador numérico.
   */
  externalIdFromUrl(url: string): string {
    const segments = new URL(url).pathname.split('/').filter(Boolean);
    const id = segments.at(-1);
    if (!id || !/^\d+$/.test(id)) {
      throw new BadGatewayException('SWAPI returned an invalid film URL', {
        errorCode: API_ERROR_CODES.SWAPI_INVALID_RESPONSE,
      });
    }
    return id;
  }
}
