import { z } from 'zod';
import { normalizePhone } from './authSchema';

const phoneOptional = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v ? normalizePhone(v) : ''))
  .refine((v) => !v || /^628\d{8,12}$/.test(v), 'Nomor WhatsApp tidak valid (contoh: 081234567890)');

export const idParamSchema = z.object({ id: z.string().uuid('ID kapster tidak valid') });

export const createBarberSchema = z.object({
  branch_id: z.string().uuid('Pilih cabang yang valid'),
  nama_kapster: z.string().trim().min(2, 'Nama kapster minimal 2 karakter').max(100),
  spesialisasi: z.string().trim().min(2, 'Spesialisasi minimal 2 karakter').max(150).default('Fade & Classic Cut'),
  no_whatsapp: phoneOptional,
  pengalaman_tahun: z.coerce.number().int().min(0, 'Minimal 0 tahun').max(50).default(1),
  bio: z.string().trim().max(500).default(''),
});

export const updateBarberSchema = z.object({
  branch_id: z.string().uuid('Pilih cabang yang valid').optional(),
  nama_kapster: z.string().trim().min(2, 'Nama kapster minimal 2 karakter').max(100).optional(),
  spesialisasi: z.string().trim().min(2).max(150).optional(),
  no_whatsapp: phoneOptional,
  pengalaman_tahun: z.coerce.number().int().min(0).max(50).optional(),
  bio: z.string().trim().max(500).optional(),
  is_active: z.boolean().optional(),
});

