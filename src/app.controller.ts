import { Controller, Get } from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { SkipThrottle } from '@nestjs/throttler';
import { AppService } from './app.service.js';
import {
  ApiOperation,
  ApiTags,
  ApiTooManyRequestsResponse,
} from '@nestjs/swagger';

@ApiTags('app')
@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Public()
  @SkipThrottle({ default: true, login: true, signup: true })
  @Get()
  @Can.Anyone()
  @ApiOperation({ summary: 'Health check de la aplicación' })
  @ApiTooManyRequestsResponse({ description: 'Límite de solicitudes excedido' })
  getHello(): string {
    return this.appService.getHello();
  }
}
