/**
 * Asesmen Diagnostik — Status API
 *
 * GET /api/asesmen-diagnostik/status
 *   → Mengembalikan status diagnostik siswa saat ini:
 *     - Apakah sudah pernah lulus?
 *     - Hasil terakhir (skor; lastQuestions selalu null: detail per nomor tidak disimpan di DB)
 *     - Status cooldown untuk retry (COOLDOWN_MINUTES setelah gagal)
 *
 * Response:
 * {
 *   status: "none" | "in_progress" | "passed" | "failed",
 *   lastScore: number | null,
 *   lastCorrectCount: number | null,
 *   lastTotalQuestions: number | null,
 *   lastQuestions: QuestionResult[] | null,
 *   lastSubmittedAt: string | null,
 *   cooldownEndsAt: string | null,
 *   cooldownRemainingSeconds: number | null
 * }
 */
import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireSiswa } from "@/lib/auth/siswa";
import { COOLDOWN_MINUTES } from "@/lib/data/asesmen-diagnostik";

// ─── Types ──────────────────────────────────────────────────────────────────

interface DiagnosticAttempt {
  attempt_id: number;
  student_id: number;
  attempt_number: number;
  status: string;
  total_score: number | null;
  correct_count: number | null;
  passed: boolean | null;
  submitted_at: string | null;
  draft_answers: Record<string, string> | null;
}

// ─── GET ────────────────────────────────────────────────────────────────────

export async function GET() {
  const supabaseServer = await createSupabaseServerClient();

  const auth = await requireSiswa();
  if ("error" in auth) return auth.error;
  const { studentId } = auth;

  // ── Cek apakah pernah lulus ──────────────────────────────────────────
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const supabase = supabaseServer as any;
  const { data: passedAttempt } = await supabase
    .from("diagnostic_attempts")
    .select("attempt_id, total_score, correct_count, submitted_at")
    .eq("student_id", studentId)
    .eq("status", "passed")
    .order("submitted_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (passedAttempt) {
    const pa = passedAttempt as {
      attempt_id: number;
      total_score: number;
      correct_count: number;
      submitted_at: string;
    };

    return NextResponse.json({
      status: "passed",
      lastScore: pa.total_score,
      lastCorrectCount: pa.correct_count,
      lastTotalQuestions: 10,
      lastQuestions: null,
      lastSubmittedAt: pa.submitted_at,
      cooldownEndsAt: null,
      cooldownRemainingSeconds: null,
    });
  }

  // ── Cek attempt terakhir (failed / in_progress) ──────────────────────
  const { data: lastAttempt } = await supabase
    .from("diagnostic_attempts")
    .select("*")
    .eq("student_id", studentId)
    .order("attempt_id", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!lastAttempt) {
    return NextResponse.json({
      status: "none",
      lastScore: null,
      lastCorrectCount: null,
      lastTotalQuestions: null,
      lastQuestions: null,
      lastSubmittedAt: null,
      cooldownEndsAt: null,
      cooldownRemainingSeconds: null,
    });
  }

  const attempt = lastAttempt as DiagnosticAttempt;

  // ── In progress ──────────────────────────────────────────────────────
  if (attempt.status === "in_progress") {
    return NextResponse.json({
      status: "in_progress",
      lastScore: null,
      lastCorrectCount: null,
      lastTotalQuestions: null,
      lastQuestions: null,
      lastSubmittedAt: null,
      cooldownEndsAt: null,
      cooldownRemainingSeconds: null,
    });
  }

  // ── Failed — hitung cooldown ─────────────────────────────────────────
  if (attempt.status === "failed") {
    const lastFailedAt = attempt.submitted_at;
    const cooldownEndsAt = lastFailedAt
      ? new Date(
          new Date(lastFailedAt).getTime() + COOLDOWN_MINUTES * 60 * 1000
        ).toISOString()
      : null;

    const now = new Date();
    const cooldownEnd = cooldownEndsAt ? new Date(cooldownEndsAt) : null;
    const remainingSeconds =
      cooldownEnd && cooldownEnd > now
        ? Math.ceil((cooldownEnd.getTime() - now.getTime()) / 1000)
        : null;

    return NextResponse.json({
      status: "failed",
      lastScore: attempt.total_score,
      lastCorrectCount: attempt.correct_count,
      lastTotalQuestions: 10,
      lastQuestions: null,
      lastSubmittedAt: lastFailedAt,
      cooldownEndsAt,
      cooldownRemainingSeconds: remainingSeconds,
    });
  }

  // Fallback
  return NextResponse.json({
    status: "none",
    lastScore: null,
    lastCorrectCount: null,
    lastTotalQuestions: null,
    lastQuestions: null,
    lastSubmittedAt: null,
    cooldownEndsAt: null,
    cooldownRemainingSeconds: null,
  });
}

