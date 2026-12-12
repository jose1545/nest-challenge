import { isIP } from 'node:net';
import { normalizeIp } from '@nestjs/throttler';

/**
 * Obtiene y normaliza la IP del cliente que Render incluye en X-Forwarded-For.
 *
 * @param request - Solicitud HTTP recibida por el guard.
 * @returns IP normalizada del cliente o la IP de la conexión como fallback.
 */
export function getClientIp(request: unknown, trustedProxyHops = 0): string {
  if (typeof request !== 'object' || request === null) return 'unknown';

  const req = request as {
    headers?: Record<string, string | string[] | undefined>;
    ip?: string;
  };
  const forwardedFor = req.headers?.['x-forwarded-for'];
  const forwardedValue = Array.isArray(forwardedFor)
    ? forwardedFor[0]
    : forwardedFor;
  // Solo confía en saltos del proxy configurado, nunca en la primera IP aportada por el cliente.
  const forwardedIps = forwardedValue?.split(',').map((ip) => ip.trim());
  const forwardedIp =
    trustedProxyHops > 0 && forwardedIps
      ? forwardedIps[forwardedIps.length - trustedProxyHops]
      : undefined;

  if (forwardedIp && isIP(forwardedIp)) {
    return normalizeIp(forwardedIp);
  }
  if (typeof req.ip === 'string' && isIP(req.ip)) {
    return normalizeIp(req.ip);
  }
  return 'unknown';
}
