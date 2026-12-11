import { BadRequestException } from '@nestjs/common';
import type { StandardSchemaV1 } from '@standard-schema/spec';
import { API_ERROR_CODES } from './api-error-codes.js';

export function validationExceptionFactory(
  issues: readonly StandardSchemaV1.Issue[],
): BadRequestException {
  // Conserva la ruta del campo para que el cliente pueda ubicar cada error de validación.
  const messages = issues.map((issue) => {
    const path = issue.path
      ?.map((segment) => {
        if (
          typeof segment === 'object' &&
          segment !== null &&
          'key' in segment
        ) {
          return String(segment.key);
        }
        return String(segment);
      })
      .join('.');
    return path ? `${path}: ${issue.message}` : issue.message;
  });

  return new BadRequestException(messages, {
    errorCode: API_ERROR_CODES.VALIDATION_FAILED,
  });
}
