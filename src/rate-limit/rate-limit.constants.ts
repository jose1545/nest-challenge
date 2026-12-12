export const RATE_LIMIT_POLICIES = {
  global: { limit: 120, ttl: 60_000 },
  login: { limit: 5, ttl: 60_000 },
  signup: { limit: 3, ttl: 60 * 60_000 },
} as const;
