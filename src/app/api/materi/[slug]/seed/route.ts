/**
 * Materi Seeding API
 *
 * GET /api/materi/[slug]/seed
 *   Triggers idempotent seeding of student_section_status rows for the
 *   given materi slug. Currently only handles "kaidah-pencacahan".
 *
 * Response:
 *   { seeded: boolean, existingCount: number }
 *
 * This endpoint is called once on first access to a materi page, before
 * any status-fetching calls. It ensures the prerequisite rows exist for
 * the completion/update logic (which uses UPDATE, not UPSERT).
 */

import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireSiswa } from "@/lib/auth/siswa";
import { seedStudentSectionStatus, seedPermutasiSectionStatus, seedKombinasiSectionStatus } from "@/lib/data/student-section-status";

/** Slugs that trigger Kaidah Pencacahan seeding. */
const SEEDABLE_SLUGS = new Set(["kaidah-pencacahan", "faktorial"]);

/** Slugs that trigger Permutasi seeding. */
const PERMUTASI_SLUGS = new Set(["permutasi"]);

/** Slugs that trigger Kombinasi seeding. */
const KOMBINASI_SLUGS = new Set(["kombinasi"]);

// ─── GET ────────────────────────────────────────────────────────────

export async function GET(
  _req: Request,
  { params }: { params: { slug: string } }
) {
  const { slug } = params;

  // ── Auth (dijalankan dulu sebelum seeding apapun) ────────────────
  const auth = await requireSiswa();
  if ("error" in auth) return auth.error;
  const { studentId } = auth;

  // ── Handle permutasi seeding ─────────────────────────────────────
  if (PERMUTASI_SLUGS.has(slug)) {
    const result = await seedPermutasiSectionStatus(studentId);
    return NextResponse.json(result);
  }

  // ── Handle kombinasi seeding ─────────────────────────────────────
  if (KOMBINASI_SLUGS.has(slug)) {
    const result = await seedKombinasiSectionStatus(studentId);
    return NextResponse.json(result);
  }

  // Only handle known seedable slugs; silently skip others (not an error).
  if (!SEEDABLE_SLUGS.has(slug)) {
    return NextResponse.json({ seeded: false, reason: "not_applicable" });
  }

  // ── Seed for kaidah-pencacahan / faktorial ───────────────────────
  const result = await seedStudentSectionStatus(studentId, await createSupabaseServerClient());

  return NextResponse.json(result);
}
