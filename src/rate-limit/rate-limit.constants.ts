//Definir constantes para rate limit de toda la app.
//Lo más sensible es el login y signup, por lo que se definen límites más estrictos para evitar spameo en estos endpoints
export const RATE_LIMIT_POLICIES = {
  global: { limit: 120, ttl: 60_000 },
  login: { limit: 5, ttl: 60_000 },
  signup: { limit: 3, ttl: 60 * 60_000 },
} as const;
