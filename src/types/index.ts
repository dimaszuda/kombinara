// Domain types untuk Kombinara

export type UserRole = "guru" | "siswa";

/** Status satu section di student_section_status. */
export type SectionStatus = "locked" | "unlocked" | "completed";

/** Respons GET /api/student-section-status: { [conceptId]: { [section]: status } }. */
export interface SectionStatusResponse {
  sections: Record<string, Record<string, SectionStatus> | undefined>;
}

export interface UserProfile {
  name: string;
  role: string;
  avatarUrl: string | null;
  className: string | null;
  gender?: string | null;
}
