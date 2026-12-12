import { isIP } from 'node:net';
import { normalizeIp } from '@nestjs/throttler';

/**
 * Obtiene y normaliza la IP del cliente que Render incluye en X-Forwarded-For.
 *
 * @param request - Solicitud HTTP recibida por el guard.
 * @returns IP normalizada del cliente o la IP de la conexión como fallback.
 */
export function getClientIp(request: unknown): string {
  if (typeof request !== 'object' || request === null) return 'unknown';

  const req = request as {
    headers?: Record<string, string | string[] | undefined>;
    ip?: string;
  };
  const forwardedFor = req.headers?.['x-forwarded-for'];
  const forwardedValue = Array.isArray(forwardedFor)
    ? forwardedFor[0]
    : forwardedFor;
  const forwardedIp = forwardedValue?.split(',')[0]?.trim();

  if (forwardedIp && isIP(forwardedIp)) {
    return normalizeIp(forwardedIp);
  }
  if (typeof req.ip === 'string' && isIP(req.ip)) {
    return normalizeIp(req.ip);
  }
  return 'unknown';
}
