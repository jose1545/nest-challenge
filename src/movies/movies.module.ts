import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MovieSyncScheduler } from './movie-sync.scheduler.js';
import { Movie } from './movie.entity.js';
import { MoviePolicy } from './movie-policy.js';
import { MovieSyncController, MoviesController } from './movies.controller.js';
import { MoviesService } from './movies.service.js';
import { SwapiClient } from './swapi.client.js';

@Module({
  imports: [TypeOrmModule.forFeature([Movie])],
  controllers: [MoviesController, MovieSyncController],
  providers: [MoviePolicy, MoviesService, SwapiClient, MovieSyncScheduler],
  exports: [MoviePolicy, MoviesService],
})
export class MoviesModule {}
