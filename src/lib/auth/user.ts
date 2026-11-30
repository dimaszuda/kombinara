/**
 * Auth dasar untuk route handler: user harus login (diverifikasi server lewat `getUser()`).
 * Edge-safe (tanpa Prisma), jadi dipakai juga oleh route AI ber-runtime Edge.
 * Butuh baris `students`? Pakai `requireSiswa()` di `src/lib/auth/siswa.ts`.
 */

import { NextResponse } from "next/server";
import type { User } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function requireUser(): Promise<{ user: User } | { error: NextResponse }> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  }
  return { user };
}
