import { Module } from '@nestjs/common';
import { AuthenticationModule, type Duration } from '@nestjs/authentication';
import { AuthorizationModule } from '@nestjs/authorization';
import { ScheduleModule } from '@nestjs/schedule';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { JwtBearerAuthProvider } from './auth/jwt-bearer-auth.provider.js';
import { AuthModule } from './auth/auth.module.js';
import { UsersModule } from './users/users.module.js';
import { MoviesModule } from './movies/movies.module.js';
import { RateLimitModule } from './rate-limit/rate-limit.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: (config: Record<string, unknown>) => {
        const port = Number(config.DB_PORT);
        const appPort = Number(config.PORT ?? 3000);
        const proxyHops = Number(config.TRUST_PROXY_HOPS ?? 0);
        if (!Number.isInteger(proxyHops) || proxyHops < 0 || proxyHops > 5) {
          throw new Error(
            'TRUST_PROXY_HOPS must be an integer between 0 and 5',
          );
        }

        //validar que haya un puerto valido para la base de datos y para la app
        if (!Number.isInteger(port) || port < 1 || port > 65535) {
          throw new Error('DB_PORT must be a valid TCP port');
        }
        if (!Number.isInteger(appPort) || appPort < 1 || appPort > 65535) {
          throw new Error('PORT must be a valid TCP port');
        }

        //validar que esté definida la conexión a base de datos, si no no arrancar la app
        for (const key of [
          'DB_HOST',
          'DB_USERNAME',
          'DB_PASSWORD',
          'DB_NAME',
        ]) {
          if (typeof config[key] !== 'string' || config[key].length === 0) {
            throw new Error(`${key} is required`);
          }
        }

        const jwtSecret = config.JWT_SECRET;
        //si no se define un jwt o tiene menos de 32 bytes, no arranca la app
        if (
          typeof jwtSecret !== 'string' ||
          Buffer.byteLength(jwtSecret, 'utf8') < 32
        ) {
          throw new Error('JWT_SECRET must be at least 32 bytes');
        }

        //validar que esté definido el time to live del access token y que tenga el formato correcto
        const accessTokenTtl = config.JWT_ACCESS_TOKEN_TTL ?? '15m';
        if (
          typeof accessTokenTtl !== 'string' ||
          !/^\d+(ms|s|m|h|d|w)$/.test(accessTokenTtl)
        ) {
          throw new Error(
            'JWT_ACCESS_TOKEN_TTL must be a duration such as 15m, 1h, or 1d',
          );
        }

        const swapiBaseUrl = config.SWAPI_BASE_URL;
        if (
          typeof swapiBaseUrl !== 'string' ||
          swapiBaseUrl.trim().length === 0
        ) {
          throw new Error('SWAPI_BASE_URL is required');
        }
        let parsedSwapiBaseUrl: URL;
        try {
          parsedSwapiBaseUrl = new URL(swapiBaseUrl);
        } catch {
          throw new Error('SWAPI_BASE_URL must be a valid absolute URL');
        }
        if (
          !['http:', 'https:'].includes(parsedSwapiBaseUrl.protocol) ||
          parsedSwapiBaseUrl.search.length > 0 ||
          parsedSwapiBaseUrl.hash.length > 0
        ) {
          throw new Error(
            'SWAPI_BASE_URL must use HTTP or HTTPS and cannot include a query or fragment',
          );
        }

        return {
          ...config,
          PORT: appPort,
          DB_PORT: port,
          JWT_ACCESS_TOKEN_TTL: accessTokenTtl,
          SWAPI_BASE_URL: swapiBaseUrl.trim().replace(/\/+$/, ''),
        };
      },
    }),
    AuthenticationModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        accessToken: {
          key: config.getOrThrow<string>('JWT_SECRET'),
          issuer: 'nest-challenge',
          audience: 'nest-challenge-api',
          ttl: config.getOrThrow<Duration>('JWT_ACCESS_TOKEN_TTL'),
        },
        refreshToken: false,
      }),
    }),
    AuthorizationModule.forRoot(),
    ScheduleModule.forRoot(),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres' as const,
        host: config.getOrThrow<string>('DB_HOST'),
        port: config.getOrThrow<number>('DB_PORT'),
        username: config.getOrThrow<string>('DB_USERNAME'),
        password: config.getOrThrow<string>('DB_PASSWORD'),
        database: config.getOrThrow<string>('DB_NAME'),
        autoLoadEntities: true,
        synchronize: false,
        migrations: ['dist/database/migrations/*.js'],
        migrationsTableName: 'migrations',
        migrationsRun: false,
      }),
    }),
    UsersModule,
    AuthModule,
    RateLimitModule,
    MoviesModule,
  ],
  controllers: [AppController],
  providers: [AppService, JwtBearerAuthProvider],
})
export class AppModule {}
