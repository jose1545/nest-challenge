import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { getClientIp } from './client-ip.js';
import { RATE_LIMIT_POLICIES } from './rate-limit.constants.js';

@Module({
  imports: [
    ThrottlerModule.forRoot({
      throttlers: [
        { name: 'default', ...RATE_LIMIT_POLICIES.global },
        { name: 'login', ...RATE_LIMIT_POLICIES.login },
        { name: 'signup', ...RATE_LIMIT_POLICIES.signup },
      ],
      getTracker: (request) => getClientIp(request),
      generateKey: (context, tracker, throttlerName) => {
        if (throttlerName === 'default') return `global:${tracker}`;
        return `${context.getClass().name}:${context.getHandler().name}:${throttlerName}:${tracker}`;
      },
    }),
  ],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class RateLimitModule {}
