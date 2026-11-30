-- Nomor absen unik PER KELAS (bukan global: siswa absen 12 di kelas lain itu sah).
-- Menutup celah dua pendaftaran bersamaan yang lolos cek isStudentNumberTaken() di app.
-- Gagal jika masih ada duplikat; cek dulu:
--   SELECT class_id, student_number, count(*) FROM students GROUP BY 1, 2 HAVING count(*) > 1;
-- Versi sebelumnya (UNIQUE global students_student_number_key) tidak pernah dijalankan di DB.
CREATE UNIQUE INDEX IF NOT EXISTS students_class_id_student_number_key
  ON public.students (class_id, student_number);
