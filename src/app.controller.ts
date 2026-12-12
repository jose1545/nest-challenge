import { Controller, Get } from '@nestjs/common';
import { Can } from '@nestjs/authorization';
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

  @Get()
  @Can.Anyone()
  @ApiOperation({ summary: 'Health check de la aplicación' })
  @ApiTooManyRequestsResponse({ description: 'Límite de solicitudes excedido' })
  getHello(): string {
    return this.appService.getHello();
  }
}
