// Upstash Redis client (cache profil user, rate limit)
import { Redis } from "@upstash/redis";

export const redis = new Redis({
  url: process.env.UPSTASH_REDIS_REST_URL!,
  token: process.env.UPSTASH_REDIS_REST_TOKEN!,
});

// ═══════════════════════════════════════════════════════════════
// TTL Constants (dalam detik)
// ═══════════════════════════════════════════════════════════════

/** User profile cache: 1 jam — profil relatif statis */
export const PROFILE_CACHE_TTL = 60 * 60;

// ═══════════════════════════════════════════════════════════════
// Key Prefix Conventions (namespace untuk menghindari collision)
// ═══════════════════════════════════════════════════════════════

export const CACHE_KEYS = {
  /** User profile by userId */
  userProfile: (userId: string) => `user:profile:${userId}`,
} as const;
