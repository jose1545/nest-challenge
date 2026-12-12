import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { getClientIp } from './client-ip.js';
import { RATE_LIMIT_POLICIES } from './rate-limit.constants.js';
import { AuthController } from '../auth/auth.controller.js';

@Module({
  imports: [
    ThrottlerModule.forRoot({
      throttlers: [
        { name: 'default', ...RATE_LIMIT_POLICIES.global },
        {
          name: 'login',
          ...RATE_LIMIT_POLICIES.login,
          skipIf: (context) =>
            context.getClass() !== AuthController ||
            context.getHandler() !== AuthController.prototype.login,
        },
        {
          name: 'signup',
          ...RATE_LIMIT_POLICIES.signup,
          skipIf: (context) =>
            context.getClass() !== AuthController ||
            context.getHandler() !== AuthController.prototype.signUp,
        },
      ],
      getTracker: (request) =>
        getClientIp(request, Number(process.env.TRUST_PROXY_HOPS ?? 0)),
      generateKey: (context, tracker, throttlerName) => {
        if (throttlerName === 'default') return `global:${tracker}`;
        return `${context.getClass().name}:${context.getHandler().name}:${throttlerName}:${tracker}`;
      },
    }),
  ],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class RateLimitModule {}
