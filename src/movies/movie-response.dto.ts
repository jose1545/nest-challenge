import { ApiProperty } from '@nestjs/swagger';
import { MovieSource } from './movie-source.enum.js';

export class MovieResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty()
  title: string;

  @ApiProperty({ nullable: true })
  episodeId: number | null;

  @ApiProperty({ nullable: true })
  openingCrawl: string | null;

  @ApiProperty({ nullable: true })
  director: string | null;

  @ApiProperty({ nullable: true })
  producer: string | null;

  @ApiProperty({ nullable: true, format: 'date' })
  releaseDate: string | null;

  @ApiProperty({ enum: MovieSource })
  source: MovieSource;

  @ApiProperty({ nullable: true })
  externalId: string | null;

  @ApiProperty({ format: 'date-time' })
  createdAt: Date;

  @ApiProperty({ format: 'date-time' })
  updatedAt: Date;
}

export class MoviePageResponseDto {
  @ApiProperty({ type: [MovieResponseDto] })
  items: MovieResponseDto[];

  @ApiProperty({ nullable: true, format: 'uuid' })
  nextCursor: string | null;
}

export class MovieSyncResponseDto {
  @ApiProperty()
  syncedCount: number;
}
