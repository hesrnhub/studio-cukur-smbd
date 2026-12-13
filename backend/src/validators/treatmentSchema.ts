import { z } from 'zod';

export const idParamSchema = z.object({ id: z.string().uuid('ID treatment tidak valid') });

// is_active hanya berlaku untuk Admin dan SuperAdmin. Pengunjung dan customer selalu melihat layanan aktif.
export const listTreatmentsQuerySchema = z.object({
  is_active: z.enum(['true', 'false', 'all'], 'is_active harus true, false, atau all').optional(),
});

const nama = z
  .string('Nama treatment wajib diisi')
  .trim()
  .min(3, 'Nama treatment minimal 3 karakter')
  .max(50, 'Nama treatment maksimal 50 karakter');

const deskripsi = z
  .string('Deskripsi wajib diisi')
  .trim()
  .min(1, 'Deskripsi wajib diisi')
  .max(150, 'Deskripsi maksimal 150 karakter');

const harga = z
  .number('Harga harus berupa angka')
  .int('Harga harus bilangan bulat')
  .min(1, 'Harga minimal Rp1')
  .max(1000000, 'Harga maksimal Rp1.000.000');

// Satuan menit, sama dengan batas CHECK di tabel treatments
const durasi = z
  .number('Durasi harus berupa angka')
  .int('Durasi harus bilangan bulat')
  .min(10, 'Durasi minimal 10 menit')
  .max(180, 'Durasi maksimal 180 menit');

export const createTreatmentSchema = z.object({
  nama_treatment: nama,
  deskripsi,
  harga,
  durasi,
});

export const updateTreatmentSchema = z
  .object({
    nama_treatment: nama.optional(),
    deskripsi: deskripsi.optional(),
    harga: harga.optional(),
    durasi: durasi.optional(),
    is_active: z.boolean('is_active harus true atau false').optional(),
  })
  .refine((d) => Object.values(d).some((v) => v !== undefined), {
    message: 'Isi minimal salah satu: nama_treatment, deskripsi, harga, durasi, atau is_active',
  });