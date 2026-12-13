// Pemetaan kategori layanan dari nama treatment supaya pengelompokan layanan selalu konsisten.
// Dipakai bersama oleh halaman Pricelist (landing & portal customer) dan Booking,

export type KategoriLayanan = 'HAIRCUT' | 'PERM SERVICE' | 'KERATIN SERVICE' | 'OTHER SERVICES';

// Urutan kolom mengikuti master pricelist (data/pricelist.ts).
// OTHER SERVICES hanya fallback: dengan data saat ini tidak ada treatment
// yang masuk ke sana, jadi kolomnya tidak akan tampil.
export const URUTAN_KATEGORI: KategoriLayanan[] = [
  'HAIRCUT',
  'KERATIN SERVICE',
  'PERM SERVICE',
];

export function kategoriLayanan(nama: string): KategoriLayanan {
  const n = (nama || '').toUpperCase();

  // Keratin: SMOOTH KERATIN, LONG HAIR, dan varian keratin lainnya
  if (n.includes('KERATIN') || n.includes('SMOOTH') || n.includes('LONG HAIR')) {
    return 'KERATIN SERVICE';
  }

  // Perm: semua varian perm termasuk ROOTLIFT
  if (n.includes('PERM') || n.includes('ROOTLIFT') || n.includes('PENGERITING')) {
    return 'PERM SERVICE';
  }

  if (n.includes('HAIRCUT') || n.includes('POTONG') || n.includes('CUKUR')) {
    return 'HAIRCUT';
  }

  return 'OTHER SERVICES';
}

export function urutanKategoriIndex(nama: string): number {
  const idx = URUTAN_KATEGORI.indexOf(kategoriLayanan(nama));
  return idx === -1 ? URUTAN_KATEGORI.length : idx;
}

export function urutkanTreatmentPerKategori<T extends { nama_treatment: string }>(items: T[]): T[] {
  return [...items].sort((a, b) => urutanKategoriIndex(a.nama_treatment) - urutanKategoriIndex(b.nama_treatment));
}

// Label pendek untuk badge di daftar layanan halaman booking
export function namaKategoriSingkat(kategori: KategoriLayanan): string {
  switch (kategori) {
    case 'PERM SERVICE':
      return 'PERM';
    case 'KERATIN SERVICE':
      return 'KERATIN';
    case 'OTHER SERVICES':
      return 'LAINNYA';
    default:
      return kategori;
  }
}
