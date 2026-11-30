// Supabase client untuk Server Components dan API Routes
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

// shortcut: cast karena tipe @supabase/ssr 0.5 memakai urutan generic SupabaseClient lama (insert/update jadi never
// di supabase-js 2.105). Hapus cast saat @supabase/ssr di-upgrade ke versi yang mengikuti supabase-js terbaru.
export async function createSupabaseServerClient(): Promise<SupabaseClient<Database>> {
  const cookieStore = await cookies();
  const client = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet: readonly { name: string; value: string; options: CookieOptions }[]) {
          try {
            cookiesToSet.forEach(({ name, value, options }: { name: string; value: string; options: CookieOptions }) =>
              cookieStore.set(name, value, options)
            );
          } catch {
            // Dipanggil dari Server Component — middleware yang handle refresh.
          }
        },
      },
    }
  );
  return client as unknown as SupabaseClient<Database>;
}