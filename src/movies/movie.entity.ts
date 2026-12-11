import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryColumn,
  UpdateDateColumn,
} from 'typeorm';
import { MovieSource } from './movie-source.enum.js';

@Entity({ name: 'movies' })
@Index('UQ_movies_external_id', ['externalId'], { unique: true })
export class Movie {
  @PrimaryColumn({ type: 'uuid', update: false })
  id: string;

  @Column({ type: 'varchar', length: 255 })
  title: string;

  @Column({ name: 'episode_id', type: 'integer', nullable: true })
  episodeId: number | null;

  @Column({ name: 'opening_crawl', type: 'text', nullable: true })
  openingCrawl: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  director: string | null;

  @Column({ type: 'text', nullable: true })
  producer: string | null;

  @Column({ name: 'release_date', type: 'date', nullable: true })
  releaseDate: string | null;

  @Column({
    type: 'enum',
    enum: MovieSource,
    enumName: 'movies_source_enum',
    default: MovieSource.MANUAL,
  })
  source: MovieSource;

  @Column({
    name: 'external_id',
    type: 'varchar',
    length: 100,
    nullable: true,
  })
  externalId: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
