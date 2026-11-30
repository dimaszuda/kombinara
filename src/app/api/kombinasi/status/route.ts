/**
 * Kombinasi — Status API
 *
 * GET /api/kombinasi/status
 *   Returns section-by-section status from student_section_status.
 *
 * Response:
 * {
 *   sections: Record<string, "locked" | "unlocked" | "completed">
 * }
 *
 * Section keys returned:
 *   eksplorasi_kontekstual, aktivitas_deep_learning, penjelasan_konsep,
 *   contoh_soal, mengapa_corner, refleksi_mini
 *
 * NOTE: permutasi_vs_kombinasi (Panduan Definitif) is NOT tracked in
 * student_section_status — it's a read-only section.
 */
import { NextResponse } from "next/server";
import { requireSiswa } from "@/lib/auth/siswa";
import { prisma } from "@/lib/prisma/client";

const CONCEPT_ID = "kombinasi";

export async function GET() {
  try {
    const auth = await requireSiswa();
    if ("error" in auth) return auth.error;
    const { studentId } = auth;

    const sectionRows = await prisma.studentSectionStatus.findMany({
      where: {
        studentId,
        conceptId: CONCEPT_ID,
      },
      select: {
        section: true,
        status: true,
      },
    });

    const sections: Record<string, string> = {};
    for (const row of sectionRows) {
      sections[row.section] = row.status;
    }

    return NextResponse.json({ sections });
  } catch (error) {
    console.error("[GET /api/kombinasi/status] Error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
