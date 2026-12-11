import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateMovies1796947200000 implements MigrationInterface {
  name = 'CreateMovies1796947200000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "movies_source_enum" AS ENUM ('manual', 'swapi')`,
    );
    await queryRunner.query(`
      CREATE TABLE "movies" (
        "id" uuid NOT NULL,
        "title" character varying(255) NOT NULL,
        "episode_id" integer,
        "opening_crawl" text,
        "director" character varying(255),
        "producer" text,
        "release_date" date,
        "source" "movies_source_enum" NOT NULL DEFAULT 'manual',
        "external_id" character varying(100),
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_movies_id" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_movies_external_id" ON "movies" ("external_id")`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "movies"`);
    await queryRunner.query(`DROP TYPE "movies_source_enum"`);
  }
}
