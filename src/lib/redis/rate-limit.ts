/**
 * Rate limit fixed-window (Upstash Redis): per IP untuk endpoint publik yang mengecek kode
 * (kode kelas / kode guru) agar tidak bisa di-brute force; per user untuk route AI (biaya OpenAI).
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
 * Hitung request ke `name` dari `id` (default: IP klien). Return respons 429 jika melewati `limit`
 * dalam `windowSec`, atau `null` jika boleh lanjut. Untuk route yang wajib login, kirim user id
 * sebagai `id` — satu kelas di sekolah sering berbagi satu IP.
 */
export async function rateLimit(
  req: Request,
  name: string,
  limit: number,
  windowSec: number,
  id: string = clientIp(req)
): Promise<NextResponse | null> {
  const key = `ratelimit:${name}:${id}`;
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
