/**
 * Student Section Status — status section siswa untuk satu atau beberapa konsep.
 *
 * GET /api/student-section-status?concept_id=faktorial[&concept_id=...]
 * Response: { sections: { [conceptId]: { [section]: "locked" | "unlocked" | "completed" } } }
 *   Konsep yang belum di-seed tidak muncul di map (pemanggil pakai `?? {}`).
 *
 * Menggantikan route per konsep (/api/faktorial/status, /api/kaidah-penjumlahan/status, …): satu auth +
 * satu query untuk semua konsep yang dibutuhkan halaman.
 */
import { NextResponse } from "next/server";
import { requireSiswa } from "@/lib/auth/siswa";
import { prisma } from "@/lib/prisma/client";
import { ALL_SECTIONS } from "@/lib/data/student-section-status";
import type { SectionStatus } from "@/types";

const KNOWN_CONCEPTS = new Set<string>(ALL_SECTIONS.map((s) => s.conceptId));

export async function GET(req: Request) {
  try {
    const auth = await requireSiswa();
    if ("error" in auth) return auth.error;

    const conceptIds = new URL(req.url).searchParams.getAll("concept_id");
    if (conceptIds.length === 0 || !conceptIds.every((c) => KNOWN_CONCEPTS.has(c))) {
      return NextResponse.json({ error: "concept_id wajib diisi dengan konsep yang valid" }, { status: 400 });
    }

    const rows = await prisma.studentSectionStatus.findMany({
      where: { studentId: auth.studentId, conceptId: { in: conceptIds } },
      select: { conceptId: true, section: true, status: true },
    });

    const sections: Record<string, Record<string, SectionStatus>> = {};
    for (const row of rows) {
      (sections[row.conceptId] ??= {})[row.section] = row.status as SectionStatus;
    }
    return NextResponse.json({ sections });
  } catch (err) {
    console.error("[GET /api/student-section-status] Error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
