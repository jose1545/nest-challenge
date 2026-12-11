
// Códigos estables para que los clientes identifiquen errores sin depender del mensaje.

export const API_ERROR_CODES = {
  VALIDATION_FAILED: 'validation_failed',
  BAD_REQUEST: 'bad_request',
  MISSING_CREDENTIALS: 'missing_credentials',
  INVALID_CREDENTIALS: 'invalid_credentials',
  INVALID_TOKEN: 'invalid_token',
  UNAUTHORIZED: 'unauthorized',
  FORBIDDEN: 'forbidden',
  NOT_FOUND: 'not_found',
  EMAIL_ALREADY_REGISTERED: 'email_already_registered',
  CONFLICT: 'conflict',
  TOO_MANY_REQUESTS: 'too_many_requests',
  SWAPI_UNAVAILABLE: 'swapi_unavailable',
  SWAPI_INVALID_RESPONSE: 'swapi_invalid_response',
  INTERNAL_ERROR: 'internal_error',
  HTTP_ERROR: 'http_error',
} as const;

// Asigna un código genérico cuando la excepción no define uno específico.
export function errorCodeForStatus(status: number): string {
  switch (status) {
    case 400:
      return API_ERROR_CODES.BAD_REQUEST;
    case 401:
      return API_ERROR_CODES.UNAUTHORIZED;
    case 403:
      return API_ERROR_CODES.FORBIDDEN;
    case 404:
      return API_ERROR_CODES.NOT_FOUND;
    case 409:
      return API_ERROR_CODES.CONFLICT;
    case 429:
      return API_ERROR_CODES.TOO_MANY_REQUESTS;
    default:
      return status >= 500
        ? API_ERROR_CODES.INTERNAL_ERROR
        : API_ERROR_CODES.HTTP_ERROR;
  }
}
