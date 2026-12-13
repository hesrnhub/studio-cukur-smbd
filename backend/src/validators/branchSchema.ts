import { z } from 'zod';
import { normalizePhone } from './authSchema';

const timeField = z.string().regex(/^\d{2}:\d{2}$/, 'Format jam harus HH:MM (contoh: 08:00)');

const phoneOptional = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v ? normalizePhone(v) : ''))
  .refine((v) => !v || /^628\d{8,12}$/.test(v), 'Nomor WhatsApp tidak valid (contoh: 081234567890)');

export const idParamSchema = z.object({ id: z.string().uuid('ID cabang tidak valid') });

export const createBranchSchema = z
  .object({
    kode_cabang: z
      .string()
      .trim()
      .toUpperCase()
      .min(2, 'Kode cabang minimal 2 karakter')
      .max(20, 'Kode cabang maksimal 20 karakter')
      .regex(/^[A-Z0-9-]+$/, 'Kode cabang hanya boleh huruf kapital, angka, dan tanda hubung'),
    nama_cabang: z.string().trim().min(3, 'Nama cabang minimal 3 karakter').max(120, 'Nama cabang maksimal 120 karakter'),
    tipe: z.enum(['Pusat', 'Cabang', 'Franchise']).default('Cabang'),
    alamat: z.string().trim().min(5, 'Alamat minimal 5 karakter').max(500, 'Alamat terlalu panjang'),
    kota: z.string().trim().min(2, 'Kota minimal 2 karakter').max(80, 'Kota maksimal 80 karakter'),
    no_whatsapp: phoneOptional,
    foto_url: z.string().trim().max(500).default(''),
    maps_url: z.string().trim().max(500).default(''),
    jam_buka: timeField.default('08:00'),
    jam_tutup: timeField.default('12:30'),
    jumlah_blok_waktu: z.coerce.number().int().min(1, 'Minimal 1 blok').max(24, 'Maksimal 24 blok').default(6),
    hari_operasional: z
      .string()
      .trim()
      .regex(/^[1-7](,[1-7])*$/, 'Format hari operasional harus angka 1-7 dipisah koma (contoh: 3,4,5,6)')
      .default('3,4,5,6'),
  })
  .refine((d) => d.jam_tutup > d.jam_buka, {
    message: 'Jam tutup harus lebih besar dari jam buka',
    path: ['jam_tutup'],
  });

export const updateBranchSchema = z
  .object({
    nama_cabang: z.string().trim().min(3, 'Nama cabang minimal 3 karakter').max(120).optional(),
    tipe: z.enum(['Pusat', 'Cabang', 'Franchise']).optional(),
    alamat: z.string().trim().min(5, 'Alamat minimal 5 karakter').max(500).optional(),
    kota: z.string().trim().min(2, 'Kota minimal 2 karakter').max(80).optional(),
    no_whatsapp: phoneOptional,
    foto_url: z.string().trim().max(500).optional(),
    maps_url: z.string().trim().max(500).optional(),
    jam_buka: timeField.optional(),
    jam_tutup: timeField.optional(),
    jumlah_blok_waktu: z.coerce.number().int().min(1).max(24).optional(),
    hari_operasional: z
      .string()
      .trim()
      .regex(/^[1-7](,[1-7])*$/, 'Format hari operasional harus angka 1-7 dipisah koma')
      .optional(),
    is_active: z.boolean().optional(),
  })
  .refine((d) => !(d.jam_buka && d.jam_tutup && d.jam_tutup <= d.jam_buka), {
    message: 'Jam tutup harus lebih besar dari jam buka',
    path: ['jam_tutup'],
  });

