import { Injectable } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { MoviesService } from './movies.service.js';

@Injectable()
export class MovieSyncScheduler {
  constructor(private readonly movies: MoviesService) {}

  /**
   * Ejecuta la sincronización diaria programada a las 03:00 UTC.
   *
   * @returns El resultado de la sincronización del catálogo.
   */
  @Cron('0 0 3 * * *', {
    name: 'daily-swapi-film-sync',
    timeZone: 'UTC',
    waitForCompletion: true, //evita que una sincronización nueva se solape con una que sigue ejecutandose
  })
  syncDaily() {
    return this.movies.syncFromSwapi();
  }
}
