import {
  Injectable,
  Logger,
  type OnApplicationBootstrap,
} from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { MoviesService } from './movies.service.js';

@Injectable()
export class MovieSyncScheduler implements OnApplicationBootstrap {
  private readonly logger = new Logger(MovieSyncScheduler.name);

  constructor(private readonly movies: MoviesService) {}

  /** Intenta cargar el catálogo antes de completar el arranque, también tras un reinicio. */
  async onApplicationBootstrap(): Promise<void> {
    try {
      const { syncedCount } = await this.movies.syncFromSwapi();
      this.logger.log(
        `Startup movie sync completed: ${syncedCount} films processed`,
      );
    } catch (error) {
      // Una caída del proveedor no debe impedir servir el catálogo ya persistido.
      this.logger.error(
        'Startup movie sync failed; keeping the persisted catalog',
        error,
      );
    }
  }

  /**
   * Sincroniza el catálogo en los minutos 00 y 30 de cada hora (UTC).
   *
   * @returns El resultado de la sincronización del catálogo.
   */
  @Cron('0 */30 * * * *', {
    name: 'half-hourly-swapi-film-sync',
    timeZone: 'UTC',
    waitForCompletion: true, //evita que una sincronización nueva se solape con una que sigue ejecutandose
  })
  syncScheduled() {
    return this.movies.syncFromSwapi();
  }
}
