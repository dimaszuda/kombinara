/**
 * Rate limit fixed-window per IP (Upstash Redis), untuk endpoint publik yang mengecek kode
 * (kode kelas / kode guru) agar tidak bisa di-brute force.
 *
 * Fail-open: jika Redis error/tidak dikonfigurasi, request tetap diizinkan (dicatat di log),
 * supaya gangguan Upstash tidak menghentikan pendaftaran siswa.
 */

import { NextResponse } from "next/server";
import { redis } from "@/lib/redis/client";

/** IP klien dari header proxy (Vercel mengisi `x-forwarded-for`). */
function clientIp(req: Request): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown";
}

/**
 * Hitung request ke `name` dari IP ini. Return respons 429 jika melewati `limit` dalam `windowSec`,
 * atau `null` jika boleh lanjut.
 */
export async function rateLimit(
  req: Request,
  name: string,
  limit: number,
  windowSec: number
): Promise<NextResponse | null> {
  const key = `ratelimit:${name}:${clientIp(req)}`;
  try {
    // MULTI: INCR + EXPIRE NX atomik → kunci tidak pernah tertinggal tanpa TTL.
    const [count] = await redis.multi().incr(key).expire(key, windowSec, "NX").exec<[number, number]>();
    if (count <= limit) return null;
  } catch (err) {
    console.error(`[rateLimit:${name}] Redis error, request diizinkan:`, err);
    return null;
  }
  return NextResponse.json(
    { error: "Terlalu banyak percobaan. Tunggu beberapa menit lalu coba lagi." },
    { status: 429, headers: { "Retry-After": String(windowSec) } }
  );
}
