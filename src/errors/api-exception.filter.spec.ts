import {
  ArgumentsHost,
  BadRequestException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ApiExceptionFilter } from './api-exception.filter.js';

describe('ApiExceptionFilter', () => {
  const makeHost = () => {
    const response = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn(),
    };
    const host = {
      switchToHttp: () => ({ getResponse: () => response }),
    } as unknown as ArgumentsHost;
    return { host, response };
  };

  it('preserves an explicit validation error code', () => {
    const filter = new ApiExceptionFilter();
    const { host, response } = makeHost();
    const exception = new BadRequestException('Invalid input', {
      errorCode: 'validation_failed',
    });

    filter.catch(exception, host);

    expect(response.status).toHaveBeenCalledWith(400);
    expect(response.json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 400,
        errorCode: 'validation_failed',
      }),
    );
  });

  it('maps common HTTP exceptions to stable fallback codes', () => {
    const filter = new ApiExceptionFilter();
    const { host, response } = makeHost();

    filter.catch(new NotFoundException(), host);

    expect(response.status).toHaveBeenCalledWith(404);
    expect(response.json).toHaveBeenCalledWith(
      expect.objectContaining({ statusCode: 404, errorCode: 'not_found' }),
    );
  });

  it('keeps exposed parser errors as client errors with a stable code', () => {
    const filter = new ApiExceptionFilter();
    const { host, response } = makeHost();
    const parseError = Object.assign(new SyntaxError('Malformed JSON'), {
      status: 400,
      statusCode: 400,
      expose: true,
    });

    filter.catch(parseError, host);

    expect(response.status).toHaveBeenCalledWith(400);
    expect(response.json).toHaveBeenCalledWith({
      statusCode: 400,
      errorCode: 'bad_request',
      message: 'Malformed JSON',
    });
  });

  it('hides unexpected exception details and returns an internal error code', () => {
    const filter = new ApiExceptionFilter();
    const { host, response } = makeHost();
    const loggerError = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => {});

    filter.catch(new Error('database password leaked'), host);

    expect(response.status).toHaveBeenCalledWith(500);
    expect(response.json).toHaveBeenCalledWith({
      statusCode: 500,
      errorCode: 'internal_error',
      message: 'Internal server error',
    });
    loggerError.mockRestore();
  });
});
