import { z } from 'zod';
import { normalizePhone } from './authSchema';

const dateField = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal harus YYYY-MM-DD')
  .refine((v) => {
    const d = new Date(`${v}T00:00:00Z`);
    return !isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
  }, 'Tanggal tidak valid');

export const dateQuerySchema = z.object({
  tanggal: dateField.optional(),
  branch_id: z.string().uuid('branch_id tidak valid').optional(),
});

export const createQueueSchema = z.object({
  treatment_id: z.string().uuid('treatment_id tidak valid'),
  tanggal: dateField,
  blok: z.number().int('blok harus bilangan bulat').min(1, 'blok minimal 1'),
  branch_id: z.string().uuid('branch_id tidak valid').optional(),
  barber_id: z.string().uuid('barber_id tidak valid').nullable().optional(),
});

export const idParamSchema = z.object({ id: z.string().uuid('ID antrean tidak valid') });

// ---------- Sisi admin (cicilan 3B) ----------
const AKSI = ['panggil', 'konfirmasi', 'selesai', 'skip', 'batal'];
const JENIS_TUTUP = ['Libur Nasional', 'Cuti Bersama', 'Manual'];

export const manualQueueSchema = z
  .object({
    tanggal: dateField,
    blok: z.number().int('blok harus bilangan bulat').min(1, 'blok minimal 1'),
    treatment_id: z.string().uuid('treatment_id tidak valid'),
    branch_id: z.string().uuid('branch_id tidak valid').optional(),
    barber_id: z.string().uuid('barber_id tidak valid').nullable().optional(),
    customer_id: z.string().uuid('customer_id tidak valid').optional(),
    nama: z.string().trim().min(2, 'Nama minimal 2 karakter').max(100, 'Nama maksimal 100 karakter').optional(),
    no_whatsapp: z
      .string()
      .transform(normalizePhone)
      .refine((v) => /^628\d{8,12}$/.test(v), 'Nomor WhatsApp tidak valid (contoh: 081234567890)')
      .optional(),
  })
  .refine((d) => (d.customer_id !== undefined) !== (d.nama !== undefined), {
    message: 'Isi salah satu: customer_id (akun yang sudah ada) atau nama (walk-in tanpa akun)',
  })
  .refine((d) => !(d.customer_id !== undefined && d.no_whatsapp !== undefined), {
    message: 'no_whatsapp hanya untuk walk-in tanpa akun',
  })
  .refine((d) => !(d.nama !== undefined && !d.no_whatsapp), {
    message: 'Nomor WhatsApp wajib diisi untuk antrean walk-in',
  });

export const statusSchema = z.object({
  aksi: z.unknown().refine((v) => typeof v === 'string' && AKSI.includes(v), `aksi harus salah satu dari: ${AKSI.join(', ')}`),
});

export const operationalSchema = z
  .object({
    tanggal: dateField,
    buka: z.boolean(),
    jenis: z.string().refine((v) => JENIS_TUTUP.includes(v), `jenis harus salah satu dari: ${JENIS_TUTUP.join(', ')}`).optional(),
    keterangan: z.string().trim().min(3, 'keterangan minimal 3 karakter').max(150, 'keterangan maksimal 150 karakter').optional(),
  })
  .refine((d) => d.buka || d.keterangan !== undefined, {
    message: 'keterangan wajib diisi saat menutup tanggal',
    path: ['keterangan'],
  });

export const fromQuerySchema = z.object({ dari: dateField.optional() });