import { Controller, Get } from '@nestjs/common';
import { Public } from '@nestjs/authentication';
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

  @Public()
  @Get()
  @Can.Anyone()
  @ApiOperation({ summary: 'Health check de la aplicación' })
  @ApiTooManyRequestsResponse({ description: 'Límite de solicitudes excedido' })
  getHello(): string {
    return this.appService.getHello();
  }
}
