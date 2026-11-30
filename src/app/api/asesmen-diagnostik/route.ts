/**
 * Asesmen Diagnostik — Grading API
 *
 * POST /api/asesmen-diagnostik
 * Body: { answers: Record<string, string> }
 * Response: GradingResult { isPass, correctCount, score, questions }
 *
 * Flow:
 * 1. Autentikasi user via Supabase session
 * 2. Ambil student_id dari tabel students
 * 3. Grade jawaban
 * 4. Simpan ke diagnostic_attempts: skor + jawaban mentah di draft_answers (ditunggu: jika gagal → 500, siswa
 *    diminta kirim ulang; hasil lulus yang tidak tercatat membuat materi tetap terkunci).
 *    Tabel diagnostic_questions/diagnostic_answers TIDAK ada di DB, jadi detail per nomor tidak disimpan.
 *
 * Response juga membawa cooldownRemainingSeconds (null jika lulus) agar timer UI = aturan server.
 */
import { NextResponse } from "next/server";
import {
  gradeAnswers,
  COOLDOWN_MINUTES,
  type StudentAnswers,
  type GradingResult,
} from "@/lib/data/asesmen-diagnostik";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireSiswa } from "@/lib/auth/siswa";
import { toGMT7ISO } from "@/lib/date";

export async function POST(req: Request) {
  try {
    // ── 1. Parse body ──────────────────────────────────────────
    const body = await req.json().catch(() => null);

    if (!body || !body.answers || typeof body.answers !== "object") {
      return NextResponse.json(
        { error: "Invalid request: answers object required" },
        { status: 400 }
      );
    }

    // ── 2. Autentikasi ─────────────────────────────────────────
    const auth = await requireSiswa();
    if ("error" in auth) return auth.error;
    const { studentId } = auth;

    // ── 4. Normalisasi jawaban ─────────────────────────────────
    const answers: StudentAnswers = {};
    for (const [key, value] of Object.entries(body.answers)) {
      if (typeof value === "string") {
        answers[key] = value;
      } else if (value !== null && value !== undefined) {
        answers[key] = String(value);
      }
    }

    // ── 5. Grade ───────────────────────────────────────────────
    const result = await gradeAnswers(answers);

    // ── 6. Persist ke database ─────────────────────────────────
    const attemptId: number | null =
      typeof body.attempt_id === "number" ? body.attempt_id : null;

    try {
      await persistAttempt(await createSupabaseServerClient(), studentId, attemptId, answers, result);
    } catch (err) {
      console.error("[asesmen-diagnostik] failed to persist attempt:", err);
      return NextResponse.json({ error: "Gagal menyimpan hasil asesmen" }, { status: 500 });
    }

    return NextResponse.json({
      ...result,
      cooldownRemainingSeconds: result.isPass ? null : COOLDOWN_MINUTES * 60,
    });
  } catch (error) {
    console.error("[asesmen-diagnostik] grading error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

// ══════════════════════════════════════════════════════════════
// Persist helper
// ══════════════════════════════════════════════════════════════

async function persistAttempt(
  _supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  studentId: number,
  attemptId: number | null,
  answers: StudentAnswers,
  result: GradingResult
): Promise<void> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const supabase = _supabase as any;
  let finalAttemptId = attemptId;

  const finalFields = {
    status: result.isPass ? "passed" : "failed",
    total_score: result.score,
    correct_count: result.correctCount,
    passed: result.isPass,
    feedback: "",
    draft_answers: answers,
    submitted_at: toGMT7ISO(),
  };

  if (finalAttemptId) {
    // 6a. Update attempt in_progress yang sudah ada
    const { data: updated, error } = await supabase
      .from("diagnostic_attempts")
      .update(finalFields)
      .eq("attempt_id", finalAttemptId)
      .eq("student_id", studentId)
      .eq("status", "in_progress")
      .select("attempt_id");

    if (error) throw new Error(`Update attempt failed: ${error.message}`);
    // attempt_id bukan milik siswa ini / sudah disubmit → catat sebagai attempt baru (jangan tulis jawaban ke attempt itu)
    if (!updated?.length) finalAttemptId = null;
  }

  if (!finalAttemptId) {
    // 6a-fallback. Tidak ada attempt_id — insert baru
    const { data: lastAttempt } = await supabase
      .from("diagnostic_attempts")
      .select("attempt_number")
      .eq("student_id", studentId)
      .order("attempt_number", { ascending: false })
      .limit(1)
      .maybeSingle();

    const attemptNumber =
      ((lastAttempt as { attempt_number: number } | null)?.attempt_number ?? 0) + 1;

    const { data: newAttempt, error } = await supabase
      .from("diagnostic_attempts")
      .insert({ student_id: studentId, attempt_number: attemptNumber, started_at: toGMT7ISO(), ...finalFields })
      .select("attempt_id")
      .single();

    if (error || !newAttempt) {
      throw new Error(`Insert attempt failed: ${error?.message}`);
    }

  }
}
