import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';
import { API_ERROR_CODES, errorCodeForStatus } from './api-error-codes.js';

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(ApiExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();


    // Oculta detalles internos al cliente y conserva el stack para los logs.
    if (!(exception instanceof HttpException)) {
      const httpError = asHttpError(exception);
      if (httpError) {
        const statusCode = httpError.statusCode;
        if (statusCode < 500) {
          response.status(statusCode).json({
            statusCode,
            errorCode: errorCodeForStatus(statusCode),
            message: httpError.expose
              ? httpError.message
              : 'Request failed',
          });
          return;
        }
      }

      this.logger.error(
        exception instanceof Error ? exception.stack : String(exception),
      );
      response.status(500).json({
        statusCode: 500,
        errorCode: API_ERROR_CODES.INTERNAL_ERROR,
        message: 'Internal server error',
      });
      return;
    }

    const statusCode = exception.getStatus();
    const exceptionResponse = exception.getResponse();
    const body =
      typeof exceptionResponse === 'string'
        ? { message: exceptionResponse }
        : Array.isArray(exceptionResponse)
          ? { message: exceptionResponse }
          : exceptionResponse;
    const responseBody =
      typeof body === 'object' && body !== null
        ? (body as Record<string, unknown>)
        : { message: exception.message };
    const errorCode =
      typeof responseBody.errorCode === 'string'
        ? responseBody.errorCode
        : (exception.errorCode ?? errorCodeForStatus(statusCode));

    if (statusCode >= 500) {
      this.logger.error(exception.stack);
      response.status(statusCode).json({
        statusCode,
        errorCode: API_ERROR_CODES.INTERNAL_ERROR,
        message: 'Internal server error',
      });
      return;
    }

    response.status(statusCode).json({
      ...responseBody,
      statusCode,
      errorCode,
    });
  }
}

function asHttpError(
  exception: unknown,
): { statusCode: number; message: string; expose: boolean } | null {
  if (typeof exception !== 'object' || exception === null) return null;

  const error = exception as {
    status?: unknown;
    statusCode?: unknown;
    message?: unknown;
    expose?: unknown;
  };
  const statusCode =
    typeof error.statusCode === 'number'
      ? error.statusCode
      : error.status;

  if (
    typeof statusCode !== 'number' ||
    statusCode < 400 ||
    statusCode >= 600 ||
    typeof error.message !== 'string'
  ) {
    return null;
  }

  return {
    statusCode,
    message: error.message,
    expose: error.expose === true,
  };
}
