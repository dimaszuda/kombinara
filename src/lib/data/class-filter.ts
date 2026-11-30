import { Prisma } from "@prisma/client";

/**
 * Filter kelas untuk query analytics guru: `AND <column> IN (classIds)`.
 * classIds kosong/undefined → `AND FALSE` (tidak ada data), BUKAN semua kelas, supaya pemanggil yang lupa
 * membatasi ke kelas milik guru tidak membocorkan data kelas/sekolah lain.
 *
 * @param column - nama kolom dari kode (mis. "s.class_id"), jangan pernah dari input user.
 */
export function classFilterSql(column: string, classIds: number[] | undefined): Prisma.Sql {
  return classIds?.length
    ? Prisma.sql`AND ${Prisma.raw(column)} IN (${Prisma.join(classIds)})`
    : Prisma.sql`AND FALSE`;
}

/**
 * Hanya baris milik akun ber-role siswa. Guru yang mencoba aplikasi sebagai siswa (punya baris `students`)
 * tidak ikut dihitung di grafik. Menggantikan daftar ID akun tes yang dulu di-hardcode.
 *
 * @param userIdColumn - kolom `students.user_id` di query (mis. "s.user_id"), dari kode, bukan input user.
 */
export function siswaOnlySql(userIdColumn: string): Prisma.Sql {
  return Prisma.sql`AND EXISTS (SELECT 1 FROM users su WHERE su.user_id = ${Prisma.raw(userIdColumn)} AND su.role = 'siswa')`;
}
