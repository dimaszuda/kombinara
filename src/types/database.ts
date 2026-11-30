// Tipe untuk tabel yang diakses lewat Supabase client. Tabel lain diakses lewat Prisma (prisma/schema.prisma).
// Ditulis manual dari information_schema (2026-11-30). `npm run supabase:types` (butuh login Supabase CLI)
// akan menimpa file ini dengan skema lengkap; isinya tetap kompatibel.

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

type DiagnosticAttemptRow = {
  attempt_id: number;
  student_id: number;
  attempt_number: number;
  /** in_progress | passed | failed (default DB: not_done) */
  status: string;
  correct_count: number;
  total_score: number | null;
  passed: boolean | null;
  feedback: string;
  /** Kolom waktu berisi jam WIB tanpa zona; baca dengan parseGMT7Timestamp(). */
  started_at: string;
  submitted_at: string | null;
  draft_answers: Json;
  last_saved_at: string;
};

export type Database = {
  public: {
    Tables: {
      diagnostic_attempts: {
        Row: DiagnosticAttemptRow;
        Insert: Pick<DiagnosticAttemptRow, "student_id" | "attempt_number" | "correct_count" | "feedback"> &
          Partial<DiagnosticAttemptRow>;
        Update: Partial<DiagnosticAttemptRow>;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
  };
};
