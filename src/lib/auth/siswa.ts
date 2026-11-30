/**
 * Otorisasi siswa untuk route handler: user login + punya baris `students`.
 * Respons gagal: 401 "Unauthorized" (belum login), 404 "Student not found" (profil belum lengkap / akun guru).
 *
 * Pemakaian:
 *   const auth = await requireSiswa();
 *   if ("error" in auth) return auth.error;
 *   const { studentId } = auth;
 */

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma/client";
import { requireUser } from "@/lib/auth/user";

export async function requireSiswa(): Promise<{ studentId: number; userId: string } | { error: NextResponse }> {
  const auth = await requireUser();
  if ("error" in auth) return auth;

  const student = await prisma.student.findUnique({
    where: { userId: auth.user.id },
    select: { id: true },
  });

  if (!student) {
    return { error: NextResponse.json({ error: "Student not found" }, { status: 404 }) };
  }
  return { studentId: student.id, userId: auth.user.id };
}
